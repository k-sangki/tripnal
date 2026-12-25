"""
예보를 실제 관측과 맞춰 보기 위한 기록을 R2 verify/에 쌓는다 (나중에 모델별 치우침 보정·가중치·적중률 계산에 쓴다).
화면에는 쓰지 않는다. 수집 끝(alerts 잡)에 돈다.

- forecast: 기상청 종관관측소(asos_stations.json) 위치의 모델별 예보를 최신 run마다 남긴다.
  verify/fc/{model}/{run}.json: 둘러싼 네 격자점을 거리 가중, 기온·이슬점은 관측소 해발고도로 보정 (사이트와 같은 방식)
  verify/site/{UTC YYYYMMDDHH}.json: 사이트가 실제로 보여 준 3시간 칸 (/api/forecast)
- obs: 관측소 시간 자료(공공데이터포털 기상청 지상(종관, ASOS) 시간자료)를 날짜별로 남긴다.
  verify/obs/{YYYYMMDD}.json (한국 시간 하루). 아직 없는 최근 사흘(오늘 제외)만 받는다.
- calib: 최근 14일 동안 모델별·관측소별·시각별로 기온이 얼마나 틀렸는지(예보 이틀 앞까지) 평균해
  verify/calib/latest.json 에 남긴다. 사이트가 이 값을 빼서 기온을 보정한다 (src/lib/weather/calibrate.ts).
  사이트가 보여 준 값이 아니라 모델 예보 기록(verify/fc)으로 배우므로, 보정한 값을 다시 배우는 일이 없다.

환경 변수: CLOUDFLARE_ACCOUNT_ID·R2_ACCESS_KEY_ID·R2_SECRET_ACCESS_KEY, R2_BUCKET(기본 tripnal-data),
          KHOA_API_KEY(공공데이터포털 키, obs), SITE_URL(기본 https://tripnalc.com)
사용: python collector/verify.py forecast|obs|calib [--dry-run]
"""

import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

try:
    from botocore.exceptions import ClientError
except ImportError:  # pragma: no cover - 단위 테스트 환경에서 boto3 없이 계산 함수만 불러올 때
    ClientError = Exception


def _r2_client():
    from upload import client

    return client()

SITE = os.environ.get("SITE_URL", "https://tripnalc.com")
BUCKET = os.environ.get("R2_BUCKET", "tripnal-data")
KST = dt.timezone(dt.timedelta(hours=9))
MODELS = ["ecmwf", "gfs", "icon"]
# src/lib/weather/collected.ts 와 같은 격자·기온 감률
GRID = {"lat_min": 32.5, "lat_max": 39.5, "lon_min": 124.0, "lon_max": 132.0, "res": 0.25}
LAPSE = 0.0065
FIELDS = ["temp", "dew", "wind", "gust", "precip"]
ASOS = "https://apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList"

with open(os.path.join(os.path.dirname(__file__), "asos_stations.json"), encoding="utf-8") as _fp:
    STATIONS = json.load(_fp)


def exists(s3, key):
    try:
        s3.head_object(Bucket=BUCKET, Key=key)
        return True
    except ClientError:
        return False


def get_json(s3, key):
    try:
        return json.loads(s3.get_object(Bucket=BUCKET, Key=key)["Body"].read())
    except ClientError:
        return None


def put_json(s3, key, data, dry):
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    if dry:
        print("dry-run", key, len(body), "bytes", body[:300].decode(errors="ignore"), flush=True)
        return
    s3.put_object(Bucket=BUCKET, Key=key, Body=body, ContentType="application/json")
    print("uploaded", key, len(body), "bytes", flush=True)


def corners(lat, lon):
    g = GRID
    n_lat = round((g["lat_max"] - g["lat_min"]) / g["res"])
    n_lon = round((g["lon_max"] - g["lon_min"]) / g["res"])
    y = (min(max(lat, g["lat_min"]), g["lat_max"]) - g["lat_min"]) / g["res"]
    x = (min(max(lon, g["lon_min"]), g["lon_max"]) - g["lon_min"]) / g["res"]
    y0 = min(int(y), n_lat - 1)
    x0 = min(int(x), n_lon - 1)
    fy, fx = y - y0, x - x0
    at = lambda dy, dx, w: (g["lat_min"] + (y0 + dy) * g["res"], g["lon_min"] + (x0 + dx) * g["res"], w)
    return [at(0, 0, (1 - fy) * (1 - fx)), at(0, 1, (1 - fy) * fx), at(1, 0, fy * (1 - fx)), at(1, 1, fy * fx)]


