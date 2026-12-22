#!/usr/bin/env python3
"""Discover official KAF notices and import verifiable individual speed result tables."""
import argparse
import concurrent.futures
import datetime as dt
import hashlib
import html
import io
import json
import re
import subprocess
import tempfile
import urllib.parse
from collections import defaultdict
from pathlib import Path

import pdfplumber

from athlete_identity import normalize_federation

ROOT = Path(__file__).resolve().parent.parent
TODAY = dt.date.today()
DIRECTORY = 'https://www.kaf.or.kr/branches'
ROUNDS = {'32강': '32강', '16강': '16강', '8강': '8강', '4강': '4강', '3.4': '3위결정', '1.2': '결승'}
REGION = {'gyeongbuk': '경북', 'gyeongnam': '경남', 'gyeonggi':'경기','incheon':'인천'}
REGIONS={'서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'}


def read(name, default):
    path = ROOT / 'data' / name
    return json.loads(path.read_text()) if path.exists() else default


def write(name, data):
    target = ROOT / 'data' / name
    temp = target.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    temp.replace(target)


def clean(value):
    return ' '.join(html.unescape(str(value or '')).replace('\x00', '').split())


def strip_markup(value):
    return clean(re.sub(r'<[^>]+>', ' ', value))


def norm(value):
    return re.sub(r'\W', '', clean(value)).casefold()


class Session:
    def __init__(self, directory):
        self.cookies = str(Path(directory) / 'cookies.txt')

    def get(self, url, referer=None):
        command = ['curl', '-fsSL', '--max-time', '30', '--connect-timeout', '10', '--retry', '1',
                   '--user-agent', 'DELTA LOG competition result reader/1.0', '-c', self.cookies, '-b', self.cookies]
        if referer:
            command.extend(['--referer', referer])
        return subprocess.check_output([*command, url], stderr=subprocess.PIPE, timeout=70)

    def page(self, url):
        return self.get(url).decode('utf-8', errors='replace')


def anchors(page, url):
    for m in re.finditer(r'<a\b([^>]*)>([\s\S]*?)</a>', page, re.I):
        href = re.search(r'\bhref=["\']([^"\']+)["\']', m[1], re.I)
        if href:
            yield urllib.parse.urljoin(url, html.unescape(href[1])), strip_markup(m[2]), m[1], m[2]


def post_identity(url):
    p=urllib.parse.urlparse(url);query=urllib.parse.parse_qs(p.query)
    return (p.hostname, query.get('idx',query.get('wr_id',[p.path.rstrip('/').split('/')[-1]]))[0])

def is_post(url):
    parsed = urllib.parse.urlparse(url)
    query = urllib.parse.parse_qs(parsed.query)
    return bool('wr_id' in query or query.get('bmode') == ['view'] or
                re.search(r'/(?:forum_\d+|data_\d+|news_\d+|member_\d+)/(?:read/|view/)?\d+/?$', parsed.path))


def kind(title):
    if re.search(r'아이스|드라이툴링|시등영상|출전순서만|참가현황|강습|등산대회|트레일', title) or ('스피드' not in title and re.search(r'파라시리즈|\(리드\)$|\(볼더\)$',title)):
        return None
    if not re.search(r'클라이밍|스피드|도민체전|도민체육대회|시민체전|전국체육대회|전국체전', title):
        return None
    if re.search(r'볼더(?:링)?(?:부문|대표|대회)|리드(?:부문|대표)', title) and not re.search(r'스피드|속도', title):
        return None
    if re.search(r'종합성적|경기결과|대회결과|성적표|성적|순위표|결과', title):
        return 'result'
    if re.search(r'개최|요강|일정표|참가신청|선수선발전|대표선발전', title):
        return 'notice'
    return None


