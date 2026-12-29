"""
"이번 주말 날씨 좋은 곳" 페이지(/weekend)에 쓸 장소별 주말 예보를 모아 R2 weekend/latest.json에 올린다.
함께 장소별 16일 하루 요약을 weekend/days.json에 올린다 (화면에는 안 쓰고 매일 블로그 초안에 쓴다).
산은 산행 시간(06~18시) 요약을 hiking/days.json에 따로 올린다 (등산홈 산 비교, 기준은 src/lib/hike.ts hikeRow와 같다).
낚시터·해변은 낮 파도·돌풍과 만조·간조를 sea/days.json에 올린다 (물때 탭 바다 비교, 기준은 src/lib/seaDays.ts seaRow와 같다).
장소 목록은 src/lib/places.ts에서 읽고, 예보는 사이트의 /api/forecast로 받는다 (점수 계산은 사이트가 한다).

환경 변수: CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data), SITE_URL(기본 https://tripnalc.com)
사용: python collector/weekend.py [--dry-run]
"""

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

SITE = os.environ.get("SITE_URL", "https://tripnalc.com")
PLACES_TS = os.path.join(os.path.dirname(__file__), "..", "src", "lib", "places.ts")
KST = dt.timezone(dt.timedelta(hours=9))

PLACE_RE = re.compile(
    r'\{ slug: "([^"]+)", name: "[^"]+", region: "[^"]+", lat: ([0-9.]+), lon: ([0-9.]+)(?:, elevation: ([0-9]+))?, leisure: "([a-z]+)"'
)


def places():
    with open(PLACES_TS, encoding="utf-8") as fp:
        text = fp.read()
    out = [
        {"slug": m[0], "lat": float(m[1]), "lon": float(m[2]), "elevation": int(m[3]) if m[3] else None, "leisure": m[4]}
        for m in PLACE_RE.findall(text)
    ]
    if len(out) < 100:
        sys.exit(f"장소를 {len(out)}곳만 읽음: places.ts 형식이 바뀌었는지 확인")
    return out


def weekend(today):
    """사이트의 "이번 주말"과 같은 기간: 일요일이면 오늘, 아니면 다가오는 토·일"""
    w = (today.weekday() + 1) % 7  # 일=0
    if w == 0:
        return [today]
    sat = today + dt.timedelta(days=6 - w)
    return [sat, sat + dt.timedelta(days=1)]


def forecast(p):
    q = {"lat": p["lat"], "lon": p["lon"], "v": "weekend"}
    if p["elevation"] is not None:
        q["elev"] = p["elevation"]
    req = urllib.request.Request(f"{SITE}/api/forecast?{urllib.parse.urlencode(q)}", headers={"User-Agent": "tripnalc-weekend"})
    # 한꺼번에 많이 부르면 사이트가 가끔 503을 돌려주므로 잠시 쉬었다가 다시 부른다
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))


def day_summary(d):
    return {
        "date": d["date"],
        "tMin": d.get("tMin"),
        "tMax": d.get("tMax"),
        "rain": d.get("precipSum"),
        "prob": d.get("precipProbMax"),
        "wind": d.get("windMax"),
        "gust": d.get("gustMax"),
        "code": d.get("code"),
    }


