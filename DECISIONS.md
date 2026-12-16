# 프로젝트 의사결정 · 핸드오프 기록 (`DECISIONS.md`)

멀티 AI(Claude · Codex · Gemini · Grok) 전환이나 세션 교체 시 맥락 유실을 막기 위해 `D:\site\awoo.or.kr\DECISIONS.md`에 누적 기록하는 표준 운영 로그입니다. (수익 금액·API 키·토큰 등 민감 정보는 기록하지 않습니다.)

## 누적 결정 로그

| 날짜 | 결정 사항 | 근거 (GSC 실측 · 1차 공식 출처 · 로컬 검증) | 기각한 대안 | 다음 세션 이어서 할 것 (Next Action) |
| --- | --- | --- | --- | --- |
| 2026-12-15 | `awoo.or.kr` 도메인 유지 (즉시 이전 보류) | GSC 직접 조치 없음·보안 문제 없음, 미색인 539(11/11)→401(12/11) 감소 및 색인 250→277 회복 추세, 애드센스 기존 승인 도메인 자산 유지 | 신규 도메인 즉시 개설 및 이전 | `docs/ops/GOOGLE-WEEKLY.md` 기준 2027년 2월까지 색인·노출 회복 추세 주간 모니터링 |
| 2026-12-15 | 브랜드명을 `아우혜택`(`아우혜택 · 정부 지원금 자격 가이드`)으로 통일 및 독립 민간 정책정보 신뢰 문구 보강 | 구글 AI Overviews에서 `아우혜택`이 이미 `awoo.or.kr` 1순위로 매핑됨을 확인(일반명사 `지원금가이드`는 범용 글/앱에 묻힘). `TopBar`·`Footer`·`schema.ts`·`about.astro` 등 전 페이지 일관화 및 신청 대행·수수료 없음 명시 | 일반명사 `지원금가이드` 유지 | 배포 후 검색결과·AI Overview 브랜드 표기 변화 추적 |
| 2026-12-15 | 자식 사이트맵 4종 템플릿 분리 + `sitemap-news.xml` 빈 목록 폴백 + Clarity 지연 로드 준비 | GSC `발견됨 - 현재 색인이 생성되지 않음` 348건 원인 분리 추적 목적. `issues`/`subsidies`/`guides-calc`/`hubs` 4분할, `sitemap-0.xml` 제거, `sitemap-news.xml` 48시간 이내 글 부재 시 최신 유효 5건 폴백(빈 `urlset` 방지), `PUBLIC_CLARITY_ID` idle 로드 준비 및 로컬 빌드·출력 검증 완료 | 단일 `sitemap-0.xml` 및 빈 `sitemap-news.xml` 방치 | 배포 직후 GSC Sitemaps에서 4개 자식 사이트맵 수신·색인 현황 확인, 필요 시 Cloudflare env에 `PUBLIC_CLARITY_ID` 추가 |
| 2026-12-15 | `EligibilityQuickCheck` 1분 자가진단 위젯 + 1차 공고 기반 신규 글 5편 제작 | 보건복지부·국토교통부·고용노동부·고용24·정부24·복지로 HTTP 200 1차 공고 기반으로 `돌봄이음통장 2027`, `50대 중장년 7종`, `퇴사 후 3개월 4종`, `2027 청년월세 확대`, `2027 생계급여 20대 분리 지급` 발행 준비. 전 편 `lint:content`(경고·에러 0)·`check`·`build`·헤드리스 크롬 375px(가로 넘침 0px, CLS 0, 자가진단 클릭·초기화 정상) 통과 | 단순 텍스트 요약 포스트 발행 | 프로덕션 배포 직후 5편 라이브 HTTP 200 확인 및 Threads 2단계 초안 5편 순차 게시 |
| 2026-12-15 | 기존 2027 대표 글 2편(`child-benefit-2027-overhaul`, `basic-pension-2027-tiered-payment`) 12월 확정 예산 현행화 + 1분 자가진단 추가 | 9월 정부안 기준 시점 표현을 2026-12-02 국회 확정 예산(`mohw.go.kr` `list_no=1492776`, 1~6월 출생아 소급 + 기초연금 하위 45% 1~3월 월 9,090원 소급)으로 정정하고 `EligibilityQuickCheck` 탑재(기존 URL·`publishedAt` 유지, `updates[]`·`dateModified`만 갱신) | 구식 정부안 방치 | 배포 후 2편 라이브 HTTP 200·GSC 색인·CTR 변화 추적 |
| 2026-12-15 | Google 2026년 12월 코어 업데이트 종료 전까지 `git push` · `main` 병합 · Cloudflare 배포 보류 | `https://status.search.google.com/incidents.json` 실측 상 `December 2026 core update`가 `SERVICE_INFORMATION`(미종료) 상태이므로 모든 변경은 `prep/2026-12-09-seo-btr-cwv` 로컬 커밋까지만 진행 | 업데이트 진행 중 대규모 브랜드·사이트맵 변경 즉시 배포 | 아래 체크리스트 순서대로 코어 업데이트 종료 확인 후 배포 실행 |
| 2026-12-15 | 이슈 `lastmod` 11-11 일괄 고정(171건) 실제 수정 시각 교정 및 `/subsidies/` 기준일·작성자 구조화 데이터 보강 | `updates[].date`가 같은 날 `dateModified` 시·분·초를 덮어쓰던 로직을 `issueLastmodISO`로 교정(자정 일괄 171건→7건, 최다 3.3%), 4개 자식 사이트맵 분리(`sitemap-0.xml` 제거) 및 `/subsidies/` 148개 전체에 `WebPage` JSON-LD(`datePublished`/`dateModified`/`author`)·`<time>`·`rel="author"` 적용 후 `check`·`build`·`audit:schema` 통과 | 일 단위 날짜로 덮어쓰기 및 지원금 페이지 작성자·날짜 신호 생략 | 코어 업데이트 종료 확인 후 `prep/2026-12-09-seo-btr-cwv` 변경분과 함께 배포 및 라이브 재감사 |
| 2026-12-15 | 코어 업데이트 시작 전 선제 프로덕션 배포 결정 (`main` 병합·배포) | `https://status.search.google.com/incidents.json` 실측 상 `December 2026 core update`가 아직 미시작(예고 상태, 진행 중 롤아웃 0건)이고, 연말~1월 초 검색 수요 적기 확보 및 정리된 상태로 업데이트를 맞이하기 위해 대표님 승인 하에 즉시 배포 결정 | 코어 업데이트 종료까지 무기한 배포 보류 | 배포 직후 라이브 200·사이트맵·구조화 데이터 실측 후 Threads 5편 게시 및 GSC 5편 색인 요청 |
| 2026-12-16 | `아우혜택` 전용 브랜드 심볼 제작 및 파비콘·앱 아이콘·헤더/푸터·OG 카드 982건 일괄 교체 | 기존 `'지'`/`'지원금가이드'`가 남아 있던 파비콘·앱 아이콘·기본 `og-default.png`·글별 공유 카드(982장)와 상단/하단 로고 마크를 도형 브랜드 심볼(`assets/brand/awoo-emblem-512.png` 기반)로 통일 후 로컬 빌드·시각 검증 통과 | 단순 글자(`아`/`지`) 마크 유지 | 프로덕션 배포 후 파비콘·OG·홈 로고 마크 라이브 확인 |

