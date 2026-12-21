import re, time, urllib.request
B = "https://tripnalc.com"
UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
def get(p):
    r = urllib.request.Request(B + p, headers={"User-Agent": UA})
    try:
        x = urllib.request.urlopen(r, timeout=60); return x.status, x.read().decode("utf8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
for i in range(40):
    c, g = get("/sitemap-google.xml")
    if "/ja/deals" in g: break
    time.sleep(20)
print("wait", i)
gl = re.findall(r"<loc>([^<]+)</loc>", g); c2, a = get("/sitemap.xml"); al = re.findall(r"<loc>([^<]+)</loc>", a)
print("sitemap-google", len(gl), "| sitemap", len(al))
print([l for l in re.findall(r"<loc>[^<]+deals</loc>\s*<lastmod>[^<]+", g)])
print("in sitemap.xml:", [u for u in al if u.endswith("/deals")])
for p in ["/ja/deals", "/zh/deals", "/ja/deals?d=x", "/ja", "/ja/weather/seoul", "/zh", "/en"]:
    c, h = get(p); head = h.split("</head>")[0]
    print(p, c, re.findall(r'<meta name="(?:robots|googlebot)" content="[^"]+"', head), re.findall(r'<link rel="canonical" href="[^"]+"', head))
