"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { useLocale } from "./LocaleContext";
import { Logo } from "./Logo";
import { SLOGAN_C, SLOGAN_FOREIGN } from "@/lib/brand";

/**
 * 16일 너머 먼 날짜: 도시별 주간 평년 날씨 (SK 2026-12-07, 한국어·외국어 메인).
 * 주 = 달마다 1~7·8~14·15~21·22일~말일(48주, 0~47), 기상청 ASOS 1991~2020 (collector/climate.py korea_weekly).
 * "더 먼 날짜" 모드: 기존 날짜 고르기는 꺼지고 16일 예보는 숨긴다. 주는 시작→끝 순서로 눌러 여러 주를 이어 고른다.
 * 자료(climate-kr.json, 약 30KB)는 켤 때만 불러온다.
 */
export type Week = { hi: number; lo: number; rain: number; rainPct: number; hum: number };
export type FarRange = { from: number; to: number };

const CITIES: { slug: string; lat: number; lon: number; name: Record<Locale, string> }[] = [
  { slug: "seoul", lat: 37.571, lon: 126.966, name: { ko: "서울", en: "Seoul", ja: "ソウル", zh: "首爾" } },
  { slug: "busan", lat: 35.104, lon: 129.032, name: { ko: "부산", en: "Busan", ja: "釜山", zh: "釜山" } },
  { slug: "jeju", lat: 33.514, lon: 126.53, name: { ko: "제주", en: "Jeju", ja: "済州", zh: "濟州" } },
  { slug: "incheon", lat: 37.478, lon: 126.625, name: { ko: "인천", en: "Incheon", ja: "仁川", zh: "仁川" } },
  { slug: "gyeongju", lat: 35.817, lon: 129.201, name: { ko: "경주", en: "Gyeongju", ja: "慶州", zh: "慶州" } },
  { slug: "gangneung", lat: 37.751, lon: 128.891, name: { ko: "강릉", en: "Gangneung", ja: "江陵", zh: "江陵" } },
  { slug: "sokcho", lat: 38.251, lon: 128.565, name: { ko: "속초", en: "Sokcho", ja: "束草", zh: "束草" } },
  { slug: "jeonju", lat: 35.822, lon: 127.155, name: { ko: "전주", en: "Jeonju", ja: "全州", zh: "全州" } },
  { slug: "daegu", lat: 35.878, lon: 128.653, name: { ko: "대구", en: "Daegu", ja: "大邱", zh: "大邱" } },
  { slug: "yeosu", lat: 34.739, lon: 127.741, name: { ko: "여수", en: "Yeosu", ja: "麗水", zh: "麗水" } },
];
/** 이보다 먼 곳(해외 등)은 보여주지 않는다 */
const MAX_KM = 80;

/** 비교 도시 월평균 기온: 일본어=도쿄(NASA POWER, climate.json), 번체=타이베이(중앙기상서 1991~2020) */
const HOME: Partial<Record<Locale, { name: string; mean: number[] }>> = {
  ja: { name: "東京", mean: [5.0, 5.8, 8.8, 13.5, 18.4, 22.1, 25.9, 27.4, 24.1, 18.4, 12.9, 7.5] },
  zh: { name: "台北", mean: [16.1, 16.6, 18.5, 21.9, 25.2, 27.7, 29.6, 29.3, 27.6, 24.6, 21.6, 17.9] },
};