---

## 12월 코어 업데이트 종료 직후 배포·실행 체크리스트

1. **코어 업데이트 종료 확인**: `https://status.search.google.com/incidents.json`에서 `December 2026 core update`의 `end` 타임스탬프가 기록되고 종료되었는지 확인한다.
2. **원격 자동화 커밋 동기화 및 최종 빌드**: `origin/main`의 자동 동기화(`sync-subsidies.yml` / `sweep-stale.yml`) 변경분을 `prep/2026-12-09-seo-btr-cwv`에 병합한 뒤 `npm.cmd run lint:content`, `npm.cmd run check`, `npm.cmd run build`, `npm.cmd run audit:links` 재검증(`src/data/entity-graph.json` 부수 변경 여부 확인).
3. **프로덕션 배포**: `main` 병합 → `git push` → Cloudflare 배포 실행.
4. **라이브 검증**:
   - 홈(`/`) 및 신규 글 5편(`/issues/care-ieum-savings-account-2027-eligibility/`, `/issues/middle-aged-50s-subsidies-7-guide/`, `/issues/post-resignation-3months-subsidies-4/`, `/issues/youth-rent-support-2027-expansion-eligibility/`, `/issues/livelihood-benefit-2027-youth-split-payment/`), 현행화 대표 글 2편(`/issues/child-benefit-2027-overhaul/`, `/issues/basic-pension-2027-tiered-payment/`) HTTP 200 및 HTML `< 2MB` 확인
   - `/sitemap-index.xml`, 자식 사이트맵 4종, `/sitemap-news.xml`(빈 `urlset` 0건), `/ads.txt`, `AdsBot-Google` HTTP 200 확인
5. **외부 유입 및 색인 요청**:
   - `C:\00 Bibe_Coding\#3 Multi_Code_Web\sns-research\2026-12-15-awoo-threads-drafts.md`의 5편을 라이브 URL 확인 직후 Threads에 순차 게시
   - GSC(`kjh791213@gmail.com`)에서 2026-12-15 수동 요청한 핵심 계산기·심층 가이드 7개의 색인 반영 여부를 3~5일 후 확인하고, 신규 배포된 글 5편의 수동 색인 생성 요청을 진행
