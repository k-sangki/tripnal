"""임시(병합 안 함): 골프장 근처 ASOS 시간자료 10년으로 달·부별 평년 바람·체감, 아침 서리·안개 날 비율"""
import datetime as dt, json, math, os, sys
from collections import defaultdict
sys.path.insert(0, "collector")
from climate import asos_hours, num, HR_DAYS

KEY = os.environ["KHOA_API_KEY"]
STNS = [int(s) for s in os.environ.get("STNS", "98,95,119,203").split(",")]
Y0, Y1 = 2016, 2025

def feels(t, v):
    if t is None or v is None: return None
    k = v * 3.6
    if t <= 10 and k > 4.8:
        p = k ** 0.16
        return 13.12 + 0.6215 * t - 11.37 * p + 0.3965 * t * p
    return t

out = {}
for stn in STNS:
    hours = []
    d, last = dt.date(Y0, 1, 1), dt.date(Y1, 12, 31)
    while d <= last:
        e = min(d + dt.timedelta(days=HR_DAYS - 1), last)
        hours += asos_hours(stn, KEY, d, e)
        d = e + dt.timedelta(days=1)
    print(stn, len(hours), flush=True)
    part = defaultdict(lambda: defaultdict(list))  # (m,p) -> key -> values
    morn = defaultdict(lambda: {"ts": [], "ta": [], "vs": []})  # day -> lists
    for h in hours:
        tm = h["tm"]; m = int(tm[5:7]); hr = int(tm[11:13])
        ta, ws, vs, ts = num(h.get("ta")), num(h.get("ws")), num(h.get("vs")), num(h.get("ts"))
        p = 1 if 6 <= hr < 12 else 2 if 12 <= hr < 18 else 3 if hr >= 18 else None
        if p and ta is not None and ws is not None:
            b = part[(m, p)]
            b["ta"].append(ta); b["ws"].append(ws); b["fl"].append(feels(ta, ws))
        if 4 <= hr <= 9:
            dd = morn[tm[:10]]
            if ts is not None and hr <= 8: dd["ts"].append(ts)
            if ta is not None and hr <= 8: dd["ta"].append(ta)
            if vs is not None and hr >= 5: dd["vs"].append(vs)
    res = {"parts": {}, "frost": {}, "fog": {}, "n": len(hours)}
    for (m, p), b in part.items():
        n = len(b["ws"])
        res["parts"][f"{m}-{p}"] = {
            "ta": round(sum(b["ta"]) / n, 1), "ws": round(sum(b["ws"]) / n, 1),
            "fl": round(sum(b["fl"]) / n, 1),
            "w4": round(100 * sum(1 for v in b["ws"] if v >= 4) / n),
            "w7": round(100 * sum(1 for v in b["ws"] if v >= 7) / n), "n": n}
    fr, fg = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0])
    for day, dd in morn.items():
        m = int(day[5:7])
        src = dd["ts"] or dd["ta"]
        if src:
            fr[m][1] += 1; fr[m][0] += min(src) <= 0
        if dd["vs"]:
            fg[m][1] += 1; fg[m][0] += min(dd["vs"]) < 100  # 10m 단위 → 1km 미만
    res["frost"] = {m: round(100 * a / b) for m, (a, b) in sorted(fr.items())}
    res["fog"] = {m: round(100 * a / b) for m, (a, b) in sorted(fg.items())}
    res["frostSrc"] = "ts" if any(morn[k]["ts"] for k in list(morn)[:50]) else "ta"
    out[stn] = res
json.dump(out, open(os.environ.get("OUT", "scratch/golf-climate.json"), "w"), ensure_ascii=False, indent=1)
