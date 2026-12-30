import Link from "next/link";
import type { MountainDetailReport } from "@/lib/mountainAnalysis";

/**
 * 대표 산 상세 페이지용 정상 기상·고도 보정·공식 안전 확인 카드 (서버 HTML 렌더링, P1 PR 5).
 */
export function MountainDetailAnalysis({ name, report }: { name: string; report: MountainDetailReport }) {
  return (
    <section className="card seo-text" style={{ marginTop: 12 }}>
      <h2>
        {name} 정상 기상·고도 보정 분석 ({report.targetDateLabel})
      </h2>

      <dl className="sum-rows">
        <div>
          <dt>⛰️ 고도 보정</dt>
          <dd>
            정상 해발 <b>{report.summitElevM.toLocaleString()}m</b> 기준 · 대표 들머리({report.trailheadName}, 약{" "}
            {report.trailheadElevM.toLocaleString()}m)보다 표준 기온감률(100m당 0.65°C) 기준 기온이 약 <b>{report.lapseDiffC}°C 낮게</b>{" "}
            계산됩니다.
          </dd>
        </div>
        <div>
          <dt>🌅 일출·하산 체감</dt>
          <dd>
            {report.sunriseTime ? `일출 ${report.sunriseTime}` : "일출 전후"} 정상 체감{" "}
            <b>{report.sunriseFeelsC != null ? `${report.sunriseFeelsC}°C` : "-"}</b> ·{" "}
            {report.sunsetTime ? `일몰 ${report.sunsetTime}` : "하산 시간"} 기준 {report.descentHourLabel} 정상 체감{" "}
            <b>{report.descentFeelsC != null ? `${report.descentFeelsC}°C` : "-"}</b>
          </dd>
        </div>
        <div>
          <dt>❄️ 적설·결빙</dt>
          <dd>
            예상 신적설 합계 <b>{report.hazardSummary.snowSumCm}cm</b> · {report.hazardSummary.iceNote}
          </dd>
        </div>
        <div>
          <dt>🌫️ 가시거리·안개</dt>
          <dd>{report.hazardSummary.fogNote}</dd>
        </div>
      </dl>

      {report.summitSlots.length > 0 && (
        <>
          <h3 style={{ marginTop: 14 }}>정상부 시간대별 기온·체감·바람·돌풍</h3>
          <div className="guide-table">
            <table className="km-table">
              <thead>
                <tr>
                  <th>시간</th>
                  <th>정상 기온</th>
                  <th>체감온도</th>
                  <th>풍속 / 돌풍</th>
                  <th>신적설</th>
                  <th>가시거리</th>
                </tr>
              </thead>
              <tbody>
                {report.summitSlots.map((s) => (
                  <tr key={s.hourLabel}>
                    <td>
                      <b>{s.hourLabel}</b> <small className="muted">({s.label})</small>
                    </td>
                    <td>{s.temp != null ? `${s.temp}°C` : "-"}</td>
                    <td>{s.feels != null ? `${s.feels}°C` : "-"}</td>
                    <td>
                      {s.wind != null ? `${s.wind}m/s` : "-"} / {s.gust != null ? `${s.gust}m/s` : "-"}
                    </td>
                    <td>{s.snowCm != null ? `${s.snowCm}cm` : "-"}</td>
                    <td>{s.visibilityKm != null ? `${s.visibilityKm}km` : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h3 style={{ marginTop: 14 }}>이 산 예보 해석 시 주의할 지형 조건</h3>
      <p>{report.topoCaveat}</p>

      {report.nearbyComparison.length > 0 && (
        <>
          <h3 style={{ marginTop: 14 }}>
            인근 명산 정상 예보 비교 ({report.targetDateLabel} 주간 06~18시)
          </h3>
          <div className="guide-table">
            <table className="km-table">
              <thead>
                <tr>
                  <th>산 이름</th>
                  <th>거리</th>
                  <th>정상 고도</th>
                  <th>주간 최저 체감</th>
                  <th>최대 돌풍</th>
                  <th>예상 적설</th>
                </tr>
              </thead>
              <tbody>
                {report.nearbyComparison.map((nb) => (
                  <tr key={nb.slug}>
                    <td>
                      <Link href={`/weather/${nb.slug}`}>{nb.name}</Link>
                    </td>
                    <td>{nb.km}km</td>
                    <td>{nb.elevationM ? `${nb.elevationM.toLocaleString()}m` : "-"}</td>
                    <td>{nb.dayFeelsMin != null ? `${nb.dayFeelsMin}°C` : "-"}</td>
                    <td>{nb.gustMax != null ? `${nb.gustMax}m/s` : "-"}</td>
                    <td>{nb.snowSumCm}cm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h3 style={{ marginTop: 14 }}>공식 관측소 및 출입 통제 확인</h3>
      <ul>
        <li>
          가장 가까운 기상청 공식 종관관측소(ASOS): <b>{report.nearestAsos.station.name} 관측소</b> (거리 약{" "}
          {report.nearestAsos.km}km, 관측소 해발 {Math.round(report.nearestAsos.station.elevation)}m — 정상과 고도 차{" "}
          {report.nearestAsos.elevDiffM != null ? `${report.nearestAsos.elevDiffM.toLocaleString()}m` : "-"}). 평지 관측소와 산
          정상은 기온·풍속·적설 차이가 큽니다.
        </li>
        <li>
          <a href="https://www.weather.go.kr/w/weather/warning/status.do" target="_blank" rel="noopener noreferrer">
            기상청 기상특보 현황
          </a>{" "}
          — 대설·강풍·한파·호우 특보 발표 여부 확인
        </li>
        <li>
          <a href="https://www.knps.or.kr/front/portal/safe/acsCtrList.do?menuNo=8000340" target="_blank" rel="noopener noreferrer">
            국립공원공단 탐방로 통제 정보
          </a>{" "}
          ·{" "}
          <a href={report.parkUrl} target="_blank" rel="noopener noreferrer">
            {report.parkName}
          </a>{" "}
          — 실제 입산 가능 시각과 통제 구간 확인
        </li>
      </ul>

      <p className="sum-note">
        안전 안내: 수치예보 데이터({report.meta.source}, 갱신 {report.meta.generatedAtKst}
        {report.meta.predictability != null ? `, 예측 가능성 ${report.meta.predictability}%` : ""})만으로 산행 안전 여부를
        확정할 수 없습니다. 0.25° 격자 예보는 능선 돌풍·국지 결빙·기상 급변을 완전히 반영하지 못하므로, 출발 전 공식
        기상특보와 국립공원 탐방로 통제 여부를 반드시 확인하세요.
      </p>
    </section>
  );
}
