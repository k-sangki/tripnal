"""
전국 골프장 보기(/golf) 날씨 필터용: 골프장마다 16일 × 1·2·3부 날씨 요약을 R2 golf/days.json에 올린다.
골프장 목록은 src/data/golf.json, 예보는 사이트의 /api/forecast로 받는다 (장소 페이지와 같은 값).
요약 기준은 src/lib/golfDays.ts partRows와 같다:
  부 하나 = [가장 나쁜 날씨 코드, 강수 합 mm, 강수확률 최대 %, 돌풍 최대 m/s, 최저 °C, 최고 °C]

환경 변수: CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data), SITE_URL(기본 https://tripnalc.com)
사용: python collector/golf_days.py [--dry-run] [--limit N]
"""

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

SITE = os.environ.get("SITE_URL", "https://tripnalc.com")
GOLF_JSON = os.path.join(os.path.dirname(__file__), "..", "src", "data", "golf.json")
KST = dt.timezone(dt.timedelta(hours=9))
# src/lib/verdict.ts GOLF_PARTS
PARTS = [(6, 12), (12, 18), (18, 24)]


def courses():
    with open(GOLF_JSON, encoding="utf-8") as fp:
        return json.load(fp)


def forecast(lat, lon):
    q = urllib.parse.urlencode({"lat": lat, "lon": lon})
    req = urllib.request.Request(f"{SITE}/api/forecast?{q}", headers={"User-Agent": "tripnalc-golf-days"})
    # 한꺼번에 많이 부르면 사이트가 가끔 503을 돌려주므로 잠시 쉬었다가 다시 부른다
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))


def part_row(slots, lo, hi):
    ss = [s for s in slots if lo <= s.get("hour", -1) < hi]
    if not ss:
        return None
    vals = lambda k: [s[k] for s in ss if s.get(k) is not None]  # noqa: E731
    codes, temps, gusts, probs = vals("code"), vals("temp"), vals("gust"), vals("precipProb")
    return [
        max(codes) if codes else None,
        round(sum(s.get("precip") or 0 for s in ss), 1),
        max(probs) if probs else None,
        round(max(gusts)) if gusts else None,
        round(min(temps)) if temps else None,
        round(max(temps)) if temps else None,
    ]


def summarize(fc):
    """{날짜: [1부, 2부, 3부]}"""
    return {d["date"]: [part_row(d.get("slots") or [], lo, hi) for lo, hi in PARTS] for d in fc.get("days", [])}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args()

    today = dt.datetime.now(KST).date().isoformat()
    cs = courses()[: a.limit or None]
    # 사이트는 좌표를 0.01° 격자로 맞춰 계산하므로 같은 칸은 한 번만 부른다
    key = lambda c: (round(c["lat"], 2), round(c["lon"], 2))  # noqa: E731
    points = sorted({key(c) for c in cs})
    by_point, failed = {}, 0
    with cf.ThreadPoolExecutor(3) as ex:
        futs = {ex.submit(forecast, la, lo): (la, lo) for la, lo in points}
        for fut in cf.as_completed(futs):
            try:
                by_point[futs[fut]] = summarize(fut.result())
            except Exception as e:  # 한두 곳 실패는 건너뛴다
                print("실패", futs[fut], e, flush=True)
                failed += 1
    dates = sorted({d for s in by_point.values() for d in s if d >= today})[:16]
    out = {}
    for c in cs:
        s = by_point.get(key(c))
        if s:
            out[c["slug"]] = [s.get(d) or [None, None, None] for d in dates]
    print(f"골프장 {len(out)}/{len(cs)}곳 · 지점 {len(points)}개 · 실패 {failed} · {dates[:1]}~{dates[-1:]}", flush=True)
    if len(out) < len(cs) * 0.8:
        sys.exit("모은 골프장이 너무 적어 올리지 않음")

    body = json.dumps(
        {"generated": dt.datetime.now(KST).isoformat(timespec="minutes"), "dates": dates, "courses": out},
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode()
    if a.dry_run:
        print(len(body), "bytes", body[:400].decode(errors="ignore"))
        return
    sys.path.insert(0, os.path.dirname(__file__))
    from upload import client

    client().put_object(Bucket=os.environ.get("R2_BUCKET", "tripnal-data"), Key="golf/days.json", Body=body, ContentType="application/json")
    print("uploaded golf/days.json", len(body), "bytes", flush=True)


if __name__ == "__main__":
    main()
