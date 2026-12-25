import type { GroupId } from "@/lib/leisure";
import { addDays, weekday, weekdayKo } from "@/lib/time";
import { dayVerdict, type VerdictDay } from "@/lib/verdict";
import { LEVEL_RANK, weatherPenalty, type RankKind } from "@/lib/weatherPenalty";

/** 골프홈·등산홈의 "주말 날씨 순위". 화면에는 순서와 근거 숫자만 보여 준다 (점수·좋음 표시 없음) */
export interface RankItem {
  slug: string;
  name: string;
  /** 화면에 보일 지역 ("경기 용인시") */
  region: string;
  day: VerdictDay;
}

/** 다가오는 토·일. 토요일이면 오늘·내일, 일요일이면 오늘과 다음 토·일 */
export function weekendDays(today: string): string[] {
  const w = weekday(today);
  const sat = addDays(today, 6 - w);
  const next = [sat, addDays(sat, 1)];
  return w === 0 ? [today, ...next] : next;
}

/** "27 일" */
export const dayChip = (date: string) => `${Number(date.slice(8, 10))} ${weekdayKo(date)}`;

/** 판정(비·돌풍·기온 문턱)이 나은 순 → 덜 깎인 순 → 이름 순 */
export function rankByWeather<T extends RankItem>(items: T[], kind: RankKind, group: GroupId): T[] {
  return items
    .map((x) => ({ x, level: LEVEL_RANK[dayVerdict(x.day, kind, group).level], p: weatherPenalty(x.day, kind) }))
    .sort((a, b) => a.level - b.level || a.p - b.p || a.x.name.localeCompare(b.x.name, "ko"))
    .map(({ x }) => x);
}
