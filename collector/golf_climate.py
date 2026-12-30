"""
골프장 "달마다 라운딩 날씨 (평년)" 카드 자료 → src/data/golf-climate.json (관측소별)

골프장에서 가장 가까운 기상청 ASOS 관측소의 시간자료 10년(2016~2025)으로
달마다 1·2·3부(06~12·12~18·18~24시)의 평균 기온·체감·바람과 땅이 언 아침·안개 낀 아침의 비율(%)을 낸다.
- 땅이 언 아침: 새벽 4~8시 땅 표면 온도(없으면 기온)가 한 번이라도 0° 이하인 날
- 안개 낀 아침: 아침 5~9시 시정이 한 번이라도 1km 미만인 날
코스 높이 보정은 사이트가 한다 (src/lib/golfClimate.ts). 골프장을 늘리면 그 관측소만 더하면 된다.

사용: KHOA_API_KEY=… python collector/golf_climate.py 95 119   (관측소마다 5~10분, 있던 관측소 값은 그대로 두고 합친다)
"""

import datetime as dt
import json
import math
import os
import sys
import time
from collections import defaultdict

from climate import HR_DAYS, asos_hours, num

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "data", "golf-climate.json")
Y0, Y1 = 2016, 2025


def feels(t, rh, v):
    """체감온도. 사이트 예보와 같은 식(호주 기상청, 일사 제외; src/lib/weather/collected.ts apparent)"""
    e = rh / 100 * 6.105 * math.exp(17.27 * t / (237.7 + t))
    return t + 0.33 * e - 0.7 * v - 4


def summarize(hours):
    parts = defaultdict(list)
    ground, air, vis = defaultdict(list), defaultdict(list), defaultdict(list)
    for h in hours:
        tm = h["tm"]
        m, hr, day = int(tm[5:7]), int(tm[11:13]), tm[:10]
        ta, hm, ws, vs, ts = (num(h.get(k)) for k in ("ta", "hm", "ws", "vs", "ts"))
        if hr >= 6 and ta is not None and hm is not None and ws is not None:
            parts[(m, hr // 6)].append((ta, feels(ta, hm, ws), ws))
        if 4 <= hr <= 8:
            if ts is not None:
                ground[day].append(ts)
            if ta is not None:
                air[day].append(ta)
        if 5 <= hr <= 9 and vs is not None:
            vis[day].append(vs)
    frost, fog = defaultdict(list), defaultdict(list)
    for day in set(ground) | set(air):
        frost[int(day[5:7])].append(min(ground.get(day) or air[day]) <= 0)
    for day, v in vis.items():
        fog[int(day[5:7])].append(min(v) < 100)  # 10m 단위
    pct = lambda x: round(100 * sum(x) / len(x)) if x else None  # noqa: E731
    mean = lambda rows, i: round(sum(r[i] for r in rows) / len(rows), 1)  # noqa: E731
    return {
        "parts": [[[mean(parts[(m, p)], i) for i in range(3)] for p in (1, 2, 3)] for m in range(1, 13)],
        "frost": [pct(frost[m]) for m in range(1, 13)],
        "fog": [pct(fog[m]) for m in range(1, 13)],
    }


def hours_of(stn, key, a, b):
    """기상청 응답이 자주 끊겨 몇 번 더 쉬었다 받는다"""
    for wait in (30, 90, 180, 0):
        try:
            return asos_hours(stn, key, a, b)
        except RuntimeError:
            if not wait:
                raise
            time.sleep(wait)


def station(stn, key):
    hours = []
    d, last = dt.date(Y0, 1, 1), dt.date(Y1, 12, 31)
    while d <= last:
        e = min(d + dt.timedelta(days=HR_DAYS - 1), last)
        hours += hours_of(stn, key, d, e)
        d = e + dt.timedelta(days=1)
    print(stn, "시간자료", len(hours), flush=True)
    if len(hours) < 0.9 * 24 * 365 * (Y1 - Y0 + 1):
        raise SystemExit(f"{stn}: 자료가 모자람")
    return summarize(hours)


def main():
    old = {}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as fp:
            old = json.load(fp)["stations"]
    for stn in sys.argv[1:]:
        old[stn] = station(int(stn), os.environ["KHOA_API_KEY"])
        print("RESULT", stn, json.dumps(old[stn], separators=(",", ":")), flush=True)
    with open(OUT, "w", encoding="utf-8") as fp:
        json.dump({"source": "기상청 ASOS 시간자료", "years": [Y0, Y1], "stations": dict(sorted(old.items(), key=lambda x: int(x[0])))}, fp, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
