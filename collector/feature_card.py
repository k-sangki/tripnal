"""
Threads 기능 소개 글의 링크 미리보기 그림을 만든다 (SK 2026-12-25: 기능 화면 캡처가 미리보기에 뜨고 눌러 보고 싶게).
tripnalc.com 실제 화면을 휴대폰 폭으로 캡처해 1200×630 카드에 넣고 R2 share/{id}.png·share/{id}.json에 올린다.
미리보기 주소는 https://tripnalc.com/t/{id} (src/app/t/[id]/route.ts), 누르면 path 화면으로 간다.

환경 변수: FEATURE_CARD (아래 JSON), R2 시크릿(collector/upload.py와 같음), R2_BUCKET
  {"id": "1226a-golf-tee", "path": "/weather/philos-cc?tee=2026-12-27T12:04",
   "at": ".card >> nth=0"        캡처를 시작할 요소 (Playwright 선택자. 이 요소의 위쪽 끝부터 보인다),
   "click": ["text=일본"]         캡처 전에 누를 것 (선택),
   "tag": "⛳ 골프", "title": "12시 4분 티오프,\\n*후반엔 눈*이래요", "sub": "내 티타임만 넣으면 전반·후반 따로",
   "desc": "미리보기 설명 (선택, 없으면 sub)"}
  title의 줄바꿈은 줄을 나누고 *별표* 사이는 강조색이 된다.
사용: python collector/feature_card.py [--out card.png]   (--out이면 R2에 올리지 않고 파일로만)
"""

import argparse
import base64
import html
import json
import os
import re
import sys

from playwright.sync_api import sync_playwright

SITE = "https://tripnalc.com"
BUCKET = os.environ.get("R2_BUCKET", "tripnal-data")
WIDTH = 400  # 캡처할 휴대폰 화면 폭
PHONE = 480  # 카드 안 휴대폰 폭
PHONE_H = 586

CSS = """
@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css");
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;color:#fff;word-break:keep-all;
  font-family:Pretendard,"Noto Sans KR","Noto Sans CJK KR","Noto Color Emoji",sans-serif;background:linear-gradient(135deg,#0f3d33,#1d5a4a)}
.l{position:absolute;left:64px;top:62px;width:610px}
.tag{display:inline-block;font-weight:700;font-size:32px;background:#ffffff22;border-radius:40px;padding:10px 26px}
h1{font-weight:900;font-size:78px;line-height:1.2;letter-spacing:-3px;margin:34px 0 26px}
em{font-style:normal;color:#52e3a4}
.l p{font-weight:500;font-size:34px;color:#d5ebe3}
.logo{position:absolute;left:64px;bottom:58px;font-weight:900;font-size:38px}
.logo i{color:#52e3a4;font-style:normal}
.ph{position:absolute;right:48px;top:44px;width:480px;height:620px;border-radius:36px 36px 0 0;overflow:hidden;background:#f1f3f5;box-shadow:0 0 0 8px #0a2b24,0 20px 60px #0008}
.ph img{display:block;width:480px}
"""


def check(card):
    for k in ("id", "path", "at", "tag", "title", "sub"):
        if not isinstance(card.get(k), str) or not card[k].strip():
            sys.exit(f"FEATURE_CARD에 {k}가 없음")
    if not re.fullmatch(r"[a-z0-9-]{3,40}", card["id"]):
        sys.exit("id는 영문 소문자·숫자·-만 3~40자")
    if not re.fullmatch(r"/(?![/\\])[^\s\\]*", card["path"]):
        sys.exit("path는 /로 시작하는 사이트 안 주소만")
    return card


def plain(title):
    """미리보기 제목: 별표를 떼고 줄바꿈을 빈칸으로"""
    return re.sub(r"\s+", " ", title.replace("*", "")).strip()


def title_html(title):
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", html.escape(title)).replace("\n", "<br>")


def capture(browser, card):
    """사이트 화면에서 at 요소부터 카드에 보일 만큼만 자른다"""
    ctx = browser.new_context(viewport={"width": WIDTH, "height": 1200}, device_scale_factor=3, is_mobile=True, locale="ko-KR", timezone_id="Asia/Seoul")
    # 처음 온 사람에게 뜨는 안내 창을 끄고, me=1로 방문 통계에서 뺀다
    ctx.add_init_script("try{localStorage.setItem('tripnal-welcome','1')}catch{}")
    page = ctx.new_page()
    page.goto(f"{SITE}{card['path']}{'&' if '?' in card['path'] else '?'}me=1", wait_until="load", timeout=60000)
    page.wait_for_timeout(5000)
    for sel in card.get("click", []):
        page.locator(sel).first.click(timeout=15000)
        page.wait_for_timeout(1500)
    page.locator(card["at"]).first.scroll_into_view_if_needed(timeout=15000)
    page.wait_for_timeout(1500)
    page.evaluate("scrollTo(0,0)")
    # 떠 있는 앱 설치·캡처 버튼이 글자를 가리지 않게 캡처에서만 숨긴다
    page.add_style_tag(content=".fab-bar{display:none!important}")
    box = page.locator(card["at"]).first.bounding_box()
    if not box:
        sys.exit(f"화면에서 {card['at']}를 못 찾음")
    shot = page.screenshot(full_page=True, clip={"x": 0, "y": max(0, box["y"] - 8), "width": WIDTH, "height": PHONE_H * WIDTH / PHONE})
    ctx.close()
    return shot


def render(browser, card, shot):
    page = browser.new_page(viewport={"width": 1200, "height": 630})
    page.set_content(
        f"<!doctype html><meta charset=utf-8><style>{CSS}</style><div class=l><div class=tag>{html.escape(card['tag'])}</div>"
        f"<h1>{title_html(card['title'])}</h1><p>{html.escape(card['sub'])}</p></div><div class=logo>tripnal<i>°</i>c</div>"
        f"<div class=ph><img src='data:image/png;base64,{base64.b64encode(shot).decode()}'></div>"
    )
    page.evaluate("document.fonts.ready")
    if not page.evaluate("document.fonts.load('900 78px Pretendard', '가').then(f => f.length > 0, () => false)"):
        print("경고: Pretendard 글꼴을 못 받아 다른 글꼴로 그림", flush=True)
    page.wait_for_timeout(1000)
    return page.screenshot()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out")
    a = ap.parse_args()
    card = check(json.loads(os.environ.get("FEATURE_CARD") or "{}"))
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        png = render(browser, card, capture(browser, card))
        browser.close()
    if a.out:
        with open(a.out, "wb") as f:
            f.write(png)
        return
    sys.path.insert(0, os.path.dirname(__file__))
    from upload import client

    s3 = client()
    s3.put_object(Bucket=BUCKET, Key=f"share/{card['id']}.png", Body=png, ContentType="image/png")
    meta = {"path": card["path"], "title": plain(card["title"]), "desc": card.get("desc") or card["sub"]}
    s3.put_object(Bucket=BUCKET, Key=f"share/{card['id']}.json", Body=json.dumps(meta, ensure_ascii=False).encode(), ContentType="application/json")
    print(f"미리보기 주소: {SITE}/t/{card['id']}", flush=True)


if __name__ == "__main__":
    main()
