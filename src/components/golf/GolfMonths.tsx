"use client";

import { useState } from "react";
import type { GolfMonthsData } from "@/lib/golfClimate";

const HOURS = ["06~12시", "12~18시", "18~24시"];

/** 골프장 페이지 "달마다 라운딩 날씨 (평년)": 달을 누르면 부별 기온·체감·바람과 땅이 얼거나 안개 낀 아침 비율 */
export function GolfMonths({ name, data, thisMonth }: { name: string; data: GolfMonthsData; /** 1~12 */ thisMonth: number }) {
  const [m, setM] = useState(thisMonth);
  const x = data.months[m - 1];
  return (
    <section className="card gm" style={{ marginTop: 12 }}>
      <h2 className="card-title">{name} 달마다 라운딩 날씨 (평년)</h2>
      <div className="gm-ms" role="group" aria-label="달 고르기">
        {data.months.map((_, i) => (
          <button key={i} type="button" aria-pressed={i + 1 === m} onClick={() => setM(i + 1)}>
            {i + 1}월
          </button>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{m}월</span>
            </th>
            <th scope="col">기온</th>
            <th scope="col">체감</th>
            <th scope="col">평균 바람</th>
          </tr>
        </thead>
        <tbody>
          {x.parts.map((p, i) => (
            <tr key={i}>
              <th scope="row">
                {i + 1}부<small>{HOURS[i]}</small>
              </th>
              <td className="t">{p.temp}°</td>
              <td className={p.feels > p.temp ? "f hot" : "f"}>{p.feels}°</td>
              <td>{p.wind.toFixed(1)}m/s</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="gm-mo">
        <div>
          땅이 언 아침<b>{x.frost}%</b>
        </div>
        <div>
          안개 낀 아침<b>{x.fog}%</b>
        </div>
      </div>
      <div className="gm-bars" role="img" aria-label={data.months.map((d, i) => `${i + 1}월 땅이 언 아침 ${d.frost}%, 안개 낀 아침 ${d.fog}%`).join(", ")}>
        {data.months.map((d, i) => (
          <div key={i} className={i + 1 === m ? "on" : undefined}>
            <i>
              <u style={{ height: `${Math.max(3, d.frost)}%` }} />
              <u style={{ height: `${Math.max(3, d.fog)}%` }} />
            </i>
            {i + 1}월
          </div>
        ))}
      </div>
      <p className="gm-lg">
        <span>땅이 언 아침</span>
        <span>안개 낀 아침</span>
      </p>
      {x.wear.map((w) => (
        <p key={w} className="gm-wear">
          {w}
        </p>
      ))}
      <p className="gm-src">
        기상청 {data.station} 관측소({data.km}km) {data.years}년 평균, 코스 높이에 맞춘 기온
      </p>
    </section>
  );
}
