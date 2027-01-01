/**
 * 혜택 공유 그림 오른쪽에 넣는 그림 (직접 그린 SVG, 남의 사진 대신 — SK 12/9).
 * 혜택마다 korea-deals.ts의 art 값으로 고른다.
 */
export type DealArt = "xmas" | "plane" | "train";

const XMAS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<g fill="#fff" opacity=".55"><circle cx="30" cy="40" r="4"/><circle cx="270" cy="30" r="5"/><circle cx="250" cy="120" r="3"/><circle cx="40" cy="150" r="3"/><circle cx="20" cy="240" r="4"/><circle cx="285" cy="210" r="3"/></g>
<rect x="138" y="232" width="24" height="30" fill="#7a4b2a"/>
<polygon points="150,58 92,150 208,150" fill="#2f9e44"/>
<polygon points="150,100 72,200 228,200" fill="#2b8a3e"/>
<polygon points="150,145 56,242 244,242" fill="#237032"/>
<polygon points="150,30 157,48 176,48 161,59 167,77 150,66 133,77 139,59 124,48 143,48" fill="#ffd43b"/>
<path d="M104 140 Q150 165 196 136" stroke="#ffe8a3" stroke-width="3" fill="none"/>
<path d="M86 190 Q150 220 214 186" stroke="#ffe8a3" stroke-width="3" fill="none"/>
<g><circle cx="122" cy="148" r="8" fill="#e03131"/><circle cx="178" cy="144" r="8" fill="#ffd43b"/><circle cx="104" cy="200" r="8" fill="#ffd43b"/><circle cx="150" cy="206" r="9" fill="#e03131"/><circle cx="198" cy="196" r="8" fill="#74c0fc"/><circle cx="150" cy="118" r="7" fill="#74c0fc"/><circle cx="80" cy="236" r="8" fill="#e03131"/><circle cx="222" cy="234" r="8" fill="#ffd43b"/></g>
<rect x="40" y="250" width="56" height="42" rx="4" fill="#e03131"/><rect x="63" y="250" width="10" height="42" fill="#ffd43b"/><rect x="40" y="264" width="56" height="9" fill="#ffd43b"/>
<rect x="206" y="256" width="50" height="36" rx="4" fill="#74c0fc"/><rect x="226" y="256" width="10" height="36" fill="#fff"/><rect x="206" y="268" width="50" height="8" fill="#fff"/>
</svg>`;

const PLANE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<g fill="#fff" opacity=".9"><ellipse cx="70" cy="215" rx="55" ry="22"/><ellipse cx="110" cy="200" rx="40" ry="26"/><ellipse cx="225" cy="95" rx="45" ry="18"/><ellipse cx="255" cy="85" rx="30" ry="20"/></g>
<g transform="rotate(-25 150 150)">
<rect x="50" y="138" width="200" height="26" rx="13" fill="#f1f3f5"/>
<polygon points="250,138 285,151 250,164" fill="#f1f3f5"/>
<polygon points="130,140 170,140 120,70 100,70" fill="#dee2e6"/>
<polygon points="130,162 170,162 120,232 100,232" fill="#dee2e6"/>
<polygon points="60,140 80,140 62,108 50,108" fill="#ffd43b"/>
<g fill="#74c0fc"><circle cx="200" cy="151" r="4"/><circle cx="185" cy="151" r="4"/><circle cx="170" cy="151" r="4"/><circle cx="155" cy="151" r="4"/><circle cx="140" cy="151" r="4"/><circle cx="125" cy="151" r="4"/><circle cx="110" cy="151" r="4"/></g>
</g>
</svg>`;

const TRAIN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<g fill="#fff" opacity=".5"><circle cx="40" cy="50" r="4"/><circle cx="260" cy="40" r="5"/><circle cx="230" cy="110" r="3"/><circle cx="60" cy="120" r="3"/></g>
<rect x="20" y="236" width="260" height="8" rx="4" fill="#adb5bd"/>
<g fill="#868e96"><rect x="40" y="248" width="14" height="6"/><rect x="90" y="248" width="14" height="6"/><rect x="140" y="248" width="14" height="6"/><rect x="190" y="248" width="14" height="6"/><rect x="240" y="248" width="14" height="6"/></g>
<path d="M30 150 H200 Q262 150 284 208 Q288 222 272 222 H30 Z" fill="#f1f3f5"/>
<path d="M30 196 H282 Q285 208 284 212 H30 Z" fill="#1c3f94"/>
<path d="M120 212 Q200 170 284 200 L284 206 Q200 184 130 212 Z" fill="#e03131"/>
<path d="M214 160 Q248 164 262 190 H214 Z" fill="#74c0fc"/>
<g fill="#74c0fc"><rect x="44" y="164" width="30" height="20" rx="4"/><rect x="86" y="164" width="30" height="20" rx="4"/><rect x="128" y="164" width="30" height="20" rx="4"/><rect x="170" y="164" width="30" height="20" rx="4"/></g>
<g fill="#495057"><circle cx="70" cy="226" r="9"/><circle cx="120" cy="226" r="9"/><circle cx="200" cy="226" r="9"/><circle cx="246" cy="226" r="9"/></g>
</svg>`;

const ART: Record<DealArt, string> = { xmas: XMAS, plane: PLANE, train: TRAIN };

export function dealArtUrl(a?: DealArt): string | undefined {
  return a ? `data:image/svg+xml;base64,${Buffer.from(ART[a]).toString("base64")}` : undefined;
}
