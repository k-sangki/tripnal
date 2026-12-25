"""
Threads(@tripnalc.kr) 게시. 매일 Claude 예약 작업이 그날 글을 써서 threads.yml을 실행하면 그 글을 바로 올린다.
정해진 시각에 저절로 도는 예약은 없고, 글이 없으면 아무것도 올리지 않는다 (틀 글 없음, SK 12/6 "뻔한 이야기 금지").

- 새 계정이 잠기지 않게 하루 DAILY_LIMIT개까지만 올린다 (옛 계정 3개는 2026-12-07~09에 잠겨 버림).
- 올리기 전에 토큰 주인이 USERNAME인지 확인하고, 다르면 멈춘다 (옛 계정·다른 계정에 잘못 올리지 않게).
- 토큰: 시크릿 THREADS_ACCESS_TOKEN으로 시작해 7일마다 갱신, R2 private/threads/kr/token.json에 둔다
  (장기 토큰은 60일 만료. 사이트는 private/ 키를 읽지 않는다). 게시 기록은 같은 곳 state.json.
- 남의 글에 좋아요·댓글은 하지 않는다 (Meta 약관).

환경 변수: THREADS_ACCESS_TOKEN, THREADS_TEXT(글), THREADS_IMAGE(장소 slug 또는 https 주소, 선택),
          THREADS_LINK(미리보기 카드로 붙일 tripnalc.com 주소, 선택. 그림과 같이 쓸 수 없음: Threads는 글만 있는 게시물에만 미리보기를 보여 준다),
          CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data)
사용: python collector/threads.py --action check|post|replies [--dry-run]
      check = 토큰 계정 이름만 확인, replies = 내 글에 달린 댓글에 한 번씩 답글
"""

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://graph.threads.net/v1.0"
SITE = "https://tripnalc.com"
KST = dt.timezone(dt.timedelta(hours=9))
USERNAME = "tripnalc.kr"
DAILY_LIMIT = 2  # 아침·저녁 (SK 12/25)
TOKEN_ENV = "THREADS_ACCESS_TOKEN"
TOKEN_KEY = "private/threads/kr/token.json"
STATE_KEY = "private/threads/kr/state.json"
BUCKET = os.environ.get("R2_BUCKET", "tripnal-data")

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


def publish(tok, text, reply_to=None, image=None, link=None):
    params = {"media_type": "IMAGE", "image_url": image, "text": text} if image else {"media_type": "TEXT", "text": text}
    if link:
        params["link_attachment"] = link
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


# ---------- 댓글 답글 ----------

REPLY_THANKS = ["댓글 고마워요 🙂", "들러 주셔서 고마워요!", "반가워요 🙌", "좋은 말씀 고마워요!"]


def answer_replies(tok, state, me, dry):
    """최근 내 글 10개에 남이 단 댓글(바로 아래 댓글)에 한 번씩 답글. 한 번에 최대 8개"""
    done = set(state.get("answered", []))
    posts = call("GET", "me/threads", tok, fields="id,text,timestamp", limit=10).get("data", [])
    sent = 0
    for post in posts:
        m = re.search(r"https://tripnalc\.com/\S+", state.get("links", {}).get(post["id"], ""))
        link = m.group(0) if m else None
        replies = call("GET", f"{post['id']}/replies", tok, fields="id,text,username,is_reply_owned_by_me,hide_status").get("data", [])
        for r in replies:
            if r["id"] in done or r.get("is_reply_owned_by_me") or r.get("username") == me:
                continue
            if r.get("hide_status") not in (None, "NOT_HUSHED", "UNHUSHED"):
                done.add(r["id"])
                continue
            text = r.get("text") or ""
            if "?" in text or "？" in text:
                msg = "좋은 질문이에요! 장소를 검색하면 3시간 간격 예보를 바로 볼 수 있어요" + (f" 👉 {link}" if link else f" 👉 {SITE}")
            else:
                msg = REPLY_THANKS[sum(map(ord, r["id"])) % len(REPLY_THANKS)] + " 주말 날씨 궁금한 곳 있으면 편하게 물어봐 주세요."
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


# ---------- 게시 ----------


def image_url(image):
    """장소 slug면 그 장소 예보 카드 그림, https 주소면 그대로"""
    if not image or image.startswith("https://"):
        return image or None
    return f"{SITE}/og?slug={urllib.parse.quote(image)}"


def post(tok, state, text, image, link, now, dry):
    if not text:
        sys.exit("올릴 글(THREADS_TEXT)이 비어 있음")
    if len(text) > 500:
        sys.exit(f"Threads 글은 500자까지: {len(text)}자")
    if link and image:
        sys.exit("그림을 붙이면 링크 미리보기가 안 뜸. THREADS_IMAGE와 THREADS_LINK 중 하나만")
    if link and not link.startswith(f"{SITE}/"):
        sys.exit(f"THREADS_LINK는 {SITE}/ 주소만")
    today = now.date().isoformat()
    if sum(p["at"].startswith(today) for p in state.get("posts", [])) >= DAILY_LIMIT:
        sys.exit(f"오늘({today})은 이미 {DAILY_LIMIT}개 올림")
    print(f"{text}\n(그림: {image}, 미리보기: {link})", flush=True)
    if dry:
        return
    pid = publish(tok, text, image=image, link=link)
    state["posts"] = (state.get("posts", []) + [{"id": pid, "at": now.isoformat(timespec="minutes")}])[-200:]
    m = re.search(r"https://tripnalc\.com\S*", text)
    state.setdefault("links", {})[pid] = link or (m.group(0) if m else SITE)
    state["links"] = dict(list(state["links"].items())[-30:])
    print("게시함", pid, flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--action", choices=["check", "post", "replies"], default="check")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    s3 = r2()
    tok = token(s3)
    me = call("GET", "me", tok, fields="id,username").get("username")
    print("토큰 계정:", me, flush=True)
    if me != USERNAME:
        sys.exit(f"토큰이 {USERNAME} 계정 것이 아님. 시크릿 {TOKEN_ENV}을 확인")
    if a.action == "check":
        return
    state = r2_get(s3, STATE_KEY) or {}
    if a.action == "post":
        post(tok, state, os.environ.get("THREADS_TEXT", "").strip(), image_url(os.environ.get("THREADS_IMAGE", "").strip()), os.environ.get("THREADS_LINK", "").strip() or None, dt.datetime.now(KST), a.dry_run)
    else:
        answer_replies(tok, state, me, a.dry_run)
    if not a.dry_run:
        r2_put(s3, STATE_KEY, state)


if __name__ == "__main__":
    main()