def discover(source):
    if not source['boards']:
        return source['id'], {'status': 'directory_only', 'directory': DIRECTORY, 'posts': []}
    posts = {}
    errors = []
    with tempfile.TemporaryDirectory() as tmp:
        session = Session(tmp)
        for board in source['boards']:
            try:
                page = session.page(board)
                host = urllib.parse.urlparse(board).hostname
                valid_hosts = {host, host.removeprefix('www.'), 'www.' + host.removeprefix('www.')}
                for url, title, _, _ in anchors(page, board):
                    if urllib.parse.urlparse(url).hostname not in valid_hosts or not is_post(url):
                        continue
                    tag = kind(title)
                    if tag:
                        posts[url] = {'url': url, 'title': title, 'kind': tag}
            except (OSError, ValueError, subprocess.SubprocessError) as exc:
                errors.append(f'{board}: {type(exc).__name__}')
    return source['id'], {'status': 'partial' if errors and posts else 'error' if errors else 'ok',
                          'posts': sorted(posts.values(), key=lambda x: x['url']), 'errors': errors}


def post_body(page):
    match = re.search(r'<div\b[^>]*class=["\']view-content["\'][^>]*>([\s\S]*?)</div>', page)
    return strip_markup(match[1]) if match else ''


def post_date(page):
    match = re.search(r'<time\b[^>]*datetime=["\'](\d{4}-\d{2}-\d{2})', page)
    return match[1] if match else None


def attachment_links(page, source):
    for url, label, attrs, content in anchors(page, source):
        if urllib.parse.urlparse(url).hostname not in (urllib.parse.urlparse(source).hostname,'kalpine-homepage-attachments.s3.ap-northeast-2.amazonaws.com'):
            continue
        if 'view_file_download' not in attrs and 'post_file_download' not in url and 'download.php' not in url and not url.lower().endswith('.pdf'):
            continue
        name = re.search(r'([^\n<>]+?\.(?:pdf|hwp|hwpx|xlsx))', strip_markup(content), re.I)
        if name:
            yield url, clean(name[1])


def time_value(value):
    value = clean(value)
    if value in ('', '-', '—'):
        return None
    if re.fullmatch(r'\d+(?:\.\d{1,3})?', value) and float(value) > 0:
        return float(value)
    if value in {'F', 'FS', 'DNS', 'IRM', 'DNF', 'DSQ', '부전승', '경고', '실격', '기권'}:
        return value
    raise ValueError(f'Unsupported result cell: {value!r}')


def rank_value(value):
    text = clean(value)
    if text in ('', '-', '—'):
        return None
    if text.isdigit() and int(text) > 0:
        return int(text)
    raise ValueError(f'Invalid rank: {text!r}')


def athlete_id(event, gender, name, club, region, bib, base):
    province = region if region in REGIONS else REGION.get(event['federation'])
    if club and province:
        matching = {r['athlete'] for r in base['results'] if norm(r['name']) == norm(name) and
                    r['gender'] == gender and norm(r['team']) == norm(club) and r.get('region') == province}
        if len(matching) == 1:
            return next(iter(matching))
    # Affiliations are not proof of identity; use a stable event-local identity if an affiliation is absent.
    identifier = '|'.join((event['federation'], gender, norm(name), norm(club), norm(region)))
    if not club or not region:
        identifier += '|' + event['id'] + '|' + bib
    return 'kaf-athlete-' + hashlib.sha256(identifier.encode()).hexdigest()[:18]


