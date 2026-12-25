"""
전국 캠핑장 목록과 시설 정보를 R2 camping/에 올린다 (한국관광공사 고캠핑 공개 자료, 이용허락 제한 없음).
  camping/camps.json      목록: [고캠핑 번호, 이름, "경기 가평군", 위도, 경도, 표시 비트] (운영 중이고 좌표가 있는 곳만)
  camping/camps/{n}.json  시설 정보: 번호를 SHARDS로 나눈 나머지마다 파일 하나 {번호: {...}}
표시 비트와 칸 이름은 src/lib/camps.ts와 같다.

환경 변수: KHOA_API_KEY(공공데이터포털 인증키), CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data)
사용: python collector/gocamping.py [--dry-run] [--out 폴더]
"""

import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = "https://apis.data.go.kr/B551011/GoCamping/basedList"
KST = dt.timezone(dt.timedelta(hours=9))
SHARDS = 64
PAGE = 1000

SIDO = {
    "서울": "서울", "경기": "경기", "인천": "인천", "강원": "강원", "세종": "세종", "대전": "대전", "대구": "대구", "부산": "부산", "울산": "울산", "광주": "광주", "제주": "제주",
    "충청북": "충북", "충북": "충북", "충청남": "충남", "충남": "충남", "전라북": "전북", "전북": "전북", "전라남": "전남", "전남": "전남",
    "경상북": "경북", "경북": "경북", "경상남": "경남", "경남": "경남",
}  # fmt: skip
GWANGJU = {"동구", "서구", "남구", "북구", "광산구"}
BOTTOM = ["잔디", "파쇄석", "데크", "자갈", "맨흙"]
# 바다에 닿은 시·군·구. 자료의 "해변"·"섬"에는 강변과 강 섬(여주 강천섬 등)도 섞여 있어 이곳만 바다로 본다
COAST = {
    "경기": "화성시 안산시 시흥시 김포시 평택시",
    "인천": "강화군 옹진군 중구 영종구 제물포구 서구 서해구 연수구 남동구 동구 미추홀구",
    "강원": "고성군 속초시 양양군 강릉시 동해시 삼척시",
    "충남": "당진시 서산시 태안군 홍성군 보령시 서천군",
    "전북": "군산시 김제시 부안군 고창군",
    "전남": "영광군 함평군 무안군 목포시 신안군 영암군 해남군 진도군 완도군 강진군 장흥군 보성군 고흥군 순천시 여수시 광양시",
    "경남": "하동군 남해군 사천시 고성군 통영시 거제시 창원시",
    "부산": "강서구 사하구 서구 중구 동구 영도구 남구 수영구 해운대구 기장군",
    "울산": "울주군 남구 동구 북구",
    "경북": "경주시 포항시 영덕군 울진군 울릉군",
}
PUBLIC = {"공립", "지자체", "국립", "국립공원", "자연휴양림", "국민여가"}


def fetch():
    key = urllib.parse.unquote(os.environ["KHOA_API_KEY"].strip())
    rows, page = [], 1
    while True:
        q = urllib.parse.urlencode({"serviceKey": key, "numOfRows": PAGE, "pageNo": page, "MobileOS": "ETC", "MobileApp": "app", "_type": "json"})
        for attempt in range(4):
            try:
                with urllib.request.urlopen(f"{API}?{q}", timeout=60) as r:
                    body = json.loads(r.read())["response"]["body"]
                break
            except Exception as e:  # 주소에 인증키가 들어 있으므로 오류 종류만 남긴다
                print("다시 시도", page, type(e).__name__, getattr(e, "code", ""), flush=True)
                if attempt == 3:
                    sys.exit("고캠핑 자료를 받지 못함")
                time.sleep(10 * (attempt + 1))
        items = body.get("items") or {}
        got = items.get("item", []) if isinstance(items, dict) else []
        rows += got
        if not got or len(rows) >= int(body["totalCount"]):
            return rows
        page += 1


def text(r, k):
    return re.sub(r"\s+", " ", str(r.get(k) or "")).strip()


def parts(r, k):
    return [x.strip() for x in text(r, k).split(",") if x.strip()]


def count(r, k):
    try:
        return max(0, int(float(r.get(k) or 0)))
    except ValueError:
        return 0


def region(r):
    """ "경기 가평군". 시·군·구 칸이 비면 주소에서 찾는다 """
    do = text(r, "doNm")
    gu = text(r, "sigunguNm")
    addr = text(r, "addr1").split(" ")
    if not gu and len(addr) > 1 and re.search(r"[시군구]$", addr[1]):
        gu = addr[1]
    if do.startswith("전남광주"):
        short = "광주" if gu in GWANGJU else "전남"
    else:
        short = next((v for k, v in SIDO.items() if do.startswith(k)), None)
    if not short:
        return None
    return short if short == "세종" or not gu else f"{short} {gu}"


def web(url):
    """http(s) 주소만. 앞을 빼고 적은 곳은 붙여 준다"""
    if re.match(r"^(www\.)?[\w-]+(\.[\w-]+)+(/\S*)?$", url):
        url = f"http://{url}"
    return url if re.match(r"^https?://[^\s/\"'<>]+\.[^\s\"'<>]+$", url) else None


def by_sea(reg):
    sido, _, gu = reg.partition(" ")
    return sido == "제주" or gu in COAST.get(sido, "").split()


