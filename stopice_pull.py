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
        media = [m for m in TAG("media", block).split(",") if m]
        rid = TAG("id", block)
        reports[rid] = {
            "id": rid,
            "url": TAG("url", block),
            "priority": TAG("thispriority", block),
            "location": loc,
            "lat": lat,
            "long": lon,
            "timestamp": TAG("timestamp", block),
            "comments": TAG("comments", block),
            "preview": next((m for m in media if "/preview." in m), ""),
        }

rows = sorted(reports.values(), key=lambda r: num(r["id"]), reverse=True)


# ---- Plate Tracker: read only the XML index out of the nightly ZIP using range requests ----
import struct
import zlib

PT = "https://www.stopice.net/platetracker/"
UA = {"User-Agent": "Mozilla/5.0 (compatible; washington-ice-site; credits stopice.net)"}


def rng(url, a, b):
    req = urllib.request.Request(url, headers={"Range": f"bytes={a}-{b}", **UA})
    return urllib.request.urlopen(req, timeout=120).read()


def plate_index():
    page = urllib.request.urlopen(urllib.request.Request(PT + "?data=1", headers=UA), timeout=60).read().decode("utf-8", "replace")
    href = re.search(r'href="([^"]+\.zip)"', page).group(1)
    url = urllib.parse.urljoin(PT + "?data=1", href)
    size = int(urllib.request.urlopen(urllib.request.Request(url, method="HEAD", headers=UA), timeout=60).headers["Content-Length"])
    tail = rng(url, size - 200000, size - 1)
    z = tail.rfind(b"PK\x06\x06")
    cd_size, cd_off = struct.unpack_from("<QQ", tail, z + 40)
    cd = rng(url, cd_off, cd_off + cd_size - 1)
    p = 0
    while cd[p:p + 4] == b"PK\x01\x02":
        csz, usz = struct.unpack_from("<II", cd, p + 20)
        nl, el, cl = struct.unpack_from("<HHH", cd, p + 28)
        off = struct.unpack_from("<I", cd, p + 42)[0]
        name = cd[p + 46:p + 46 + nl].decode("utf-8", "replace")
        q, end = p + 46 + nl, p + 46 + nl + el
        while q < end:
            hid, hsz = struct.unpack_from("<HH", cd, q)
            if hid == 1:
                r = q + 4
                if usz == 0xFFFFFFFF: r += 8
                if csz == 0xFFFFFFFF: csz = struct.unpack_from("<Q", cd, r)[0]; r += 8
                if off == 0xFFFFFFFF: off = struct.unpack_from("<Q", cd, r)[0]
            q += 4 + hsz
        if name.endswith(".xml") and "/media/" not in name:
            h = rng(url, off, off + 29)
            start = off + 30 + struct.unpack_from("<H", h, 26)[0] + struct.unpack_from("<H", h, 28)[0]
            return txt(zlib.decompress(rng(url, start, start + csz - 1), -15))
        p += 46 + nl + el + cl
    return ""


plates = []
try:
    import urllib.parse
    xml = plate_index()
    for rec in re.findall(r"<record>([\s\S]*?)</record>", xml):
        addr = TAG("address", rec)
        plate, token = TAG("vehicle_license", rec), TAG("alert_token", rec)
        plates.append({
            "plate": plate,
            "vehicle": TAG("vehicle_make", rec),
            "date": TAG("datestamp", rec),
            "address": addr,
            "comments": TAG("comments", rec),
            "url": PT + "?plate=" + urllib.parse.quote(plate),
            "preview": PT + "index/" + token + ".media/preview.jpg" if "preview" in TAG("media", rec) else "",
            "token": token,
            "wa": bool(re.search(r"\bWA\b|\bWashington\s*(State)?\s*\d{0,5}\s*$", addr, re.I)),
        })
    plates.sort(key=lambda r: (not r["wa"], -num(r["token"])))  # Washington first, newest first
except Exception as e:
    print("plates skipped", e)

out = {"source": "StopICE.net Alert Network (https://www.stopice.net/?data=1) and StopICE Plate Tracker (https://www.stopice.net/platetracker/?data=1)", "updated": dt.datetime.now(dt.timezone.utc).isoformat(), "reports": rows}
with open("stopice.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
if plates:  # keep the last good file if the plate pull failed
    with open("stopice-plates.json", "w", encoding="utf-8") as f:
        json.dump({"source": "StopICE Plate Tracker (https://www.stopice.net/platetracker/?data=1)", "updated": out["updated"], "plates": plates}, f, ensure_ascii=False, separators=(",", ":"))
    # Washington only, for every visitor. The full list above loads only when someone picks All states.
    with open("stopice-plates-wa.json", "w", encoding="utf-8") as f:
        json.dump({"source": "StopICE Plate Tracker (https://www.stopice.net/platetracker/?data=1)", "updated": out["updated"], "total": len(plates), "plates": [r for r in plates if r["wa"]]}, f, ensure_ascii=False, separators=(",", ":"))
print(len(rows), "Washington reports,", len(plates), "plates,", sum(r["wa"] for r in plates), "in Washington")
