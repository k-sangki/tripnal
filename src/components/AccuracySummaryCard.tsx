import type { PlaceAccuracyView } from "@/lib/weather/accuracy";

/**
 * 실제 검증된 예보 정확도 카드 (P1/P2 PR 7).
 * R2 verify/accuracy/latest.json에 충분한 표본이 쌓인 관측소만 표시하며,
 * 예측 가능성(모델 합의도)과 실제 관측 대비 정확도를 명확히 구분한다.
 */
export function AccuracySummaryCard({ view }: { view: PlaceAccuracyView }) {
  const leadRows = [
    { key: "d1", label: "1일 전 예보 (12~36시간 앞)", data: view.leads.d1 },
    { key: "d3", label: "3일 전 예보 (60~84시간 앞)", data: view.leads.d3 },
    { key: "d7", label: "7일 전 예보 (156~180시간 앞)", data: view.leads.d7 },
  ].filter((r) => r.data != null);

  if (!leadRows.length) return null;

  return (
    <section className="card seo-text" style={{ marginTop: 12 }}>
      <h2>최근 예보 정확도 검증 ({view.stationName} 관측소 기준)</h2>
      <p>
        가장 가까운 기상청 공식 종관관측소 <b>{view.stationName}</b>(거리 약 {view.stationKm}km, 해발{" "}
        {view.stationElevationM.toLocaleString()}m)의 실제 시간 관측값과 트립날씨가 발표 당시 기록한 예보를 대조한 결과입니다
        (평가 기간: {view.periodStart} ~ {view.periodEnd}).
      </p>

      <div className="guide-table">
        <table className="km-table">
          <thead>
            <tr>
              <th>예보 시점</th>
              <th>기온 평균 절대 오차(MAE)</th>
              <th>풍속 평균 절대 오차(MAE)</th>
              <th>유효 표본 수</th>
            </tr>
          </thead>
          <tbody>
            {leadRows.map(({ key, label, data }) => (
              <tr key={key}>
                <td>{label}</td>
                <td>{data?.tempMaeC != null ? `±${data.tempMaeC}°C` : "-"}</td>
                <td>{data?.windMaeMs != null ? `±${data.windMaeMs}m/s` : "-"}</td>
                <td>{data?.tempSamples ?? data?.windSamples ?? "-"}건</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {view.precipCalibration.length > 0 && (
        <>
          <h3 style={{ marginTop: 12 }}>강수확률 구간별 실제 강수 발생 비율 (1일 전 예보)</h3>
          <div className="guide-table">
            <table className="km-table">
              <thead>
                <tr>
                  <th>예보 강수확률 구간</th>
                  <th>실제 강수(0.1mm 이상) 비율</th>
                  <th>표본 수</th>
                </tr>
              </thead>
              <tbody>
                {view.precipCalibration.map((b) => (
                  <tr key={b.bucket}>
                    <td>{b.bucket}%</td>
                    <td>{b.rainRatePct}%</td>
                    <td>{b.samples}건</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {view.terrainWarning && <p className="guide-tip">{view.terrainWarning}</p>}

      <p className="sum-note">
        출처: {view.source}. {view.missingPolicy}. 예보표의 ‘예측 가능성(%)’은 모델 간 합의도를 뜻하며, 위 표의 실제 관측
        대비 검증 오차와는 별개 지표입니다.
      </p>
    </section>
  );
}
