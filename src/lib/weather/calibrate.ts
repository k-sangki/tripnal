import { KST_OFFSET_MIN } from "@/lib/time";

type Num = number | null;

/**
 * 관측으로 배운 예보 보정 (2026-11 정확도 분석, /mnt/project-files/analysis/forecast-accuracy-2026-11.md).
 * 한국 안에서만 쓴다.
 */

/** collector/verify.py calib 이 남기는 verify/calib/latest.json */
export interface TempCalib {
  generated: string;
  /** 관측소: [위도, 경도, 해발고도] */
  stations: Record<string, [number, number, number]>;
  /** 모델별 관측소별 KST 0·3·…·21시 기온 치우침 (예보 − 관측, °C) */
  temp: Record<string, Record<string, number[]>>;
}

/** 이 거리(km) 안의 관측소만 쓴다 */
const NEAR_KM = 80;
/** 관측소와 고도 차가 이만큼(m)부터 보정을 줄이기 시작해 두 배에서 없앤다 (산 정상은 관측소와 하루 기온 변화가 다르다) */
const ELEV_FADE_M = 400;
/** 예보 며칠째부터 보정을 줄여 며칠째에 없앤다 (멀리 갈수록 치우침보다 날씨 자체가 틀린다) */
const LEAD_FULL_DAYS = 5;
const LEAD_ZERO_DAYS = 10;

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const x = (lon2 - lon1) * r * Math.cos(((lat1 + lat2) / 2) * r);
  const y = (lat2 - lat1) * r;
  return Math.hypot(x, y) * 6371;
}

/**
 * 지점에 쓸 관측소별 가중치. 거리 제곱에 반비례(아주 가까우면 그 관측소 값이 거의 그대로)하고,
 * 고도 차가 크면 가중치만 줄이고 합은 그대로 나눠 보정이 0 쪽으로 줄게 한다.
 */
export function stationWeights(calib: TempCalib, lat: number, lon: number, elevation: number | null): { sid: string; w: number }[] {
  const near: { sid: string; w: number; fade: number }[] = [];
  for (const [sid, [slat, slon, selev]] of Object.entries(calib.stations)) {
    const km = distanceKm(lat, lon, slat, slon);
    if (km > NEAR_KM) continue;
    const diff = elevation == null ? 0 : Math.abs(elevation - selev);
    const fade = Math.min(1, Math.max(0, (2 * ELEV_FADE_M - diff) / ELEV_FADE_M));
    near.push({ sid, w: 1 / Math.max(km, 2) ** 2, fade });
  }
  const total = near.reduce((a, s) => a + s.w, 0);
  return near.filter((s) => s.fade > 0).map((s) => ({ sid: s.sid, w: (s.w * s.fade) / total }));
}

/** 하루 중 시각(0~23)의 치우침: 3시간 값 사이를 직선으로 (21시와 0시 사이도) */
function atHour(vals: number[], hour: number): number {
  const i = Math.floor(hour / 3) % 8;
  const f = (hour % 3) / 3;
  return vals[i] * (1 - f) + vals[(i + 1) % 8] * f;
}

/**
 * 시각별로 모델 기온에서 뺄 값(°C). 그 모델 기록이 없으면 null.
 * keys: "YYYY-MM-DDTHH:00"(KST)
 */
export function tempCorrection(calib: TempCalib, model: string, weights: { sid: string; w: number }[], keys: string[], now: Date): number[] | null {
  const byStation = calib.temp[model];
  if (!byStation || !weights.length) return null;
  const used = weights.filter((s) => byStation[s.sid]);
  if (!used.length) return null;
  return keys.map((k) => {
    const hour = +k.slice(11, 13);
    const t = Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), hour) - KST_OFFSET_MIN * 60e3;
    const days = (t - now.getTime()) / 86400e3;
    const lead = days <= LEAD_FULL_DAYS ? 1 : days >= LEAD_ZERO_DAYS ? 0 : (LEAD_ZERO_DAYS - days) / (LEAD_ZERO_DAYS - LEAD_FULL_DAYS);
    if (!lead) return 0;
    const bias = used.reduce((a, s) => a + s.w * atHour(byStation[s.sid], hour), 0);
    return bias * lead;
  });
}