def flags(r, reg):
    where, kinds, pet, facil = parts(r, "lctCl"), text(r, "induty"), text(r, "animalCmgCl"), parts(r, "sbrsCl")
    any_of = lambda *xs: any(x in where for x in xs)  # noqa: E731
    bits = [
        any_of("해변", "섬") and by_sea(reg),
        any_of("계곡"),
        any_of("강", "호수"),
        any_of("산", "숲"),
        any_of("도심"),
        "일반야영장" in kinds,
        "자동차야영장" in kinds,
        "글램핑" in kinds or count(r, "glampSiteCo") > 0,
        "카라반" in kinds or count(r, "caravSiteCo") > 0,
        pet.startswith("가능"),
        "소형견" in pet,
        "겨울" in parts(r, "operPdCl"),
        text(r, "facltDivNm") in PUBLIC,
        "전기" in facil,
        # 운영 계절이 적혀 있는데 그 계절이 빠진 곳
        *(bool(parts(r, "operPdCl")) and x not in parts(r, "operPdCl") for x in ("봄", "여름", "가을", "겨울")),
    ]
    return sum(1 << i for i, b in enumerate(bits) if b)


def detail(r):
    d = {
        "addr": " ".join(x for x in (text(r, "addr1"), text(r, "addr2")) if x),
        "tel": text(r, "tel"),
        "home": web(text(r, "homepage")),
        "book": web(text(r, "resveUrl")),
        "bookBy": parts(r, "resveCl"),
        "kinds": [x for x in parts(r, "induty") if x in ("일반야영장", "자동차야영장", "글램핑", "카라반")],
        # 일반·자동차·글램핑·카라반·개인 카라반 자리 수
        "sites": [count(r, k) for k in ("gnrlSiteCo", "autoSiteCo", "glampSiteCo", "caravSiteCo", "indvdlCaravSiteCo")],
        "ground": [name for i, name in enumerate(BOTTOM, 1) if count(r, f"siteBottomCl{i}") > 0],
        "toilet": count(r, "toiletCo"),
        "shower": count(r, "swrmCo"),
        "sink": count(r, "wtrplCo"),
        "fire": text(r, "brazierCl"),
        "has": [x.replace("마트.편의점", "매점") for x in parts(r, "sbrsCl")],
        "near": parts(r, "posblFcltyCl"),
        "rent": parts(r, "eqpmnLendCl"),
        "pet": text(r, "animalCmgCl"),
        "season": parts(r, "operPdCl"),
        "days": text(r, "operDeCl") if text(r, "operDeCl") in ("평일+주말", "주말", "평일") else "",
        "intro": text(r, "intro") or text(r, "lineIntro"),
        "at": text(r, "modifiedtime")[:10],
    }
    if not any(d["sites"]):
        d.pop("sites")
    return {k: v for k, v in d.items() if v}


def build(rows):
    camps, shards = [], {}
    for r in rows:
        if text(r, "manageSttus") != "운영" or not re.fullmatch(r"\d+", str(r.get("contentId"))):
            continue
        try:
            lat, lon = round(float(r["mapY"]), 4), round(float(r["mapX"]), 4)
        except (TypeError, ValueError):
            continue
        reg = region(r)
        if not reg or not (33 < lat < 38.7 and 124.5 < lon < 132):
            continue
        cid = int(r["contentId"])
        # "(주)" 같은 회사 표시는 이름에서 뺀다
        name = re.sub(r"^\(주\)\s*|^㈜\s*|\s*\(주\)$|\s*㈜$", "", text(r, "facltNm"))
        camps.append([cid, name, reg, lat, lon, flags(r, reg)])
        shards.setdefault(cid % SHARDS, {})[cid] = detail(r)
    camps.sort(key=lambda c: (c[2], c[1]))
    return camps, shards


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--out", help="R2 대신 이 폴더에 쓴다")
    ap.add_argument("--rows", help="API 대신 읽을 원자료 JSON")
    a = ap.parse_args()

    if a.rows:
        with open(a.rows, encoding="utf-8") as fp:
            rows = json.load(fp)
    else:
        rows = fetch()
    camps, shards = build(rows)
    print(f"받은 곳 {len(rows)} · 올릴 곳 {len(camps)}", flush=True)
    if len(camps) < 2000:
        sys.exit("캠핑장이 너무 적어 올리지 않음")
    generated = dt.datetime.now(KST).isoformat(timespec="minutes")
    files = {"camping/camps.json": {"generated": generated, "camps": camps}, **{f"camping/camps/{n}.json": s for n, s in shards.items()}}
    blobs = {k: json.dumps(v, ensure_ascii=False, separators=(",", ":")).encode() for k, v in files.items()}
    print(f"목록 {len(blobs['camping/camps.json'])} bytes · 전체 {sum(map(len, blobs.values()))} bytes", flush=True)
    if a.dry_run:
        return
    if a.out:
        for k, b in blobs.items():
            path = os.path.join(a.out, k)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as fp:
                fp.write(b)
        return
    from upload import client

    s3, bucket = client(), os.environ.get("R2_BUCKET", "tripnal-data")
    # 목록은 시설 정보를 다 올린 뒤에 바꾼다
    for k in sorted(blobs, key=lambda k: k == "camping/camps.json"):
        s3.put_object(Bucket=bucket, Key=k, Body=blobs[k], ContentType="application/json")
    print("uploaded", len(blobs), "files", flush=True)


if __name__ == "__main__":
    main()
