#!/usr/bin/env python3
"""Refresh the published World Climbing speed World Ranking without recalculating points."""
from __future__ import annotations
import datetime as dt
import json
import re
import sys
import os
import shutil
import socket
import subprocess
import time
import urllib.request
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

def validate(data, previous=None, check_history=True):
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
    if check_history:
        history = data.get("history", {})
        if not isinstance(history, dict):
            raise ValueError("Invalid annual ranking history")
        current_year = snapshot_year(data)
        for year, snapshot in history.items():
            if (not re.fullmatch(r"\d{4}", year) or year >= current_year or
                    not isinstance(snapshot, dict) or snapshot_year(snapshot) != year or "history" in snapshot or "previous" in snapshot):
                raise ValueError("Invalid archived year")
            validate(snapshot, check_history=False)
        prior = data.get("previous")
        if prior is not None:
            if (not isinstance(prior, dict) or "history" in prior or "previous" in prior or
                    snapshot_day(prior) >= snapshot_day(data)):
                raise ValueError("Invalid previous-day ranking snapshot")
            validate(prior, check_history=False)
        elif "previous" in data:
            raise ValueError("Previous-day snapshot must be an object")
    return data

def snapshot_year(data):
    return str(dt.datetime.fromisoformat(data["checkedAt"].replace("Z", "+00:00")).astimezone(dt.timezone.utc).year)

def snapshot_day(data):
    return dt.datetime.fromisoformat(data["checkedAt"].replace("Z", "+00:00")).astimezone(dt.timezone.utc).date().isoformat()

def snapshot_core(data):
    return {k: v for k, v in data.items() if k not in ("history", "previous")}

def with_history(data, previous):
    # Each completed calendar year retains its last actually observed official ranking.
    # Past years with no snapshot are not estimated from season points.
    history = dict(previous.get("history", {})) if previous else {}
    if previous:
        validate(previous)
        old_year, new_year = snapshot_year(previous), snapshot_year(data)
        if snapshot_day(data) < snapshot_day(previous):
            raise ValueError("New snapshot predates the last verified data")
        # Same-day reruns must not erase the comparison against the preceding verified day.
        if snapshot_day(previous) < snapshot_day(data):
            data["previous"] = snapshot_core(previous)
        elif previous.get("previous"):
            data["previous"] = snapshot_core(previous["previous"])
        if old_year < new_year:
            candidate = snapshot_core(previous)
            saved = history.get(old_year)
            if not saved or dt.datetime.fromisoformat(candidate["checkedAt"].replace("Z", "+00:00")) > dt.datetime.fromisoformat(saved["checkedAt"].replace("Z", "+00:00")):
                history[old_year] = candidate
    data["history"] = history
    return data

class ChromeReader:
    """Use the Chrome and matching ChromeDriver preinstalled on GitHub's Ubuntu runner."""
    def __init__(self):
        chrome = shutil.which("google-chrome") or shutil.which("chromium")
        driver = shutil.which("chromedriver")
        if not driver and os.environ.get("CHROMEWEBDRIVER"):
            candidate = Path(os.environ["CHROMEWEBDRIVER"]) / "chromedriver"
            if candidate.is_file():
                driver = str(candidate)
        if not chrome or not driver:
            raise RuntimeError("Preinstalled Chrome or ChromeDriver not found")
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        self.base = f"http://127.0.0.1:{port}"
        self.process = subprocess.Popen([driver, f"--port={port}", "--allowed-ips=127.0.0.1"],
                                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.session = None
        try:
            for _ in range(50):
                if self.process.poll() is not None:
                    raise RuntimeError("ChromeDriver exited")
                try:
                    if self.request("GET", "/status").get("ready"):
                        break
                except OSError:
                    time.sleep(.2)
            else:
                raise RuntimeError("ChromeDriver not ready")
            result = self.request("POST", "/session", {"capabilities": {"alwaysMatch": {
                "browserName": "chrome", "goog:chromeOptions": {
                    "binary": chrome, "args": ["--headless=new", "--disable-dev-shm-usage", "--window-size=1440,900"]
                }, "timeouts": {"pageLoad": 60000, "script": 60000}}}})
            self.session = result["sessionId"]
        except BaseException:
            self.close()
            raise

    def request(self, method, path, payload=None):
        body = None if payload is None else json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(self.base + path, data=body, method=method,
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=75) as response:
            return json.load(response)["value"]

    def execute(self, script):
        return self.request("POST", f"/session/{self.session}/execute/sync", {"script": script, "args": []})

    def close(self):
        if self.session:
            try:
                self.request("DELETE", f"/session/{self.session}")
            except Exception:
                pass
            self.session = None
        if self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()

def scrape(page, gender):
    page.request("POST", f"/session/{page.session}/url", {"url": source(gender)})
    before, stable, rows = -1, 0, []
    for _ in range(60):
        payload = page.execute("""return {
          url: location.href,
          rows: Array.from(document.querySelectorAll('table tbody tr')).map(r => [
            Array.from(r.cells,c=>c.innerText.trim()),
            r.querySelector('a[href^="/athlete/"]')?.getAttribute('href')
          ])
        }""")
        rows = payload["rows"]
        count = len(rows)
        if count == before and count >= 10 and all(len(cells) == 5 and href for cells, href in rows):
            stable += 1
            if stable >= 3:
                break
        else:
            stable = 0
        before = count
        time.sleep(1)
    else:
        raise RuntimeError(f"{gender} official ranking table unavailable or incomplete")
    if f"category={gender}" not in payload["url"] or "discipline=speed" not in payload["url"]:
        raise RuntimeError("Official table selected an unexpected category")
    return parse_rows(rows)

def main():
    previous = json.loads(DEST.read_text(encoding="utf-8")) if DEST.exists() else None
    if "--check" in sys.argv:
        if not previous:
            raise RuntimeError("Snapshot missing")
        validate(previous)
        print(f"Verified {len(previous['men'])} men and {len(previous['women'])} women")
        return
    page = ChromeReader()
    try:
        men, women = scrape(page, "men"), scrape(page, "women")
    finally:
        page.close()
    data = dict(schema=1, source="World Climbing (IFSC) official World Rankings", discipline="speed",
                checkedAt=dt.datetime.now(dt.timezone.utc).isoformat(), men=men, women=women)
    data = with_history(data, previous)
    validate(data, previous)
    temp = DEST.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    temp.replace(DEST)
    print(f"Synced official speed rankings: {len(men)} men, {len(women)} women")

if __name__ == "__main__":
    main()
