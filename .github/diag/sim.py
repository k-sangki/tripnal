import re, time, urllib.request
B = "https://tripnalc.com"
UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"


def get(p, ua=UA):
    r = urllib.request.Request(B + p, headers={"User-Agent": ua})
    try:
        x = urllib.request.urlopen(r, timeout=60)
        return x.status, x.read().decode("utf8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""


for i in range(40):
    c, t = get("/robots.txt")
    if "sitemap-google.xml" in t:
        break
    time.sleep(20)
print("robots wait", i, [l for l in t.splitlines() if l.lower().startswith("sitemap")])
c1, a = get("/sitemap.xml")
c2, g = get("/sitemap-google.xml")
al = re.findall(r"<loc>([^<]+)</loc>", a)
gl = re.findall(r"<loc>([^<]+)</loc>", g)
print("sitemap.xml", c1, len(al), "| sitemap-google.xml", c2, len(gl))
for p in ["/weather/odaesan-birobong", "/guide/winter-fishing", "/guide/forecast-models", "/weather/unaksan", "/weather/jeoksangsan", "/golf/gyeonggi", "/overseas/stuttgart", "/overseas/zhangjiajie"]:
    print(" ", p, "google:", (B + p) in gl, "all:", (B + p) in al)
print("lastmod", re.findall(r"<loc>[^<]+odaesan-birobong</loc>\s*<lastmod>[^<]+", g)[:1], re.findall(r"<loc>https://tripnalc.com/</loc>\s*<lastmod>[^<]+", g)[:1])
c, h = get("/")
for p in ["/weather/odaesan-birobong", "/guide/winter-fishing", "/guide/forecast-models"]:
    m = re.search(r'<a[^>]*href="%s"[^>]*>([^<]*)</a>' % re.escape(p), h)
    print("home link", p, bool(m), m.group(1) if m else "")
bad = 0
for u in gl:
    p = u[len(B):] or "/"
    c, h = get(p)
    head = h.split("</head>")[0]
    gb = re.search(r'<meta name="googlebot" content="([^"]+)"', head)
    rb = re.search(r'<meta name="robots" content="([^"]+)"', head)
    can = re.search(r'<link rel="canonical" href="([^"]+)"', head)
    ok = c == 200 and not gb and not (rb and rb.group(1).startswith("noindex")) and can and can.group(1).rstrip("/") == u.rstrip("/")
    if not ok:
        bad += 1
        print("BAD", p, c, gb and gb.group(1), can and can.group(1))
print("google sitemap URLs checked", len(gl), "bad", bad)
for p in ["/weather/unaksan", "/weather/jeoksangsan", "/golf/gyeonggi", "/overseas/stuttgart"]:
    c, h = get(p)
    head = h.split("</head>")[0]
    print(p, c, re.findall(r'<meta name="(?:robots|googlebot)" content="[^"]+"', head), re.findall(r'<link rel="canonical" href="[^"]+"', head))
c, f = get("/api/forecast?lat=37.5665&lon=126.978&v=x", ua="Mozilla/5.0")
print("api/forecast", c, len(f))
