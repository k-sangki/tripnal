import re, urllib.request
UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
for u in ["/weather/jeju-cc", "/weather/seoul", "/golf/seoul", "/overseas/stuttgart", "/overseas/zhangjiajie", "/weather/jirisan-cheonwangbong", "/weather/sobaeksan-birobong", "/guide/winter-camping", "/"]:
    h = urllib.request.urlopen(urllib.request.Request("https://tripnalc.com" + u, headers={"User-Agent": UA}), timeout=30).read().decode()
    print(u, re.findall(r'<meta name="(?:robots|googlebot)"[^>]*>', h))
