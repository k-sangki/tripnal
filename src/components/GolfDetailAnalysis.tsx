import Link from "next/link";
import type { GolfDetailReport } from "@/lib/golfAnalysis";

/**
 * 대표 골프장 상세 기상 분석 카드 (서버 HTML 렌더링, P1 PR 4).
 * 모든 내용은 실제 예보·지형·평년·인근 골프장 예보 데이터에 근거한다.
 */
export function GolfDetailAnalysis({ name, report }: { name: string; report: GolfDetailReport }) {
  return (
    <section className="card seo-text" style={{ marginTop: 12 }}>
      <h2>
        {name} 라운드 시간대별 기상 분석 ({report.targetDateLabel})
      </h2>
      <div className="guide-table">
        <table className="km-table">
          <thead>
            <tr>
              <th>시간대</th>
              <th>기온</th>
              <th>체감온도</th>
              <th>강수량 / 확률</th>
              <th>최대 풍속 / 돌풍</th>
            </tr>
          </thead>
          <tbody>
            {report.periods.map((p) => (
              <tr key={p.label}>
                <td>
                  <b>{p.label}</b> <small className="muted">({p.hoursLabel})</small>
                </td>
                <td>{p.tempRange}</td>
                <td>{p.feelsRange}</td>
                <td>
                  {p.precipSumMm}mm
                  {p.precipProbMax != null ? ` (${Math.round(p.precipProbMax)}%)` : ""}
                </td>
                <td>
                  {p.windMax != null ? `${p.windMax}m/s` : "-"} / {p.gustMax != null ? `${p.gustMax}m/s` : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="sum-rows" style={{ marginTop: 12 }}>
        <div>
          <dt>☔ 강수 시간대</dt>
          <dd>{report.rainWindow.summary}</dd>
        </div>
        {report.seasonalNote && (
          <div>
            <dt>📅 이달 평년</dt>
            <dd>{report.seasonalNote}</dd>
          </div>
        )}
      </dl>

      <h3 style={{ marginTop: 14 }}>주변 시내 예보와 달라지는 이유</h3>
      <ul>
        {report.localDifferenceReasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>

      {report.nearbyComparison.length > 0 && (
        <>
          <h3 style={{ marginTop: 14 }}>
            가까운 골프장 예보 비교 ({report.targetDateLabel} 낮 06~18시 기준)
          </h3>
          {report.nearbyInsight && <p>{report.nearbyInsight}</p>}
          <div className="guide-table">
            <table className="km-table">
              <thead>
                <tr>
                  <th>골프장</th>
                  <th>거리</th>
                  <th>낮 기온</th>
                  <th>최저 체감</th>
                  <th>최대 돌풍</th>
                  <th>강수 예상</th>
                </tr>
              </thead>
              <tbody>
                {report.nearbyComparison.map((nb) => (
                  <tr key={nb.slug}>
                    <td>
                      <Link href={`/weather/${nb.slug}`}>{nb.name}</Link>
                    </td>
                    <td>{nb.km}km</td>
                    <td>{nb.dayTempRange}</td>
                    <td>{nb.dayFeelsMin != null ? `${nb.dayFeelsMin}°C` : "-"}</td>
                    <td>{nb.gustMax != null ? `${nb.gustMax}m/s` : "-"}</td>
                    <td>
                      {nb.rainLabel}
                      {nb.precipSumMm > 0 ? ` (${nb.precipSumMm}mm)` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="sum-note" style={{ marginTop: 12 }}>
        예보 기준: {report.meta.source} 세 모델 중간값
        {report.meta.elevationM != null ? ` · 해발 ${report.meta.elevationM}m 기온 보정` : ""}
        {` · 갱신 ${report.meta.generatedAtKst}`}
        {report.meta.stale ? " (최근 정상 예보 폴백)" : ""}
        {report.meta.predictability != null
          ? ` · 이날 예측 가능성 ${report.meta.predictability}% (모델 합의도 지표이며 실제 적중률이 아님)`
          : ""}
        . 서리 지연·우천 휴장 여부는 출발 전 골프장 공식 안내와{" "}
        <a href="https://www.weather.go.kr/w/weather/warning/status.do" target="_blank" rel="noopener noreferrer">
          기상청 기상특보
        </a>
        를 함께 확인하세요.
      </p>
    </section>
  );
}
