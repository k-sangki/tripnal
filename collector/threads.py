"""
Threads(@트립날씨) 자동 게시. 하루 2번(아침·저녁) 글 1개를 올린다. 링크는 본문에 넣는다.
매일 아침 Claude 예약 작업이 시의성 글(뉴스·절기·시즌)을 대기열(R2 private/threads/queue.json)에 넣으면 그 글을, 없으면 아래 틀 글을 올린다.
같은 실행에서 내 글에 남이 단 댓글에 한 번씩 답글을 단다 (남의 글에 좋아요·댓글은 Meta 약관상 하지 않는다).

- 아침: 개편을 마친 명산(MOUNTAIN_GUIDE) 중 하나의 오늘 정상 날씨 한 줄 + 훅
- 저녁: 목·금은 이번 주말 좋은 곳 TOP3(/weekend), 새 가이드가 나온 날은 가이드 소개, 그 외엔 다른 명산의 내일 날씨
- 날씨 숫자는 R2 weekend/days.json(장소별 16일 하루 요약, collector/weekend.py가 하루 2번 올림)을 쓴다.
- 토큰: 처음엔 시크릿 THREADS_ACCESS_TOKEN을 쓰고, 7일마다 갱신해 R2 private/threads/token.json에 둔다
  (장기 토큰은 60일 만료. 사이트는 private/ 키를 읽지 않는다). 게시 기록·답글 단 댓글도 private/threads/state.json에 둔다.

환경 변수: THREADS_ACCESS_TOKEN(·_JP_·_TW_ 계정별), CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data)
사용: python collector/threads.py --slot morning|evening [--dry-run] [--no-reply]
      python collector/threads.py --slot replies   (댓글 답글만)
"""

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = "https://graph.threads.net/v1.0"
SITE = "https://tripnalc.com"
ROOT = os.path.join(os.path.dirname(__file__), "..")
KST = dt.timezone(dt.timedelta(hours=9))
# 계정: ko(@tripnalc, 한국어), jp(@tripnalc_jp, 일본어), tw(@tripnalc_tw, 대만 번체 중국어). SK 2026-12-06
ACCOUNTS = {
    "ko": {"env": "THREADS_ACCESS_TOKEN", "prefix": "private/threads/", "lang": "ko"},
    "jp": {"env": "THREADS_JP_ACCESS_TOKEN", "prefix": "private/threads/jp/", "lang": "ja"},
    "tw": {"env": "THREADS_TW_ACCESS_TOKEN", "prefix": "private/threads/tw/", "lang": "zh"},
}
ACCOUNT = ACCOUNTS["ko"]
TOKEN_KEY = "private/threads/token.json"
STATE_KEY = "private/threads/state.json"
TOKEN_ENV = "THREADS_ACCESS_TOKEN"
BUCKET = os.environ.get("R2_BUCKET", "tripnal-data")

# ---------- 사이트 자료 읽기 ----------

PLACE_RE = re.compile(
    r'\{ slug: "([^"]+)", name: "([^"]+)", region: "[^"]+", lat: [0-9.]+, lon: [0-9.]+(?:, elevation: ([0-9]+))?, leisure: "([a-z]+)"'
)


