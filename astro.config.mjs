// @ts-check

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import { issueLastmodISO } from './src/lib/issue-modified.mjs';
import { issueUrlPath } from './src/lib/issue-url.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

// 빌드타임에 _gov24/_manifest.json 읽어 slug → modDate(없으면 regDate) ISO 맵 구축 — lastmod는 '페이지 수정일'(네이버 사이트맵 가이드)
// sitemap의 lastmod에 활용 (SEO/GEO 신선도 신호)
const slugToLastmod = new Map();
try {
  const manifest = JSON.parse(
    readFileSync(join(__dirname, 'src/data/subsidies/_gov24/_manifest.json'), 'utf8'),
  );
  for (const entry of Object.values(manifest.items ?? {})) {
    const r = entry.modDate ?? entry.regDate;
    if (typeof r !== 'string') continue;
    if (r.length >= 14) {
      const ts = Date.parse(
        `${r.slice(0, 4)}-${r.slice(4, 6)}-${r.slice(6, 8)}T${r.slice(8, 10)}:${r.slice(10, 12)}:${r.slice(12, 14)}+09:00`,
      );
      if (!Number.isNaN(ts)) {
        slugToLastmod.set(entry.slug, new Date(ts).toISOString());
      }
    } else if (r.length >= 8) {
      const iso = `${r.slice(0, 4)}-${r.slice(4, 6)}-${r.slice(6, 8)}T00:00:00.000Z`;
      slugToLastmod.set(entry.slug, iso);
    }
  }
} catch {
  // manifest 없으면 lastmod 미주입 (정적 fallback)
}
try {
  const curatedDir = join(__dirname, 'src/data/subsidies/_curated');
  for (const f of readdirSync(curatedDir)) {
    if (!f.endsWith('.json') || f.startsWith('_')) continue;
    try {
      const entry = JSON.parse(readFileSync(join(curatedDir, f), 'utf8'));
      const rawDate = entry.updatedAt ?? entry.publishedAt;
      if (typeof rawDate === 'string' && entry.id) {
        const ts = Date.parse(rawDate);
        if (!Number.isNaN(ts)) {
          slugToLastmod.set(entry.id, new Date(ts).toISOString());
        }
      }
    } catch {}
  }
} catch {
  // curated 폴더 미존재 시 무시
}

// Cycle #11 P2-8: 영구 포스트 publishedAt → lastmod (sitemap freshness)
// 트렌딩 토픽 hub의 lastSeen → lastmod 보강 (auto-curation 신호)
const issuePostLastmod = new Map(); // /issues/{date}/{slug}/ → ISO
const topicHubLastmod = new Map(); // {term} → ISO (lastSeen)
try {
  const issuesDir = join(__dirname, 'src/data/issues');
  const dateDirs = readdirSync(issuesDir, { withFileTypes: true });
  for (const dirent of dateDirs) {
    if (!dirent.isDirectory()) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dirent.name)) continue;
    const dayPath = join(issuesDir, dirent.name);
    for (const f of readdirSync(dayPath)) {
      if (!f.endsWith('.json') || f.startsWith('_')) continue;
      try {
        const post = JSON.parse(readFileSync(join(dayPath, f), 'utf8'));
        const slug = f.replace(/\.json$/, '');
        // 무날짜 URL(2026-07-10 이후 발행분)과 날짜 경로(그 이전) 모두 실제 URL 기준으로 매핑
        issuePostLastmod.set(issueUrlPath(dirent.name, slug), issueLastmodISO(dirent.name, post));
      } catch {}
    }
  }
  // History — 토픽 hub freshness
  const history = JSON.parse(
    readFileSync(join(__dirname, 'src/data/issues/_history.json'), 'utf8'),
  );
  for (const [term, entry] of Object.entries(history.byTerm ?? {})) {
    if (entry?.lastSeen && /^\d{4}-\d{2}-\d{2}$/.test(entry.lastSeen)) {
      topicHubLastmod.set(term, `${entry.lastSeen}T00:00:00.000Z`);
    }
  }
} catch {
  // graceful fallback
}