def parse_speed_pdf(blob, event, base):
    if not blob.startswith(b'%PDF'):
        raise ValueError('Attachment is not PDF')
    results = []
    with pdfplumber.open(io.BytesIO(blob)) as document:
        for page in document.pages:
            for table in page.extract_tables():
                if not table or not table[0] or not re.search(r'스피드|SPEED', clean(table[0][0]), re.I):
                    continue
                label = clean(table[0][0])
                gender = '남자' if '남자' in label else '여자' if '여자' in label else None
                group = next((value for term, value in [('초등부 고학년', '초등고'), ('초등부 저학년', '초등저'), ('일반', '일반'), ('고등', '고등'), ('중학', '중등'),
                    ('중등', '중등'), ('학생부', '학생'), ('초등부', '초등')] if term in label), None)
                if not gender or not group or len(table) < 5:
                    raise ValueError(f'Unrecognized speed division {label}')
                header = [clean(x) for x in table[1]]
                if (header[1:5] != ['이름', '시도', '소속', '배번'] or
                    [clean(x) for x in table[2][5:9]][:2] != ['레인A', '레인B']):
                    raise ValueError('Unsupported speed qualification columns')
                round_indices = {}
                for index in range(9, len(header)):
                    for header_row in table[1:4]:
                        term = clean(header_row[index])
                        if term in ROUNDS:
                            round_indices[ROUNDS[term]] = index
                trailing = len(header)-1 if header[-1] in ('최고기록','비고') else None
                for row in table[4:]:
                    if len(row) < 9 or not clean(row[4]).isdigit():
                        continue
                    name, region, club, bib = map(clean, row[1:5])
                    if not name:
                        raise ValueError('Missing athlete name')
                    times = {rnd: time_value(row[index]) for rnd,index in round_indices.items() if clean(row[index]) not in ('','-','—')}
                    q1, q2, qualification = [time_value(x) for x in row[5:8]]
                    final_times = [v for v in times.values() if isinstance(v, float)]
                    reported = None
                    remark = ''
                    if trailing is not None:
                        raw = clean(row[trailing])
                        if re.fullmatch(r'\d+(?:\.\d{1,3})?', raw):
                            reported = time_value(raw)
                        elif raw and raw not in ('-', '—'):
                            remark = raw
                    results.append(dict(event=event['id'], athlete=athlete_id(event,gender,name,club,region,bib,base),
                        name=name,gender=gender,group=group,team=club or region,region=region,bib=bib,
                        overallRank=rank_value(row[0]),qualificationRank=rank_value(row[8]),q1=q1,q2=q2,
                        qualificationResult=qualification,time=min(final_times,default=None),roundRecords=times,
                        publishedBest=reported,remark=remark))
    if not results:
        raise ValueError('No supported speed result pages')
    keys = {(r['gender'], r['group'], r['bib']) for r in results}
    if len(keys) != len(results) or not any(r['overallRank']==1 for r in results):
        raise ValueError('Duplicate or incomplete speed results')
    ids = {(r['athlete'],r['gender'],r['group']) for r in results}
    if len(ids) != len(results):
        raise ValueError('Ambiguous same-name athlete within division')
    return results


def event_record(meta, federation):
    keys = ['id','title','date','endDate','place','notice','source','note']
    scope=meta.get('scope',federation['scope'])
    return {**{k:meta[k] for k in keys if k in meta}, 'type':{'regional':'지역대회','national':'전국대회','international':'국제대회'}[scope],
            'scope':scope,'sourceName':federation['name'],'status':'published','resultFormat':{'four-attempts':'attempts','asian-games':'summary','podium-2025':'podium','podium-2026':'podium'}.get(meta.get('format'),'round-times')}


def schedule_record(event):
    return dict(id=event['id'],title=event['title'],start=event['date'],end=event['endDate'],place=event['place'],
                discipline='speed',status='scheduled',source=event['sourceName'],url=event.get('notice') or event['source'],
                scope=event['scope'],resultUrl=event.get('source',''))


def international_value(value):
    return time_value({'FALL':'F','FALSE START':'FS','WILDCARD':'부전승','DID NOT START':'DNS','NOT STARTED':'DNS','DID NOT FINISH':'DNF','DISQUALIFIED':'DSQ'}.get(clean(value),clean(value)))


def international_athlete(name, country, gender):
    key='|'.join((norm(name),country,gender))
    return 'wc-athlete-'+hashlib.sha256(key.encode()).hexdigest()[:18]


