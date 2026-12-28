"""Pull Washington reports from StopICE.net's public nightly XML into stopice.json."""
import datetime as dt
import html
import json
import re
import urllib.request

BASE = "https://www.stopice.net/login/data/stats/stopicenet_{}_complete.xml"
TAG = lambda k, s: html.unescape((re.search(rf"<{k}>([\s\S]*?)</{k}>", s) or [None, ""])[1]).strip()


def month_files():
    today = dt.date.today()
    prev = (today.replace(day=1) - dt.timedelta(days=1))
    return [d.strftime("%b_%Y").lower() for d in (today, prev)]


def fetch(name):
    req = urllib.request.Request(BASE.format(name), headers={"User-Agent": "washington-ice-site (credits stopice.net)"})
    raw = urllib.request.urlopen(req, timeout=60).read()
    return txt(raw)


def txt(raw):
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return raw.decode("utf-16", "replace")
    return raw.replace(b"\x00", b"").decode("utf-8", "replace")


def in_wa(lat, lon, loc):
    return 45.54 < lat < 49.01 and -124.9 < lon < -116.9 and re.search(r"\b(WA|Washington)\b", loc)


def num(s):
    d = re.sub(r"\D", "", s or "")
    return int(d) if d else 0


# License plates are never published: a wrong one would label a private person as ICE.
ROAD = r"(?!(?:hwy|sr|us|rte|route|exit|apt|unit|ste|bldg)\d)"
AFTER_WORD = re.compile(r"(?i)(\b(?:lp|plates?|licen[sc]e|lic|tags?)\b(?:\s*(?:number|no|is|was|starts? with|:|#|-))*\s*)((?=[a-z0-9 -]*\d)[a-z0-9]{2,4}[ -]?[a-z0-9]{2,5}\b)")
PARTIAL = re.compile(r"(?i)(\b(?:lp|plates?|tags?)\s+(?:starts?|starting|begins?|beginning|ends?|ending)\s+(?:with|in)\s+)[a-z0-9]+")
ALONE = re.compile(r"(?i)\b" + ROAD + r"(?=[a-z0-9]*[a-z][a-z0-9]*[a-z])(?=(?:[a-z]*\d){3})[a-z0-9]{6,8}\b")


def hide_plates(s):
    return ALONE.sub("[plate removed]", AFTER_WORD.sub(r"\1[plate removed]", PARTIAL.sub(r"\1[plate removed]", s)))


reports = {}
for name in month_files():
    try:
        text = fetch(name)
    except Exception as e:  # keep going if one month is missing
        print("skip", name, e)
        continue
    for block in re.findall(r"<report_data>([\s\S]*?)</report_data>", text):
        try:
            lat, lon = float(TAG("lat", block)), float(TAG("long", block))
        except ValueError:
            continue
        loc = TAG("location", block)
        if not in_wa(lat, lon, loc):
            continue
        rid = TAG("id", block)
        reports[rid] = {
            "id": rid,
            "url": TAG("url", block),
            "priority": TAG("thispriority", block),
            "location": loc,
            "lat": lat,
            "long": lon,
            "timestamp": TAG("timestamp", block),
            "comments": hide_plates(TAG("comments", block)),
        }

rows = sorted(reports.values(), key=lambda r: num(r["id"]), reverse=True)


out = {"source": "StopICE.net Alert Network (https://www.stopice.net/?data=1)", "updated": dt.datetime.now(dt.timezone.utc).isoformat(), "reports": rows}
with open("stopice.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print(len(rows), "Washington reports")
