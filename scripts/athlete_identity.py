"""Normalize known affiliation spellings without discarding source labels or results."""
import argparse
import copy
import json
import unicodedata
from collections import defaultdict
from pathlib import Path

# These aliases are explicit, region-specific names observed in the published results.
ALIASES = {
    ('서울', '서울 한광고등학교'): '한광고등학교',
    ('서울', '한광고'): '한광고등학교',
    ('서울', '서울수도전기공업고등학교'): '수도전기공업고등학교',
    ('서울', '강남언북중학교'): '언북중학교',
    ('부산', '부산금정고등학교'): '금정고등학교',
    ('경남', '창원 진해고등학교'): '진해고등학교',
    ('경남', '창원진해고등학교'): '진해고등학교',
    ('경남', '김해임호고등학교'): '임호고등학교',
    ('경남', '김해구산중학교'): '구산중학교',
    ('경북', '구미 현일고등학교'): '현일고등학교',
    ('경북', '구미현일고등학교'): '현일고등학교',
    ('경북', '스톤클라이밍짐'): '스톤클라이밍',
    ('광주', '광주금호중학교'): '금호중학교',
    ('광주', '광주평동중학교'): '평동중학교',
    ('광주', '바위클라이밍'): '바위클라이밍센터',
    ('전남', '신안임자중학교'): '임자중학교',
    ('전남', '여수여선중학교'): '여선중학교',
    ('충남', '천안클라이머스'): '천안클라이머스클럽',
    ('충남', '서산클라이밍'): '서산클라이밍짐',
    ('대구', '대구클라이밍스쿨 OB'): '대구클라이밍스쿨',
    ('경남', '퍼스트클라이밍짐'): '퍼스트클라이밍',
    ('전북', '전주 우석고등학교'): '우석고등학교',
    ('경산', '제일고등학교'): '경산제일고등학교',
    ('충북', '타기클라이밍'): '타기클라이밍센터',
    ('구미', '포시즌클라이밍'): '구미포시즌클라이밍센터',
    ('경기', '용인상현고등학교'): '상현고등학교',
    ('강원', '원주대성고등학교'): '대성고등학교',
    ('강원', '원주상지여자고등학교'): '상지여자고등학교',
    ('강원', '원주치악중학교'): '치악중학교',
    ('인천', '인천대인고등학교'): '대인고등학교',
    ('서울', '휘문고'): '휘문고등학교',
    ('경기', '남양주 평내중학교'): '평내중학교',
    ('광주', '금호중학교/황평주등반 교실'): '금호중학교',
    ('부산', '부산대천리중학교'): '대천리중학교',
    ('광주', '황평주등반교실 (운리 중)'): '운리중학교',
    ('경남', '석동중학교'): '창원석동중학교',
    ('인천', '문곡고'): '문곡고등학교',
    ('충남', '신평고등학고'): '신평고등학교',
    ('경북', '영남대'): '영남대학교',
    ('경기', '호원방송통신고등'): '호원고등학교부설방송통신고등학교',
    ('광주', '더 쉴'): '더쉴',
    ('경기', '애스트로맨'): '에스트로맨',  # 사용자 확인 소속명
}