def parse_world_pdf(blob, event, base):
    results=[]
    with pdfplumber.open(io.BytesIO(blob)) as document:
        first=document.pages[0].extract_text() or ''
        gender='여자' if re.search(r'Women Speed Official General Result',first) else '남자' if re.search(r'Men Speed Official General Result',first) else None
        group=next((g for g in ('U17','U19') if re.search(r'\b'+g+r'\b',first)),'일반')
        if not gender:raise ValueError('Not an individual World Climbing speed result')
        for page in document.pages:
            table=page.extract_table()
            if not table:raise ValueError('World Climbing result table missing')
            header=clean(table[0][0])
            if 'Name CC Bib' not in header or 'Qualification' not in header:raise ValueError('Unsupported World Climbing columns')
            columns=['결승']
            if 'Small Final' in header or (' Small ' in ' '+header+' ' and header.endswith('Final')):columns.append('3위결정')
            columns += [label for term,label in [('1/2','4강'),('1/4','8강'),('1/8','16강'),('1/16','32강')] if term in header]
            for row in table[1:]:
                if len(row)!=len(columns)+5 or not row[1] or not clean(row[3]).isdigit():continue
                rank=rank_value(row[0]);name,country,bib=map(clean,row[1:4])
                if not re.fullmatch('[A-Z]{3}',country):raise ValueError('Invalid federation code')
                rounds={label:international_value(value) for label,value in zip(columns,row[4:-1]) if clean(value)}
                raw=clean(row[-1]);m=re.fullmatch(r'(.*?)\s*\((.*?)\)',raw)
                if m:
                    qual=international_value(m[1])
                    attempts=[international_value(value) for value in m[2].split(';') if clean(value)]
                else:
                    qual=international_value(raw);attempts=[]
                final=[v for v in rounds.values() if isinstance(v,float)]
                results.append(dict(event=event['id'],athlete=international_athlete(name,country,gender),name=name,gender=gender,group=group,team=country,region=country,bib=bib,
                    overallRank=rank,qualificationRank=None,q1=attempts[0] if attempts else None,q2=attempts[1] if len(attempts)>1 else None,
                    qualificationAttempts=attempts,qualificationResult=qual,time=min(final,default=None),roundRecords=rounds,publishedBest=None))
    if not results or len({(r['gender'],r['group'],r['bib']) for r in results})!=len(results):
        raise ValueError('Incomplete or duplicate World Climbing rows')
    return results


def parse_asian_games(blob,event,base):
    results=[]
    with pdfplumber.open(io.BytesIO(blob)) as document:
        text='\n'.join(page.extract_text() or '' for page in document.pages)
    gender='여자' if "Women's Speed 4" in text else '남자' if "Men's Speed 4" in text else None
    if not gender or 'Fastest Time' not in text:raise ValueError('Unsupported Asian Games speed summary')
    stage=None
    for row in text.splitlines():
        if row in ('Final','Semifinal','Quarterfinal','Qualification'):
            stage=row
            continue
        m=re.fullmatch(r'(\d+) (\d+) (.+?) ([A-Z]{3}) ((?:\d+\.\d+|FS|F|DNS)(?: (?:\d+\.\d+|FS|F|DNS))?)',row)
        if not m or not stage:continue
        rank,bib,name,country,values=m.groups()
        vals=[international_value(v) for v in values.split()]
        fastest=vals[-1]
        rounds={}
        if stage=='Final' and len(vals)==2:
            rounds['결승' if int(rank)<=2 else '3위결정']=vals[0]
        results.append(dict(event=event['id'],athlete=international_athlete(name,country,gender),name=name,gender=gender,group='일반',team=country,region=country,bib=bib,
            overallRank=int(rank),qualificationRank=None,q1=None,q2=None,time=fastest,roundRecords=rounds,publishedBest=fastest,stage=stage))
    if not results:raise ValueError('No Asian Games rows')
    return results


def parse_four_attempts(blob,event,base):
    results=[]
    with pdfplumber.open(io.BytesIO(blob)) as document:
        for page in document.pages:
            table=page.extract_table()
            if not table or '스피드' not in clean(table[1][0]):continue
            gender='남자' if '남자' in clean(table[1][0]) else '여자' if '여자' in clean(table[1][0]) else None
            if not gender or [clean(x) for x in table[2]][:8]!=['순위','이름','소속','배번','1차','2차','3차','4차']:
                raise ValueError('Unsupported four-attempt table')
            for row in table[3:]:
                if not clean(row[3]).isdigit():continue
                rank,name,club,bib=map(clean,row[:4])
                attempts=[time_value(x) for x in row[4:8]]
                results.append(dict(event=event['id'],athlete=athlete_id(event,gender,name,club,'인천',bib,base),
                    name=name,gender=gender,group='일반',team=club,region='인천',bib=bib,overallRank=rank_value(rank),
                    qualificationRank=None,q1=attempts[0],q2=attempts[1],qualificationAttempts=attempts,
                    qualificationResult=time_value(row[8]),time=None,roundRecords={},publishedAverage=time_value(row[8])))
    if not results:raise ValueError('No four-attempt results')
    return results