def r1(x):
    return None if x is None else round(x, 1)


def station_series(files, target):
    """네 격자점 파일(file, w)을 관측소 한 곳의 step별 값으로"""
    files = [(f, w) for f, w in files if f]
    if not files:
        return None
    steps = files[0][0]["step"]
    out = {}
    for name in FIELDS:
        vals = []
        for i in range(len(steps)):
            s = ws = 0.0
            for f, w in files:
                arr = f.get(name) or []
                v = arr[i] if i < len(arr) else None
                if v is None:
                    continue
                if name in ("temp", "dew") and f.get("elevation") is not None:
                    v += (f["elevation"] - target) * LAPSE
                s += v * w
                ws += w
            vals.append(r1(s / ws) if ws > 0 else None)
        out[name] = vals
    elev = [f.get("elevation") for f, _ in files if f.get("elevation") is not None]
    out["gridElevation"] = r1(sum(elev) / len(elev)) if elev else None
    return steps, out


def archive_model(s3, model, dry):
    latest = get_json(s3, f"{model}/latest.json")
    if not latest:
        print("latest 없음", model, flush=True)
        return
    run = latest["run"]
    key = f"verify/fc/{model}/{run}.json"
    if exists(s3, key):
        print("이미 있음", key, flush=True)
        return
    need = {}
    for st in STATIONS:
        for lat, lon, _ in corners(st["lat"], st["lon"]):
            need[f"{model}/{run}/{lat:.2f}_{lon:.2f}.json"] = None
    with cf.ThreadPoolExecutor(32) as ex:
        for k, v in zip(need, ex.map(lambda k: get_json(s3, k), list(need))):
            need[k] = v
    stations = {}
    steps = None
    for st in STATIONS:
        files = [(need[f"{model}/{run}/{lat:.2f}_{lon:.2f}.json"], w) for lat, lon, w in corners(st["lat"], st["lon"])]
        res = station_series(files, st["elevation"])
        if res:
            steps, stations[str(st["id"])] = res
    if len(stations) < len(STATIONS) * 0.9:
        print(f"{model} {run}: 관측소 {len(stations)}곳만 읽어 남기지 않음", flush=True)
        return
    put_json(s3, key, {"model": model, "run": run, "step": steps, "stations": stations}, dry)


def site_forecast(st):
    q = urllib.parse.urlencode({"lat": st["lat"], "lon": st["lon"], "elev": st["elevation"], "v": "verify"})
    req = urllib.request.Request(f"{SITE}/api/forecast?{q}", headers={"User-Agent": "tripnalc-verify"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))


def archive_site(s3, dry):
    now = dt.datetime.now(dt.timezone.utc)
    key = f"verify/site/{now:%Y%m%d%H}.json"
    stations = {}
    with cf.ThreadPoolExecutor(3) as ex:
        futs = {ex.submit(site_forecast, st): st for st in STATIONS}
        for fut in cf.as_completed(futs):
            st = futs[fut]
            try:
                f = fut.result()
            except Exception as e:  # 한두 곳 실패는 건너뛴다
                print("실패", st["id"], e, flush=True)
                continue
            slots = [s for d in f.get("days", []) for s in d.get("slots", [])]
            if not slots:
                continue
            stations[str(st["id"])] = {
                "t0": slots[0]["time"],
                "temp": [s.get("temp") for s in slots],
                "precip": [s.get("precip") for s in slots],
                "prob": [s.get("precipProb") for s in slots],
                "wind": [s.get("wind") for s in slots],
                "gust": [s.get("gust") for s in slots],
            }
    if len(stations) < len(STATIONS) * 0.9:
        sys.exit(f"사이트 예보를 {len(stations)}곳만 받음")
    put_json(s3, key, {"generated": now.isoformat(timespec="minutes"), "step": "3h", "stations": stations}, dry)


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


