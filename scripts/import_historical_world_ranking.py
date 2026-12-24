#!/usr/bin/env python3
"""Import displayed Out of ISO year-end speed CUWR reconstructions, not official snapshots."""
import datetime as dt
import json
import re
import sys
import time
from pathlib import Path
from update_official_world_ranking import ChromeReader

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "data" / "historical-world-ranking.json"
LINKS = ROOT / "data" / "historical-world-ranking-links.json"
SOURCE = "https://outofiso.com/rankings/"
YEARS = range(2022, 2026)
STATE = """return {
 date: document.querySelector('main input[type=date]')?.value,
 discipline: document.querySelector('main select:has(option[value=Speed])')?.value,
 gender: document.querySelector('main select:has(option[value=Men])')?.value,
 heading: [...document.querySelectorAll('main h2')].find(x=>x.innerText.toUpperCase().startsWith('RANKING · SPEED'))?.parentElement.innerText,
 summary: document.querySelector('main').innerText.slice(0,600),
 rows: [...document.querySelectorAll('main .om-rankrow.om-row')].map(r=>({
 rank:r.querySelector('.om-rankrow-rank')?.innerText,
 name:r.querySelector('.om-rankrow-name > span:first-child')?.innerText,
 href:r.querySelector('.om-rankrow-name a')?.getAttribute('href'),
 country:r.querySelector('.om-rankrow-nat')?.innerText,
 points:r.querySelector('.om-rankrow-points')?.innerText,
 contribution:r.querySelector('.om-rankrow-contrib')?.innerText
 }))
}"""
def wait(page, predicate, description, seconds=55):
    last = None
    before=None;stable=0
    for _ in range(seconds * 2):
        last = page.execute(STATE)
        if predicate(last):
            signature=(last.get('heading'),last.get('summary'),len(last['rows']))
            stable=stable+1 if signature==before else 1
            if stable>=3:return last
            before=signature
        else:
            before=None;stable=0
        time.sleep(.5)
    raise RuntimeError(f"{description}: {str({k:v for k,v in (last or {}).items() if k!='rows'})[:1000]}; row count={len((last or {}).get('rows',[]))}")

def choose(page, selector, value, input_type):
    # Dispatch the public filter's normal change event via its native DOM setter.
    page.execute(f"""const el=document.querySelector({json.dumps(selector)});
    if(!el) throw Error('Ranking filter unavailable');
    const setter=Object.getOwnPropertyDescriptor({input_type}.prototype,'value').set;
    setter.call(el,{json.dumps(value)});
    el.dispatchEvent(new Event('input',{{bubbles:true}}));
    el.dispatchEvent(new Event('change',{{bubbles:true}}));""")

def scrape(page, year, gender):
    date = f"{year}-12-31"
    page.request("POST", f"/session/{page.session}/url", {"url":SOURCE})
    wait(page, lambda s: s.get("date") and s.get("discipline") and s.get("gender"), "Ranking filters unavailable")
    choose(page, "main select:has(option[value=Speed])", "Speed", "HTMLSelectElement")
    choose(page, "main select:has(option[value=Men])", gender.title(), "HTMLSelectElement")
    choose(page, "main input[type=date]", date, "HTMLInputElement")
    def valid_state(s):
        return (s.get("date")==date and s.get("discipline")=="Speed" and s.get("gender")==gender.title()
            and f"RANKING · SPEED {gender.upper()}" in (s.get("heading") or "").upper()
            and re.search(rf"(?:12/31/{year-1}|01/01/{year}) → 12/31/{year}",s.get("summary","")) is not None
            and re.search(r"Showing 1[–-]\d+ of [\d,]+",s.get("heading","") or "") is not None
            and len(s["rows"])>=10
            and re.search(rf'\b{year}\b',s['rows'][0].get('contribution') or '') is not None)
    state = wait(page,valid_state,f"{year} {gender} selected ranking unavailable")
    count_match = re.search(r"Showing 1[–-]\d+ of ([\d,]+)",state["heading"])
    count = int(count_match.group(1).replace(",",""))
    summary_match = re.search(r"([\d,]+) events · ([\d,]+) athletes",state["summary"])
    if not summary_match or int(summary_match.group(2).replace(",",""))!=count: raise ValueError("Source count mismatch")
    event_count = int(summary_match.group(1).replace(",",""))
    window_match=re.search(r"(\d{2}/\d{2}/\d{4}) → (\d{2}/\d{2}/\d{4})",state["summary"])
    window_start=dt.datetime.strptime(window_match.group(1),"%m/%d/%Y").date().isoformat()
    if len(state["rows"]) != count:
        clicked = page.execute(r"""const button=[...document.querySelectorAll('main button')].find(b=>/show all \d[\d,]* ranked athletes/i.test(b.innerText));if(button){button.click();return true}return false;""")
        if not clicked: raise RuntimeError("Source did not expose complete ranking")
        state = wait(page,lambda s: valid_state(s) and len(s["rows"])==count,f"{year} {gender} full rankings unavailable")
    rows=[]
    for row in state["rows"]:
        m=re.fullmatch(r"/athletes/(\d+)(?:/[^?#]*)?",row["href"] or "")
        if not m and row["href"]: raise ValueError(f"Invalid source athlete link: {row}")
        if not m: print(f"Unlinked source entry: {year} {gender} {row['rank']} {row['name']}",flush=True)
        points=float(row["points"].replace(",",""))
        rows.append(dict(id=m.group(1) if m else None,rank=int(row["rank"]),name=row["name"].strip(),country=row["country"].strip(),points=int(points) if points.is_integer() else points))
    print(f"{date} {gender}: {len(rows)} athletes, {event_count} events; #1 {rows[0]['name']} {rows[0]['points']}",flush=True)
    return rows,event_count,window_start

