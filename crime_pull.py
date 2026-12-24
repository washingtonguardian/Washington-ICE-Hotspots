"""Pull the last 12 months of shootings and stabbings from free police open data into crime.json.

Sources (both public, no key needed):
  Seattle Police Department, "SPD Crime Data: 2008-Present" (data.seattle.gov, dataset tazs-3rd5).
    Uses the Shooting Type Group column: fatal shootings, non-fatal shootings, and shots fired
    (confirmed by a witness, casings or damage). SPD does not mark stabbings, so Seattle has none here.
  Tacoma Police Department, "Tacoma Computer Aided Dispatch Data" (data.tacoma.gov).
    911 calls whose final call type is "Shooting - victim", "Stabbing" or "Shots fired - driveby".
    Tacoma gives a street address, so the house number is cut to the hundred block (3315 -> 33XX)
    and that block is looked up once on OpenStreetMap; results are kept in crime-geo.json.

No names are published. Addresses are block level only. Run by .github/workflows/crime.yml.
"""
import datetime as dt
import json
import os
import re
import time
import urllib.parse
import urllib.request

UA = {"User-Agent": "wa-public-safety-map/1.0 (open data pull)"}
DAYS = 365
since = dt.date.today() - dt.timedelta(days=DAYS)


def get(url, params):
    req = urllib.request.Request(url + "?" + urllib.parse.urlencode(params), headers=UA)
    return json.load(urllib.request.urlopen(req, timeout=120))


def r3(x):
    return round(float(x), 3)


items, sources = [], []

# ---- Seattle ----
SEA_KIND = {
    "Shooting (Fatal Injury)": ("shooting", "Shooting, person killed"),
    "Shooting (Non-Fatal Injury)": ("shooting", "Shooting, person hurt"),
    "Shots Fired (Eyewitness/Casings/Property Damage)": ("shots", "Shots fired, no one hit"),
}
rank = {"Shooting (Fatal Injury)": 0, "Shooting (Non-Fatal Injury)": 1}
rows = get("https://data.seattle.gov/resource/tazs-3rd5.json", {
    "$select": "report_number,offense_date,shooting_type_group,block_address,latitude,longitude",
    "$where": f"offense_date >= '{since}' AND shooting_type_group != '-'",
    "$order": "offense_date DESC",
    "$limit": 50000,
})
best = {}
for r in rows:
    k = r.get("shooting_type_group")
    try:
        if k not in SEA_KIND or float(r["latitude"]) < 1:
            continue
    except (KeyError, TypeError, ValueError):  # SPD redacts some locations
        continue
    old = best.get(r["report_number"])
    if old and rank.get(old["shooting_type_group"], 9) <= rank.get(k, 9):
        continue
    best[r["report_number"]] = r
for r in best.values():
    kind, label = SEA_KIND[r["shooting_type_group"]]
    items.append({"t": kind, "what": label, "d": r["offense_date"][:10], "city": "Seattle",
                  "where": (r.get("block_address") or "").replace("XX BLOCK OF", "00 block of").strip(),
                  "lat": r3(r["latitude"]), "lon": r3(r["longitude"]), "src": "sea"})
sea_latest = max((r["offense_date"][:10] for r in rows), default="")
sources.append({"id": "sea", "name": "Seattle Police Department crime data", "city": "Seattle",
                "url": "https://data.seattle.gov/Public-Safety/SPD-Crime-Data-2008-Present/tazs-3rd5",
                "kinds": ["shooting", "shots"], "latest": sea_latest,
                "note": "Shootings and confirmed shots fired. Seattle police data does not mark stabbings."})

# ---- Tacoma ----
GEO_FILE = "crime-geo.json"
geo = json.load(open(GEO_FILE)) if os.path.exists(GEO_FILE) else {}
TAC_KIND = {"Shooting - victim": ("shooting", "Shooting, person hurt"),
            "Stabbing": ("stabbing", "Stabbing"),
            "Shots fired - driveby": ("shots", "Drive-by shooting, no one hit")}
