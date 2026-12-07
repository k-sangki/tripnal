"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { useLocale } from "./LocaleContext";

/**
 * 16일 너머 먼 날짜: 도시별 주간 평년 날씨 (SK 승인 2026-12-07, 한국어·외국어 메인).
 * 주 = 달마다 1~7·8~14·15~21·22일~말일(48주), 기상청 ASOS 1991~2020 (collector/climate.py korea_weekly).
 * 자료(climate-kr.json, 약 30KB)는 펼칠 때만 불러온다.
 */
type Week = { hi: number; lo: number; rain: number; rainPct: number; hum: number };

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
  ko: { btn: "📅 더 먼 날짜 (평년)", pickM: "월 고르기 (16일보다 먼 날은 30년 평균)", pickW: "주 고르기", w: "주", year: "1년 날씨 (주별 평년값)", legT: "최고~최저 기온", legR: "비·눈 온 날 비율", hi: "평균 최고", lo: "평균 최저", rainy: "☔ 비·눈 온 날", rain: "💧 강수량 (1주)", wear: "🧥 옷차림", src: "기상청 관측 1991~2020년 평균 · 예보가 아니에요", near: "가까운 도시 {c} 기준", soon: "📌 여행 16일 전부터는 위에서 실제 예보를 볼 수 있어요", tapW: "막대를 누르면 그 주를 보여줘요" },
  en: { btn: "📅 Further ahead (averages)", pickM: "Pick a month (beyond 16 days we show 30-year averages)", pickW: "Pick a week", w: "Week", year: "The year in weekly averages", legT: "High–low temperature", legR: "Share of rainy/snowy days", hi: "Avg high", lo: "Avg low", rainy: "☔ Rain or snow", rain: "💧 Rainfall (1 week)", wear: "🧥 What to wear", src: "KMA observations 1991–2020 · not a forecast", near: "Based on nearby {c}", soon: "📌 From 16 days before your trip, the real forecast appears above", tapW: "Tap a bar to see that week" },
  ja: { btn: "📅 もっと先（平年）", pickM: "月を選ぶ（16日より先は30年の平均値）", pickW: "週を選ぶ", w: "第{n}週", year: "1年の天気（週ごとの平年値）", legT: "最高〜最低気温", legR: "雨・雪の日の割合", hi: "平均最高", lo: "平均最低", rainy: "☔ 雨・雪の日", rain: "💧 降水量（1週間）", wear: "🧥 服装の目安", src: "韓国気象庁 観測 1991〜2020年の平均・予報ではありません", near: "近くの{c}の値", soon: "📌 旅行の16日前からは、上で実際の予報が見られます", tapW: "棒をタップするとその週を表示" },
  zh: { btn: "📅 更久以後（歷年平均）", pickM: "選月份（16天以後顯示30年平均值）", pickW: "選週", w: "第{n}週", year: "全年天氣（每週歷年平均）", legT: "最高～最低氣溫", legR: "下雨・下雪日比例", hi: "平均最高", lo: "平均最低", rainy: "☔ 下雨・下雪日", rain: "💧 雨量（1週）", wear: "🧥 穿搭建議", src: "韓國氣象廳 1991～2020年觀測平均・不是預報", near: "以附近的{c}為準", soon: "📌 出發前16天起，上方就能看到實際預報", tapW: "點長條可查看該週" },
};

function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