# The owner explicitly confirmed these pairs are the same athletes.
CONFIRMED_IDS = (
    ('clivo-49-189-194', 'clivo-53-133'),  # 이정형
    ('clivo-49-189-207', 'clivo-53-111'),  # 전하람
    ('clivo-53-204', 'clivo-69-260-528'),  # 차유진
    ('clivo-47-175-717', 'clivo-71-289-107'),  # 김혜성: 경남 진해고등학교 / 광클라이밍 (사용자 판단)
    ('clivo-47-176-805', 'clivo-102-482-201'),  # 김나영: 대구 비슬고등학교 / 학교밖청소년
    ('clivo-100-433-161', 'clivo-53-130'),  # 김수완: 서산클라이밍짐
    ('clivo-100-433-158', 'clivo-71-289-191'),  # 배시우: 한광고등학교
    ('clivo-46-163-177', 'clivo-71-289-190'),  # 김혜성: 에스트로맨 / 소속 미기재
    ('clivo-53-125', 'kaf-athlete-36624842e80817ecc3'),  # 박석민: 에스트로맨 / 애스트로맨 (사용자 확인)
    ('clivo-47-175-721', 'clivo-102-481-109'),  # 이민준: 레드원클라이밍 / 학교밖청소년
    ('clivo-47-173-522', 'clivo-71-291-163'),  # 윤성훈: 대천리중학교 / 예천중학교
    ('clivo-47-174-620', 'clivo-71-316-241'),  # 이승현: 임자중학교 / 황평주등반교실
    ('clivo-47-174-601', 'clivo-71-316-238'),  # 박은송: 구미인덕중학교 / 학교밖청소년
    ('clivo-53-113', 'kaf-athlete-04f53449c367e64d57'),  # 최종빈: 더쉴 (광주, 제주 표기 오류 사용자 확인)
    ('clivo-53-109', 'kaf-athlete-3839ef01d4967823f7'),  # 김주한
    ('clivo-47-174-620', 'kaf-athlete-63a55052d9924c930d'),  # 이승현 (여자)
    ('clivo-53-216', 'kaf-athlete-c6885d4643834fcb96'),  # 양희수
    ('clivo-53-204', 'kaf-athlete-dac0292888a88b16a8'),  # 차유진
    ('clivo-53-105', 'kaf-athlete-140323e88851503d9f'),  # 이종훈
    ('clivo-53-208', 'kaf-athlete-c8f7b050a0c74fe1f0'),  # 이윤서
    ('clivo-49-189-194', 'kaf-athlete-991c9fbe3109bf7c55'),  # 이정형
    ('clivo-53-207', 'kaf-athlete-96786ef5dbcce56181'),  # 함주연
    ('clivo-71-291-166', 'kaf-athlete-d482cb41ff72142a55'),  # 이재효
    ('kaf-athlete-86e1825090e160aaa8', 'kaf-athlete-36ffdcbd4b246caaf9'),  # 안준서
    ('clivo-53-118', 'kaf-athlete-d283e65bdce0a714f1'),  # 정용준: 사용자 확인
    ('clivo-53-203', 'kaf-athlete-3429a5d7d9bde3d4e1'),  # 윤다솜: 사용자 확인
    ('clivo-71-316-236', 'clivo-102-480-405'),  # 김도연: 용두중/일신중 사용자 확인
    ('clivo-71-316-236', 'kaf-athlete-537a223771a3efbba2'),  # 김도연: 일신중 사용자 확인
    ('clivo-102-479-321', 'kaf-athlete-5778e9ac2d38c1c8e6'),  # 황예성
    ('clivo-102-479-321', 'kaf-athlete-d83aec474c7e17dbde'),  # 황예성
    ('clivo-69-259-217', 'kaf-athlete-b08b60d0c1e036392e'),  # 유지한
    ('clivo-69-259-217', 'kaf-athlete-ab7ef042f0cba9c24d'),  # 유지한
    ('clivo-71-289-106', 'kaf-athlete-8a576838bb94827de2'),  # 김현빈
    ('clivo-71-289-106', 'kaf-athlete-ea96ff7a6a0fcb3f29'),  # 김현빈
    ('clivo-71-291-180', 'kaf-athlete-00351ac2343ea95627'),  # 윤정철
    ('clivo-71-290-205', 'kaf-athlete-46d818ad7551051e39'),  # 김은미
    ('clivo-71-316-250', 'kaf-athlete-d9d81fb850a68f0f73'),  # 박아송
)


