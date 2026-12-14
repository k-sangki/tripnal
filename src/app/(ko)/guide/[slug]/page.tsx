import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { AdSlot } from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/adSlots";
import { TextPage } from "@/components/TextPage";
import { GUIDES, getGuide, type GuideBlock } from "@/data/guides";
import { hubLinksForGuide, relatedGuidesFor } from "@/lib/internalLinks";
import { getPlace } from "@/lib/places";
import { withFlags } from "@/components/Flag";

export const dynamicParams = false;
export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/guide/[slug]">): Promise<Metadata> {
  const g = getGuide((await params).slug);
  if (!g) return {};
  const url = `/guide/${g.slug}`;
  return {
    title: { absolute: g.title },
    description: g.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: "트립날씨",
      locale: "ko_KR",
      title: g.title,
      description: g.description,
      url,
    },
  };
}

function Block({ b }: { b: GuideBlock }) {
  if ("h" in b) return <h2>{b.h}</h2>;
  if ("p" in b) return <p>{withFlags(b.p)}</p>;
  if ("ul" in b)
    return (
      <ul>
        {b.ul.map((x) => (
          <li key={x}>{withFlags(x)}</li>
        ))}
      </ul>
    );
  if ("ol" in b)
    return (
      <ol>
        {b.ol.map((x) => (
          <li key={x}>{withFlags(x)}</li>
        ))}
      </ol>
    );
  if ("tip" in b) return <p className="guide-tip">💡 {withFlags(b.tip)}</p>;
  return (
    <div className="guide-table">
      <table>
        <thead>
          <tr>
            {b.table.head.map((x) => (
              <th key={x}>{withFlags(x)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.table.rows.map((r) => (
            <tr key={r.join("|")}>
              {r.map((x, i) => (
                <td key={i}>{withFlags(x)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function GuidePage({
  params,
}: PageProps<"/guide/[slug]">) {
  const g = getGuide((await params).slug);
  if (!g) notFound();
  // 본문 가운데쯤 (두 번째 소제목 앞)에 광고 하나
  const mid = g.blocks.findIndex(
    (b, i) =>
      i > 0 &&
      "h" in b &&
      g.blocks.slice(0, i).filter((x) => "h" in x).length === 1,
  );
  const places = g.places.map((s) => getPlace(s)).filter((p) => p != null);
  const relatedGuides = relatedGuidesFor(g, 5);
  const relatedSlugs = new Set([g.slug, ...relatedGuides.map((x) => x.slug)]);
  const moreGuides = GUIDES.filter((x) => !relatedSlugs.has(x.slug));
  const hubLinks = hubLinksForGuide(g);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: g.h1,
        description: g.description,
        datePublished: g.date,
        ...(g.updated ? { dateModified: g.updated } : {}),
        inLanguage: "ko",
        author: {
          "@type": "Organization",
          name: "트립날씨",
          url: "https://tripnalc.com/about",
        },
        publisher: {
          "@type": "Organization",
          name: "트립날씨",
          url: "https://tripnalc.com/",
        },
        mainEntityOfPage: `https://tripnalc.com/guide/${g.slug}`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "트립날씨",
            item: "https://tripnalc.com/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "날씨 가이드",
            item: "https://tripnalc.com/guide",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: g.h1,
            item: `https://tripnalc.com/guide/${g.slug}`,
          },
        ],
      },
    ],
  };
  return (
    <TextPage title={g.h1}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <p className="muted">
        <Link href="/guide">날씨 가이드</Link> · 작성 {g.date.replaceAll("-", ".")}
        {g.updated ? ` · 수정 ${g.updated.replaceAll("-", ".")}` : ""} · 트립날씨
      </p>
      {g.blocks.map((b, i) => (
        <Fragment key={i}>
          {i === mid && <AdSlot slot={AD_SLOTS.afterSummary} />}
          <Block b={b} />
        </Fragment>
      ))}
      {g.sources && g.sources.length > 0 && (
        <>
          <h2>참고 자료 및 공식 출처</h2>
          <ul>
            {g.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
                {s.note ? ` — ${s.note}` : ""}
              </li>
            ))}
          </ul>
        </>
      )}
      {hubLinks.length > 0 && (
        <>
          <h2>바로 확인하기</h2>
          <ul>
            {hubLinks.map((h) => (
              <li key={h.href}>
                <Link href={h.href}>
                  <b>{h.label}</b>
                </Link>
                {h.note ? ` — ${h.note}` : ""}
              </li>
            ))}
          </ul>
        </>
      )}
      {places.length > 0 && (
        <>
          <h2>이 글에 나온 곳 날씨</h2>
          <nav className="place-links">
            {places.map((p) => (
              <Link key={p.slug} href={`/weather/${p.slug}`}>
                {p.name} 날씨
              </Link>
            ))}
          </nav>
        </>
      )}
      <h2>함께 읽으면 좋은 가이드</h2>
      <ul>
        {relatedGuides.map((x) => (
          <li key={x.slug}>
            <Link href={`/guide/${x.slug}`}>{x.h1}</Link>
          </li>
        ))}
      </ul>
      <AdSlot slot={AD_SLOTS.bottom} />
      <p>
        <Link href="/guide">날씨 가이드 전체 목록 보기 ({GUIDES.length}편) →</Link>
      </p>
      {moreGuides.length > 0 && (
        <details className="mg-more">
          <summary>다른 날씨 가이드 모두 보기 ({moreGuides.length}편)</summary>
          <ul>
            {moreGuides.map((x) => (
              <li key={x.slug}>
                <Link href={`/guide/${x.slug}`}>{x.h1}</Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </TextPage>
  );
}
