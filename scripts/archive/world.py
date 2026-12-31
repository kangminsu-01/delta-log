from fetch import *
host='https://www.worldclimbing.com'
keys='1166 1183 1200 1185 1186 1192 1194 1208 1209 1210 1214 1215 1217 1218 1220 1221 1231 1252'.split()
multi([('wc'+str(y),host+'/api/dapi/events/all?'+u.urlencode({'localStartDate':f'$range({y}-01-01,{y}-12-31)','limit':100})) for y in (2020,2021)])
events={e['fields']['verticalLifeEventId']:e for y in (2020,2021) for e in json.loads(read('wc'+str(y)))['items']}
def url(k):
 p=u.urlparse(events[k]['url']).path
 assert p.startswith('/events/')
 return host+p.rstrip('/')+'/results/index'
def cats():
 for k in keys:
  s=read('res'+k).replace(chr(92),'');m=re.search('"navigationItems":(.*?),"defaultDisciplinePath"',s)
  assert m,k
  for n,c in json.loads(m[1]).items():
   if c['discipline']=='speed' and n.isdigit():yield (k,n),c['category']
def load(k,n):return json.loads(read('stand'+k+'_'+n).splitlines()[1][2:])['data']['ranking'] or []
multi([('res'+k,url(k)+'?discipline=speed&category=men') for k in keys])
multi([('bundle'+str(i),host+f) for i,f in enumerate(re.findall('src="(/_next/[^"]+js)"',read('res1192'))) if '/page-' in f or '857-' in f])
action=re.search(r'createServerReference\)\("([a-f0-9]+)"[^;]*"getEventDcatResult"',''.join(read(f) for f in glob.glob('bundle*')))[1]
multi([('stand'+k+'_'+n,url(k),'-H','Next-Action: '+action,'-H','Accept: text/x-component','-H','Content-Type: text/plain;charset=UTF-8','--data-raw',json.dumps([dict(event_id=int(k),id=n)])) for (k,n),g in cats()],5)
print(sum(len(load(*p)) for p,g in cats()))

d=dict(events=[],matches=[],results=[],missingEvents=[])
def val(x):
 if isinstance(x,str):x=x.split(" (")[0]
 try:return float(x) if float(x)>0 else None
 except:return {'FALL':'F','FALSE START':'FS','WILDCARD':'WILDCARD','DNS':'DNS','DSQ':'DSQ','-':None,None:None}[x]
def best(v):return min((t for t in v if type(t)==float),default=None)
labels={'1/8':'16강','1/4':'8강','1/2':'4강','Final':'결승','Small Final':'3위결정'}
for k in keys:
 f=events[k]['fields'];eid='world-'+k
 e=dict(id=eid,title=f['headline'],date=f['localStartDate'],endDate=f['localEndDate'],place=f['location'] or f['venue'],source='https://ifsc.results.info/event/'+k+'/',sourceName='World Climbing · Official Result Service',type='국제대회',scope='international',rankingType='archive',status='published',resultFormat='official-rounds',worldEventId=int(k))
 for p,c in cats():
  if p[0]!=k:continue
  gender='여자' if c.endswith(('female','women')) else '남자';group=re.sub(r' ?(female|male|women|men)$','',c).title() or '일반'
  for a in load(*p):
   aid=str(a['athlete_id']);name=(a['firstname']+' '+a['lastname']).strip();country=a['country']
   q=a['rounds'][0];assert q['round_name']=='Qualification'
   raw={x['route_name']:val(x['time_score']) for x in q['ascents']}
   assert set(raw)<=set('AB')
   qr=val(q['score']);q1,q2=raw.get('A'),raw.get('B')
   if qr in ['DNS','DSQ']:q1=qr;q2=None
   base=dict(event=eid,athlete='wc-athlete-'+aid,worldAthleteId=aid,name=name,gender=gender,group=group)
   rr={}
   for rd in a['rounds'][1:]:
    for x in rd.get('speed_elimination_stages',[]):
     stage=labels[x['name']];v=val(x['score']);heat=x['heat_id']
     if v!=None:rr[stage]=v
     if not heat:continue
     lanes=[t['route_name'] for t in x.get('ascents',[]) if t['route_name'] in ['A','B']]
     d['matches'].append(dict(**base,round=stage,match=f'{eid}-{gender}-{group}-{stage}-{heat}',lane=lanes[0] if len(lanes)==1 else None,time=v,place={1:1,0:2,None:None}[x['winner']],advanced=None))
   time=best([qr,*rr.values()])
   d['results'].append(dict(**base,englishName=name,country=country,team=country,teamRaw=country,region=country,bib=str(a.get('bib_number') or ''),overallRank=a['rank'],qualificationRank=q['rank'],q1=q1,q2=q2,qualificationAttempts=[x for x in (q1,q2) if x!=None],qualificationResult=qr if qr not in ['DNS','DSQ'] else None,time=time,roundRecords=rr,publishedBest=time,remark=qr if qr in ['DNS','DSQ'] else ''))
 if any(r['event']==eid for r in d['results']):d['events'].append(e)
 else:e['status']='unavailable';d['missingEvents'].append(e)
assert len(set((r['event'],r['athlete'],r['group']) for r in d['results']))==len(d['results'])==1174
assert len(d['matches'])==1236
for t,rows in d.items():
 for r in rows:print('HUB',t,json.dumps(r,ensure_ascii=False,separators=(',',':')))