# Owner-confirmed affiliations for the current season. Original source labels remain in teamRaw.
CONFIRMED_SEASON_TEAMS = {
    ('2026', 'clivo-102-479-321'): '광주동명중학교',  # 황예성
    ('2026', 'clivo-69-259-217'): '호원고등학교부설방송통신고등학교',  # 유지한
    ('2026', 'clivo-71-289-106'): '더코아클라이밍',  # 김현빈
    ('2026', 'clivo-71-291-180'): '태장초등학교',  # 윤정철
    ('2026', 'clivo-71-290-205'): '광클라이밍',  # 김은미
    ('2026', 'clivo-71-316-250'): '금부초등학교',  # 박아송
    ('2026', 'clivo-71-316-236'): '일신중학교',  # 김도연: 사용자 확인
}


# These corrections apply only to the exact competition entry confirmed by the
# owner; a similarly spelled organization elsewhere may be a different school.
ENTRY_TEAM_CORRECTIONS = {
    ('clivo-100-speed', '김수완', '남자', '일반', '161'): '서산클라이밍짐',
    ('clivo-71-speed', '배시우', '남자', '일반', '191'): '한광고등학교',
    ('clivo-71-speed', '김혜성', '남자', '일반', '190'): '에스트로맨',
}

# Correct the region of the specific entry while retaining the published region.
ENTRY_REGION_CORRECTIONS = {
    ('gg-kaf-2026-sports-council', '최종빈', '남자', '일반', '279'): '광주',
}


# The owner reviewed these identities and wants them kept separate for now.
SEPARATE_ID_GROUPS = (
    ('clivo-71-316-236', 'clivo-102-480-403'),  # 김도연: 일신중/평동중 분리
)


# Provincial result sheets use city names while national sheets use provinces.
# Keep the published region on each row; compare only verified city/province pairs.
LOCAL_REGIONS = {
    'gn-kaf-': ('경남', {'거제', '김해', '사천', '진주', '창원', '통영'}),
    'gb-kaf-': ('경북', {'경산', '경주', '구미', '김천', '문경', '상주', '안동', '영천', '포항'}),
    'gw-kaf-': ('강원', {'강릉', '고성', '영월', '원주', '평창', '화천'}),
}


def comparison_region(row):
    region = row.get('region', '')
    for prefix, (province, cities) in LOCAL_REGIONS.items():
        if row['event'].startswith(prefix) and region in cities:
            return province
    return region


def normalize(text):
    return ''.join(unicodedata.normalize('NFKC', text).split()).casefold()


def has_affiliation(row):
    team = row.get('team', '')
    region = row.get('region', '')
    if not team:
        return False
    # International result sheets intentionally list the national team as affiliation.
    if row['event'].startswith('central-') and len(region) == 3 and region.isascii():
        return True
    return team not in (region, comparison_region(row))


def group_by(values, key):
    grouped = defaultdict(list)
    for value in values:
        grouped[key(value)].append(value)
    return grouped


