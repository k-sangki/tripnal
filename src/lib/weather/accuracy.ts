/**
 * 실제 검증된 예보 정확도(verify/accuracy/latest.json) 로더 및 장소별 매칭 유틸리티 (P1/P2 PR 7).
 *
 * 원칙:
 * - collector/verify.py accuracy가 R2에 저장한 실측 검증 결과만 읽는다.
 * - 파일이 없거나 가까운 관측소(60km 이내)에 충분한 표본이 없으면 null을 반환하고,
 *   절대로 추정·가공 수치를 생성하지 않는다.
 * - 산 정상과 평지 관측소 사이의 고도 차이를 명시적으로 함께 전달한다.
 */
import { cachedJson } from "@/lib/cache";
import { nearestAsos } from "@/lib/asos";

export interface LeadAccuracy {
  tempMaeC?: number;
  tempBiasC?: number;
  tempSamples?: number;
  windMaeMs?: number;
  windBiasMs?: number;
  windSamples?: number;
}

export interface PrecipCalibrationRow {
  bucket: string;
  rainRatePct: number;
  samples: number;
}

export interface StationAccuracy {
  id: number;
  name: string;
  lat: number;
  lon: number;
  elevation: number;
  leads: {
    d1?: LeadAccuracy;
    d3?: LeadAccuracy;
    d7?: LeadAccuracy;
  };
  precipCalibration?: PrecipCalibrationRow[];
}

export interface AccuracyArchive {
  generated: string;
  periodStart: string;
  periodEnd: string;
  days: number;
  minStationSamples: number;
  minBucketSamples: number;
  source: string;
  missingPolicy: string;
  overall: {
    leads: StationAccuracy["leads"];
    precipCalibration?: PrecipCalibrationRow[];
  };
  stations: Record<string, StationAccuracy>;
}

export interface PlaceAccuracyView {
  stationName: string;
  stationId: number;
  stationKm: number;
  stationElevationM: number;
  elevDiffM: number | null;
  periodStart: string;
  periodEnd: string;
  source: string;
  missingPolicy: string;
  leads: StationAccuracy["leads"];
  precipCalibration: PrecipCalibrationRow[];
  terrainWarning: string | null;
}

const MAX_STATION_KM = 60;

interface DataBucket {
  get(key: string): Promise<{ json<T>(): Promise<T> } | null>;
}

async function dataBucket(): Promise<DataBucket | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = (await getCloudflareContext({ async: true })).env as unknown as { DATA?: DataBucket };
    return env.DATA ?? null;
  } catch {
    return null;
  }
}

/** R2 verify/accuracy/latest.json을 읽는다 (없거나 오류 시 null, 1시간 엣지 캐시) */
export async function loadAccuracyArchive(bucket?: DataBucket | null): Promise<AccuracyArchive | null> {
  const b = bucket === undefined ? await dataBucket() : bucket;
  if (!b) return null;
  return cachedJson(
    "verify/accuracy/latest",
    3600,
    async () => {
      const obj = await b.get("verify/accuracy/latest.json");
      if (!obj) return null;
      return obj.json<AccuracyArchive>();
    },
    (v) => v != null,
  ).catch(() => null);
}

/** 장소 좌표·고도에 가장 가까운 검증 완료 관측소 결과를 매칭한다. 자료가 부족하면 null */
export function accuracyForPlace(
  archive: AccuracyArchive | null | undefined,
  lat: number,
  lon: number,
  elevation?: number | null,
): PlaceAccuracyView | null {
  if (!archive || !archive.stations) return null;
  const near = nearestAsos(lat, lon, elevation);
  if (near.km > MAX_STATION_KM) return null;
  const st = archive.stations[String(near.station.id)];
  if (!st || !st.leads || (!st.leads.d1 && !st.leads.d3 && !st.leads.d7)) return null;

  const elevDiffM = near.elevDiffM;
  const terrainWarning =
    elevDiffM != null && Math.abs(elevDiffM) >= 300
      ? `관측소(${st.name}, 해발 ${Math.round(st.elevation)}m)와 이 장소의 고도 차이가 ${Math.abs(elevDiffM).toLocaleString()}m에 달합니다. 아래 검증 수치는 관측소 지점의 실측 기준이며, 산 정상·고지대에서는 바람과 기온 오차가 더 클 수 있습니다.`
      : null;

  return {
    stationName: st.name,
    stationId: st.id,
    stationKm: near.km,
    stationElevationM: Math.round(st.elevation),
    elevDiffM,
    periodStart: archive.periodStart,
    periodEnd: archive.periodEnd,
    source: archive.source,
    missingPolicy: archive.missingPolicy,
    leads: st.leads,
    precipCalibration: st.precipCalibration ?? [],
    terrainWarning,
  };
}
