#!/usr/bin/env node
/**
 * 빌드 산출물에서 noindex 페이지를 찾아 sitemap에서 제거하고,
 * 템플릿 유형별 child sitemap(issues / subsidies / guides-calc / hubs)으로 분리한다.
 *
 * 왜:
 *   1) sitemap에 noindex URL이 실리면 GSC가 "noindex인데 사이트맵에 있음" 충돌로 보고,
 *      네이버도 저품질 페이지 대량 색인 요청으로 읽는다.
 *   2) 단일 sitemap-0.xml에 540+ URL이 섞이면 GSC에서 어느 템플릿이 색인 거부되는지 분리가 안 된다.
 *
 * 실행: postbuild 체인 (astro build 다음)
 *
 * 예외(KEYWORD-PLAN-2026-09-10 §8-10, 자기잠식 렌즈 hole 5):
 *   topic-hubs(/issues/topics/{term}/)의 "보유 글 3건 미만 → noindex"(HUB_INDEX_MIN_POSTS=3) 규칙은
 *   /regions/ 지역 허브와 /calculators/ 계산기에 적용하지 않는다. 근거는 실측이다 —
 *   고창 허브(/regions/gochang/)가 "고창 민생지원금" r2(주 138), 중위소득 계산기가 r2(주 121).
 */
import { readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist', 'client');
const SITE = 'https://awoo.or.kr';

const NOINDEX_RE = /<meta[^>]+name=["']robots["'][^>]*content=["'][^"']*noindex/i;

/** thin-noindex 규칙 적용 금지 경로(접두). 여기서 noindex가 나오면 규칙 확장 사고로 보고 경고한다. */
const HUB_NOINDEX_FORBIDDEN_PREFIXES = ['/regions/', '/calculators/'];

const CHILD_GROUPS = [
  {
    name: 'sitemap-issues.xml',
    match: (p) => p === '/issues/' || p.startsWith('/issues/'),
  },
  {
    name: 'sitemap-subsidies.xml',
    match: (p) => p === '/subsidies/' || p.startsWith('/subsidies/'),
  },
  {
    name: 'sitemap-guides-calc.xml',
    match: (p) =>
      p === '/guides/' ||
      p.startsWith('/guides/') ||
      p === '/calculators/' ||
      p.startsWith('/calculators/') ||
      p === '/quick/' ||
      p === '/guide/',
  },
  {
    name: 'sitemap-hubs.xml',
    match: () => true,
  },
];

/** dist를 훑어 noindex인 페이지의 사이트 경로 집합을 만든다 */
function collectNoindexPaths(dir, acc = new Set()) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectNoindexPaths(full, acc);
      continue;
    }
    if (entry !== 'index.html') continue;
    let html;
    try {
      html = readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    if (!NOINDEX_RE.test(html)) continue;
    const rel = relative(DIST, dirname(full)).split(/[\\/]/).filter(Boolean);
    acc.add(`/${rel.map((s) => encodeURI(s)).join('/')}${rel.length ? '/' : ''}`);
  }
  return acc;
}

function normUri(s) {
  try {
    return decodeURI(s);
  } catch {
    return s;
  }
}

function maxLastmod(blocks) {
  let latest = '';
  for (const block of blocks) {
    for (const m of block.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
      if (m[1] > latest) latest = m[1];
    }
  }
  return latest;
}

function main() {
  let noindexPaths;
  try {
    noindexPaths = collectNoindexPaths(DIST);
  } catch (e) {
    console.log(`[sitemap-prune] dist 스캔 실패 — 건너뜀 (${e.message})`);
    return;
  }

  // 지역 허브·계산기에 noindex가 걸려 있으면 thin 규칙이 잘못 확장된 것 — 크게 경고(빌드는 계속)
  const forbiddenHits = [...noindexPaths].filter((p) =>
    HUB_NOINDEX_FORBIDDEN_PREFIXES.some((prefix) => p.startsWith(prefix)),
  );
  if (forbiddenHits.length > 0) {
    console.log(
      `[sitemap-prune] 경고: noindex 금지 경로(${HUB_NOINDEX_FORBIDDEN_PREFIXES.join(', ')})에서 noindex ${forbiddenHits.length}건 감지 — thin 규칙을 허브에 적용하면 안 된다(고창 허브 r2·중위소득 계산기 r2 근거). 원인 페이지 수정 필요:\n  ${forbiddenHits.join('\n  ')}`,
    );
  }

  const normalizedNoindex = new Set([...noindexPaths].map(normUri));
  const numberedFiles = readdirSync(DIST)
    .filter((f) => /^sitemap-\d+\.xml$/.test(f))
    .sort();

  if (numberedFiles.length === 0) {
    console.log('[sitemap-prune] sitemap-N.xml 없음 — 건너뜀');
    return;
  }

  let xmlHead = '';
  const xmlTail = '</urlset>';
  const keptBlocks = [];
  let removed = 0;

  for (const f of numberedFiles) {
    const p = join(DIST, f);
    const xml = readFileSync(p, 'utf8');
    if (!xmlHead) {
      const firstUrl = xml.indexOf('<url>');
      xmlHead = firstUrl >= 0 ? xml.slice(0, firstUrl) : xml.replace(/<\/urlset>\s*$/, '');
    }
    for (const m of xml.matchAll(/<url>[\s\S]*?<\/url>/g)) {
      const block = m[0];
      const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1] ?? '';
      let path = '';
      try {
        path = new URL(loc).pathname;
      } catch {}
      if (normalizedNoindex.has(normUri(path))) {
        removed += 1;
      } else {
        keptBlocks.push({ path, block });
      }
    }
    unlinkSync(p);
  }

  const buckets = new Map(CHILD_GROUPS.map((g) => [g.name, []]));
  for (const entry of keptBlocks) {
    const group = CHILD_GROUPS.find((g) => g.match(entry.path));
    if (group) buckets.get(group.name).push(entry.block);
  }

  const emitted = [];
  for (const group of CHILD_GROUPS) {
    const blocks = buckets.get(group.name) ?? [];
    if (blocks.length === 0) continue; // 빈 사이트맵(urlset) 생성 금지
    writeFileSync(join(DIST, group.name), xmlHead + blocks.join('') + xmlTail, 'utf8');
    const latest = maxLastmod(blocks);
    emitted.push({ name: group.name, count: blocks.length, latest });
  }

  const indexXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...emitted.map((e) =>
      e.latest
        ? `<sitemap><loc>${SITE}/${e.name}</loc><lastmod>${e.latest}</lastmod></sitemap>`
        : `<sitemap><loc>${SITE}/${e.name}</loc></sitemap>`,
    ),
    '</sitemapindex>',
  ].join('');
  writeFileSync(join(DIST, 'sitemap-index.xml'), indexXml, 'utf8');

  const summary = emitted.map((e) => `${e.name}(${e.count})`).join(', ');
  console.log(
    `[sitemap-prune] noindex ${noindexPaths.size}개 감지 → ${removed}건 제거 → ${emitted.length}개 child sitemap 분리: ${summary}`,
  );
}

main();
