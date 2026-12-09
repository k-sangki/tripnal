/**
 * 메인 "날씨 속보" 띠에 흘릴 소식.
 * 모두 기상청 공식 자료(공공데이터포털 "기상청_기상특보 조회서비스")에서 사실만 짧게 뽑고, 탭하면 기상청 날씨누리 해당 페이지로 간다.
 *  - 특보 현황(getPwnStatus) t6: 발효 중인 경보·주의보, t7: 예비특보
 *  - 전국 기상정보(getWthrInfo, stnId=108) t1: 전망 한 문장, 주요지점 적설·누적 강수량 상위 3곳
 */
import { parseAreas, parsePre } from "./warnings";

export interface NewsItem {
  icon: string;
  text: string;
  href: string;
}

const KMA = "https://www.weather.go.kr/w";
export const NEWS_LINKS = {
  warning: `${KMA}/special-report/overall.do`,
  snow: `${KMA}/hazard/heavysnow.do`,
  commentary: `${KMA}/forecast/commentary.do`,
};

/** "강원도"→"강원", "경상북도"→"경북", "전남광주통합시"→"전남광주" */
function shortName(name: string) {
  return name
    .replace(/^전남광주통합시/, "전남광주")
    .replace(/^강원(특별자치)?도/, "강원")
    .replace(/^전북(특별자치)?도/, "전북")
    .replace(/^제주(특별자치)?도$/, "제주")
    .replace(/^경기도/, "경기")
    .replace(/^충청북도/, "충북")
    .replace(/^충청남도/, "충남")
    .replace(/^전라북도/, "전북")
    .replace(/^전라남도/, "전남")
    .replace(/^경상북도/, "경북")
    .replace(/^경상남도/, "경남")
    .replace(/\./g, "·");
}

/** 특보 구역 글을 짧게: "강원(삼척산지·고성산지·평창산지 등 5곳), 경북(봉화산지)" — 바다는 큰 구역 이름만, 최대 3구역 */
export function shortAreas(text: string) {
  const areas = parseAreas(text);
  const parts = areas.map((a) => {
    const name = shortName(a.name);
    if (!a.subs.length || /(바다|해상)$/.test(a.name)) return name;
    const subs = a.subs.map((s) => s.replace(/\./g, "·"));
    return `${name}(${subs.slice(0, 3).join("·")}${subs.length > 3 ? ` 등 ${subs.length}곳` : ""})`;
  });
  return parts.slice(0, 3).join(", ") + (parts.length > 3 ? " 등" : "");
}

/** 발효 중 특보: 경보를 주의보보다 먼저 */
export function warningItems(t6: string): NewsItem[] {
  const out: (NewsItem & { rank: number })[] = [];
  for (const line of t6.split(/\r?\n/)) {
    const m = line.match(/^\s*o\s*([^:]+?)\s*:\s*(.+)$/);
    if (!m || /없음/.test(m[1])) continue;
    const kind = m[1].trim();
    const strong = /경보$/.test(kind);
    out.push({ icon: strong ? "🚨" : "⚠️", text: `${kind} · ${shortAreas(m[2])}`, href: NEWS_LINKS.warning, rank: strong ? 0 : 1 });
  }
  return out.sort((a, b) => a.rank - b.rank).map(({ icon, text, href }) => ({ icon, text, href }));
}

/** 예비특보: "12월 10일 오후(12시~18시)" → "10일 오후" */
export function preItems(t7: string): NewsItem[] {
  return parsePre(t7).map((p) => {
    const when = p.when.replace(/^\d+월\s*/, "").replace(/\s*\([^)]*\)/g, "").trim();
    return { icon: "⏳", text: `${p.kind} · ${when} ${shortAreas(p.areas)}`, href: NEWS_LINKS.warning };
  });
}

/** 괄호 중 날짜·시각 "(10일)" "(18~24시)"만 남기고 나머지 풀이 괄호는 뺀다 */
function trimParens(s: string) {
  return s.replace(/\s*\(([^()]*)\)/g, (all, inner: string) => (/^\d+일$/.test(inner.trim()) ? all : ""));
}

/** 긴 문장은 앞쪽 "~겠고,·~겠으나," 마디에서 끊어 "~겠습니다."로 맺는다. 그래도 길면 잘라서 "…" */
export function headline(sentence: string, max = 90) {
  let s = trimParens(sentence).replace(/\s+/g, " ").replace(/(\S)\.(\S)/g, "$1·$2").trim();
  const end = s.indexOf("다.");
  if (end > 0) s = s.slice(0, end + 2);
  if (s.length <= max) return s;
  const m = s.slice(0, max + 2).match(/^(.{20,}?겠)(?:고|으나|으며),/);
  if (m) return `${m[1]}습니다.`;
  return s.slice(0, max).trim() + "…";
}