tac, offset = [], 0
while True:
    page = get("https://services3.arcgis.com/SCwJH1pD8WSn5T5y/arcgis/rest/services/Tacoma_CAD/FeatureServer/0/query", {
        "where": "Ending_Call_Type_Description IN ('Shooting - victim','Stabbing','Shots fired - driveby') "
                 f"AND Call_Received_Date >= DATE '{since}'",
        "outFields": "CALL_NUMBER,Ending_Call_Type_Description,Call_Received_Date,Call_Location",
        "orderByFields": "Call_Received_Date DESC", "resultOffset": offset, "resultRecordCount": 1000,
        "returnGeometry": "false", "f": "json"})
    feats = page.get("features", [])
    tac += [f["attributes"] for f in feats]
    if not page.get("exceededTransferLimit") or not feats:
        break
    offset += len(feats)


def block(loc):
    """'3315 S 58TH ST' -> ('33XX block of S 58TH ST', '3300 S 58TH ST'). Intersections stay as they are."""
    loc = re.sub(r"\s+", " ", (loc or "").upper()).strip()
    m = re.match(r"^(\d+)\s+(.*)$", loc)
    if m:
        n = int(m.group(1)) // 100 * 100
        return (f"{n // 100}00 block of {m.group(2)}" if n else f"0 block of {m.group(2)}", f"{n or 1} {m.group(2)}")
    return loc.replace(" & ", " and "), loc.replace(" & ", " and ")


def lookup(q):
    if q in geo:
        return geo[q]
    time.sleep(1.1)  # OpenStreetMap asks for no more than 1 lookup per second
    p = None
    try:
        a = get("https://nominatim.openstreetmap.org/search", {
            "format": "json", "limit": 1, "countrycodes": "us", "q": q + ", Tacoma, WA",
            "viewbox": "-122.6,47.35,-122.33,47.17", "bounded": 1})
        if a:
            p = [r3(a[0]["lat"]), r3(a[0]["lon"])]
    except Exception:
        return None
    geo[q] = p
    return p


# Hospital blocks: victims often get there on their own, so the call comes from the hospital, not where it happened
HOSPITAL = {"1700 block of S J ST": "St. Joseph Medical Center", "1900 block of S UNION AVE": "Allenmore Hospital",
            "300 block of MARTIN LUTHER KING JR WAY": "Tacoma General Hospital", "400 block of S J ST": "Tacoma General Hospital"}
seen, unplaced = set(), 0
for a in tac:
    if a["CALL_NUMBER"] in seen:
        continue
    seen.add(a["CALL_NUMBER"])
    kind, label = TAC_KIND[a["Ending_Call_Type_Description"]]
    shown, q = block(a.get("Call_Location"))
    p = lookup(q) if q else None
    if not p:  # OpenStreetMap can't place most street corners; count them instead of guessing
        unplaced += 1
        continue
    d = dt.datetime.fromtimestamp(a["Call_Received_Date"] / 1000, dt.timezone.utc).date().isoformat()
    if shown in HOSPITAL:
        label += " (reported from " + HOSPITAL[shown] + "; it may have happened somewhere else)"
    items.append({"t": kind, "what": label, "d": d, "city": "Tacoma", "where": shown,
                  "lat": p[0], "lon": p[1], "src": "tac"})
json.dump(geo, open(GEO_FILE, "w"), separators=(",", ":"), sort_keys=True)
tac_latest = max((dt.datetime.fromtimestamp(a["Call_Received_Date"] / 1000, dt.timezone.utc).date().isoformat() for a in tac), default="")
sources.append({"id": "tac", "name": "Tacoma Police 911 dispatch data", "city": "Tacoma",
                "url": "https://data.tacoma.gov/maps/f376e2e05a64471dafa41e73a1b8280b_0",
                "kinds": ["shooting", "stabbing", "shots"], "latest": tac_latest, "unplaced": unplaced,
                "note": "911 calls closed as a shooting, stabbing or drive-by. These are calls, not court findings."})

items.sort(key=lambda x: x["d"], reverse=True)
out = {"updated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "days": DAYS,
       "sources": sources, "items": items}
json.dump(out, open("crime.json", "w"), separators=(",", ":"))
print(len(items), "items;", {s["id"]: s["latest"] for s in sources})
