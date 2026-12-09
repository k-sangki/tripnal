/**
 * /api/og와 같은 공유 미리보기 그림을 /api 밖 주소로도 낸다.
 * X(Twitterbot)는 robots.txt를 하루쯤 저장해 두고 지켜서, 옛 "Disallow: /api/"가 남아 있는 동안
 * /api/og 그림을 못 가져갔다(2026-12-08). 외국어 페이지 og:image는 이 주소를 쓴다.
 */
export { GET } from "../api/og/route";