const monthLabel = (m: number, l: Locale) => (l === "en" ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m] : l === "ko" ? `${m + 1}월` : `${m + 1}月`);
const lastDay = (m: number) => [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
const range = (w: number) => {
  const m = Math.floor(w / 4), i = w % 4;
  return `${i * 7 + 1}–${i === 3 ? lastDay(m) : i * 7 + 7}`;
};
const deg = (c: number, l: Locale) => {
  const v = Math.round(c * 10) / 10 || 0; // -0 → 0
  return l === "en" ? `${Math.round(v)}°C / ${Math.round((v * 9) / 5 + 32)}°F` : `${v}°`;
};
function weekName(w: number, l: Locale): string {
  const n = (w % 4) + 1;
  if (l === "en") return `${monthLabel(Math.floor(w / 4), l)} ${range(w)}`;
  if (l === "ko") return `${monthLabel(Math.floor(w / 4), l)} ${n}주 (${range(w).replace("–", "~")}일)`;
  return `${monthLabel(Math.floor(w / 4), l)}第${n}週（${range(w).replace("–", "〜")}日）`;
}
function rainyText(p: number, l: Locale): string {
  const every = p > 0 ? Math.max(1, Math.round(100 / p)) : null;
  if (l === "ko") return every ? `${every}일에 하루꼴 (${p}%)` : `거의 없음 (${p}%)`;
  if (l === "ja") return every ? `${every}日に1日くらい（${p}%）` : `ほぼなし（${p}%）`;
  if (l === "zh") return every ? `約每${every}天1天（${p}%）` : `幾乎沒有（${p}%）`;
  return every ? `About 1 day in ${every} (${p}%)` : `Almost none (${p}%)`;
}
function vsHome(w: Week, m: number, l: Locale): string | null {
  const h = HOME[l];
  if (!h) return null;
  const d = Math.round((w.hi + w.lo) / 2 - h.mean[m]);
  if (Math.abs(d) < 1) return l === "ja" ? `${h.name}とほぼ同じ` : `和${h.name}差不多`;
  if (l === "ja") return `${h.name}より約${Math.abs(d)}℃${d < 0 ? "寒い" : "暖かい"}`;
  return `比${h.name}${d < 0 ? "冷" : "暖"}約${Math.abs(d)}℃`;
}

/** 오늘이 속한 주 다음 달 1주 (기본값: 16일 너머) */
function defaultWeek(today: string): number {
  const m = Number(today.slice(5, 7)) - 1;
  return ((m + 1) % 12) * 4;
}

export function FarNormals({ lat, lon, today }: { lat?: number; lon?: number; today: string }) {
  const { locale: l } = useLocale();
  const t = T[l];
  const [open, setOpen] = useState(false);
  const [week, setWeek] = useState(() => defaultWeek(today));
  const [data, setData] = useState<Record<string, { weeks?: Week[] }> | null>(null);

  useEffect(() => {
    if (!open || data) return;
    import("@/data/climate-kr.json").then((m) => setData((m.default as { places: Record<string, { weeks?: Week[] }> }).places));
  }, [open, data]);

  if (lat == null || lon == null) return null;
  let city = CITIES[0], dist = Infinity;
  for (const c of CITIES) {
    const d = km({ lat, lon }, c);
    if (d < dist) [city, dist] = [c, d];
  }
  if (dist > MAX_KM) return null;

  const weeks = data?.[city.slug]?.weeks;
  const w = weeks?.[week];
  const m = Math.floor(week / 4);
  const cityName = city.name[l];

  return (
    <div className="far">
      <button className="chip far-btn" aria-pressed={open} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t.btn}
      </button>
      {open && (
        <div className="far-panel">
          <p className="muted">{t.pickM}</p>
          <div className="far-months" role="group">
            {Array.from({ length: 12 }, (_, i) => (
              <button key={i} aria-pressed={m === i} onClick={() => setWeek(i * 4 + (week % 4))}>
                {monthLabel(i, l)}
              </button>
            ))}
          </div>
          <p className="muted">{t.pickW}</p>
          <div className="far-weeks" role="group">
            {[0, 1, 2, 3].map((i) => (
              <button key={i} aria-pressed={week % 4 === i} onClick={() => setWeek(m * 4 + i)}>
                {l === "en" ? `${t.w} ${i + 1}` : t.w.includes("{n}") ? t.w.replace("{n}", String(i + 1)) : `${i + 1}${t.w}`}
                <small>{range(m * 4 + i)}</small>
              </button>
            ))}
          </div>
          {w && weeks ? (
            <>
              <section className="far-card">
                <h3>
                  {cityName} {weekName(week, l)}
                </h3>
                <p className="far-src">
                  {t.src}
                  {dist > 10 ? ` · ${t.near.replace("{c}", cityName)}` : ""}
                </p>
                <div className="far-big">
                  <div className="hi">
                    {t.hi}
                    <b>{deg(w.hi, l)}</b>
                  </div>
                  <div className="lo">
                    {t.lo}
                    <b>{deg(w.lo, l)}</b>
                  </div>
                  {vsHome(w, m, l) && (
                    <div className="vs">
                      {" "}
                      <b>{vsHome(w, m, l)}</b>
                    </div>
                  )}
                </div>
                <div className="far-row">
                  <span>{t.rainy}</span>
                  <b>{rainyText(w.rainPct, l)}</b>
                </div>
                <div className="far-row">
                  <span>{t.rain}</span>
                  <b>{w.rain}mm</b>
                </div>
                <div className="far-row">
                  <span>{t.wear}</span>
                  <b>{CLOTHES[l].find(([min]) => (w.hi + w.lo) / 2 >= min)![1]}</b>
                </div>
                <p className="far-note">{t.soon}</p>
              </section>
              <YearChart weeks={weeks} week={week} onPick={setWeek} l={l} title={`${cityName} ${t.year}`} />
            </>
          ) : (
            <div className="skeleton" style={{ height: 160 }} />
          )}
        </div>
      )}
    </div>
  );
}

function YearChart({ weeks, week, onPick, l, title }: { weeks: Week[]; week: number; onPick: (w: number) => void; l: Locale; title: string }) {
  const t = T[l];
  const W = 340, top = 8, H = 140, rainBase = 200;
  const x = (i: number) => 24 + (i * (W - 28)) / 48;
  const y = (c: number) => top + ((35 - c) / 50) * H;
  return (
    <section className="far-chart">
      <h3>{title}</h3>
      <p className="far-src">{t.tapW}</p>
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
      <svg viewBox={`0 0 ${W} 222`} width="100%" role="img" aria-label={title}>
        {[-10, 0, 10, 20, 30].map((c) => (
          <g key={c}>
            <line x1={22} x2={W} y1={y(c)} y2={y(c)} stroke="#eef0f3" />
            <text x={0} y={y(c) + 3} fontSize={9} fill="#8b95a1">
              {c}°
            </text>
          </g>
        ))}
        {weeks.map((d, i) => {
          const on = i === week;
          const rh = d.rainPct * 0.6;
          return (
            <g key={i} onClick={() => onPick(i)} style={{ cursor: "pointer" }}>
              <rect x={x(i) - 1} y={0} width={(W - 28) / 48 + 1} height={222} fill="transparent" />
              <rect x={x(i)} y={y(d.hi)} width={4.5} height={Math.max(2, y(d.lo) - y(d.hi))} rx={2} fill={on ? "#0e3b36" : "#ffb4b4"} />
              <rect x={x(i)} y={rainBase - rh} width={4.5} height={rh} rx={1} fill={on ? "#0e3b36" : "#9ec2ff"} />
            </g>
          );
        })}
        {Array.from({ length: 12 }, (_, m) => (
          <text key={m} x={x(m * 4)} y={rainBase + 16} fontSize={9} fill="#4e5968">
            {l === "en" ? monthLabel(m, l).slice(0, 1) : m + 1}
          </text>
        ))}
      </svg>
    </section>
  );
}