const CLOTHES: Record<Locale, [number, string][]> = {
  ko: [[28, "반팔, 반바지, 린넨 옷"], [23, "반팔, 얇은 셔츠"], [20, "긴팔 티셔츠, 얇은 가디건"], [17, "얇은 니트, 맨투맨"], [12, "자켓, 가디건, 청바지"], [9, "트렌치코트, 니트"], [5, "코트, 히트텍"], [-5, "패딩, 두꺼운 코트, 목도리"], [-Infinity, "롱패딩, 방한 내의, 방한화"]],
  en: [[28, "T-shirt, shorts, linen"], [23, "T-shirt, thin shirt"], [20, "Long sleeves, light cardigan"], [17, "Light sweater"], [12, "Light jacket, jeans"], [9, "Trench coat, sweater"], [5, "Wool coat, thermals"], [-5, "Puffer jacket, scarf"], [-Infinity, "Long down parka, thermals, boots"]],
  ja: [[28, "半袖・短パン"], [23, "半袖、薄手のシャツ"], [20, "長袖、薄手のカーディガン"], [17, "薄手のニット"], [12, "ジャケット、ジーンズ"], [9, "トレンチコート、ニット"], [5, "コート、ヒートテック"], [-5, "ダウン、マフラー"], [-Infinity, "ロングダウン、防寒インナー、防寒ブーツ"]],
  zh: [[28, "短袖、短褲"], [23, "短袖、薄襯衫"], [20, "長袖、薄外套"], [17, "薄毛衣"], [12, "夾克、牛仔褲"], [9, "風衣、毛衣"], [5, "大衣、發熱衣"], [-5, "羽絨外套、圍巾"], [-Infinity, "長版羽絨、發熱衣、保暖靴"]],
};

const T: Record<Locale, Record<string, string>> = {
  ko: { on: "📅 더 먼 날짜 (평년)", off: "← 16일 예보로 돌아가기", pickM: "월 고르기 (16일보다 먼 날은 30년 평균)", pickW: "주 고르기 · 시작 주와 끝 주를 차례로 누르세요", pickEnd: "끝나는 주를 누르세요", w: "{n}주", avg: "평년", hi: "평균 최고", lo: "평균 최저", rainy: "☔ 비·눈 온 날", rain: "💧 강수량 (기간 합)", wear: "🧥 옷차림", src: "기상청 관측 1991~2020년 평균 · 예보가 아니에요", near: "가까운 도시 {c} 기준", soon: "📌 여행 16일 전부터는 실제 예보를 볼 수 있어요", chart: "주별 평년 날씨", legT: "최고~최저 기온", legR: "비·눈 온 날 비율", capSrc: "평년값 : 기상청 관측 1991~2020" },
  en: { on: "📅 Further ahead (averages)", off: "← Back to the 16-day forecast", pickM: "Pick a month (beyond 16 days we show 30-year averages)", pickW: "Pick weeks · tap the first week, then the last", pickEnd: "Now tap the last week", w: "Week {n}", avg: "Average", hi: "Avg high", lo: "Avg low", rainy: "☔ Rain or snow", rain: "💧 Rainfall (total)", wear: "🧥 What to wear", src: "KMA observations 1991–2020 · not a forecast", near: "Based on nearby {c}", soon: "📌 From 16 days before your trip, the real forecast is available", chart: "Weekly averages", legT: "High–low", legR: "Rainy/snowy days", capSrc: "Averages: KMA observations 1991–2020" },
  ja: { on: "📅 もっと先（平年）", off: "← 2週間予報に戻る", pickM: "月を選ぶ（16日より先は30年の平均値）", pickW: "週を選ぶ・始まりの週と終わりの週を順にタップ", pickEnd: "終わりの週をタップしてください", w: "第{n}週", avg: "平年", hi: "平均最高", lo: "平均最低", rainy: "☔ 雨・雪の日", rain: "💧 降水量（期間合計）", wear: "🧥 服装の目安", src: "韓国気象庁 観測 1991〜2020年の平均・予報ではありません", near: "近くの{c}の値", soon: "📌 旅行の16日前からは、実際の予報が見られます", chart: "週ごとの平年値", legT: "最高〜最低気温", legR: "雨・雪の日の割合", capSrc: "平年値：韓国気象庁 観測 1991〜2020" },
  zh: { on: "📅 更久以後（歷年平均）", off: "← 回到16天預報", pickM: "選月份（16天以後顯示30年平均值）", pickW: "選週・依序點選開始週與結束週", pickEnd: "請點選結束週", w: "第{n}週", avg: "歷年平均", hi: "平均最高", lo: "平均最低", rainy: "☔ 下雨・下雪日", rain: "💧 雨量（期間合計）", wear: "🧥 穿搭建議", src: "韓國氣象廳 1991～2020年觀測平均・不是預報", near: "以附近的{c}為準", soon: "📌 出發前16天起，就能看到實際預報", chart: "每週歷年平均", legT: "最高～最低氣溫", legR: "下雨・下雪日比例", capSrc: "歷年平均：韓國氣象廳 1991～2020年觀測" },
};

