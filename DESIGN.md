---
domain: awoo.or.kr
base_template: assets/guides/design-md-guide.md
art_direction: Apple-inspired 라이트 가이드 — 기기 기본 한글 폰트(LCP 제로 블로킹) + 높은 대비(#1d1d1f / #6e6e73)
max_html_mb: 2
wcag_contrast_min: 4.5
---

# DESIGN.md — 아우 (awoo.or.kr)

## 1. 디자인 정체성과 역할
- **도메인 역할**: **정부 지원금 자격·대상·신청** 전용 사이트 (신규 발행 금지: 세금 계산, ETF, 생활법률, 공공데이터, 인생 선택 시뮬, 대출·보험 해설).
- **3초 자격 판별**: 상단에 대상·지원 금액·신청 기간·공식 신청처(정부24/복지로 등) 요약 박스를 먼저 배치한다.

## 2. 컬러 토큰 (`src/styles/global.css` 기준)
- **브랜드**: Ink `#1d1d1f` / Pale `#f5f5f7` / Blue `#0071e3` / Link Blue `#0066cc` / Bright Blue `#2997ff`
- **그라파이트 & 뉴트럴**: Gray-2 `#6e6e73` (WCAG AA 5.0:1 본문 보조), Gray-3 `#86868b` (대형 텍스트 전용), Gray-4 `#424245`
- **카테고리 토큰**: `.cat-주거`, `.cat-자산`, `.cat-교육`, `.cat-창업`, `.cat-복지`, `.cat-취업`, `.cat-농업`
- **고정 금지**: AI 보라색 그라데이션, 무의미한 영문 eyebrow 배지 남발, "지금 바로 신청하세요!" 공허한 CTA 버튼 반복.

## 3. 한국어 타이포그래피 · 성능 원칙
- **무웹폰트 LCP 전략**: `'Pretendard Adjusted'` (기기 기본 `Apple SD Gothic Neo` / `Malgun Gothic` 매트릭스 보정) 유지 — 외부 웹폰트 파일 로드 금지.
- 한국어 줄바꿈(`word-break: keep-all`) 및 표·금액 `tabular-nums` 유지.

## 4. 애드센스 · 경량화 · Anti-Slop
- 자격 요약·지원금 기준표 이후 자연스러운 시선 이동 구간에만 광고를 배치하고, 공식 신청 버튼 바로 옆 광고 배치를 금지한다.
- 모든 지원금 수치·기간에는 기준 연도와 공고 출처를 명시한다.
