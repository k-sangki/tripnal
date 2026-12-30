import type { PackItem } from "@/lib/teeTime";

/** 티타임·1박 화면의 "챙길 것" */
export function PackCard({ items, cap }: { items: PackItem[]; /** 캡처 칩 이름 (다른 카드 안이면 없음) */ cap?: string }) {
  if (!items.length) return null;
  return (
    <section className="card" data-cap={cap}>
      <h2 className="card-title">챙길 것</h2>
      <ul className="rd-pack">
        {items.map((x) => (
          <li key={x.title}>
            <span aria-hidden>{x.icon}</span>
            <div>
              <b>{x.title}</b>
              <br />
              {x.why}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