def half_up(x):
    """JS Math.round와 같게 (.5는 위로)"""
    return int((x + 0.5) // 1)


def rime_slot(s):
    """상고대가 자랄 만한 칸 (src/lib/hike.ts rimeSlot)"""
    t, dew, vis = s.get("temp"), s.get("dew"), s.get("visibility")
    return t is not None and t <= -2 and dew is not None and t - dew <= 2 and vis is not None and vis <= 1 and (s.get("wind") or 0) >= 1


def hike_row(day, prev):
    """[가장 나쁜 날씨 코드, 강수 mm, 강수확률 최대, 돌풍 최대, 최저, 최고, 12시 체감, 전날부터 아침까지 눈 cm, 상고대 칸 수]"""
    slots = day.get("slots") or []
    walk = [s for s in slots if 6 <= s["hour"] < 18]
    if len(walk) < 4 or all(s.get("temp") is None for s in walk):
        return None
    dawn = [s for s in slots if s["hour"] < 9]
    before = (prev or {}).get("slots") or []
    vals = lambda k: [s[k] for s in walk if s.get(k) is not None]  # noqa: E731
    temps, probs, gusts = vals("temp"), vals("precipProb"), vals("gust")
    noon = next((s.get("feels") for s in walk if s["hour"] == 12), None)
    return [
        max(vals("code"), default=None),
        round(sum(s.get("precip") or 0 for s in walk), 1),
        half_up(max(probs)) if probs else None,
        round(max(gusts), 1) if gusts else None,
        half_up(min(temps)),
        half_up(max(temps)),
        None if noon is None else half_up(noon),
        round(sum(s.get("snow") or 0 for s in before + dawn), 1),
        sum(rime_slot(s) for s in [s for s in before if s["hour"] >= 18] + dawn),
    ]


def sea_row(day, prev):
    """[낮 파도 최대 m, 낮 돌풍 최대, 간조 시각들, 만조 시각들, 해 있는 동안 가장 많이 빠지는 간조 시각, 빠지는 높이 m]"""
    walk = [s for s in day.get("slots") or [] if 6 <= s["hour"] < 18]
    top = lambda k: max((s[k] for s in walk if s.get(k) is not None), default=None)  # noqa: E731
    r1 = lambda x: None if x is None else half_up(x * 10) / 10  # noqa: E731
    tides = day.get("tides") or []
    before = (prev or {}).get("tides") or []
    best = None
    for k, t in enumerate(tides):
        if t["type"] != "low" or not (day.get("sunrise") or "06:00") <= t["time"] <= (day.get("sunset") or "18:00"):
            continue
        highs = [x for x in before + tides[:k] if x["type"] == "high"][-1:] or [x for x in tides[k:] if x["type"] == "high"][:1]
        drop = r1(highs[0]["level"] - t["level"]) if highs else 0
        if best is None or drop > best[1]:
            best = (t["time"], drop)
    at = lambda kind: [t["time"] for t in tides if t["type"] == kind]  # noqa: E731
    return [r1(top("wave")), r1(top("gust")), at("low"), at("high"), *(best or (None, None))]


def summary(p, dates):
    """(주말 요약, 16일 전체 요약, 산이면 {날짜: 산행 요약}, 낚시터면 {날짜: 바다 요약}). 전체는 매일 블로그 초안(요일별 주제)에 쓴다"""
    f = forecast(p)
    fdays = f.get("days", [])
    hikes = {d["date"]: hike_row(d, prev) for prev, d in zip([None, *fdays], fdays)} if p["leisure"] == "hiking" else None
    seas = {d["date"]: sea_row(d, prev) for prev, d in zip([None, *fdays], fdays)} if p["leisure"] == "fishing" else None
    every = [day_summary(d) for d in f.get("days", [])]
    days = {d["date"]: d for d in every}
    if any(date not in days for date in dates):
        return None, every, hikes, seas
    return [days[date] for date in dates], every, hikes, seas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    def gather(dates):
        result, every, hiking, sea, failed = {}, {}, {}, {}, 0
        with cf.ThreadPoolExecutor(3) as ex:
            futs = {ex.submit(summary, p, dates): p for p in places()}
            for fut in cf.as_completed(futs):
                p = futs[fut]
                try:
                    s, all_days, hikes, seas = fut.result()
                except Exception as e:  # 한두 곳 실패는 건너뛴다
                    print("실패", p["slug"], e, flush=True)
                    failed += 1
                    continue
                if s:
                    result[p["slug"]] = s
                if all_days:
                    every[p["slug"]] = all_days
                if hikes:
                    hiking[p["slug"]] = hikes
                if seas:
                    sea[p["slug"]] = seas
        print(f"주말 {dates} · {len(result)}곳 · 실패 {failed}곳", flush=True)
        return result, every, hiking, sea

    def this_weekend():
        return [d.isoformat() for d in weekend(dt.datetime.now(KST).date())]

    dates = this_weekend()
    result, every, hiking, sea = gather(dates)
    # 한국 시간 자정 무렵에 돌면 모으는 도중 날짜가 바뀌어 사이트 예보에서 토요일이 빠진다
    # (2026-10-31 23:59 KST 시작 → 30곳만 모임). 주말 기간이 바뀌었으면 새 기간으로 한 번 더 모은다.
    if len(result) < 100 and this_weekend() != dates:
        dates = this_weekend()
        result, every, hiking, sea = gather(dates)
    if len(result) < 100:
        sys.exit("모은 장소가 너무 적어 올리지 않음")

    def table(name, rows):
        """날짜 목록과 장소별 하루 요약"""
        days = sorted({d for r in rows.values() for d in r})
        out = json.dumps(
            {
                "generated": dt.datetime.now(KST).isoformat(timespec="minutes"),
                "dates": days,
                "places": {slug: [r.get(d) for d in days] for slug, r in sorted(rows.items())},
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ).encode()
        print(f"{name} 요약 {len(rows)}곳 · {days[:1]}~{days[-1:]} · {len(out)} bytes", flush=True)
        return out

    hike_body = table("산행", hiking)
    sea_body = table("바다", sea)

    body = json.dumps(
        {"generated": dt.datetime.now(KST).isoformat(timespec="minutes"), "dates": dates, "places": result},
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode()
    if a.dry_run:
        print(body[:500].decode(errors="ignore"))
        print(hike_body[:500].decode(errors="ignore"))
        print(sea_body[:500].decode(errors="ignore"))
        return
    sys.path.insert(0, os.path.dirname(__file__))
    from upload import client

    bucket = os.environ.get("R2_BUCKET", "tripnal-data")
    s3 = client()
    s3.put_object(Bucket=bucket, Key="weekend/latest.json", Body=body, ContentType="application/json")
    print("uploaded weekend/latest.json", flush=True)
    # 장소별 16일 하루 요약 (화면에는 안 쓰고 블로그 초안용)
    days_body = json.dumps(
        {"generated": dt.datetime.now(KST).isoformat(timespec="minutes"), "places": every}, ensure_ascii=False, separators=(",", ":")
    ).encode()
    s3.put_object(Bucket=bucket, Key="weekend/days.json", Body=days_body, ContentType="application/json")
    print("uploaded weekend/days.json", len(days_body), "bytes", flush=True)
    s3.put_object(Bucket=bucket, Key="hiking/days.json", Body=hike_body, ContentType="application/json")
    print("uploaded hiking/days.json", flush=True)
    s3.put_object(Bucket=bucket, Key="sea/days.json", Body=sea_body, ContentType="application/json")
    print("uploaded sea/days.json", flush=True)


if __name__ == "__main__":
    main()