def read(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as fp:
        return fp.read()


def places():
    return {m[0]: {"slug": m[0], "name": m[1], "elev": int(m[2]) if m[2] else None, "leisure": m[3]} for m in PLACE_RE.findall(read("src/lib/places.ts"))}


def graduated():
    """구글에 다시 보여주는(개편을 마친) 장소 = MOUNTAIN_GUIDE 키 (src/lib/indexing.ts googleGraduated)"""
    text = read("src/data/mountain-intro.ts")
    body = text.split("export const MOUNTAIN_GUIDE", 1)[1].split("\n};", 1)[0]
    return re.findall(r'^  "([a-z0-9-]+)": \{', body, re.M)


def guides():
    text = read("src/data/guides.ts")
    out = []
    for m in re.finditer(r'slug: "([^"]+)",\s*title: "([^"]+)",\s*h1: "([^"]+)",\s*description:\s*"((?:[^"\\]|\\.)*)",\s*date: "([0-9-]+)"', text):
        out.append({"slug": m[1], "title": m[2], "h1": m[3], "desc": m[4].replace('\\"', '"'), "date": m[5]})
    return out


# ---------- R2 ----------


def r2():
    sys.path.insert(0, os.path.dirname(__file__))
    from upload import client

    return client()


def r2_get(s3, key):
    try:
        return json.loads(s3.get_object(Bucket=BUCKET, Key=key)["Body"].read())
    except s3.exceptions.NoSuchKey:
        return None


def r2_put(s3, key, obj):
    s3.put_object(Bucket=BUCKET, Key=key, Body=json.dumps(obj, ensure_ascii=False).encode(), ContentType="application/json")


# ---------- Threads API ----------


def call(method, path, token, **params):
    params["access_token"] = token
    url = path if path.startswith("https://") else f"{API}/{path}"
    data = None
    if method == "GET":
        url += "?" + urllib.parse.urlencode(params)
    else:
        data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(url, data=data, method=method, headers={"User-Agent": "tripnalc-threads"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="ignore")
        body = body.replace(token, "***")
        raise RuntimeError(f"Threads API {method} {path} {e.code}: {body}") from None


def token(s3):
    """R2에 갱신된 토큰이 있으면 그것, 없으면 시크릿. 7일 넘으면 갱신해 R2에 저장"""
    saved = r2_get(s3, TOKEN_KEY)
    secret = os.environ.get(TOKEN_ENV, "").strip()
    fp = hashlib.sha256(secret.encode()).hexdigest()[:16] if secret else ""
    if saved and fp and saved.get("secret_fp") != fp and saved.get("secret_fp") is not None:
        # 시크릿을 새로 넣었으면(권한 추가 뒤 재발급 등) 저장된 옛 토큰 대신 새 시크릿을 쓴다
        print("새 시크릿 감지, 저장된 토큰 교체", flush=True)
        saved = None
    tok = saved["token"] if saved and saved.get("token") else secret
    if not tok:
        sys.exit(f"{TOKEN_ENV} 시크릿이 없음")
    if not (saved and saved.get("token")):
        # 새로 발급한 토큰은 24시간이 지나야 갱신할 수 있으므로, 처음엔 받은 시각만 적어 두고 7일 뒤 갱신한다
        r2_put(s3, TOKEN_KEY, {"token": secret, "refreshed": time.time(), "secret_fp": fp})
        return secret
    if saved.get("secret_fp") is None and fp:
        # 예전 형식: 지금 시크릿 지문을 기록만 해 둔다(다음부터 바뀌면 교체)
        saved["secret_fp"] = fp
        r2_put(s3, TOKEN_KEY, saved)
    age = time.time() - saved.get("refreshed", 0)
    if age > 7 * 86400:
        try:
            r = call("GET", "https://graph.threads.net/refresh_access_token", tok, grant_type="th_refresh_token")
            tok = r["access_token"]
            r2_put(s3, TOKEN_KEY, {"token": tok, "refreshed": time.time(), "expires_in": r.get("expires_in"), "secret_fp": fp})
            print("토큰 갱신함", flush=True)
        except Exception as e:
            # R2 토큰이 만료됐으면 시크릿으로 다시 시도 (SK가 시크릿을 새로 넣은 경우)
            if saved and secret and secret != tok:
                print("R2 토큰 갱신 실패, 시크릿으로 다시:", e, flush=True)
                r2_put(s3, TOKEN_KEY, {"token": "", "refreshed": 0})
                return token(s3)
            raise
    return tok


def og_image(slug):
    """트립날씨 예보 카드 그림 (공유할 때 뜨는 /api/og 그림, 장소 이름·날씨 아이콘·기온)"""
    lang = ACCOUNT["lang"]
    # 일본·대만 계정은 그 언어 카드로 (대기열 글이 slug만 넘겨도)
    return f"{SITE}/api/og?slug={urllib.parse.quote(slug)}" + ("" if lang == "ko" else f"&lang={lang}")


def publish(tok, text, reply_to=None, image=None):
    params = {"media_type": "IMAGE", "image_url": image, "text": text} if image else {"media_type": "TEXT", "text": text}
    if reply_to:
        params["reply_to_id"] = reply_to
    c = call("POST", "me/threads", tok, **params)
    for attempt in range(5):
        time.sleep(5 + attempt * 5)
        try:
            return call("POST", "me/threads_publish", tok, creation_id=c["id"])["id"]
        except RuntimeError as e:
            if attempt == 4:
                raise
            print("게시 재시도:", e, flush=True)


# ---------- 글 만들기 ----------


def pick(options, seed):
    """날짜·슬롯으로 고르는 고정 무작위 (같은 날 다시 돌려도 같은 글)"""
    h = int(hashlib.sha1(seed.encode()).hexdigest(), 16)
    return options[h % len(options)]


def wind_chill(t, wind_ms):
    if t is None or wind_ms is None:
        return t
    v = wind_ms * 3.6
    if t > 10 or v < 4.8:
        return t
    return 13.12 + 0.6215 * t - 11.37 * v**0.16 + 0.3965 * t * v**0.16


def fmt(x):
    return "-" if x is None else f"{round(x):d}"


SNOW = range(71, 87)
RAINY = set(range(51, 68)) | set(range(80, 83)) | {95, 96, 99}


def mountain_post(p, day, when, seed):
    """명산 정상 날씨 한 줄. when = "오늘" | "내일" """
    name = p["name"]
    elev = f"({p['elev']:,}m)" if p["elev"] else ""
    lo, hi, gust, wind = day.get("tMin"), day.get("tMax"), day.get("gust"), day.get("wind")
    feel = wind_chill(lo, wind)
    rain, prob, code = day.get("rain") or 0, day.get("prob") or 0, day.get("code")
    facts = f"{when} {name}{elev} 정상은 {fmt(lo)}도에서 {fmt(hi)}도 사이예요."
    if feel is not None and lo is not None and feel < lo - 2:
        facts += f" 바람 때문에 체감은 {fmt(feel)}도까지 내려가요."
    if gust is not None and gust >= 10:
        facts += f" 돌풍이 초속 {fmt(gust)}m라 능선에선 몸이 휘청할 정도고요."
    if rain >= 1:
        facts += f" 비나 눈도 {rain:.0f}mm쯤 예보돼 있어요."

    if code in SNOW and rain >= 1:
        hook = pick(["설경 맛집 오픈. 단, 아이젠 없으면 엉덩이 썰매 확정.", "눈꽃 보러 갔다가 눈사람 돼서 내려오는 코스.", "하얀 세상 보장. 스패츠 안 챙기면 양말 젖음도 보장."], seed)
    elif rain >= 5 or prob >= 70:
        hook = pick(["오늘은 산 말고 파전에 막걸리가 맞습니다.", "우비 입고 정상 인증샷? 사진엔 안개만 나옵니다.", "산신령님도 쉬는 날. 다음 맑은 날을 노려요."], seed)
    elif gust is not None and gust >= 15:
        hook = pick(["정상에서 모자 날리면 그 모자는 강원도로 이사 갑니다.", "칼바람 정면승부. 귀마개 없으면 귀가 먼저 하산해요.", "바람이 등산 스틱보다 셉니다. 능선 구간 조심."], seed)
    elif feel is not None and feel <= -10:
        hook = pick(["콧물이 고드름 되는 온도. 핫팩은 두 개가 기본.", "보온병에 뜨거운 물 필수. 컵라면이 인생 라면 되는 날.", "패딩 위에 바람막이까지, 양파처럼 껴입기 추천."], seed)
    elif lo is not None and lo <= 0:
        hook = pick(["정상은 이미 겨울. 산 아래 날씨만 믿고 가면 후회해요.", "아침 계단은 살얼음 주의. 장갑 꼭 챙기세요.", "맑아도 정상은 영하. 얇은 패딩 하나는 배낭에."], seed)
    else:
        hook = pick(["오늘 안 가면 손해 보는 날씨.", "산 타기 딱 좋은 날. 핑계 댈 거리가 없어요.", "정상 인증샷 각. 하늘이 도와주는 날."], seed)
    return f"{facts}\n\n{hook}", f"시간대별 예보랑 코스별 체크포인트는 여기 있어요 {SITE}/weather/{p['slug']}"


LEISURE_LABEL = [("camping", "⛺ 캠핑"), ("hiking", "⛰️ 산"), ("fishing", "🎣 바다낚시")]


def weekend_score(days, leisure):
    """src/lib/weekend.ts weekendScore와 같은 계산"""
    s = 10.0
    rain = sum(d.get("rain") or 0 for d in days)
    prob = max([0] + [d.get("prob") or 0 for d in days])
    gust = max([0] + [d.get("gust") or 0 for d in days])
    hi = max(d["tMax"] if d.get("tMax") is not None else -99 for d in days)
    lo = min(d["tMin"] if d.get("tMin") is not None else 99 for d in days)
    snow = any(d.get("code") is not None and 71 <= d["code"] <= 86 for d in days)
    if not (leisure == "ski" and snow):
        s -= min(5, rain * 0.8) + (2 if prob >= 60 else 1 if prob >= 40 else 0)
    s -= max(0, gust - (6 if leisure in ("fishing", "cycling") else 8)) * 0.35
    if hi > 28:
        s -= (hi - 28) * 0.4
    if leisure != "ski":
        if hi < 15:
            s -= (15 - hi) * 0.25
        if lo < 0:
            s -= -lo * (0.3 if leisure == "camping" else 0.15)
    s -= sum(1 for d in days if d.get("code") in (3, 45, 48)) * 0.3
    return max(0, min(10, round(s, 1)))


def weekend_post(days_data, pl, dates, seed):
    lines = []
    for leisure, label in LEISURE_LABEL:
        ranked = []
        for slug, p in pl.items():
            if p["leisure"] != leisure:
                continue
            by = {d["date"]: d for d in days_data.get(slug, [])}
            ds = [by[x] for x in dates if x in by]
            if len(ds) != len(dates):
                continue
            ranked.append((weekend_score(ds, leisure), -sum(d.get("rain") or 0 for d in ds), p, ds))
        ranked.sort(key=lambda r: (r[0], r[1]), reverse=True)
        if ranked:
            score, _, p, ds = ranked[0]
            lo = min(d["tMin"] for d in ds if d.get("tMin") is not None)
            hi = max(d["tMax"] for d in ds if d.get("tMax") is not None)
            lines.append(f"{label} {p['name']} ({fmt(lo)}~{fmt(hi)}°, {score:.1f}점)")
    if not lines:
        return None
    md = lambda d: f"{int(d[5:7])}/{int(d[8:10])}"
    rng = f"{md(dates[0])}~{md(dates[-1])}" if len(dates) > 1 else md(dates[0])
    hook = pick(["주말에 집에만 있으면 날씨가 서운해해요.", "단톡방에 \"어디 갈래?\" 올라오기 전에 먼저 던지세요.", "주말 계획 없는 사람 손. 여기 정답지 있어요.", "날씨 운 쓰러 가는 주말, 자리 먼저 잡는 사람이 승자."], seed)
    text = f"이번 주말({rng}) 날씨 좋은 곳 1등\n\n" + "\n".join(lines) + f"\n\n{hook}"
    return text, f"캠핑·산·낚시별 순위 전체 보기 {SITE}/weekend"


def guide_post(g, seed):
    hook = pick(["저장해 두면 다음 주말에 써먹는 글.", "이거 알고 가면 동행 중에 날씨 박사 됩니다.", "예보 볼 때 헷갈리던 거, 한 번에 정리했어요."], seed)
    desc = g["desc"]
    if len(desc) > 220:
        desc = desc[:217].rsplit(" ", 1)[0] + "…"
    return f"{g['h1']}\n\n{desc}\n\n{hook}", f"{SITE}/guide/{g['slug']}"


QUEUE_KEY = "private/threads/queue.json"


def enqueue(s3, raw):
    """매일 아침 Claude 예약 작업이 쓴 시의성 글을 대기열에 넣는다. raw = JSON [{"date","slot","text"}]"""
    items = json.loads(raw)
    if isinstance(items, dict):
        items = [items]
    me = next(k for k, v in ACCOUNTS.items() if v is ACCOUNT)
    items = [it for it in items if it.get("account", "ko") == me]  # 한 번에 세 계정 글을 넣을 수 있게
    if not items:
        return
    q = r2_get(s3, QUEUE_KEY) or []
    for it in items:
        date, slot, text, image = it["date"], it["slot"], it["text"].strip(), (it.get("image") or "").strip()
        if slot not in ("morning", "evening", "now") or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) or not text:
            sys.exit(f"대기열 글 형식이 틀림: {it}")
        if len(text) > 500:
            sys.exit(f"Threads 글은 500자까지: {len(text)}자")
        q = [x for x in q if not (x["date"] == date and x["slot"] == slot)] + [{"date": date, "slot": slot, "text": text, "image": image}]
    q = sorted(q, key=lambda x: (x["date"], x["slot"]))[-20:]
    r2_put(s3, QUEUE_KEY, q)
    print("대기열:", [(x["date"], x["slot"]) for x in q], flush=True)


FOREIGN = {
    "ja": {
        "when": {"morning": "今日", "evening": "明日"},
        "line": "{when}の{name}は最低{lo}℃、最高{hi}℃。",
        "rain": "雨か雪が{rain}mmほど降る予報です。",
        "wind": "風が強く、体感はもっと寒く感じそう。",
        "hooks": ["旅行の服装はこれを見てから決めてください。", "韓国旅行中の方、出かける前にチェックを。", "3時間ごとの天気を日本語で見られます。"],
        "link": "3時間ごとの予報",
    },
    "zh": {
        "when": {"morning": "今天", "evening": "明天"},
        "line": "{when}{name}最低{lo}°C、最高{hi}°C。",
        "rain": "預報會下{rain}mm左右的雨或雪。",
        "wind": "風很大，體感會更冷。",
        "hooks": ["去韓國玩的朋友，出門前先看一下。", "穿搭照這個準備就對了。", "每3小時的天氣，中文就能看。"],
        "link": "每3小時預報",
    },
}


def foreign_post(slot, today, days_data, used, seed):
    """일본어·대만 계정 대체 글: 외국어판이 있는 도시(PLACE_TEXT) 중 하나의 오늘/내일 날씨"""
    lang = ACCOUNT["lang"]
    t = FOREIGN[lang]
    text = read("src/data/places-i18n.ts")
    names = dict(re.findall(r'^  "?([a-z0-9-]+)"?: \{\n(?:.*\n)*?    ' + lang + r': \{ name: "([^"]+)"', text, re.M))
    day = today if slot == "morning" else today + dt.timedelta(days=1)
    order = sorted(names, key=lambda x: hashlib.sha1(f"{seed}:{x}".encode()).hexdigest())
    order = [x for x in order if f"city:{x}" not in used] + [x for x in order if f"city:{x}" in used]
    for slug in order:
        d = next((x for x in days_data.get(slug, []) if x["date"] == day.isoformat()), None)
        if not d or d.get("tMin") is None:
            continue
        body = t["line"].format(when=t["when"][slot], name=names[slug], lo=fmt(d["tMin"]), hi=fmt(d.get("tMax")))
        if (d.get("rain") or 0) >= 1:
            body += t["rain"].format(rain=f"{d['rain']:.0f}")
        elif (d.get("gust") or 0) >= 12:
            body += t["wind"]
        return f"city:{slug}", f"{body}\n{pick(t['hooks'], seed)}", f"{t['link']} {SITE}/{lang}/weather/{slug}", f"{SITE}/api/og?slug={slug}&lang={lang}"
    return None


def compose(slot, now, s3, state):
    today = now.date()
    if s3:
        for it in r2_get(s3, QUEUE_KEY) or []:
            if it["date"] == today.isoformat() and it["slot"] == slot:
                img = it.get("image") or ""
                return f"queue:{it['date']}:{slot}", it["text"], "", (img if img.startswith("https://") else og_image(img) if img else None)
    seed = f"{today.isoformat()}:{slot}"
    pl = places()
    grads = [s for s in graduated() if s in pl]
    data = r2_get(s3, "weekend/days.json") if s3 else json.load(open(os.environ["DAYS_JSON"], encoding="utf-8"))
    days_data = (data or {}).get("places", {})
    used = {h.get("key") for h in state.get("posts", [])[-6:]}
    if ACCOUNT["lang"] != "ko":
        # jp·tw는 그날 쓴 글만 올린다(SK 12/9: 틀 글 대신 저녁 직전에 쓴 최신 글). 틀 글 foreign_post는 안 씀
        return None

    if slot == "evening":
        wd = today.weekday()  # 월=0
        if wd in (3, 4):  # 목·금: 이번 주말 TOP3
            sat = today + dt.timedelta(days=5 - wd)
            dates = [sat.isoformat(), (sat + dt.timedelta(days=1)).isoformat()]
            r = weekend_post(days_data, pl, dates, seed)
            if r:
                return f"weekend:{dates[0]}:{wd}", *r, None
        posted = {h.get("key") for h in state.get("posts", [])}
        for g in sorted(guides(), key=lambda g: g["date"], reverse=True):
            if g["date"] >= (today - dt.timedelta(days=2)).isoformat() and f"guide:{g['slug']}" not in posted:
                return f"guide:{g['slug']}", *guide_post(g, seed), None

    when, day = ("오늘", today) if slot == "morning" else ("내일", today + dt.timedelta(days=1))
    # 최근 글에 안 나온 명산을 날짜로 돌려가며
    order = sorted(grads, key=lambda s: hashlib.sha1(f"{seed}:{s}".encode()).hexdigest())
    order = [s for s in order if f"mountain:{s}" not in used] + [s for s in order if f"mountain:{s}" in used]
    for slug in order:
        d = next((x for x in days_data.get(slug, []) if x["date"] == day.isoformat()), None)
        if d:
            return f"mountain:{slug}", *mountain_post(pl[slug], d, when, seed), og_image(slug)
    return None


# ---------- 댓글 답글 ----------

REPLY_THANKS = ["댓글 고마워요 🙂", "들러 주셔서 고마워요!", "반가워요 🙌", "좋은 말씀 고마워요!"]


def answer_replies(tok, state, dry):
    """최근 내 글 10개에 남이 단 댓글(바로 아래 댓글)에 한 번씩 답글. 한 번에 최대 8개"""
    me = call("GET", "me", tok, fields="id,username")
    done = set(state.get("answered", []))
    posts = call("GET", "me/threads", tok, fields="id,text,timestamp", limit=10).get("data", [])
    sent = 0
    for post in posts:
        m = re.search(r"https://tripnalc\.com/\S+", state.get("links", {}).get(post["id"], ""))
        link = m.group(0) if m else None
        replies = call("GET", f"{post['id']}/replies", tok, fields="id,text,username,is_reply_owned_by_me,hide_status").get("data", [])
        for r in replies:
            if r["id"] in done or r.get("is_reply_owned_by_me") or r.get("username") == me.get("username"):
                continue
            if r.get("hide_status") not in (None, "NOT_HUSHED", "UNHUSHED"):
                done.add(r["id"])
                continue
            text = r.get("text") or ""
            if ACCOUNT["lang"] == "ja":
                msg = "コメントありがとうございます！" + (f" 天気はこちらから {link}" if ("?" in text or "？" in text) else "")
            elif ACCOUNT["lang"] == "zh":
                msg = "謝謝留言！" + (f" 天氣可以看這裡 {link}" if ("?" in text or "？" in text) else "")
            elif "?" in text or "？" in text:
                msg = "좋은 질문이에요! 장소를 검색하면 3시간 간격 예보를 바로 볼 수 있어요" + (f" 👉 {link}" if link else f" 👉 {SITE}")
            else:
                msg = pick(REPLY_THANKS, r["id"]) + " 주말 날씨 궁금한 곳 있으면 편하게 물어봐 주세요."
            print("답글:", r.get("username"), "|", text[:40], "→", msg, flush=True)
            if not dry:
                publish(tok, msg, reply_to=r["id"])
            done.add(r["id"])
            sent += 1
            if sent >= 8:
                break
        if sent >= 8:
            break
    state["answered"] = list(done)[-500:]


EVENING_ONLY = {"jp", "tw"}


# 반응하러 갈 글 찾기(키워드 검색). 자동으로 좋아요·댓글은 하지 않고 목록만 보여 준다(Meta 약관).
FIND_TERMS = {
    "ko": ["캠핑 날씨", "등산 날씨", "낚시 물때", "주말 여행 날씨", "차박", "백패킹"],
    "jp": ["韓国旅行 天気", "ソウル旅行", "釜山旅行", "済州島 旅行", "韓国 服装"],
    "tw": ["韓國旅遊 天氣", "首爾自由行", "釜山自由行", "濟州島 旅遊", "韓國 穿搭"],
}


def find_posts(tok, account, out=None):
    fields = "id,text,permalink,timestamp,username,has_replies,is_reply"
    seen, rows = set(), []
    for q in FIND_TERMS[account]:
        try:
            r = call("GET", "keyword_search", tok, q=q, search_type="RECENT", fields=fields, limit=15)
        except RuntimeError as e:
            print(f"검색 실패 ({q}):", e, flush=True)
            if "permission" in str(e).lower() or " 10" in str(e) or "(#10)" in str(e):
                print("threads_keyword_search 권한(고급 액세스)이 아직 없는 것으로 보임", flush=True)
                break
            continue
        for p in r.get("data", []):
            if p["id"] in seen or p.get("is_reply"):
                continue
            seen.add(p["id"])
            rows.append((q, p))
    lines = [f"## 반응하러 갈 글 ({account}, {len(rows)}개)", "",
             "직접 읽고 도움이 될 때만 손으로 반응하세요. 자동 반응은 하지 않습니다.", ""]
    for q, p in rows:
        txt = re.sub(r"\s+", " ", p.get("text") or "")[:120]
        lines.append(f"- [{q}] @{p.get('username','?')} {p.get('timestamp','')[:16]} — {txt} ({p.get('permalink','')})")
    body = "\n".join(lines) + "\n"
    print(body, flush=True)
    path = out or os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as f:
            f.write(body)
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--slot", choices=["auto", "morning", "evening", "now", "replies", "find"], default="auto")
    ap.add_argument("--account", choices=list(ACCOUNTS), default="ko")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--no-reply", action="store_true", help="댓글 답글은 건너뜀")
    ap.add_argument("--enqueue", default=os.environ.get("THREADS_QUEUE", ""), help="대기열에 넣을 글 JSON")
    ap.add_argument("--local", action="store_true", help="R2 없이 DAYS_JSON 파일로 글만 미리보기")
    a = ap.parse_args()
    global ACCOUNT, TOKEN_KEY, STATE_KEY, QUEUE_KEY, TOKEN_ENV
    ACCOUNT = ACCOUNTS[a.account]
    TOKEN_ENV = ACCOUNT["env"]
    TOKEN_KEY, STATE_KEY, QUEUE_KEY = (ACCOUNT["prefix"] + n for n in ("token.json", "state.json", "queue.json"))
    now = dt.datetime.now(KST)
    if a.slot == "auto":
        # 예약 실행이 늦게 시작돼도 아침 글이 점심에, 저녁 글이 한밤에 올라가지 않게 시각으로 고른다
        a.slot = "morning" if 5 <= now.hour < 11 else "evening" if 17 <= now.hour < 23 else "replies"
        print("slot:", a.slot, flush=True)
    if a.account in EVENING_ONLY and a.slot == "morning":
        # jp·tw는 하루 1개, 현지 저녁에만 (SK 12/9: X 계정처럼). 아침 실행은 답글만
        print("이 계정은 저녁 글만 올림", flush=True)
        a.slot = "replies"

    if a.local:
        r = compose(a.slot, now, None, {})
        print(json.dumps(r, ensure_ascii=False, indent=1))
        return

    if not os.environ.get(TOKEN_ENV) and not a.dry_run:
        print(f"{TOKEN_ENV} 시크릿이 아직 없어 건너뜀", flush=True)
        return
    s3 = r2()
    if a.enqueue.strip():
        enqueue(s3, a.enqueue)
    state = r2_get(s3, STATE_KEY) or {}
    slot_key = f"{now.date().isoformat()}:{a.slot}"
    if a.slot not in ("replies", "find") and slot_key in state.get("slots", []):
        print("이 시간대 글은 이미 올림:", slot_key, flush=True)
        a.slot = "replies"
    tok = None if a.dry_run and not os.environ.get(TOKEN_ENV) else token(s3)

    if a.slot == "find":
        find_posts(tok, a.account)
        return

    if a.slot != "replies":
        r = compose(a.slot, now, s3, state)
        if not r and a.account in EVENING_ONLY:
            print("오늘 대기열 글이 아직 없음, 건너뜀 (매일 글 작업이 쓰고 바로 올림)", flush=True)
            a.slot = "replies"
        elif not r:
            sys.exit("올릴 글을 만들지 못함 (weekend/days.json 확인)")
    if a.slot != "replies":
        key, text, link, image = r
        # 링크는 본문에 바로 (SK 12/6: 광고처럼 안 보이려고 애쓸 필요 없음)
        text = f"{text}\n\n{link}" if link else text
        print(f"[{key}]\n{text}\n(그림: {image})", flush=True)
        if not a.dry_run:
            try:
                pid = publish(tok, text, image=image)
            except RuntimeError as e:
                if not image:
                    raise
                print("그림 게시 실패, 글만 올림:", e, flush=True)
                pid = publish(tok, text)
            state.setdefault("posts", []).append({"id": pid, "key": key, "at": now.isoformat(timespec="minutes")})
            state["posts"] = state["posts"][-200:]
            m = re.search(r"https://tripnalc\.com\S*", text)
            state.setdefault("links", {})[pid] = m.group(0) if m else SITE
            state["links"] = dict(list(state["links"].items())[-30:])
            state["slots"] = (state.get("slots", []) + [slot_key])[-60:]
            print("게시함", pid, flush=True)

    if tok and not a.no_reply:
        try:
            answer_replies(tok, state, a.dry_run)
        except Exception as e:  # 답글 실패로 게시 기록을 잃지 않게
            print("답글 실패:", e, flush=True)
    if not a.dry_run:
        r2_put(s3, STATE_KEY, state)


if __name__ == "__main__":
    main()