// 심층 대표 가이드(/guides/{slug}/) updatedAt/publishedAt → lastmod
const guideLastmod = new Map();
try {
  const guidesDir = join(__dirname, 'src/content/guides');
  for (const f of readdirSync(guidesDir)) {
    if (!f.endsWith('.md') || f.startsWith('_')) continue;
    const raw = readFileSync(join(guidesDir, f), 'utf8');
    const slug = f.replace(/\.md$/, '');
    const upd = raw.match(/^updatedAt:\s*["']?(\d{4}-\d{2}-\d{2})["']?/m)?.[1];
    const pub = raw.match(/^publishedAt:\s*["']?(\d{4}-\d{2}-\d{2})["']?/m)?.[1];
    const d = upd ?? pub;
    if (d) guideLastmod.set(`/guides/${slug}/`, `${d}T00:00:00.000Z`);
  }
} catch {
  // graceful fallback
}

// Cross-ref 허브(카테고리×페르소나) 중 noindex(thin, 매칭 <5건) 페이지 — sitemap 제외 세트.
// 라우트는 MIN_RESULTS=2로 생성돼 내부 네비게이션은 유지하되, noindex 페이지가 sitemap에
// 실리는 GSC 충돌만 차단한다. 임계값은 persona/[persona].astro의 NOINDEX_THRESHOLD=5와 동기.
const thinCrossRefPaths = new Set();
try {
  const pairCounts = new Map(); // `${category}|${personaId}` → n
  for (const d of ['src/data/subsidies/_gov24', 'src/data/subsidies/_curated']) {
    for (const f of readdirSync(join(__dirname, d))) {
      if (!f.endsWith('.json') || f.startsWith('_')) continue;
      try {
        const s = JSON.parse(readFileSync(join(__dirname, d, f), 'utf8'));
        for (const pid of s.targetPersonas ?? []) {
          const k = `${s.category}|${pid}`;
          pairCounts.set(k, (pairCounts.get(k) ?? 0) + 1);
        }
      } catch {}
    }
  }
  for (const [k, n] of pairCounts) {
    if (n >= 2 && n < 5) {
      const [category, pid] = k.split('|');
      thinCrossRefPaths.add(`/subsidies/category/${encodeURIComponent(category)}/persona/${pid}/`);
    }
  }
} catch {
  // graceful fallback — 세트가 비면 제외 없이 기존 동작
}

// https://astro.build/config
// 출력: 순수 정적 (PSI 100 우선). API 추가 시 @astrojs/cloudflare 어댑터 + 페이지별 prerender 사용.
export default defineConfig({
  site: 'https://awoo.or.kr',
  output: 'static',
  trailingSlash: 'always',

  // 전체 내부 링크 hover 시 prefetch — 클릭 시 즉시 로드 (perceived perf).
  // 'hover' 전략은 사용자가 의도적으로 호버한 링크만 미리 가져와 대역폭 낭비 X.
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },

  build: {
    inlineStylesheets: 'always',
  },

  integrations: [
    react(),
    sitemap({
      changefreq: 'weekly',
      priority: 0.7,
      // /issues/main/은 meta refresh redirect 라우트 — 인덱싱 노이즈 차단 (Cycle #2 P0-6)
      // /preferences/ 는 Cycle #7에서 사용자 진입점 제거 + noindex — sitemap에서도 제외 (Cycle #12 P1-5)
      filter: (page) =>
        !page.endsWith('/issues/main/') &&
        !page.endsWith('/demo/') &&
        !page.endsWith('/preferences/') &&
        // 마감 sweep 된 지원금 안내(noindex) — 색인·orphan 차단
        !page.includes('/subsidies/archived/') &&
        // noindex 페이지는 sitemap에서도 제외 (GSC "noindex URL in sitemap" 충돌 차단)
        !/\/issues\/all\/\d+\/$/.test(new URL(page).pathname) &&
        !thinCrossRefPaths.has(new URL(page).pathname),
      i18n: {
        defaultLocale: 'ko',
        locales: { ko: 'ko-KR' },
      },
      serialize(item) {
        // 1) subsidies 상세 — _gov24 manifest의 regDate를 lastmod로 주입
        const subsidyMatch = item.url.match(/\/subsidies\/([^/]+)\/?$/);
        if (subsidyMatch && slugToLastmod.has(subsidyMatch[1])) {
          item.lastmod = slugToLastmod.get(subsidyMatch[1]);
        }

        // Cycle #11 P2-8: 영구 포스트 publishedAt → lastmod (freshness 신호)
        const postPath = item.url.replace(/^https?:\/\/[^/]+/, '');
        if (issuePostLastmod.has(postPath)) {
          item.lastmod = issuePostLastmod.get(postPath);
        }

        // Cycle #11 P2-8: 토픽 hub lastSeen → lastmod
        const topicMatch = postPath.match(/^\/issues\/topics\/([^/]+)\/$/);
        if (topicMatch?.[1]) {
          const term = decodeURIComponent(topicMatch[1]);
          if (topicHubLastmod.has(term)) {
            item.lastmod = topicHubLastmod.get(term);
          }
        }

        // 심층 대표 가이드(/guides/{slug}/) lastmod
        if (guideLastmod.has(postPath)) {
          item.lastmod = guideLastmod.get(postPath);
        }

        // 2) 페이지 타입별 priority/changefreq 차등화
        //    홈·issues·subsidies·trending hub = 신선도·중요도 모두 높음 → daily/0.9
        //    개별 issues 포스트 / subsidy 상세 / persona·situation·category·topic hub = weekly/0.8
        //    glossary·about·contact·terms·privacy 등 evergreen = monthly/0.5
        const url = item.url;
        const path = url.replace(/^https?:\/\/[^/]+/, '');

        // daily / 0.9 — 자주 갱신되는 hub 인덱스 + 대표 가이드 + 계산기
        if (
          path === '/' ||
          path === '/issues/' ||
          path === '/guides/' ||
          /^\/guides\/[^/]+\/$/.test(path) ||
          path === '/calculators/' ||
          /^\/calculators\/[^/]+\/$/.test(path) ||
          path === '/subsidies/' ||
          path === '/subsidies/new/' ||
          /^\/issues\/topics\/[^/]+\/$/.test(path) ||
          path === '/personas/' ||
          path === '/situations/' ||
          path === '/categories/' ||
          path === '/topics/'
        ) {
          item.changefreq = /** @type {any} */ ('daily');
          item.priority = 0.9;
          return item;
        }

        // weekly / 0.8 — 개별 콘텐츠
        // 이슈 포스트는 issuePostLastmod 키(실제 URL: 날짜 경로·무날짜 모두)로 판별 —
        // 정규식만 쓰면 무날짜 URL(2026-07-10+)이 기본 0.7로 새는 버그가 있었다.
        if (
          issuePostLastmod.has(path) ||
          /^\/issues\/\d{4}-\d{2}-\d{2}\/[^/]+\/$/.test(path) ||
          /^\/subsidies\/[^/]+\/$/.test(path) ||
          /^\/personas\/[^/]+\/$/.test(path) ||
          /^\/situations\/[^/]+\/$/.test(path) ||
          /^\/categories\/[^/]+\/$/.test(path) ||
          /^\/topics\/[^/]+\/$/.test(path) ||
          /^\/subsidies\/category\/[^/]+\/persona\/[^/]+\/$/.test(path)
        ) {
          item.changefreq = /** @type {any} */ ('weekly');
          item.priority = 0.8;
          return item;
        }

        // monthly / 0.5 — evergreen 정보 페이지
        if (
          path === '/about/' ||
          path === '/contact/' ||
          path === '/guide/' ||
          path === '/quick/' ||
          path === '/glossary/' ||
          path === '/preferences/' ||
          path === '/editorial-policy/' ||
          path === '/cookies/' ||
          path === '/privacy/' ||
          path === '/terms/' ||
          /^\/glossary\/[^/]+\/$/.test(path)
        ) {
          item.changefreq = /** @type {any} */ ('monthly');
          item.priority = 0.5;
          return item;
        }

        return item;
      },
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
    build: {
      cssCodeSplit: true,
    },
  },

  adapter: cloudflare(),
});