def parse_podium(blob,event,base):
    body=post_body(blob.decode('utf-8',errors='replace'))
    rows=[]
    if event['format']=='podium-2025':
        for match in re.finditer(r'([12])부\(속도부문\)\s*(.*?)(?=[12]부\(|$)',body):
            division,section=match.groups()
            for m in re.finditer(r'(남자부|여자부|여지부)\s*:\s*(.*?)(?=남자부|여자부|여지부|$)',section):
                sex,values=m.groups();gender='남자' if sex=='남자부' else '여자'
                for rank,entry in enumerate(values.split(','),1):
                    pair=re.fullmatch(r'([^/]+?)/([^/]+)',clean(entry))
                    if pair:rows.append((division,gender,rank,clean(pair[1]),clean(pair[2])))
    else:
        for m in re.finditer(r'(남자부|여자부)\s*/\s*속도\s*/\s*([12])부\s*:\s*(.*?)(?=남자부|여자부|---|$)',body):
            sex,division,values=m.groups();gender='남자' if sex=='남자부' else '여자'
            for rank,region,name in re.findall(r'(\d+)위\s+([^\s,]+)\s+([^\s,]+)',values):
                rows.append((division,gender,int(rank),name,region.removesuffix('시').removesuffix('군')))
    if not rows:raise ValueError('No speed podium entries')
    return [dict(event=event['id'],athlete=athlete_id(event,gender,name,'',region,'',base),name=name,
        gender=gender,group=division+'부',team=region,region=region,bib='',overallRank=rank,qualificationRank=None,
        q1=None,q2=None,time=None,roundRecords={}) for division,gender,rank,name,region in rows]


def download_result(meta):
    with tempfile.TemporaryDirectory() as tmp:
        session=Session(tmp);page=session.page(meta['source'])
        if str(meta.get('format','')).startswith('podium-'):return [page.encode('utf-8')]
        files=[(url,name) for url,name in attachment_links(page,meta['source']) if name.casefold().endswith('.pdf')]
        requested=meta.get('attachments') or [meta['attachment']]
        blobs=[]
        for name in requested:
            selected=[(url,label) for url,label in files if norm(label)==norm(name)]
            if len(selected)!=1:raise ValueError('Verified results attachment missing or ambiguous')
            blobs.append(session.get(selected[0][0],meta['source']))
        return blobs


def parse_event(blobs,meta,base):
    parser={'world':parse_world_pdf,'asian-games':parse_asian_games,'four-attempts':parse_four_attempts,'podium-2025':parse_podium,'podium-2026':parse_podium}.get(meta.get('format'),parse_speed_pdf)
    result=[r for blob in blobs for r in parser(blob,meta,base)]
    if len({(r['gender'],r['group'],r['bib'] or r['athlete']) for r in result})!=len(result):
        raise ValueError('Duplicate division athlete between attachments')
    return result


def event_year_date(body):
    # Prefer named event date/period, and never use an application deadline as competition date.
    match = re.search(r'(?:일\s*시|일\s*자|기\s*간|대회\s*일\s*자|경기\s*일\s*자|경기\s*시간)\s*[:：]?\s*(20\d{2})\s*년?\s*[./-]?\s*(\d{1,2})\s*월?\s*[./-]?\s*(\d{1,2})\s*(?:일|[.])?', body)
    if not match:
        return None
    try:
        return dt.date(*map(int,match.groups())).isoformat()
    except ValueError:
        return None


def event_place(body):
    match = re.search(r'(?:장\s*소|경기\s*장)\s*[:：]\s*(.{2,90}?)(?=\s*(?:\d{1,2}\s*\.\s*(?:주\s*최|주\s*관|참가|대회|경기)|주\s*최\s*[:：]|주\s*관\s*[:：]|$))', body)
    return clean(match[1]) if match else ''