# 기상청 API가 느린 날 관측값 단계가 잡 시간 제한(30분)을 넘겨 뒤 단계(기온 보정·정확도 집계)까지 취소됐다.
# 이 시간이 지나면 남은 요청은 하지 않고 다음 실행 때 다시 받는다
OBS_BUDGET_S = 12 * 60
OBS_TIMEOUT_S = 30
_obs_deadline = float("inf")


def asos_day(key, stn, day):
    q = urllib.parse.urlencode(
        {
            "pageNo": 1,
            "numOfRows": 24,
            "dataType": "JSON",
            "dataCd": "ASOS",
            "dateCd": "HR",
            "startDt": day,
            "startHh": "00",
            "endDt": day,
            "endHh": "23",
            "stnIds": stn,
        }
    )
    for attempt in range(4):
        if time.monotonic() > _obs_deadline:
            return None
        try:
            with urllib.request.urlopen(f"{ASOS}?serviceKey={key}&{q}", timeout=OBS_TIMEOUT_S) as r:
                d = json.load(r)
            items = d["response"]["body"]["items"]["item"]
            break
        except Exception:
            if attempt == 3:
                return None
            time.sleep(3 * (attempt + 1))
    hours = {}
    for it in items:
        h = it["tm"][11:13]
        hours[h] = {
            "temp": num(it.get("ta")),
            "dew": num(it.get("td")),
            "wind": num(it.get("ws")),
            # 지난 1시간 강수. 비가 안 오면 빈 값이라 0으로
            "precip": num(it.get("rn")) or 0.0,
        }
    return hours


def archive_obs(s3, dry):
    global _obs_deadline
    _obs_deadline = time.monotonic() + OBS_BUDGET_S
    raw = os.environ.get("KHOA_API_KEY")
    if not raw:
        sys.exit("KHOA_API_KEY 없음")
    key = urllib.parse.quote(raw, safe="")
    today = dt.datetime.now(KST).date()
    for back in range(3, 0, -1):
        day = (today - dt.timedelta(days=back)).strftime("%Y%m%d")
        dest = f"verify/obs/{day}.json"
        if exists(s3, dest):
            print("이미 있음", dest, flush=True)
            continue
        if time.monotonic() > _obs_deadline:
            print(f"::warning::관측값 받기 {OBS_BUDGET_S // 60}분 넘김, {day}부터는 다음 실행 때 받음", flush=True)
            break
        stations = {}
        with cf.ThreadPoolExecutor(6) as ex:
            for st, hours in zip(STATIONS, ex.map(lambda st: asos_day(key, st["id"], day), STATIONS)):
                if hours:
                    stations[str(st["id"])] = hours
        full = sum(1 for h in stations.values() if len(h) >= 20)
        print(day, "관측소", len(stations), "· 20시간 이상", full, flush=True)
        # 전날 자료가 아직 다 안 올라왔으면 다음 번에 다시 받는다
        if full < len(STATIONS) * 0.9:
            continue
        put_json(s3, dest, {"date": day, "stations": stations}, dry)


# 기온 보정: 최근 며칠을 보고, 예보 몇 시간 앞까지로 배우는지, 표본이 적을 때 0 쪽으로 줄이는 정도
CALIB_DAYS = 14
CALIB_LEAD = 48
CALIB_SHRINK = 10


def list_keys(s3, prefix):
    out, tok = [], None
    while True:
        kw = {"Bucket": BUCKET, "Prefix": prefix, "MaxKeys": 1000}
        if tok:
            kw["ContinuationToken"] = tok
        r = s3.list_objects_v2(**kw)
        out += [o["Key"] for o in r.get("Contents", [])]
        if not r.get("IsTruncated"):
            return out
        tok = r["NextContinuationToken"]