def assign_aliases(data, pinned_ids=()):
    results = data['results']
    years = {event['id']: event['date'][:4] for event in data['events']}
    dates = {event['id']: event['date'] for event in data['events']}
    aliases = dict(data.get('athleteAliases', {}))
    normalized_before = {r['athlete'] for r in results}

    def resolve(athlete):
        seen = set()
        while athlete in aliases:
            if athlete in seen:
                raise ValueError('Cyclic athlete aliases')
            seen.add(athlete)
            athlete = aliases[athlete]
        return athlete

    def merge(ids):
        ids = {resolve(athlete) for athlete in ids}
        if len(ids) < 2:
            return
        # The published CLIVO registry contains identities already reviewed by its owner.
        # Official-source ingestion may link a new ID to one of these, but cannot join two.
        pinned = ids.intersection(resolve(athlete) for athlete in pinned_ids)
        if len(pinned) > 1:
            return
        if any(len(ids.intersection(resolve(athlete) for athlete in group)) > 1 for group in SEPARATE_ID_GROUPS):
            return
        selected = [r for r in results if resolve(r['athlete']) in ids]
        # Distinct entries at the same competition must remain separate.
        if any(len({resolve(r['athlete']) for r in event_rows}) > 1
               for event_rows in group_by(selected, lambda r: r['event']).values()):
            return
        # Keep the ID attached to the oldest result, unless an ID is already used by more records.
        canonical = next(iter(pinned)) if pinned else min(ids, key=lambda athlete: (
            -sum(resolve(r['athlete']) == athlete for r in selected),
            min(dates[r['event']] for r in selected if resolve(r['athlete']) == athlete),
            athlete,
        ))
        for athlete in ids - {canonical}:
            aliases[athlete] = canonical

    for r in results:
        raw = r.setdefault('teamRaw', r.get('team', ''))
        entry = (r['event'], r['name'], r['gender'], r['group'], r['bib'])
        if entry in ENTRY_REGION_CORRECTIONS:
            r.setdefault('regionRaw', r.get('region', ''))
            r['region'] = ENTRY_REGION_CORRECTIONS[entry]
        canonical_team = ALIASES.get((r.get('region', ''), raw), ALIASES.get((comparison_region(r), raw), raw))
        r['team'] = ENTRY_TEAM_CORRECTIONS.get(entry, canonical_team)

    # An exact canonical affiliation, name, gender and region links spelling variants.
    by_affiliation = group_by(
        (r for r in results if r['team'] and r.get('region') and r['team'] not in ('학교밖청소년', '무소속', r.get('region'))),
        lambda r: (normalize(r['name']), r['gender'], normalize(r['team']), comparison_region(r)),
    )
    for rows in by_affiliation.values():
        merge(r['athlete'] for r in rows)

    # Apply explicitly confirmed identities. Ignore IDs absent from this dataset.
    available = {resolve(r['athlete']) for r in results}
    for pair in CONFIRMED_IDS:
        merge(resolve(athlete) for athlete in pair if resolve(athlete) in available)

    by_name = group_by(results, lambda r: (normalize(r['name']), r['gender']))
    for rows in by_name.values():
        identities = group_by(rows, lambda r: resolve(r['athlete']))
        known = {athlete for athlete, records in identities.items() if any(has_affiliation(r) for r in records)}
        # Region-only entries from domestic results have no actual club or school.
        # Match an unlisted affiliation only to a unique compatible known identity.
        for athlete, records in identities.items():
            if athlete in known:
                continue
            candidates = []
            direct_matches = []
            for target in known:
                target_records = identities[target]
                conflict = False
                same_year_region = False
                for year, year_records in group_by(records, lambda r: years[r['event']]).items():
                    candidate_regions = {comparison_region(r) for r in year_records if comparison_region(r)}
                    known_regions = {comparison_region(r) for r in target_records if years[r['event']] == year and comparison_region(r)}
                    if candidate_regions and known_regions and candidate_regions.isdisjoint(known_regions):
                        conflict = True
                    if not candidate_regions.isdisjoint(known_regions):
                        same_year_region = True
                if not conflict:
                    candidates.append(target)
                    if same_year_region:
                        direct_matches.append(target)
            matches = direct_matches or candidates
            if len(matches) == 1:
                merge((athlete, matches[0]))
        if not known:
            # Two region-only entries with the same reported province may also be
            # linked, but different provinces or an event collision keep them separate.
            for region_rows in group_by((r for r in rows if comparison_region(r)), comparison_region).values():
                merge(r['athlete'] for r in region_rows)

    # The user authorized treating cross-year affiliation changes as transfers when
    # the identity is unambiguous in each year. Same-year conflicts require review.
    for rows in by_name.values():
        by_year = group_by(rows, lambda r: years[r['event']])
        if len(by_year) > 1 and all(len({resolve(r['athlete']) for r in year_rows}) == 1 for year_rows in by_year.values()):
            merge(r['athlete'] for r in rows)

    for r in results:
        r['athlete'] = resolve(r['athlete'])
        key = (years[r['event']], r['athlete'])
        if key in CONFIRMED_SEASON_TEAMS:
            r['team'] = CONFIRMED_SEASON_TEAMS[key]
    for match in data['matches']:
        match['athlete'] = resolve(match['athlete'])
    data['athleteAliases'] = {key: resolve(key) for key in aliases if key != resolve(key)}

    ambiguous = []
    for (name, gender), rows in by_name.items():
        for year, year_rows in group_by(rows, lambda r: years[r['event']]).items():
            ids = group_by(year_rows, lambda r: r['athlete'])
            if len(ids) < 2:
                continue
            regions = {athlete: {comparison_region(r) for r in records if comparison_region(r)} for athlete, records in ids.items()}
            affiliations = {athlete: {normalize(r['team']) for r in records if has_affiliation(r)} for athlete, records in ids.items()}
            # Distinct regions remain separate unless confirmed, but a shared
            # published club or school can reveal a regional registration error.
            reviewed_groups = [{resolve(athlete) for athlete in group} for group in SEPARATE_ID_GROUPS]
            relevant = {
                athlete for athlete in ids
                if any(other != athlete and not any({athlete, other} <= group for group in reviewed_groups)
                       and (not regions[athlete] or not regions[other] or not regions[athlete].isdisjoint(regions[other])
                            or not affiliations[athlete].isdisjoint(affiliations[other]))
                       for other in ids)
            }
            if len(relevant) < 2:
                continue
            ambiguous.append({
                'name': rows[0]['name'], 'gender': gender, 'year': year,
                'candidates': [
                    {'athlete': athlete, 'teams': sorted({r['team'] or '소속 미기재' for r in records}),
                     'regions': sorted(regions[athlete]) or ['지역 미기재'],
                     'events': [r['event'] for r in records]}
                    for athlete, records in ids.items() if athlete in relevant
                ],
            })
    return data, ambiguous, len(normalized_before) - len({r['athlete'] for r in results})


