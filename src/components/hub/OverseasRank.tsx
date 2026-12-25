"use client";

import { useMemo, useState } from "react";
import { rowDay } from "@/lib/hubDays";
import { dayChip, rankByWeather, weekendDays, type RankItem } from "@/lib/hubRank";
import { addDays } from "@/lib/time";
import { rankState, useHubDays } from "./useHubDays";
import { useToday } from "./useToday";
import { ChipRow, WeatherRank } from "./WeatherRank";

export interface RankCity {
  slug: string;
  name: string;
  country: string;
  group: string;
  flight: number;
}

/** 해외홈(/overseas): 이번·다음 주말 현지 날씨가 나은 도시 순위. 날씨가 같으면 비행시간이 짧은 곳부터 */
export function OverseasRank({ cities, groups, serverToday }: { cities: RankCity[]; groups: string[]; serverToday: string }) {
  const today = useToday(serverToday);
  const days = useMemo(() => {
    const now = weekendDays(today);
    // 일요일은 이미 다음 주말까지 들어 있다
    return now.length > 2 ? now : [...now, ...now.map((d) => addDays(d, 7))];
  }, [today]);
  const [chosen, setDate] = useState<string | null>(null);
  const date = chosen ?? days[0];
  const state = useHubDays("overseas", days[0], days[days.length - 1]);
  const groupOf = useMemo(() => new Map(cities.map((c) => [c.slug, c.group])), [cities]);
  const items = useMemo(() => {
    const i = state?.data?.dates.indexOf(date) ?? -1;
    const list: RankItem[] = [];
    for (const c of i < 0 ? [] : cities) {
      const row = state!.data!.places[c.slug]?.[i];
      if (row) list.push({ slug: c.slug, name: c.name, region: c.country, day: rowDay(row), tie: c.flight });
    }
    return rankByWeather(list, "travel", "trip");
  }, [state, cities, date]);
  return (
    <div className="hub-gap">
      <WeatherRank
        title="주말 해외 도시 날씨 순위"
        kind="overseas"
        base="/overseas"
        all="전체"
        regions={groups}
        inRegion={(x, g) => groupOf.get(x.slug) === g}
        items={items}
        state={rankState(state)}
      >
        <ChipRow label="날짜" chips={days.map((d) => ({ id: d, label: dayChip(d, today) }))} value={date} onChange={setDate} />
      </WeatherRank>
    </div>
  );
}