def archive_calib(s3, dry):
    now = dt.datetime.now(KST).replace(tzinfo=None)
    start = now - dt.timedelta(days=CALIB_DAYS)
    obs = {}
    for k in list_keys(s3, "verify/obs/"):
        day = k.rsplit("/", 1)[1][:8]
        if day < start.strftime("%Y%m%d"):
            continue
        d = get_json(s3, k) or {"stations": {}}
        for sid, hours in d["stations"].items():
            for hh, v in hours.items():
                if v.get("temp") is not None:
                    obs[(sid, dt.datetime.strptime(day + hh, "%Y%m%d%H"))] = v["temp"]
    oldest_run = (start - dt.timedelta(hours=CALIB_LEAD + 9)).strftime("%Y%m%d%H")
    temp = {}
    for model in MODELS:
        acc = {}
        keys = [k for k in list_keys(s3, f"verify/fc/{model}/") if k.rsplit("/", 1)[1][:10] >= oldest_run]
        with cf.ThreadPoolExecutor(8) as ex:
            for d in ex.map(lambda k: get_json(s3, k), keys):
                if not d:
                    continue
                run = dt.datetime.strptime(d["run"], "%Y%m%d%H") + dt.timedelta(hours=9)
                for sid, series in d["stations"].items():
                    for i, step in enumerate(d["step"]):
                        if step > CALIB_LEAD:
                            break
                        t = run + dt.timedelta(hours=step)
                        o, f = obs.get((sid, t)), series["temp"][i]
                        if t < start or o is None or f is None or t.hour % 3:
                            continue
                        a = acc.setdefault((sid, t.hour // 3), [0.0, 0])
                        a[0] += f - o
                        a[1] += 1
        out = {}
        for st in STATIONS:
            sid = str(st["id"])
            vals = []
            for h in range(8):
                e, n = acc.get((sid, h), (0.0, 0))
                vals.append(round(e / (n + CALIB_SHRINK), 2))
            if any(acc.get((sid, h)) for h in range(8)):
                out[sid] = vals
        print(model, "runs", len(keys), "관측소", len(out), flush=True)
        if len(out) >= len(STATIONS) * 0.8:
            temp[model] = out
    if not temp:
        sys.exit("보정에 쓸 기록이 모자람")
    put_json(
        s3,
        "verify/calib/latest.json",
        {
            "generated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
            "days": CALIB_DAYS,
            # 관측소: [위도, 경도, 해발고도]
            "stations": {str(st["id"]): [st["lat"], st["lon"], st["elevation"]] for st in STATIONS},
            # 모델별 관측소별 KST 0·3·…·21시 기온 치우침 (예보 − 관측, °C)
            "temp": temp,
        },
        dry,
    )


# 예보 정확도 검증 설정 (실제 발표 당시 스냅샷 verify/site vs 기상청 ASOS 관측 verify/obs)
ACCURACY_DAYS = 30
MIN_STATION_SAMPLES = 24
MIN_BUCKET_SAMPLES = 15
# 리드타임 구간(발표 시각 대비 목표 시각 경과 시간, 시)
LEAD_BUCKETS = {
    "d1": (12, 36),
    "d3": (60, 84),
    "d7": (156, 180),
}
PROB_BUCKETS = [
    ("0-19", 0, 19),
    ("20-39", 20, 39),
    ("40-59", 40, 59),
    ("60-79", 60, 79),
    ("80-100", 80, 100),
]


def _prob_bucket_label(prob):
    if prob is None:
        return None
    p = max(0.0, min(100.0, float(prob)))
    for label, lo, hi in PROB_BUCKETS:
        if lo <= p <= hi:
            return label
    return "80-100"


def compute_accuracy_report(site_snapshots, obs_days, stations=None, now_kst=None, days=ACCURACY_DAYS):
    """
    발표 당시 예보 스냅샷(verify/site/*.json)과 실제 관측(verify/obs/*.json)을 대조해
    1일·3일·7일 전 기온·풍속 오차와 강수확률 구간별 실제 강수 발생 비율을 집계한다.

    - 발표 이후 갱신된 예보는 과거 예측값으로 사용하지 않는다 (각 스냅샷의 generated 시각 기준 리드타임으로 분류).
    - 관측·예보 결측 칸은 집계에서 제외하며, 최소 표본 수(MIN_STATION_SAMPLES / MIN_BUCKET_SAMPLES) 미만이면 수치를 생략한다.
    """
    stations = stations if stations is not None else STATIONS
    now_kst = now_kst or dt.datetime.now(KST).replace(tzinfo=None)
    end_date = (now_kst.date() - dt.timedelta(days=1))
    start_date = end_date - dt.timedelta(days=days - 1)
    start_dt = dt.datetime.combine(start_date, dt.time(0, 0))
    end_dt = dt.datetime.combine(end_date, dt.time(23, 59))

    # obs[(sid, KST datetime)] = {temp, wind, precip}
    obs = {}
    for d in obs_days:
        day_str = d.get("date")
        if not day_str:
            continue
        for sid, hours in (d.get("stations") or {}).items():
            for hh, v in hours.items():
                try:
                    t = dt.datetime.strptime(day_str + hh, "%Y%m%d%H")
                except ValueError:
                    continue
                if start_dt <= t <= end_dt:
                    obs[(str(sid), t)] = v

    # 누적기: [abs_sum, signed_sum, n]
    def empty_lead():
        return {k: {"temp": [0.0, 0.0, 0], "wind": [0.0, 0.0, 0]} for k in LEAD_BUCKETS}

    nat_lead = empty_lead()
    st_lead = {}
    nat_prob = {label: [0, 0] for label, _, _ in PROB_BUCKETS}  # [rain_hits, total]
    st_prob = {}

    for snap in site_snapshots:
        gen_raw = snap.get("generated")
        if not gen_raw:
            continue
        try:
            gen_utc = dt.datetime.fromisoformat(gen_raw.replace("Z", "+00:00"))
        except ValueError:
            continue
        gen_kst = (gen_utc.astimezone(KST) if gen_utc.tzinfo else gen_utc + dt.timedelta(hours=9)).replace(tzinfo=None)

        for sid, sdata in (snap.get("stations") or {}).items():
            sid = str(sid)
            t0_raw = sdata.get("t0")
            if not t0_raw:
                continue
            try:
                t0 = dt.datetime.strptime(t0_raw[:13], "%Y-%m-%dT%H")
            except ValueError:
                continue
            temps = sdata.get("temp") or []
            winds = sdata.get("wind") or []
            probs = sdata.get("prob") or []
            n_slots = max(len(temps), len(winds), len(probs))
            for idx in range(n_slots):
                slot_t = t0 + dt.timedelta(hours=idx * 3)
                if not (start_dt <= slot_t <= end_dt):
                    continue
                lead_h = (slot_t - gen_kst).total_seconds() / 3600.0
                if lead_h < 0:
                    continue
                matched_lead = None
                for lk, (lo_h, hi_h) in LEAD_BUCKETS.items():
                    if lo_h <= lead_h < hi_h:
                        matched_lead = lk
                        break

                o0 = obs.get((sid, slot_t))
                if matched_lead and o0:
                    ft = temps[idx] if idx < len(temps) else None
                    ot = o0.get("temp")
                    if ft is not None and ot is not None:
                        diff = ft - ot
                        for target in (nat_lead[matched_lead]["temp"], st_lead.setdefault(sid, empty_lead())[matched_lead]["temp"]):
                            target[0] += abs(diff)
                            target[1] += diff
                            target[2] += 1
                    fw = winds[idx] if idx < len(winds) else None
                    ow = o0.get("wind")
                    if fw is not None and ow is not None:
                        diff = fw - ow
                        for target in (nat_lead[matched_lead]["wind"], st_lead.setdefault(sid, empty_lead())[matched_lead]["wind"]):
                            target[0] += abs(diff)
                            target[1] += diff
                            target[2] += 1

                # 강수확률 검증: 1일 전(d1) 구간에서 3시간 관측이 모두 존재하는 경우만 실제 강수(>=0.1mm) 여부 집계
                if matched_lead == "d1" and idx < len(probs) and probs[idx] is not None:
                    h_obs = [obs.get((sid, slot_t + dt.timedelta(hours=dh))) for dh in range(3)]
                    if all(x is not None and x.get("precip") is not None for x in h_obs):
                        rained = sum(x["precip"] for x in h_obs) >= 0.1
                        bl = _prob_bucket_label(probs[idx])
                        if bl:
                            nat_prob[bl][1] += 1
                            if rained:
                                nat_prob[bl][0] += 1
                            sp = st_prob.setdefault(sid, {label: [0, 0] for label, _, _ in PROB_BUCKETS})
                            sp[bl][1] += 1
                            if rained:
                                sp[bl][0] += 1

    def finalize_lead(acc, min_n):
        out = {}
        for lk, metrics in acc.items():
            t_abs, t_bias, t_n = metrics["temp"]
            w_abs, w_bias, w_n = metrics["wind"]
            entry = {}
            if t_n >= min_n:
                entry["tempMaeC"] = round(t_abs / t_n, 2)
                entry["tempBiasC"] = round(t_bias / t_n, 2)
                entry["tempSamples"] = t_n
            if w_n >= min_n:
                entry["windMaeMs"] = round(w_abs / w_n, 2)
                entry["windBiasMs"] = round(w_bias / w_n, 2)
                entry["windSamples"] = w_n
            if entry:
                out[lk] = entry
        return out

    def finalize_prob(acc, min_n):
        out = []
        for label, _, _ in PROB_BUCKETS:
            hits, n = acc[label]
            if n >= min_n:
                out.append({"bucket": label, "rainRatePct": round((hits / n) * 100, 1), "samples": n})
        return out

    st_by_id = {str(s["id"]): s for s in stations}
    station_reports = {}
    for sid, lead_acc in st_lead.items():
        leads = finalize_lead(lead_acc, MIN_STATION_SAMPLES)
        if not leads:
            continue
        meta = st_by_id.get(sid)
        if not meta:
            continue
        probs_out = finalize_prob(st_prob.get(sid, {label: [0, 0] for label, _, _ in PROB_BUCKETS}), MIN_BUCKET_SAMPLES)
        station_reports[sid] = {
            "id": meta["id"],
            "name": meta["name"],
            "lat": meta["lat"],
            "lon": meta["lon"],
            "elevation": meta["elevation"],
            "leads": leads,
            **({"precipCalibration": probs_out} if probs_out else {}),
        }

    return {
        "generated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
        "periodStart": start_date.isoformat(),
        "periodEnd": end_date.isoformat(),
        "days": days,
        "minStationSamples": MIN_STATION_SAMPLES,
        "minBucketSamples": MIN_BUCKET_SAMPLES,
        "source": "기상청 종관기상관측(ASOS) 시간자료 vs 트립날씨 발표 당시 예보 스냅샷(verify/site)",
        "missingPolicy": "관측 또는 예보 결측 슬롯 제외, 3시간 강수 판정은 구간 내 3시간 관측이 모두 있을 때만 0.1mm 이상 기준으로 집계",
        "overall": {
            "leads": finalize_lead(nat_lead, MIN_STATION_SAMPLES),
            "precipCalibration": finalize_prob(nat_prob, MIN_BUCKET_SAMPLES),
        },
        "stations": station_reports,
    }


def archive_accuracy(s3, dry, days=ACCURACY_DAYS):
    now_kst = dt.datetime.now(KST).replace(tzinfo=None)
    start_day = (now_kst.date() - dt.timedelta(days=days)).strftime("%Y%m%d")
    oldest_snap = (now_kst - dt.timedelta(days=days + 8)).strftime("%Y%m%d%H")

    obs_keys = [k for k in list_keys(s3, "verify/obs/") if k.rsplit("/", 1)[1][:8] >= start_day]
    site_keys = [k for k in list_keys(s3, "verify/site/") if k.rsplit("/", 1)[1][:10] >= oldest_snap]
    with cf.ThreadPoolExecutor(8) as ex:
        obs_days = [d for d in ex.map(lambda k: get_json(s3, k), obs_keys) if d]
        site_snaps = [d for d in ex.map(lambda k: get_json(s3, k), site_keys) if d]

    report = compute_accuracy_report(site_snaps, obs_days, STATIONS, now_kst=now_kst, days=days)
    print(
        f"accuracy: snaps={len(site_snaps)} obs_days={len(obs_days)} stations={len(report['stations'])}",
        flush=True,
    )
    if not report["overall"]["leads"]:
        print("accuracy: 유효 표본 부족으로 저장하지 않음", flush=True)
        return
    put_json(s3, "verify/accuracy/latest.json", report, dry)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=["forecast", "obs", "calib", "accuracy"])
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--days", type=int, default=ACCURACY_DAYS)
    a = ap.parse_args()
    s3 = _r2_client()
    if a.what == "forecast":
        for m in MODELS:
            archive_model(s3, m, a.dry_run)
        archive_site(s3, a.dry_run)
    elif a.what == "obs":
        archive_obs(s3, a.dry_run)
    elif a.what == "calib":
        archive_calib(s3, a.dry_run)
    else:
        archive_accuracy(s3, a.dry_run, days=a.days)


if __name__ == "__main__":
    main()