/** 기온을 고친 만큼 이슬점도 기온을 넘지 않게 */
export function applyTempCorrection<T extends { temp: Num[]; dew: Num[] }>(m: T, corr: number[]): T {
  const temp = m.temp.map((x, i) => (x == null ? null : x - corr[i]));
  const dew = m.dew.map((d, i) => (d == null ? null : temp[i] == null ? d : Math.min(d, temp[i]!)));
  return { ...m, temp, dew };
}

/**
 * GEFS 강수 확률을 실제로 비·눈이 온 비율에 맞춘다 (한국만, 3시간 칸 하나).
 *
 * GEFS는 격자가 넓고(0.5°) 6시간 단위라, 세 모델이 모두 "비 없음"인데도 확률만 70%로 나오는 일이 많았다.
 * 전국 관측소 97곳에서 사이트가 보여 준 예보와 실제 강수(3시간 0.1mm 이상)를 맞춰 보니(2026-10-19~12-28, 158만 칸)
 * 확률 60~79%라고 한 칸에 실제로 온 건 36%였고, 같은 확률이라도 세 모델 중간값 강수량이 있느냐에 따라 14%와 80%로 갈렸다.
 * 그래서 확률과 강수량, 며칠 뒤인지를 함께 넣은 식(로지스틱 회귀)으로 바꿨다. 다섯 기간 중 하나씩 빼고 배워 그 기간에 맞춰 보면
 * 10%p 구간마다 예보 확률과 실제 비율이 5%p 안에서 맞고, 하루 전 예보의 오차(Brier)가 37% 줄었다.
 * 가을·겨울 자료로만 배웠다. 소나기가 많은 여름 전에 다시 맞춰 볼 것 (정확도 카드의 강수확률 구간표로 어긋나는지 볼 수 있다).
 */
const PROB_FIT = { base: -4.31, prob: 3.16, amount: 6.83, both: -2.87, lead: 2.53, leadProb: 0.24, leadAmount: -7.19 };

export function calibrateProb(p: Num, amount3h: Num, leadHours: number): Num {
  if (p == null) return null;
  const g = Math.min(100, Math.max(0, p)) / 100;
  // 강수량은 0.1mm와 1mm의 차이가 10mm와 11mm의 차이보다 크므로 로그로 (5mm 이상 = 1)
  const a = Math.min(1, Math.log1p(Math.max(0, amount3h ?? 0) / 0.1) / Math.log(51));
  // 12일 넘게 앞은 배운 자료의 끝에 맞춘다
  const l = Math.min(14, Math.max(0, leadHours / 24)) / 16;
  const f = PROB_FIT;
  // 먼 날일수록 강수량은 덜 믿는다. 0 아래로 내려가 "비가 많을수록 확률이 낮은" 일은 없게
  const amount = Math.max(0, f.amount + f.both * g + f.leadAmount * l);
  const z = f.base + f.prob * g + amount * a + l * (f.lead + f.leadProb * g);
  return Math.round(100 / (1 + Math.exp(-z)));
}

/** 시각별 값에 적용: 화면의 3시간 칸(0·3·…·21시)마다 가장 큰 확률과 강수량 합으로 한 값을 정한다 */
export function calibrateProbs(keys: string[], prob: Num[], precip: Num[], leadHours: (key: string) => number): Num[] {
  const block = (k: string) => `${k.slice(0, 11)}${Math.floor(Number(k.slice(11, 13)) / 3)}`;
  const slots = new Map<string, { p: Num; mm: number; lead: number }>();
  keys.forEach((k, i) => {
    const b = block(k);
    const s = slots.get(b) ?? { p: null, mm: 0, lead: leadHours(k) };
    if (prob[i] != null) s.p = Math.max(s.p ?? 0, prob[i]!);
    s.mm += precip[i] ?? 0;
    slots.set(b, s);
  });
  const out = new Map([...slots].map(([b, s]) => [b, calibrateProb(s.p, s.mm, s.lead)]));
  return keys.map((k) => out.get(block(k)) ?? null);
}