function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

export type FarCity = { slug: string; name: Record<Locale, string>; km: number };

/** 장소에서 가장 가까운 평년값 도시 (80km 넘으면 null) */
export function farCity(lat?: number, lon?: number): FarCity | null {
  if (lat == null || lon == null) return null;
  let best: (typeof CITIES)[number] | null = null;
  let dist = Infinity;
  for (const c of CITIES) {
    const d = km({ lat, lon }, c);
    if (d < dist) [best, dist] = [c, d];
  }
  return best && dist <= MAX_KM ? { slug: best.slug, name: best.name, km: dist } : null;
}

let cache: Record<string, { weeks?: Week[] }> | null = null;
/** 도시 주간 평년값 (처음 쓸 때 불러온다) */
export function useFarWeeks(slug: string | undefined, on: boolean): Week[] | null {
  const [data, setData] = useState(cache);
  useEffect(() => {
    if (!on || data) return;
    import("@/data/climate-kr.json").then((m) => {
      cache = (m.default as { places: Record<string, { weeks?: Week[] }> }).places;
      setData(cache);
    });
  }, [on, data]);
  return (slug && data?.[slug]?.weeks) || null;
}

const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (m: number, l: Locale) => (l === "en" ? MONTH_EN[m] : l === "ko" ? `${m + 1}월` : `${m + 1}月`);
const lastDay = (m: number) => [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
const weekDays = (w: number) => (w % 4 === 3 ? lastDay(Math.floor(w / 4)) - 21 : 7);
const startDay = (w: number) => (w % 4) * 7 + 1;
const endDay = (w: number) => (w % 4 === 3 ? lastDay(Math.floor(w / 4)) : (w % 4) * 7 + 7);
const weekLabel = (w: number, l: Locale) => T[l].w.replace("{n}", String((w % 4) + 1));

/** "2월 1~3주 (2/1~2/21)" 같은 기간 이름 */
export function farLabel(r: FarRange, l: Locale): string {
  const m1 = Math.floor(r.from / 4), m2 = Math.floor(r.to / 4);
  const n1 = (r.from % 4) + 1, n2 = (r.to % 4) + 1;
  if (l === "en") return `${MONTH_EN[m1]} ${startDay(r.from)} – ${MONTH_EN[m2]} ${endDay(r.to)}`;
  const d = `${m1 + 1}/${startDay(r.from)}~${m2 + 1}/${endDay(r.to)}`;
  if (l === "ko") {
    const name = r.from === r.to ? `${monthLabel(m1, l)} ${n1}주` : m1 === m2 ? `${monthLabel(m1, l)} ${n1}~${n2}주` : `${monthLabel(m1, l)} ${n1}주~${monthLabel(m2, l)} ${n2}주`;
    return `${name} (${d})`;
  }
  const wk = (n: number) => T[l].w.replace("{n}", String(n));
  const name = r.from === r.to ? `${monthLabel(m1, l)}${wk(n1)}` : m1 === m2 ? `${monthLabel(m1, l)}${wk(n1)}〜${wk(n2)}` : `${monthLabel(m1, l)}${wk(n1)}〜${monthLabel(m2, l)}${wk(n2)}`;
  return `${name}（${d.replace("~", "〜")}）`;
}

/** 고른 기간의 평년값: 기온·비 온 날 비율은 날 수로 가중 평균, 강수량은 합 */
export function aggregate(weeks: Week[], r: FarRange) {
  let days = 0, hi = 0, lo = 0, pct = 0, rain = 0;
  for (let w = r.from; w <= r.to; w++) {
    const n = weekDays(w), x = weeks[w];
    days += n;
    hi += x.hi * n;
    lo += x.lo * n;
    pct += x.rainPct * n;
    rain += x.rain;
  }
  return { hi: hi / days, lo: lo / days, rainPct: Math.round(pct / days), rain: Math.round(rain), days };
}

const deg = (c: number, l: Locale) => {
  const v = Math.round(c * 10) / 10 || 0; // -0 → 0
  return l === "en" ? `${Math.round(v)}°C / ${Math.round((v * 9) / 5 + 32)}°F` : `${v}°`;
};
function rainyText(p: number, l: Locale): string {
  const every = p > 0 ? Math.max(1, Math.round(100 / p)) : null;
  if (l === "ko") return every ? `${every}일에 하루꼴 (${p}%)` : `거의 없음 (${p}%)`;
  if (l === "ja") return every ? `${every}日に1日くらい（${p}%）` : `ほぼなし（${p}%）`;
  if (l === "zh") return every ? `約每${every}天1天（${p}%）` : `幾乎沒有（${p}%）`;
  return every ? `About 1 day in ${every} (${p}%)` : `Almost none (${p}%)`;
}
function vsHome(mean: number, r: FarRange, l: Locale): string | null {
  const h = HOME[l];
  if (!h) return null;
  // 기간이 여러 달에 걸치면 주마다 그 달 값을 평균
  let s = 0;
  for (let w = r.from; w <= r.to; w++) s += h.mean[Math.floor(w / 4)];
  const d = Math.round(mean - s / (r.to - r.from + 1));
  if (Math.abs(d) < 1) return l === "ja" ? `${h.name}とほぼ同じ` : `和${h.name}差不多`;
  if (l === "ja") return `${h.name}より約${Math.abs(d)}℃${d < 0 ? "寒い" : "暖かい"}`;
  return `比${h.name}${d < 0 ? "冷" : "暖"}約${Math.abs(d)}℃`;
}

/** 오늘 다음 달 1주 (16일 너머 기본값) */
export function defaultFar(today: string): FarRange {
  const w = (Number(today.slice(5, 7)) % 12) * 4;
  return { from: w, to: w };
}

export function FarToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const { locale: l } = useLocale();
  return (
    <button className="chip far-btn" aria-pressed={on} onClick={onToggle}>
      {on ? T[l].off : T[l].on}
    </button>
  );
}

