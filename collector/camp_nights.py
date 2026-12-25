"""
캠핑홈(/camping) "밤 날씨 순위"용: 캠핑장마다 앞으로의 밤(18시~다음 날 9시) 요약을 R2 camping/nights.json에 올린다.
캠핑장 목록은 src/lib/places.ts, 예보는 사이트의 /api/forecast로 받는다 (장소 페이지와 같은 값).
요약 기준은 src/lib/campNight.ts nightRow와 같다:
  밤 하나 = [가장 나쁜 날씨 코드, 강수 합 mm, 강수확률 최대 %, 돌풍 최대 m/s, 최저기온, 최저 체감, 평균 구름 %, 평균 바람 m/s, 최소 (기온-이슬점)]

환경 변수: CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data), SITE_URL(기본 https://tripnalc.com)
사용: python collector/camp_nights.py [--dry-run]
"""

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
import sys

from golf_days import KST, forecast

PLACES_TS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "lib", "places.ts")
CAMP_RE = re.compile(r'\{ slug: "([^"]+)",[^\n]*? lat: ([\d.]+), lon: ([\d.]+),[^\n]*? leisure: "camping"')


def camps():
    with open(PLACES_TS, encoding="utf-8") as fp:
        out = [{"slug": m[0], "lat": float(m[1]), "lon": float(m[2])} for m in CAMP_RE.findall(fp.read())]
    if len(out) < 20:
        sys.exit(f"캠핑장을 {len(out)}곳만 읽음: places.ts 형식이 바뀌었는지 확인")
    return out


def half_up(x):
    """JS Math.round와 같게 (.5는 위로)"""
    return int((x + 0.5) // 1)


def night_row(slots, following):
    """slots: 자는 날 칸, following: 다음 날 칸"""
    ss = [s for s in slots if s["hour"] >= 18] + [s for s in following if s["hour"] < 9]
    if len(ss) < 5 or all(s.get("temp") is None for s in ss):
        return None
    # 최저기온은 아침 9시 값까지 본다
    until9 = ss + [s for s in following if s["hour"] == 9]
    vals = lambda k, src=ss: [s[k] for s in src if s.get(k) is not None]  # noqa: E731
    top = lambda xs: half_up(max(xs)) if xs else None  # noqa: E731
    low = lambda xs: half_up(min(xs)) if xs else None  # noqa: E731
    clouds, winds = vals("cloud"), vals("wind")
    spreads = [s["temp"] - s["dew"] for s in ss if s.get("temp") is not None and s.get("dew") is not None]
    return [
        max(vals("code"), default=None),
        round(sum(s.get("precip") or 0 for s in ss), 1),
        top(vals("precipProb")),
        top(vals("gust")),
        low(vals("temp", until9)),
        low(vals("feels", until9)),
        half_up(sum(clouds) / len(clouds)) if clouds else None,
        round(sum(winds) / len(winds), 1) if winds else None,
        round(min(spreads), 1) if spreads else None,
    ]


def summarize(fc):
    days = fc.get("days", [])
    return {a["date"]: night_row(a.get("slots") or [], b.get("slots") or []) for a, b in zip(days, days[1:])}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    today = dt.datetime.now(KST).date().isoformat()
    cs = camps()
    by_slug = {}
    with cf.ThreadPoolExecutor(3) as ex:
        futs = {ex.submit(forecast, c["lat"], c["lon"]): c["slug"] for c in cs}
        for fut in cf.as_completed(futs):
            try:
                by_slug[futs[fut]] = summarize(fut.result())
            except Exception as e:  # 한두 곳 실패는 건너뛴다
                print("실패", futs[fut], e, flush=True)
    dates = sorted({d for s in by_slug.values() for d in s if d >= today})
    out = {slug: [s.get(d) for d in dates] for slug, s in by_slug.items()}
    dew = sum(1 for rows in out.values() for r in rows if r and r[8] is not None)
    print(f"캠핑장 {len(out)}/{len(cs)}곳 · {dates[:1]}~{dates[-1:]} · 이슬점 있는 밤 {dew}", flush=True)
    if len(out) < len(cs) * 0.8:
        sys.exit("모은 캠핑장이 너무 적어 올리지 않음")

    body = json.dumps(
        {"generated": dt.datetime.now(KST).isoformat(timespec="minutes"), "dates": dates, "places": out}, ensure_ascii=False, separators=(",", ":")
    ).encode()
    if a.dry_run:
        print(len(body), "bytes", body[:600].decode(errors="ignore"))
        return
    from upload import client

    client().put_object(Bucket=os.environ.get("R2_BUCKET", "tripnal-data"), Key="camping/nights.json", Body=body, ContentType="application/json")
    print("uploaded camping/nights.json", len(body), "bytes", flush=True)


if __name__ == "__main__":
    main()
