#!/usr/bin/env python3
"""Refresh the published World Climbing speed World Ranking without recalculating points."""
from __future__ import annotations
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "data" / "official-world-ranking.json"
BASE = "https://www.worldclimbing.com/rankings/world"
SELECTOR = "table tbody tr"
LINK = "a[href^='/athlete/']"

def source(gender):
    return f"{BASE}?category={gender}&discipline=speed"

def parse_rows(raw):
    result = []
    for cells, href in raw:
        if len(cells) != 5:
            raise ValueError("Unexpected ranking table columns")
        rank, given, family, country, points = (" ".join(s.split()) for s in cells)
        match = re.fullmatch(r"/athlete/(\d+)(?:/[^?#]*)?", href or "")
        if not match or not re.fullmatch(r"\d+", rank) or not re.fullmatch(r"[A-Z]{3}", country):
            raise ValueError("Invalid official ranking row")
        if not given or not family or not re.fullmatch(r"(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?", points):
            raise ValueError("Missing athlete name or points")
        value = float(points.replace(",", ""))
        if value.is_integer():
            value = int(value)
        result.append(dict(id=match[1], rank=int(rank), name=f"{given} {family}", country=country, points=value))
    return result

def validate(data, previous=None):
    if data.get("schema") != 1 or data.get("discipline") != "speed":
        raise ValueError("Wrong snapshot type")
    dt.datetime.fromisoformat(data["checkedAt"].replace("Z", "+00:00"))
    ids = set()
    for gender in ("men", "women"):
        rows = data[gender]
        if len(rows) < 10 or rows[0]["rank"] != 1:
            raise ValueError(f"Incomplete {gender} ranking")
        if previous and len(rows) < len(previous[gender]) * 0.5:
            raise ValueError(f"Unexpectedly short {gender} ranking; keep last verified snapshot")
        prior = None
        for i, row in enumerate(rows, 1):
            if (not re.fullmatch(r"\d+", row["id"]) or row["id"] in ids or
                not row["name"].strip() or not re.fullmatch(r"[A-Z]{3}", row["country"]) or
                not isinstance(row["rank"], int) or not 1 <= row["rank"] <= i or
                not isinstance(row["points"], (int, float)) or not 0 < row["points"] < 100000 or
                (prior and (row["rank"] < prior["rank"] or row["points"] > prior["points"]))):
                raise ValueError(f"Invalid ranking position: {gender} {i}")
            ids.add(row["id"])
            prior = row
    return data

def scrape(page, gender):
    page.goto(source(gender), wait_until="domcontentloaded", timeout=60000)
    page.locator(f"{SELECTOR} {LINK}").first.wait_for(state="visible", timeout=60000)
    # The official table is rendered client-side; wait until the complete row count is stable.
    before = -1
    stable = 0
    for _ in range(20):
        count = page.locator(SELECTOR).count()
        if count == before and count >= 10:
            stable += 1
            if stable >= 2:
                break
        else:
            stable = 0
        before = count
        page.wait_for_timeout(1000)
    else:
        raise RuntimeError(f"{gender} ranking table did not stabilize")
    if f"category={gender}" not in page.url or "discipline=speed" not in page.url:
        raise RuntimeError("Official table selected an unexpected category")
    raw = page.locator(SELECTOR).evaluate_all("""rows => rows.map(r => [
      Array.from(r.cells, c => c.innerText.trim()), r.querySelector('a[href^="/athlete/"]')?.getAttribute('href')
    ])""")
    if len(raw) != count:
        raise RuntimeError("Ranking table changed during capture")
    return parse_rows(raw)

def main():
    previous = json.loads(DEST.read_text(encoding="utf-8")) if DEST.exists() else None
    if "--check" in sys.argv:
        if not previous:
            raise RuntimeError("Snapshot missing")
        validate(previous)
        print(f"Verified {len(previous['men'])} men and {len(previous['women'])} women")
        return
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            men, women = scrape(page, "men"), scrape(page, "women")
        finally:
            browser.close()
    data = dict(schema=1, source="World Climbing (IFSC) official World Rankings", discipline="speed",
                checkedAt=dt.datetime.now(dt.timezone.utc).isoformat(), men=men, women=women)
    validate(data, previous)
    temp = DEST.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    temp.replace(DEST)
    print(f"Synced official speed rankings: {len(men)} men, {len(women)} women")

if __name__ == "__main__":
    main()