/** 월·주 고르기 (주는 시작 → 끝 순서로 눌러 여러 주를 이어 고른다) */
export function FarPicker({ value, onChange }: { value: FarRange; onChange: (r: FarRange) => void }) {
  const { locale: l } = useLocale();
  const t = T[l];
  const [month, setMonth] = useState(Math.floor(value.from / 4));
  const [anchor, setAnchor] = useState<number | null>(null);
  function pick(w: number) {
    if (anchor == null || w < anchor) {
      setAnchor(w);
      onChange({ from: w, to: w });
    } else {
      setAnchor(null);
      onChange({ from: anchor, to: w });
    }
  }
  return (
    <div className="far-panel">
      <p className="muted">{t.pickM}</p>
      <div className="far-months" role="group">
        {Array.from({ length: 12 }, (_, i) => {
          const has = Math.floor(value.from / 4) <= i && i <= Math.floor(value.to / 4);
          return (
            <button key={i} aria-pressed={month === i} className={has ? "has" : undefined} onClick={() => setMonth(i)}>
              {monthLabel(i, l)}
            </button>
          );
        })}
      </div>
      <p className="muted">{anchor != null ? t.pickEnd : t.pickW}</p>
      <div className="far-weeks" role="group">
        {[0, 1, 2, 3].map((i) => {
          const w = month * 4 + i;
          const edge = w === value.from || w === value.to;
          const inside = w > value.from && w < value.to;
          return (
            <button key={i} aria-pressed={edge || inside} className={edge ? "edge" : inside ? "in" : undefined} onClick={() => pick(w)}>
              {weekLabel(w, l)}
              <small>
                {startDay(w)}–{endDay(w)}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 고른 기간의 평년 날씨 카드 + 그 기간 주별 그래프. capture: 캡처 이미지용(안내 문구 뺌) */
export function FarResult({ weeks, range, city, capture }: { weeks: Week[] | null; range: FarRange; city: FarCity; capture?: boolean }) {
  const { locale: l } = useLocale();
  const t = T[l];
  if (!weeks) return <div className="skeleton" style={{ height: 220 }} />;
  const a = aggregate(weeks, range);
  const mean = (a.hi + a.lo) / 2;
  const vs = vsHome(mean, range, l);
  const name = city.name[l];
  return (
    <div className="far-result">
      <section className="card far-card">
        <h2>
          {name} {farLabel(range, l)}
        </h2>
        <p className="far-src">
          {t.src}
          {city.km > 10 ? ` · ${t.near.replace("{c}", name)}` : ""}
        </p>
        <div className="far-big">
          <div className="hi">
            {t.hi}
            <b>{deg(a.hi, l)}</b>
          </div>
          <div className="lo">
            {t.lo}
            <b>{deg(a.lo, l)}</b>
          </div>
          {vs && (
            <div className="vs">
              {" "}
              <b>{vs}</b>
            </div>
          )}
        </div>
        <div className="far-row">
          <span>{t.rainy}</span>
          <b>{rainyText(a.rainPct, l)}</b>
        </div>
        <div className="far-row">
          <span>{t.rain}</span>
          <b>{a.rain}mm</b>
        </div>
        <div className="far-row">
          <span>{t.wear}</span>
          <b>{CLOTHES[l].find(([min]) => mean >= min)![1]}</b>
        </div>
        {!capture && <p className="far-note">{t.soon}</p>}
      </section>
      <WeeksChart weeks={weeks} range={range} l={l} title={`${name} ${t.chart}`} />
    </div>
  );
}

/** 고른 주만 막대로: 위 기온(최고~최저), 아래 비·눈 온 날 비율. 12주 이하면 숫자도 */
function WeeksChart({ weeks, range, l, title }: { weeks: Week[]; range: FarRange; l: Locale; title: string }) {
  const t = T[l];
  const list = Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i);
  const n = list.length;
  const W = 340, L = 26, plotW = W - L - 4;
  const slot = plotW / n;
  const bw = Math.min(28, slot * 0.6);
  const sub = list.map((w) => weeks[w]);
  const max = Math.ceil(Math.max(...sub.map((x) => x.hi)) / 5) * 5 + 5;
  const min = Math.floor(Math.min(...sub.map((x) => x.lo)) / 5) * 5 - 5;
  const top = 16, H = 130;
  const y = (c: number) => top + ((max - c) / (max - min)) * H;
  const rainBase = top + H + 62;
  const showNums = n <= 12;
  const step = max - min > 30 ? 10 : 5;
  const ticks: number[] = [];
  for (let c = min + step; c < max; c += step) ticks.push(c);
  return (
    <section className="card far-chart">
      <h2>{title}</h2>
      <div className="far-leg">
        <span>
          <i style={{ background: "#ffb4b4" }} />
          {t.legT}
        </span>
        <span>
          <i style={{ background: "#9ec2ff" }} />
          {t.legR}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${rainBase + 30}`} width="100%" role="img" aria-label={title}>
        {ticks.map((c) => (
          <g key={c}>
            <line x1={L - 2} x2={W} y1={y(c)} y2={y(c)} stroke="#eef0f3" />
            <text x={0} y={y(c) + 3} fontSize={9} fill="#8b95a1">
              {c}°
            </text>
          </g>
        ))}
        {list.map((w, i) => {
          const d = weeks[w];
          const cx = L + slot * i + slot / 2;
          const rh = Math.min(50, d.rainPct * 0.9);
          const monthStart = i === 0 || w % 4 === 0;
          return (
            <g key={w}>
              <rect x={cx - bw / 2} y={y(d.hi)} width={bw} height={Math.max(2, y(d.lo) - y(d.hi))} rx={Math.min(6, bw / 2)} fill="#ffb4b4" />
              {showNums && (
                <>
                  <text x={cx} y={y(d.hi) - 4} fontSize={9} textAnchor="middle" fill="#e5484d">
                    {Math.round(d.hi)}°
                  </text>
                  <text x={cx} y={y(d.lo) + 11} fontSize={9} textAnchor="middle" fill="#3b7bff">
                    {Math.round(d.lo)}°
                  </text>
                  <text x={cx} y={rainBase - rh - 3} fontSize={9} textAnchor="middle" fill="#1b64da">
                    {d.rainPct}%
                  </text>
                </>
              )}
              <rect x={cx - bw / 2} y={rainBase - rh} width={bw} height={Math.max(1, rh)} rx={2} fill="#9ec2ff" />
              {/* 12주 이하: 주 이름 + 달이 바뀌는 곳에 달, 그보다 길면 달만 */}
              {showNums ? (
                <>
                  <text x={cx} y={rainBase + 13} fontSize={9} textAnchor="middle" fill="#4e5968">
                    {l === "en" ? `W${(w % 4) + 1}` : weekLabel(w, l)}
                  </text>
                  {monthStart && (
                    <text x={cx} y={rainBase + 25} fontSize={8.5} textAnchor="middle" fill="#8b95a1">
                      {monthLabel(Math.floor(w / 4), l)}
                    </text>
                  )}
                </>
              ) : (
                monthStart && (
                  <text x={cx} y={rainBase + 13} fontSize={9} textAnchor="middle" fill="#4e5968">
                    {l === "en" ? MONTH_EN[Math.floor(w / 4)].slice(0, 1) : Math.floor(w / 4) + 1}
                  </text>
                )
              )}
            </g>
          );
        })}
      </svg>
    </section>
  );
}

/** 캡처 이미지 (화면 밖에 그려서 CaptureSheet가 찍는다) */
export function FarCaptureFrame({
  frameRef,
  weeks,
  range,
  city,
  placeName,
  address,
}: {
  frameRef: React.Ref<HTMLDivElement>;
  weeks: Week[] | null;
  range: FarRange;
  city: FarCity;
  placeName: string;
  address?: string;
}) {
  const { locale: l } = useLocale();
  return (
    <div className="cf-host" aria-hidden>
      <div ref={frameRef} className="cf narrow far-cf" style={{ width: 430 }}>
        <header className="cf-head">
          <Logo dark size={22} />
          <div className="cf-title">
            <b>{placeName}</b>
            {address && address !== placeName && <span>{address}</span>}
          </div>
          <div className="cf-pills">
            <span className="pill mint">{farLabel(range, l)}</span>
            <span className="pill">{T[l].avg}</span>
          </div>
        </header>
        <div className="far-cf-body">
          <FarResult weeks={weeks} range={range} city={city} capture />
        </div>
        <footer className="cf-foot">
          <span className="cf-src">{T[l].capSrc}</span>
          <span className="cap-brand">
            <span className="cap-slogan">{l === "ko" ? SLOGAN_C : SLOGAN_FOREIGN[l]}</span>
            <span className="cap-url">tripnalc.com</span>
          </span>
        </footer>
      </div>
    </div>
  );
}