def series_key(title):
    t = norm(title)
    if '도민체전' in t or '도민체육대회' in t:
        return 'provincial'
    if '체육회장배' in t:
        return 'sports-council'
    if '회장배' in t:
        return 'presidents'
    if '선수권대회' in t:
        return 'championship'
    if '대표선발전' in t:
        return 'representative-trials'
    return None


def guide_text(blob):
    if blob.startswith(b'%PDF'):
        with pdfplumber.open(io.BytesIO(blob)) as doc:
            return ' '.join((page.extract_text() or '') for page in doc.pages[:5])
    import olefile
    import zlib
    if not olefile.isOleFile(io.BytesIO(blob)):
        return ''
    with olefile.OleFileIO(io.BytesIO(blob)) as container:
        header=container.openstream('FileHeader').read()
        if not header.startswith(b'HWP Document File'):return ''
        compressed=bool(int.from_bytes(header[36:40],'little')&1)
        texts=[]
        for stream in container.listdir():
            if len(stream)!=2 or stream[0]!='BodyText' or not stream[1].startswith('Section'):continue
            raw=container.openstream(stream).read()
            if compressed:raw=zlib.decompress(raw,-15)
            offset=0
            while offset+4<=len(raw):
                record=int.from_bytes(raw[offset:offset+4],'little');offset+=4
                size=(record>>20)&0xfff
                if size==0xfff:
                    size=int.from_bytes(raw[offset:offset+4],'little');offset+=4
                if offset+size>len(raw):break
                if record&0x3ff==67:
                    text=raw[offset:offset+size].decode('utf-16le','ignore')
                    texts.append(re.sub(r'[\x00-\x1f]',' ',text))
                offset+=size
        return clean(' '.join(texts))


def get_notice_text(session,post,page):
    body=post_body(page)
    if '스피드' in body or '속도' in body:return body
    for url,name in attachment_links(page,post['url']):
        if re.search(r'요강|개최안내',name) and not re.search(r'신청서|서약서|확인서',name):
            try:return body+' '+guide_text(session.get(url,post['url']))
            except Exception:continue
    return body


def current_metadata(posts_by_source, confirmed):
    """Find same-year announcements whose published date and venue are explicit."""
    notices = {}
    for key, state in posts_by_source.items():
        for post in state['posts']:
            if post['kind'] != 'notice' or post['url'] in confirmed:
                continue
            with tempfile.TemporaryDirectory() as tmp:
                try:
                    session=Session(tmp);page=session.page(post['url'])
                    body=get_notice_text(session,post,page)
                    date = event_year_date(body)
                    place = event_place(body)
                    key_type = series_key(post['title'])
                    if not date or not place or not key_type or int(date[:4]) < 2026:
                        continue
                    identifier = (key,key_type,date[:4])
                    if re.search(r'스피드|속도',body) or re.search(r'스피드',post['title']):
                        notices.setdefault(identifier,[]).append({**post,'date':date,'place':place})
                except Exception:
                    continue
    return notices