/** "* 주요지점 적설 현황(10일 06시 현재, 단위: cm)" 아래 "- 강원도: 향로봉(고성) 75.5 미시령(인제) 65.5" 줄들에서 상위 n곳 */
export function topStations(t1: string, title: RegExp, n = 3) {
  const lines = t1.split(/\r?\n|\\n/);
  const i = lines.findIndex((l) => title.test(l));
  if (i < 0) return null;
  const when = lines[i].match(/\(([^)]*?)\s*현재/)?.[1]?.trim() ?? "";
  const vals: { name: string; v: number }[] = [];
  for (const l of lines.slice(i + 1)) {
    if (!/^\s*-\s*[^:]+:/.test(l)) break;
    const body = l.slice(l.indexOf(":") + 1);
    for (const m of body.matchAll(/([^\s\d][^\s]*?(?:\([^)]*\))?)\s+(\d+(?:\.\d+)?)/g)) vals.push({ name: m[1], v: Number(m[2]) });
  }
  if (!vals.length) return null;
  vals.sort((a, b) => b.v - a.v);
  return { when, top: vals.slice(0, n) };
}

/** 전국 기상정보 본문에서 전망·적설·누적 강수 소식 */
export function infoItems(t1: string): NewsItem[] {
  const out: NewsItem[] = [];
  const lines = t1.split(/\r?\n|\\n/);
  const outlook = lines.find((l) => /^\s*○\s*\(전망\)/.test(l));
  if (outlook) out.push({ icon: "📢", text: headline(outlook.replace(/^\s*○\s*\(전망\)\s*/, "")), href: NEWS_LINKS.commentary });
  const snow = topStations(t1, /적설\s*현황/);
  if (snow) out.push({ icon: "❄️", text: `쌓인 눈${snow.when ? `(${snow.when})` : ""} ${snow.top.map((s) => `${s.name} ${s.v}cm`).join(" · ")}`, href: NEWS_LINKS.snow });
  const rain = topStations(t1, /누적\s*강수량\s*현황/);
  if (rain) out.push({ icon: "🌧️", text: `누적 강수${rain.when ? `(${rain.when})` : ""} ${rain.top.map((s) => `${s.name} ${s.v}mm`).join(" · ")}`, href: NEWS_LINKS.commentary });
  return out;
}

/** 띠에 흘릴 순서: 경보·주의보 → 전망 → 적설·강수 → 예비특보. 아무것도 없으면 "특보 없음" 한 줄 */
export function buildNews(status: { t6: string; t7: string } | null, info: string | null): NewsItem[] {
  const warn = status ? warningItems(status.t6) : [];
  const pre = status ? preItems(status.t7) : [];
  const inf = info ? infoItems(info) : [];
  const items = [...warn, ...inf, ...pre];
  if (!warn.length && status) items.unshift({ icon: "✅", text: "지금 발효 중인 기상특보 없음", href: NEWS_LINKS.warning });
  return items.slice(0, 10);
}

const API = "https://apis.data.go.kr/1360000/WthrWrnInfoService";

/** KST 기준 yyyyMMdd (days일 전) */
function kstDate(daysAgo = 0) {
  const d = new Date(Date.now() + 9 * 3600e3 - daysAgo * 86400e3);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}
/** KST yyyyMMddHHmm → ms */
function tmToMs(tm: string) {
  const m = tm.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5]) : 0;
}

/** 가장 최근 전국 기상정보 본문. 30시간 넘게 지난 것은 버린다 */
export async function fetchLatestInfo(key: string): Promise<string | null> {
  const q = new URLSearchParams({ serviceKey: key, dataType: "JSON", numOfRows: "20", pageNo: "1", stnId: "108", fromTmFc: kstDate(1), toTmFc: kstDate(0) });
  const res = await fetch(`${API}/getWthrInfo?${q}`);
  if (!res.ok) throw new Error(`기상정보 ${res.status}`);
  const json = (await res.json()) as { response?: { header?: { resultCode?: string }; body?: { items?: { item?: { t1?: string; tmFc?: number | string }[] } } } };
  const items = json.response?.body?.items?.item ?? [];
  const latest = items.reduce<{ t1?: string; tmFc?: number | string } | null>((a, b) => (!a || String(b.tmFc) > String(a.tmFc) ? b : a), null);
  if (!latest?.t1 || Date.now() - tmToMs(String(latest.tmFc)) > 30 * 3600e3) return null;
  return latest.t1;
}
