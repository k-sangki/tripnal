"""
해외홈(/overseas) "주말 해외 도시 날씨 순위"용: 여행지마다 16일 하루 요약을 R2 overseas/days.json에 올린다.
여행지 목록은 src/data/overseas.json, 예보는 사이트의 /api/forecast로 받는다 (도시 페이지와 같은 값, 현지 날짜).
하루 요약 모양은 weekend/days.json(collector/weekend.py)과 같다.

환경 변수: CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data), SITE_URL(기본 https://tripnalc.com)
사용: python collector/overseas_days.py [--dry-run] [--limit N]
"""

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import sys

from golf_days import KST, forecast
from weekend import day_summary

OVERSEAS_JSON = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "overseas.json")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args()

    with open(OVERSEAS_JSON, encoding="utf-8") as fp:
        cities = json.load(fp)[: a.limit or None]
    out, failed = {}, 0
    with cf.ThreadPoolExecutor(3) as ex:
        futs = {ex.submit(forecast, c["lat"], c["lon"]): c["slug"] for c in cities}
        for fut in cf.as_completed(futs):
            try:
                out[futs[fut]] = [day_summary(d) for d in fut.result().get("days", [])]
            except Exception as e:  # 한두 곳 실패는 건너뛴다
                print("실패", futs[fut], e, flush=True)
                failed += 1
    print(f"해외 {len(out)}/{len(cities)}곳 · 실패 {failed}", flush=True)
    if len(out) < len(cities) * 0.8:
        sys.exit("모은 여행지가 너무 적어 올리지 않음")

    body = json.dumps(
        {"generated": dt.datetime.now(KST).isoformat(timespec="minutes"), "places": out}, ensure_ascii=False, separators=(",", ":")
    ).encode()
    if a.dry_run:
        print(len(body), "bytes", body[:400].decode(errors="ignore"))
        return
    from upload import client

    client().put_object(Bucket=os.environ.get("R2_BUCKET", "tripnal-data"), Key="overseas/days.json", Body=body, ContentType="application/json")
    print("uploaded overseas/days.json", len(body), "bytes", flush=True)


if __name__ == "__main__":
    main()