def auto_world_post(post,source,base,existing):
    with tempfile.TemporaryDirectory() as tmp:
        session=Session(tmp);page=session.page(post['url'])
        files=[(url,name) for url,name in attachment_links(page,post['url']) if name.lower().endswith('.pdf') and '스피드' in name and '릴레이' not in name]
        if not files:return None
        blobs=[session.get(url,post['url']) for url,_ in files]
    with pdfplumber.open(io.BytesIO(blobs[0])) as doc:
        first=(doc.pages[0].extract_text() or '').splitlines()
    if len(first)<3 or not first[0].startswith('World Climbing') or 'Speed Official General Result' not in first[2]:
        return None
    title=clean(first[0]);dates=re.fullmatch(r'(\d{1,2} [A-Za-z]+ 20\d{2}) - (\d{1,2} [A-Za-z]+ 20\d{2})',clean(first[1]))
    if not dates:return None
    start,end=[dt.datetime.strptime(d,'%d %B %Y').date().isoformat() for d in dates.groups()]
    prior=next((e for e in existing.values() if norm(e['title'])==norm(title) and e['date']==start),None)
    calendar=read('competitions.json',{'events':[]})['events']
    scheduled=next((e for e in calendar if norm(e['title'])==norm(title) and e['start']==start),None)
    identifier=prior['id'] if prior else 'kaf-world-'+hashlib.sha256((title+'|'+start).encode()).hexdigest()[:16]
    meta=dict(id=identifier,federation=source['id'],scope='international',title=title,date=start,endDate=end,
              place=scheduled.get('place','') if scheduled else prior.get('place','') if prior else '',source=post['url'],format='world')
    data=parse_event(blobs,meta,base)
    return event_record(meta,source),data


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--fixtures', type=Path, help='locally collected PDF files for the four confirmed events')
    parser.add_argument('--skip-discovery',action='store_true')
    args=parser.parse_args()
    sources=read('federation-sources.json',[])
    source_map={s['id']:s for s in sources}
    confirmed=read('federation-confirmed-events.json',[])
    base=read('hub-results.json',{'events':[],'results':[],'matches':[]})
    previous=read('federation-results.json',{'events':[],'results':[],'matches':[],'schedule':[]})
    events={e['id']:e for e in previous['events']}
    results=defaultdict(list)
    for r in previous['results']:results[r['event']].append(r)
    schedule={e['id']:e for e in previous.get('schedule',[])}
    report=read('federation-discovery.json',{'sources':{},'review':[]})
    reviewed={}
    if not args.skip_discovery:
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
            for key,state in pool.map(discover,sources):
                older=report['sources'].get(key,{}).get('posts',[])
                merged={p['url']:p for p in older if kind(p['title'])}
                merged.update({p['url']:p for p in state['posts']})
                state['posts']=list(merged.values())
                report['sources'][key]=state
    # The known posts are refreshed on every run; a failed parse never erases prior results.
    fixture_names={'gb-kaf-2026-championship':['results-championship.pdf'],'gb-kaf-2026-provincial':['results-provincial.pdf'],
                   'gn-kaf-2026-presidents':['gn-presidents-results.pdf'],'gn-kaf-2026-provincial':['gn-provincial-results.pdf'],
                   'gg-kaf-2026-sports-council':['gg-results.pdf'],'ic-kaf-2026-national-trials':['ic-results.pdf'],
                   'central-2026-guiyang':['central-175672703-스피드남.pdf','central-175672703-스피드여.pdf'],
                   'central-2026-guiyang-youth':['central-175672705-U17_스피드_남.pdf','central-175672705-U17_스피드_여.pdf','central-175672705-U19_스피드_남.pdf','central-175672705-U19_스피드_여.pdf'],
                   'central-2026-asian-games-speed':['central-175672701-남자_스피드.pdf','central-175672701-여자_스피드.pdf'],
                   'gw-kaf-2025-provincial':['gw-1145.html'],'gw-kaf-2026-provincial':['gw-1149.html']}
    for meta in confirmed:
        event=event_record(meta,source_map[meta['federation']])
        schedule[event['id']]=schedule_record(event)
        try:
            blobs=[(args.fixtures/name).read_bytes() for name in fixture_names[meta['id']]] if args.fixtures else download_result(meta)
            data=parse_event(blobs,meta,base)
            events[event['id']]=event
            results[event['id']]=data
            print(event['title'],len(data),'results')
        except Exception as exc:
            reviewed[meta['source']]={'url':meta['source'],'title':meta['title'],'reason':str(exc)[:200]}
    # Future announcements with explicit speed, date and venue automatically enter the calendar.
    known_urls={m[k] for m in confirmed for k in ('notice','source') if k in m}
    notices=current_metadata(report['sources'],known_urls) if not args.skip_discovery else {}
    for (federation,series,year),items in notices.items():
        if len(items)!=1 or federation=='central':
            continue
        item=items[0]
        identifier=f'kaf-{federation}-{series}-{year}'
        if identifier in schedule:
            continue
        title=re.sub(r'\s*(개최\s*안내|대회\s*요강|참가\s*신청\s*안내|일정표.*)$','',item['title']).strip()
        record=dict(id=identifier,title=title,start=item['date'],end=item['date'],place=item['place'],discipline='speed',
                    status='scheduled',source=source_map[federation]['name'],url=item['url'],scope='regional')
        if title and not any(x['start']==record['start'] and norm(x['title'])==norm(record['title']) for x in schedule.values()):
            schedule[identifier]=record
    # A newly published result is imported only when its same-year source series identifies a unique verified notice.
    for key,state in report['sources'].items():
        for post in state['posts']:
            if post_identity(post['url']) in {post_identity(url) for url in known_urls} or post['kind']!='result':
                continue
            if ('제107회' in post['title'] and '전국체육대회' in post['title']) or ('제4회 전남광주' in post['title'] and '학생' in post['title']) or ('BIG5' in post['title'] and '부산' in post['title']):
                reviewed[post['url']]={'url':post['url'],'title':post['title'],'reason':'기존 CLIVO 대회 등록됨 · 공식 원본 추가 검토'}
                continue
            if key=='central' and '스피드' in post['title'] and not args.skip_discovery:
                try:
                    imported=auto_world_post(post,source_map[key],base,events)
                    if imported:
                        event,data=imported;events[event['id']]=event;results[event['id']]=data;schedule[event['id']]=schedule_record(event);continue
                except Exception as exc:
                    reviewed[post['url']]={'url':post['url'],'title':post['title'],'reason':str(exc)[:200]};continue
            series=series_key(post['title'])
            year_match=re.search(r'20\d{2}',post['title'])
            year=year_match[0] if year_match else None
            if not year:
                for identifier in notices:
                    if identifier[:2]==(key,series):
                        if year: year=None;break
                        year=identifier[2]
            candidates=notices.get((key,series,year),[])
            if len(candidates)!=1 or key=='central' or ('도민' in post['title'] and '선수권' in post['title']):
                reviewed[post['url']]={'url':post['url'],'title':post['title'],'reason':'대회요강 연결 또는 성적표 형식 확인 필요'}
                continue
            notice=candidates[0]
            identifier=f'kaf-{key}-{series}-{year}'
            if identifier not in schedule:
                continue
            try:
                with tempfile.TemporaryDirectory() as tmp:
                    session=Session(tmp);page=session.page(post['url'])
                    pages=[(url,name) for url,name in attachment_links(page,post['url']) if name.casefold().endswith('.pdf') and '리드' not in name and '볼더' not in name]
                    if len(pages)!=1:raise ValueError('성적 첨부 선택 확인 필요')
                    url,name=pages[0]
                    meta=dict(id=identifier,federation=key,title=schedule[identifier]['title'],date=notice['date'],endDate=notice['date'],place=notice['place'],notice=notice['url'],source=post['url'])
                    candidate=parse_speed_pdf(session.get(url,post['url']),meta,base)
                    e=event_record(meta,source_map[key]);events[identifier]=e;results[identifier]=candidate;schedule[identifier]=schedule_record(e)
            except Exception as exc:
                reviewed[post['url']]={'url':post['url'],'title':post['title'],'reason':str(exc)[:200]}
    # Files are changed atomically; keep unrecognized documents in a review list, never infer match pairs.
    report['review']=sorted(reviewed.values(),key=lambda r:r['url'])
    data={'events':sorted(events.values(),key=lambda e:(e['date'],e['id']),reverse=True),
          'results':[r for e in sorted(results) for r in results[e]],'matches':[],
          'schedule':sorted(schedule.values(),key=lambda e:(e['start'],e['id'])),
          'athleteAliases':previous.get('athleteAliases',{})}
    data=normalize_federation(base,data)
    if any(data.get(key)!=previous.get(key) for key in ('events','results','matches','schedule','athleteAliases','identityReview')):
        data['updatedAt']=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    else:
        data['updatedAt']=previous.get('updatedAt',dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'))
    write('federation-results.json',data)
    write('federation-discovery.json',report)
    print('Federation data:',len(data['events']),'events,',len(data['results']),'results,',len(report['review']),'review posts')


if __name__=='__main__':
    main()