def apply_reviewed_links(history):
    reviewed = json.loads(LINKS.read_text(encoding="utf-8"))
    for link in reviewed["links"]:
        snapshot = history.get(link["year"])
        if not snapshot:
            continue
        rows = snapshot[link["gender"]]
        candidates = [r for r in rows if r["name"] == link["name"] and r["country"] == link["country"]]
        if len(candidates) != 1 or candidates[0]["id"] is not None:
            continue
        if any(r["id"] == link["id"] for g in ("men", "women") for r in snapshot[g]):
            raise ValueError(f"Reviewed identity conflicts with source snapshot: {link}")
        candidates[0]["id"] = link["id"]
        candidates[0]["idSource"] = "official-competition-identity-match"
    return history

def validate(data):
    assert data["schema"]==1 and data["discipline"]=="speed" and data["kind"]=="reconstructed" and data["source"]==SOURCE
    assert set(data["history"])==set(map(str,YEARS))
    for y in YEARS:
        snapshot=data["history"][str(y)]
        assert snapshot["asOf"]==f"{y}-12-31"
        assert (dt.date.fromisoformat(snapshot["asOf"])-dt.date.fromisoformat(snapshot["windowStart"])).days in (365,366)
        ids=set()
        for gender in ("men","women"):
            rows=snapshot[gender]
            assert len(rows)>=10 and snapshot["eventCounts"][gender]>0 and rows[0]["rank"]==1
            for i,r in enumerate(rows,1):
                assert r["name"].strip() and (r["id"] is None or (re.fullmatch(r"\d+",r["id"]) and r["id"] not in ids))
                assert re.fullmatch(r"[A-Z]{3}",r["country"]) and 1<=r["rank"]<=i and 0<=r["points"]<100000
                if i>1: assert r["rank"]>=rows[i-2]["rank"] and r["points"]<=rows[i-2]["points"]
                if r["id"] is not None: ids.add(r["id"])
    return data

def main():
    if "--check" in sys.argv:
        validate(json.loads(DEST.read_text(encoding="utf-8")))
        print("Validated all 8 historical tables")
        return
    page=ChromeReader()
    history={}
    try:
        for year in YEARS:
            snapshot=dict(asOf=f"{year}-12-31",eventCounts={})
            for gender in ("men","women"):
                snapshot[gender],snapshot["eventCounts"][gender],window_start=scrape(page,year,gender)
                if "windowStart" in snapshot and snapshot["windowStart"]!=window_start: raise ValueError("Source rolling window differs by gender")
                snapshot["windowStart"]=window_start
            history[str(year)]=snapshot
    finally:
        page.close()
    data=validate(dict(schema=1,discipline="speed",kind="reconstructed",source=SOURCE,checkedAt=dt.datetime.now(dt.timezone.utc).isoformat(),history=apply_reviewed_links(history)))
    DEST.parent.mkdir(parents=True,exist_ok=True)
    tmp=DEST.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"),allow_nan=False)+"\n",encoding="utf-8")
    tmp.replace(DEST)

if __name__=="__main__":
    main()
