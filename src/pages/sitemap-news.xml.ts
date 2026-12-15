import type { APIRoute } from 'astro';
import noindexPaths from '@/data/noindex-paths.json';
import { passesIssueGate } from '@/lib/issue-gate.mjs';
import { issueUrlPath } from '@/lib/issue-url.mjs';

// Cycle #33: Google News sitemap — 영구 포스트만 대상 (NewsArticle 자격)
// Google News 인덱싱: 발행 ≤ 2일 이내 글에만 <news:news> 부여, 2일 내 글이 없을 때는 최신 유효 글 5건으로 폴백해 빈 <urlset> 차단.
// 본 사이트는 publication.name='아우혜택' (한국어).

interface PostMeta {
  title: string;
  publishedAt: string;
  date: string;
  tags?: string[];
  updates?: Array<{ date?: string; note?: string }>;
}

const issueModules = import.meta.glob<{ default: PostMeta }>('/src/data/issues/*/*.json', {
  eager: true,
});

const EXCLUDED_PATHS = new Set<string>([
  ...noindexPaths.paths,
  ...noindexPaths.rework,
  ...(noindexPaths.manual as string[]),
]);

export const prerender = true;

export const GET: APIRoute = () => {
  const cutoffMs = Date.now() - 2 * 24 * 60 * 60 * 1000; // Google News 가이드라인: 2일 이내
  const allValid: Array<{
    url: string;
    title: string;
    publishedAt: string;
    lastmod: string;
    tags: string[];
  }> = [];

  for (const [filePath, mod] of Object.entries(issueModules)) {
    const m = filePath.match(/\/issues\/(\d{4}-\d{2}-\d{2})\/([^/]+)\.json$/);
    if (!m) continue;
    const date = m[1];
    const slug = m[2];
    if (!date || !slug || slug.startsWith('_')) continue;
    // 발행 게이트 공유 판정 — 상세 페이지가 skip한 포스트를 뉴스 sitemap에 실으면 404 제출
    if (!passesIssueGate(date, slug, mod.default)) continue;
    const path = issueUrlPath(date, slug);
    if (EXCLUDED_PATHS.has(path)) continue;

    const publishedAt = mod.default.publishedAt || `${date}T00:00:00.000Z`;
    let lastmod = publishedAt;
    for (const u of mod.default.updates ?? []) {
      if (u?.date && `${u.date}T00:00:00.000Z` > lastmod) {
        lastmod = `${u.date}T00:00:00.000Z`;
      }
    }

    allValid.push({
      url: `https://awoo.or.kr${path}`,
      title: mod.default.title,
      publishedAt,
      lastmod,
      tags: mod.default.tags ?? [],
    });
  }

  allValid.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const recent = allValid.filter((p) => new Date(p.publishedAt).getTime() >= cutoffMs);

  const escapeXml = (s: string): string =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const xml =
    recent.length > 0
      ? `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${recent
  .map(
    (p) => `  <url>
    <loc>${p.url}</loc>
    <lastmod>${p.lastmod}</lastmod>
    <news:news>
      <news:publication>
        <news:name>아우혜택</news:name>
        <news:language>ko</news:language>
      </news:publication>
      <news:publication_date>${p.publishedAt}</news:publication_date>
      <news:title>${escapeXml(p.title)}</news:title>${
        p.tags.length > 0
          ? `\n      <news:keywords>${escapeXml(p.tags.slice(0, 10).join(', '))}</news:keywords>`
          : ''
      }
    </news:news>
  </url>`,
  )
  .join('\n')}
</urlset>`
      : `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allValid
  .slice(0, 5)
  .map(
    (p) => `  <url>
    <loc>${p.url}</loc>
    <lastmod>${p.lastmod}</lastmod>
  </url>`,
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
