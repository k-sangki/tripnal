import { Fragment } from "react";

/** 간조·만조 시각 두 줄 */
export function SeaTimes({ low, high }: { low: string[]; high: string[] }) {
  return (
    <span className="wx tide-times">
      <span>
        <i className="lo">간조</i> {low.join(" · ") || "-"}
      </span>
      <span>
        <i className="hi">만조</i> {high.join(" · ") || "-"}
      </span>
    </span>
  );
}

/** "파도 1.3m · 돌풍 12m/s": 좁은 화면에서도 항목 가운데서는 줄이 바뀌지 않게 */
export function Parts({ items }: { items: string[] }) {
  return items.map((x, i) => (
    <Fragment key={x}>
      {i > 0 && " · "}
      <span className="nb">{x}</span>
    </Fragment>
  ));
}
