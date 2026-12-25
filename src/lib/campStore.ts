import { cache } from "react";
import { campId, DETAIL_SHARDS, type CampDetail, type CampList } from "@/lib/camps";
import type { Place } from "@/lib/places";

/** 고캠핑 자료를 R2에서 읽는다 (서버 전용). 자료가 없으면 null */
export async function readCampData<T>(key: string): Promise<T | null> {
  // 바인딩 없는 개발 환경에서는 CAMP_DATA_URL 아래의 같은 이름 파일을 읽을 수 있다
  const dev = process.env.CAMP_DATA_URL;
  if (dev) {
    const r = await fetch(`${dev}/${key}`, { cache: "no-store" });
    return r.ok ? ((await r.json()) as T) : null;
  }
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = (await getCloudflareContext({ async: true })).env as unknown as {
      DATA?: { get(key: string): Promise<{ json<T>(): Promise<T> } | null> };
    };
    const o = await env.DATA?.get(key);
    return o ? await o.json<T>() : null;
  } catch {
    return null;
  }
}

export const loadCamps = () => readCampData<CampList>("camping/camps.json");

/** 시설 정보. 고캠핑에 없는 캠핑장이면 null */
export const loadCampDetail = cache(async (slug: string): Promise<CampDetail | null> => {
  const id = campId(slug);
  if (id == null) return null;
  return (await readCampData<Record<string, CampDetail>>(`camping/camps/${id % DETAIL_SHARDS}.json`))?.[id] ?? null;
});

/** /weather/camp-{번호} 장소. 직접 고른 캠핑장은 getPlace가 찾는다 */
export const loadCampPlace = cache(async (slug: string): Promise<Place | null> => {
  if (!slug.startsWith("camp-")) return null;
  const id = campId(slug);
  const c = id == null ? null : (await loadCamps())?.camps.find((x) => x[0] === id);
  return c ? { slug, name: c[1], region: c[2], lat: c[3], lon: c[4], leisure: "camping" } : null;
});
