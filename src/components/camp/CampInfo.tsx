import { shortIntro, type CampDetail } from "@/lib/camps";

const SITE_NAMES = ["일반", "자동차", "글램핑", "카라반", "개인 카라반"];
const join = (xs?: string[]) => xs?.join(", ");

/** 캠핑장 시설 안내 (고캠핑 공개 자료). 자료에 적힌 칸만 보여 준다 */
export function CampInfo({ name, detail: d, intro }: { name: string; detail: CampDetail; /** 고캠핑 소개 글을 넣을지 (직접 쓴 소개가 있으면 뺀다) */ intro: boolean }) {
  const sites = d.sites?.map((n, i) => (n ? `${SITE_NAMES[i]} ${n}` : "")).filter(Boolean);
  const wash = [d.toilet && `화장실 ${d.toilet}`, d.shower && `샤워실 ${d.shower}`, d.sink && `개수대 ${d.sink}`].filter(Boolean).join(" · ");
  const season = d.season?.length === 4 ? "사계절" : join(d.season);
  const rows: [string, string, string | undefined][] = [
    ["⛺", "자리", sites?.join(" · ") || join(d.kinds)],
    ["🟫", "바닥", join(d.ground)],
    ["🚿", "씻는 곳", wash],
    ["🔌", "시설", join(d.has)],
    ["🔥", "화로", d.fire === "불가" ? "쓸 수 없음" : d.fire === "개별" ? "자리마다 쓸 수 있음" : d.fire],
    ["🐶", "반려견", d.pet === "가능(소형견)" ? "소형견만 가능" : d.pet],
    ["📆", "운영", [season, d.days].filter(Boolean).join(" · ")],
    ["🎒", "빌려주는 것", join(d.rent)],
    ["🥾", "주변", join(d.near)],
    ["📍", "주소", d.addr],
  ];
  return (
    <section className="card seo-text camp-info" style={{ marginTop: 16 }}>
      <h2>{name} 시설</h2>
      {intro && d.intro && <p>{shortIntro(d.intro)}</p>}
      <dl className="sum-rows">
        {rows.map(
          ([icon, label, value]) =>
            value && (
              <div key={label}>
                <dt>
                  <span aria-hidden>{icon}</span> {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {(d.book || d.home || d.tel) && (
        <nav className="camp-links no-capture">
          {d.book && (
            <a href={d.book} target="_blank" rel="nofollow noopener noreferrer">
              예약하기
            </a>
          )}
          {d.home && d.home !== d.book && (
            <a href={d.home} target="_blank" rel="nofollow noopener noreferrer">
              홈페이지
            </a>
          )}
          {d.tel && /^[\d-]{7,15}$/.test(d.tel) && <a href={`tel:${d.tel}`}>전화 {d.tel}</a>}
        </nav>
      )}
      <p className="sum-note">
        자료: 한국관광공사 고캠핑{d.at ? ` (${d.at.slice(0, 4)}년 ${Number(d.at.slice(5, 7))}월 기준)` : ""}. 운영 여부와 요금은 캠핑장에서 확인하세요.
      </p>
    </section>
  );
}
