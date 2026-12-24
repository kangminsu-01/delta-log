#!/usr/bin/env python3
"""Refresh public speed-climbing schedules from the organizers' calendar endpoints."""
import argparse
import datetime as dt
import json
import os
import re
import sys
import urllib.parse
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / 'data/competitions.json'
MANUAL = ROOT / 'data/competition-overrides.json'
WORLD = 'https://www.worldclimbing.com'
KAF = 'https://www.kaf.or.kr'
TODAY = dt.date.today()


def read_json(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def get(url, data=None, referer=None):
    # curl uses the host's trusted CA store (including the GitHub runner's system roots).
    command = ['curl', '--fail', '--silent', '--show-error', '--location', '--retry', '2', '--max-time', '35',
               '--user-agent', 'DELTA LOG schedule reader/1.0', '--header', 'Accept: application/json,text/html']
    if referer:
        command.extend(['--referer', referer])
    if data:
        command.extend(['--data', urllib.parse.urlencode(data)])
    command.append(url)
    return subprocess.run(command, check=True, capture_output=True, text=True, timeout=115).stdout


def date(value):
    return dt.date.fromisoformat(value[:10]).isoformat()


def normalize_status(value):
    value = str(value or '').casefold()
    if 'cancel' in value or '취소' in value:
        return 'cancelled'
    if 'postpon' in value or '연기' in value:
        return 'postponed'
    return 'scheduled'


def official_event_url(value):
    if isinstance(value, str):
        parsed = urllib.parse.urlparse(value)
        if parsed.scheme == 'https' and parsed.hostname in ('www.worldclimbing.com', 'worldclimbing.com', 'www.ifsc-climbing.org', 'ifsc-climbing.org', 'www1.ifsc-climbing.org'):
            return value
    return WORLD + '/calendar'


def world_records(payload, year):
    items = payload['items']
    if not isinstance(items, list) or not items or len(items) >= 100:
        raise ValueError(f'World Climbing {year}: unexpected response size; retain earlier data')
    records = []
    for item in items:
        fields = item['fields']
        disciplines = [tag['slug'] for tag in item['tags'] if (tag.get('extraData') or {}).get('tagType') == 'discipline']
        if 'speed' not in disciplines:
            continue
        identifier = fields.get('verticalLifeEventId') or item['_entityId']
        start, end = date(fields['localStartDate']), date(fields['localEndDate'])
        if start[:4] != str(year) or start > end:
            raise ValueError(f'Invalid date from World Climbing: {identifier}')
        records.append({'id': 'world-' + str(identifier), 'title': fields['headline'], 'start': start, 'end': end,
                        'place': fields.get('location') or fields.get('venue') or '', 'discipline': 'speed',
                        'status': normalize_status(fields.get('eventStatus') or fields['headline']), 'source': 'World Climbing',
                        'url': official_event_url(item.get('url'))})
    if not records:
        raise ValueError(f'World Climbing {year}: no speed events')
    return records


def world(year):
    query = urllib.parse.urlencode({'localStartDate': f'$range({year}-01-01,{year}-12-31)', 'limit': 100})
    return world_records(json.loads(get(f'{WORLD}/api/dapi/events/all?{query}')), year)


def kaf_records(payload):
    if not isinstance(payload, list) or not payload:
        raise ValueError('KAF calendar empty or invalid')
    records = []
    for item in payload:
        title = str(item.get('title', '')).strip()
        # The domestic category is separate from foreign calendars. Only climbing competitions are relevant.
        if 'color-type12' not in item.get('className', ''):
            continue
        if not re.search(r'스피드|스포츠\s*클라이밍|스포츠클라임|클라이밍|클라임', title, re.I):
            continue
        if not re.search(r'대회|선수권|선발전|컵|시리즈|체육대회', title):
            continue
        if re.search(r'아이스|드라이툴링|AR클라이밍|온라인|합숙|교육|송년|포상|강습|볼더링\s*단독|리드\s*단독', title, re.I):
            continue
        start = date(item['start'])
        # The public FullCalendar endpoint uses exclusive ends.
        exclusive = dt.date.fromisoformat(date(item.get('end') or start))
        end = max(dt.date.fromisoformat(start), exclusive - dt.timedelta(days=1)).isoformat()
        records.append({'id': 'kaf-' + str(item['id']), 'title': title, 'start': start, 'end': end,
                        'place': '', 'discipline': 'speed' if '스피드' in title else 'unconfirmed',
                        'status': normalize_status(title), 'source': '대한산악연맹', 'url': KAF + '/schedule'})
    return records


def kaf():
    html = get(KAF + '/schedule')
    # Only the public calendar's board code is needed; extract it from the UI initialization.
    code = re.search(r'SITE_CALENDAR\.init\(\{[\s\S]{0,350}?"code":"([^"\s]+)"', html)
    if not code:
        raise ValueError('KAF calendar board code unavailable')
    payload = json.loads(get(KAF + '/ajax/calendar_data.cm', {'board_code': code.group(1),
                         'start': f'{TODAY.year}-01-01', 'end': f'{TODAY.year + 2}-01-01'}, KAF + '/schedule'))
    return kaf_records(payload)


def merge(old, fresh, source, year=None):
    incoming = {x['id']: x for x in fresh}
    for event in old:
        in_scope = event.get('source') == source and (year is None or event['start'][:4] == str(year))
        if not in_scope:
            incoming.setdefault(event['id'], event)
        elif event['id'] not in incoming:
            # A future disappearance is flagged as removed, not asserted to be an official cancellation.
            previous = dict(event)
            if previous['end'] >= TODAY.isoformat() and previous['status'] == 'scheduled':
                previous['status'] = 'removed'
            incoming[previous['id']] = previous
    return list(incoming.values())


def update_manual():
    operation = os.environ.get('MANUAL_OPERATION', '')
    if not operation or operation == 'refresh':
        return
    identifier = os.environ.get('MANUAL_ID', '').strip()
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,100}', identifier):
        raise ValueError('Enter a stable event ID (letters, numbers, underscore, hyphen).')
    data = read_json(MANUAL, {})
    old = data.get(identifier, {})
    if operation == 'cancel':
        existing = read_json(OUTPUT, {'events': []})['events']
        if identifier not in data and not any(event['id'] == identifier for event in existing):
            raise ValueError('Event ID not found. Use an ID from data/competitions.json.')
        old['status'] = 'cancelled'
    else:
        start, end = date(os.environ['MANUAL_START']), date(os.environ['MANUAL_END'] or os.environ['MANUAL_START'])
        title = os.environ['MANUAL_TITLE'].strip()
        if not title or start > end:
            raise ValueError('Title and valid dates are required')
        url = os.environ.get('MANUAL_URL', '').strip()
        if url and urllib.parse.urlparse(url).scheme != 'https':
            raise ValueError('Official source URL must use HTTPS')
        old = {'title': title, 'start': start, 'end': end, 'place': os.environ.get('MANUAL_PLACE', '').strip(),
               'discipline': 'speed', 'status': 'scheduled', 'source': '관리자 등록', 'url': url}
    data[identifier] = old
    MANUAL.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--fixtures', type=Path, help='use previously fetched organizer responses for offline validation')
    args = parser.parse_args()
    update_manual()
    previous = read_json(OUTPUT, {'events': [], 'sources': {}})
    records = previous.get('automatic', previous['events'])
    sources = dict(previous.get('sources', {}))
    success = 0
    for year in range(TODAY.year - 1, TODAY.year + 2):
        # Historical seasons are retained after a successful import; active seasons refresh daily.
        if year < TODAY.year and sources.get(f'world-{year}'):
            continue
        try:
            fresh = world_records(read_json(args.fixtures / f'delta-ifsc-api{year}.json', {}), year) if args.fixtures else world(year)
            records = merge(records, fresh, 'World Climbing', year)
            sources[f'world-{year}'] = TODAY.isoformat()
            print(f'World Climbing {year}: {len(fresh)} speed events')
            success += 1
        except Exception as exc:
            print(f'::warning::World Climbing {year}: {exc}', file=sys.stderr)
    try:
        fresh = kaf_records(read_json(args.fixtures / 'delta-kaf-events.json', [])) if args.fixtures else kaf()
        records = merge(records, fresh, '대한산악연맹')
        sources['kaf'] = TODAY.isoformat()
        print(f'KAF: {len(fresh)} relevant events')
        success += 1
    except Exception as exc:
        print(f'::warning::KAF: {exc}', file=sys.stderr)
    if not success and not records:
        raise RuntimeError('No source available and no prior schedule')
    federation = read_json(ROOT / 'data/federation-results.json', {'schedule': []})
    listed = federation.get('schedule', [])
    if isinstance(listed, list):
        existing = {event['id']: event for event in records}
        for event in listed:
            if all(k in event for k in ('id','title','start','end','source','discipline')) and event['discipline'] == 'speed' and event.get('scope')!='international':
                existing[event['id']] = event
        records = list(existing.values())
    records = sorted(records, key=lambda e: (e['start'], e['id']))
    all_events = {x['id']: x for x in records}
    for identifier, override in read_json(MANUAL, {}).items():
        event = {**all_events.get(identifier, {}), **override, 'id': identifier}
        if all(k in event for k in ('title', 'start', 'end', 'status')):
            all_events[identifier] = event
    # Collapse exact same title/date duplicates, with manually maintained records taking precedence.
    unique = {}
    for event in all_events.values():
        key = (re.sub(r'\W', '', event['title'].casefold()), event['start'], event['end'])
        if key not in unique or event.get('source') == '관리자 등록':
            unique[key] = event
    result = {'sources': sources, 'automatic': records, 'events': sorted(unique.values(), key=lambda e: (e['start'], e['id']))}
    output = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
    temp = OUTPUT.with_suffix('.tmp')
    temp.write_text(output)
    temp.replace(OUTPUT)
    if not success:
        print('All sources failed; prior schedule retained', file=sys.stderr)
        if os.environ.get('MANUAL_OPERATION', '') in ('', 'refresh'):
            raise RuntimeError('All competition schedule sources failed; prior data retained')


if __name__ == '__main__':
    main()
