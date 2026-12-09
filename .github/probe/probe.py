"""읽기 전용 점검: 대표 URL UA 비교, 사이트맵 전체 상태·링크 구조, OG 응답. IP·비밀값은 출력하지 않는다."""
import re, time, json, urllib.request, urllib.error, concurrent.futures as cf
from collections import Counter
from html import unescape

B = "https://tripnalc.com"
UA = {
    "chrome": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "yeti": "Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)",
    "yeti_m": "Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1 (compatible; Yeti/1.1; +https://naver.me/spd)",
}


class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


op = urllib.request.build_opener(NoRedir)


def get(url, ua):
    req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept": "text/html,*/*", "Accept-Language": "ko-KR,ko;q=0.9"})
    t = time.time()
    try:
        r = op.open(req, timeout=30)
        body, st, h = r.read(), r.status, r.headers
    except urllib.error.HTTPError as e:
        body, st, h = e.read(), e.code, e.headers
    except Exception as e:
        return {"status": "ERR " + type(e).__name__, "ms": int((time.time() - t) * 1000), "h": {}, "body": b""}
    return {"status": st, "ms": int((time.time() - t) * 1000), "h": h, "body": body}


def hv(r, k):
    return r["h"].get(k) if r["h"] else None


def meta(html):
    head = html.split("</head>")[0]
    f = lambda p: (re.search(p, head, re.I) or [None, None])[1]
    rest = html.split("</head>", 1)[1] if "</head>" in html else ""
    return {
        "title": (f(r"<title>(.*?)</title>") or "")[:50],
        "canonical": f(r'<link rel="canonical" href="([^"]+)"'),
        "robots": f(r'<meta name="robots" content="([^"]+)"'),
        "googlebot": f(r'<meta name="googlebot" content="([^"]+)"'),
        "desc": (f(r'<meta name="description" content="([^"]+)"') or "")[:40],
        "og_image": f(r'<meta property="og:image" content="([^"]+)"'),
        "h1": bool(re.search(r"<h1", html)),
        "tr": len(re.findall(r"<tr", html)),
        "meta_in_body": len(re.findall(r'<meta name="(?:robots|googlebot|description)"|<link rel="canonical"', rest)),
        "text_kb": len(re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", "", html, flags=re.S)) // 1024,
    }


def links(html):
    out = set()
    for m in re.finditer(r'<a\b[^>]*\bhref="([^"]+)"', html):
        u = unescape(m.group(1)).split("#")[0]
        if u.startswith(B):
            u = u[len(B):] or "/"
        if u.startswith("/"):
            out.add(u.split("?")[0])
    return out


print("## 1. 대표 URL UA별 비교 (UA만 바꾼 요청, 실제 네이버 방문 아님)")
REP = ["/golf", "/golf/gyeonggi", "/weather/philos-cc", "/weather/jaeil-cc", "/weather/nambu-cc", "/robots.txt", "/sitemap.xml"]
for p in REP:
    for name, ua in UA.items():
        for i in (1, 2):
            r = get(B + p, ua)
            line = {"path": p, "ua": name, "try": i, "status": r["status"], "ms": r["ms"], "loc": hv(r, "location"),
                    "ctype": hv(r, "content-type"), "x-robots": hv(r, "x-robots-tag"), "cf-cache": hv(r, "cf-cache-status"),
                    "age": hv(r, "age"), "cache-control": hv(r, "cache-control"), "bytes": len(r["body"])}
            if p.startswith(("/golf", "/weather")) and r["body"]:
                html = r["body"].decode("utf8", "replace")
                line.update(meta(html))
                ls = links(html)
                line["a_links"] = len(ls)
                line["a_weather"] = len([l for l in ls if l.startswith("/weather/")])
                line["a_golf"] = len([l for l in ls if l.startswith("/golf")])
            print(json.dumps(line, ensure_ascii=False))

r = get(B + "/robots.txt", UA["yeti"])
print("--- robots.txt 원문 ---")
print(r["body"].decode("utf8", "replace"))
for u in ["https://www.tripnalc.com/weather/philos-cc", "http://tripnalc.com/weather/philos-cc", B + "/weather/philos-cc/", B + "/weather/PHILOS-CC", B + "/weather/philos-cc?from=golf"]:
    r = get(u, UA["yeti"])
    extra = meta(r["body"].decode("utf8", "replace")).get("canonical") if r["status"] == 200 else None
    print("변형", u, "→", r["status"], hv(r, "location"), "canonical", extra)

print("\n## 2. OG 이미지 실제 응답")
for p in ["/api/og?slug=philos-cc", "/api/og?slug=jaeil-cc", "/og?slug=philos-cc"]:
    for name in ("chrome", "yeti"):
        r = get(B + p, UA[name])
        print(json.dumps({"path": p, "ua": name, "status": r["status"], "ms": r["ms"], "ctype": hv(r, "content-type"),
                          "bytes": len(r["body"]), "png": r["body"][:4] == b"\x89PNG", "x-robots": hv(r, "x-robots-tag"),
                          "cf-cache": hv(r, "cf-cache-status")}, ensure_ascii=False))

print("\n## 3. 사이트맵 전체 (Yeti UA, 동시 6)")
sm = get(B + "/sitemap.xml", UA["yeti"])["body"].decode()
entries = re.findall(r"<url>(.*?)</url>", sm, re.S)
urls, lm = [], {}
for e in entries:
    loc = re.search(r"<loc>([^<]+)</loc>", e).group(1)
    urls.append(loc)
    m = re.search(r"<lastmod>([^<]+)</lastmod>", e)
    if m:
        lm[loc] = m.group(1)
print("사이트맵 URL", len(urls), "중복", len(urls) - len(set(urls)), "lastmod 있음", len(lm))
print("lastmod 날짜 분포(월)", Counter(v[:7] for v in lm.values()).most_common())
paths = [u[len(B):] or "/" for u in urls]


def one(p):
    r = get(B + p, UA["yeti"])
    html = r["body"].decode("utf8", "replace") if r["body"] else ""
    m = meta(html) if html else {}
    return p, {"status": r["status"], "ms": r["ms"], "canon": m.get("canonical"), "robots": m.get("robots"), "gb": m.get("googlebot"),
               "xr": hv(r, "x-robots-tag"), "links": links(html), "h1": m.get("h1"), "kb": m.get("text_kb"), "title": bool(m.get("title")),
               "mib": m.get("meta_in_body"), "cache": hv(r, "cf-cache-status")}


res = {}
with cf.ThreadPoolExecutor(6) as ex:
    for p, v in ex.map(one, paths):
        res[p] = v
print("상태", Counter(v["status"] for v in res.values()))
ms = sorted(v["ms"] for v in res.values())
print("응답 ms 중앙", ms[len(ms) // 2], "p90", ms[int(len(ms) * .9)], "최대", ms[-1])
print("느린 곳", [(p, v["ms"], v["cache"]) for p, v in sorted(res.items(), key=lambda kv: -kv[1]["ms"])[:8]])
print("cf-cache 분포", Counter(v["cache"] for v in res.values()))
bad = [p for p, v in res.items() if v["status"] == 200 and v["canon"] not in (B + p, B + p.rstrip("/"))]
print("canonical≠자기 자신", len(bad), [(p, res[p]["canon"]) for p in bad[:8]])
print("robots meta 분포", Counter(v["robots"] for v in res.values()))
print("googlebot meta 분포", Counter(v["gb"] for v in res.values()))
print("X-Robots-Tag 분포", Counter(v["xr"] for v in res.values()))
print("메타가 </head> 뒤에 나온 페이지", len([p for p, v in res.items() if v["mib"]]))
print("제목 없음", [p for p, v in res.items() if not v["title"]][:10], "H1 없음", [p for p, v in res.items() if not v["h1"]][:10])
print("200 아님", [(p, v["status"]) for p, v in res.items() if v["status"] != 200][:20])
kb = Counter((v["kb"] or 0) // 5 * 5 for p, v in res.items() if p.startswith("/weather/"))
print("장소 페이지 본문 글자량(KB, 5단위)", sorted(kb.items()))

S = set(paths)
inbound = Counter()
for p, v in res.items():
    for l in v["links"]:
        if l in S and l != p:
            inbound[l] += 1
orph = [p for p in paths if inbound[p] == 0 and p != "/"]
print("사이트맵 안에서 들어오는 <a href> 0개(고립)", len(orph), orph[:30])
depth = {"/": 0}
q = ["/"]
while q:
    p = q.pop(0)
    for l in res.get(p, {}).get("links", ()):
        if l in S and l not in depth:
            depth[l] = depth[p] + 1
            q.append(l)
print("홈에서 <a href>로 도달", len(depth), "/", len(S), "깊이 분포", sorted(Counter(depth.values()).items()))
print("도달 못 한 곳", [p for p in paths if p not in depth][:20])
golfp = [p for p in paths if p.startswith("/weather/")]
print("장소 페이지 깊이", sorted(Counter(depth.get(p, -1) for p in golfp).items()))
print("장소 페이지 들어오는 링크 수 분포", sorted(Counter(min(inbound[p], 20) for p in golfp).items()))
for p in ["/weather/philos-cc", "/weather/jaeil-cc", "/weather/nambu-cc", "/golf", "/golf/gyeonggi"]:
    print(p, "깊이", depth.get(p), "들어오는 링크", inbound[p], "lastmod", lm.get(B + p))
outside = Counter()
for v in res.values():
    for l in v["links"]:
        if l not in S:
            outside["/".join(l.split("/")[:2])] += 1
print("사이트맵 밖으로 나가는 내부 링크(첫 경로별)", outside.most_common(15))