def normalize_federation(base, federation):
    """Link new official results without changing the reviewed CLIVO registry."""
    known_events = {e['id'] for e in base['events']}
    aliases = dict(federation.get('athleteAliases', {}))
    aliases.update(base.get('athleteAliases', {}))
    combined = {
        'events': copy.deepcopy(base['events'] + [e for e in federation['events'] if e['id'] not in known_events]),
        'results': copy.deepcopy(base['results'] + [r for r in federation['results'] if r['event'] not in known_events]),
        'matches': copy.deepcopy(base['matches'] + [m for m in federation['matches'] if m['event'] not in known_events]),
        'athleteAliases': aliases,
    }
    pinned = {r['athlete'] for r in base['results']}
    normalized, review, _ = assign_aliases(combined, pinned_ids=pinned)
    if normalized['results'][:len(base['results'])] != base['results'] or normalized['matches'][:len(base['matches'])] != base['matches']:
        raise ValueError('Federation import would modify reviewed CLIVO results')
    output = dict(federation)
    output['results'] = [r for r in normalized['results'] if r['event'] not in known_events]
    output['matches'] = [m for m in normalized['matches'] if m['event'] not in known_events]
    output['athleteAliases'] = {key: value for key, value in normalized['athleteAliases'].items()
                               if base.get('athleteAliases', {}).get(key) != value}
    output['identityReview'] = review
    return output


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('review', type=Path)
    args = parser.parse_args()
    data = json.loads(args.source.read_text())
    normalized, ambiguous, count = assign_aliases(data)
    args.output.write_text(json.dumps(normalized, ensure_ascii=False, indent=2) + '\n')
    args.review.write_text(json.dumps(ambiguous, ensure_ascii=False, indent=2) + '\n')
    print(f'Linked {count} duplicate IDs; {len(ambiguous)} same-year groups require review.')
    for row in ambiguous:
        print(row['name'], row['gender'], row['year'], ' / '.join(', '.join(item['teams']) for item in row['candidates']))


if __name__ == '__main__':
    main()
