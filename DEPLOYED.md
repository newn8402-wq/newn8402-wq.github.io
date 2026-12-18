# 배포 기록 — CalcKit

> ✅ **2026-12-18 14:20 KST**: 3탄 계산기 4종(중개보수·취득세·4대보험료·전월세 전환율)과 21종 허브·링크허브(Gumroad 16종 포함)가 라이브에 반영됐다 (아래 "3탄 4종" 절 참고).

| 항목 | 값 |
|---|---|
| 라이브 주소 | <https://newn8402-wq.github.io/> |
| 저장소 | <https://github.com/newn8402-wq/newn8402-wq.github.io> (public) |
| 호스팅 | GitHub Pages · Deploy from a branch · `main` / (root) · Enforce HTTPS |
| 첫 배포 | 2026-12-16 21:14 KST (계산기 3종) |
| 확장 배포 | 2026-12-17 10:05~10:15 KST (9종으로 확장 — 연봉·대출·부가세·인보이스·이미지·QR 추가) |
| **13종 배포** | **2026-12-17 11:20~11:30 KST** — 퇴직금·실업급여·주휴수당·적금 이자 4종 추가 (커밋 `29f360b` 계열) |
| **17종 배포** | **2026-12-17 12:34~12:45 KST** — 연말정산·월세 세액공제·근로/자녀장려금·대출 갈아타기 4종 추가 (커밋 `c8b2251` 루트 6개 · `8ec4248` assets 9개 · `6e0b4f4` OG 5개 · `dc800e3`·`bc29967` 칩 번역 · `c83c2e9` 허브 푸터·이 기록) |
| 배포 커밋 | `Add 4 Korean money calculators …` (루트 15개 파일) · `Add calculation and page scripts …` (assets 10개) · `Add OG images for 4 new calculators …` (OG 5개) · `Fix English unit display …` |
| 유지비 | 0원 (계정·도메인 기본 제공) |
| 사이트 주소 치환 | `set_site_url.py https://newn8402-wq.github.io` 적용 완료 (`__SITE_URL__` 0곳) |

## 지금 라이브인 것 (2026-12-17 11:35 확인)

| 경로 | 내용 |
|---|---|
| `/` | 허브 — 13종 카드(돈 계산 9 / 서류·이미지 3 / 콘텐츠 1) + FAQ 9개 |
| `/severance-calculator.html` | 퇴직금 — 3개월 평균임금(상여·연차 3/12), 퇴직소득세(근속연수공제·환산급여공제·연분연승), 근속연수별 표 |
| `/unemployment-calculator.html` | 2026 실업급여 — 상한 68,100원·하한 66,048원, 소정급여일수 120~270일, 나이·가입기간 표 |
| `/weekly-holiday-pay.html` | 2026 주휴수당 — 주 15시간 기준, 실제 시급, 월 환산 209시간, 최저임금 10,320원 경고 |
| `/savings-calculator.html` | 적금·예금 이자 — 단리/월복리, 15.4%·9.5%·0% 비교, 기간별 적립표 |
| `/salary-calculator.html` | 연봉 실수령액·4대보험·소득세·퇴직금 (2026년 요율) |
| `/loan-calculator.html` | 대출 이자 — 원리금균등·원금균등·만기일시, 거치, 금리 비교, 연도별 상환표 |
| `/vat-unit-calculator.html` | 부가세 10%·공급가액 역산·퍼센트·할인·중복 할인 |
| `/invoice-generator.html` | 인보이스·견적서 — 품목 입력 → 합계·부가세, 인쇄/PDF (한/영·KRW/USD/EUR/JPY) |
| `/image-converter.html` | 이미지 WebP·JPG·PNG 변환·리사이즈·압축 (Canvas, 서버 전송 0) |
| `/qr-generator.html` | QR 코드 생성 — 버전 1~10, L/M/Q/H, SVG·PNG 다운로드 |
| `/freelancer-tax.html` | 종합소득세·3.3% 실수령 |
| `/ecommerce-margin.html` | 마진·손익분기 ROAS |
| `/threads-counter.html` | 스레드 500자·바이트 |
| `/privacy.html` | 개인정보 처리방침 |
| `/sitemap.xml` · `/robots.txt` | 22개 URL 수록(계산기 15 + guides 허브·신규 가이드 4 + en/links), sitemap 3개 연결 |
| `/guides/` · `/en/` · `/links/` | 한국어 가이드 12편·영어 가이드 8편·링크 허브 (2026-12-17 11:57 링크허브 갱신: 계산기 13종 + 유튜브 '동방') |

## 2탄 4종 (2026-12-17 12:45 라이브)

| 경로 | 내용 |
|---|---|
| `/yearend-tax.html` | 2026년 귀속 연말정산 환급액 — 근로소득공제·인적공제·4대보험·신용카드(자녀 수 한도 가산)·의료비·교육비·연금계좌·보험료·기부금·표준세액공제, 기납부 자동 추정/직접 입력, 총급여별 표 |
| `/rent-tax-credit.html` | 월세 세액공제 — 총급여 8,000만/종합소득 7,000만, 공제율 17%·15%, 한도 1,000만, 85㎡·기준시가 4억·3자녀 100㎡, 표준세액공제 13만 포기 반영한 순이익 |
| `/eitc-calculator.html` | 근로·자녀장려금 — 단독 165만·홑벌이 285만·맞벌이 330만, 점증/평탄/점감, 재산 50%·기한 후 95%·최소지급 규칙, 자녀 1인당 50~100만, 자녀세액공제 차감 |
| `/loan-refinance.html` | 대출 갈아타기 — 원리금균등·원금균등·만기일시, 이자 절감·중도상환수수료·부대비용·순절감·손익분기, 금리 민감도 ±1.0%p, 연도별 잔액 |

검증값 (라이브 화면): 연말정산 총급여 4,500만·3인 → 결정세액 **727,980원**, 기납부 1,868,983원, 환급 **1,141,003원** · 월세 월 55만·총급여 4,200만 → **1,122,000원** · 장려금 홑벌이 1,500만·자녀 2 → **4,691,666원** · 대환 2억 5.2%→4.1% → 순절감 **25,699,895원**, 손익분기 26개월

검증 (로컬): `test_static.py` 505 · `test_calc.py` 287 · `test_calc2.py` 101 · `test_dom.py` 213 — 실패 0. `test_en_tools.py`는 이 환경에서 Playwright 크롬이 실행되지 않아(런치 실패) 돌리지 못했고, 영문 /en/tools 페이지는 이번에 수정하지 않았다.

화면 증거: `_screenshots/2026-12-17/18-hub-17tools.png`, `19-yearend.png`, `20-rent.png`, `21-eitc.png`, `22-refi.png`

## 확인된 것 (2026-12-17 11:35, 라이브)

- 신규 4개 페이지·`assets/calc-{severance,savings,unemployment,weekly}.js`·`page-*.js`·`i18n.js`·`style.css`·새 OG 4장 모두 **HTTP 200**
- 화면 렌더 값(라이브, EN/KR 모두): 퇴직금 기본 조건 → 세전 **15,054,898원**, 세금 **221,448원**, 세후 **14,833,450원** (근속 4년, 실효 1.5%)
- 실업급여 월 300만·34세·4년 → 1일 **66,048원**(하한 적용), **180일**, 총 **11,888,640원**
- 주휴수당 최저시급 10,320원·주 20시간 → 주휴 **41,280원**, 실제 시급 **12,384원**, 월 **1,073,280원**
- 적금 월 50만·3.5%·36개월 단리 → 세후 이자 **821,690원**, 만기 **18,821,690원**
- 허브·기존 9개 페이지의 상단 내비·푸터가 13종 기준으로 갱신됨
- 저장소 About 설명도 13종으로 수정 (2026-12-17)

## 화면 증거 (`_screenshots/2026-12-17/`)

| 파일 | 내용 |
|---|---|
| `13-hub-13tools.png` | 허브 13종(돈 계산 9장이 첫 화면) |
| `14-severance.png` | 퇴직금 — 세후 14,833,450원, 근속 4년 |
| `15-unemployment.png` | 실업급여 — 1일 66,048원·180일·11,888,640원 |
| `16-weekly-holiday-pay.png` | 주휴수당 — 41,280원, 실제 시급 12,384원 |
| `17-savings.png` | 적금 이자 — 만기 18,821,690원, 세후 이자 821,690원 |

## 검증 (로컬, 2026-12-17)

```
python3 _verify/test_static.py   405개 통과
python3 _verify/test_calc.py     287개 통과
python3 _verify/test_dom.py      166개 통과
```

계산 근거 대조:
- 퇴직금: 고용노동부 예제(2014-10-02 입사·2017-09-16 퇴사·월 236만·상여 400만·연차 30만) → 재직 1,080일, 3개월 92일, 1일 평균 88,641.30원, 퇴직금 7,868,433원 일치
- 퇴직소득세: 국세청 예제(근속 20년·퇴직급여 1억) → 환산급여 36,000,000 · 공제 24,800,000 · 과표 11,200,000 · 퇴직소득세 1,120,000 · 지방 112,000 일치
- 실업급여: 2026년 상한 68,100원(기초일액 113,500×60%)·하한 66,048원(10,320×8×80%)·별표 1 일수 표 대조
- 주휴수당: 시급 10,320 × 209시간 = 2,156,880원(정부 고시 월 환산액) 일치
- 이자: 적금 30만·12개월·3.5% 단리 = 세전 68,250 / 세금 10,500 / 만기 3,657,750원, 예금 1,000만·1년 = 296,100 / 10,296,100원 (공개 계산기 예시와 일치)


## 영문 계산기 4종 — `/en/tools/` (2026-12-17 12:31 KST 배포)

| 항목 | 값 |
|---|---|
| 라이브 | <https://newn8402-wq.github.io/en/tools/> |
| 저장소 경로 | `en/tools/` (파일 5 + OG 4) |
| 커밋 | `Add four English calculators: compound interest, freelance rate, creator fee, break-even ROAS` · `Link the four English calculators from the guides hub and sitemap` · `Use the typographic minus in the ROAS profit table` (`1fd43bd`) |
| 소스 | `projects/free-micro-tools/en/tools/` (HTML 5 + `og-*.png` 4) · OG 생성 `tools/make_og_en_tools.py` |
| 검증 | `python3 _verify/test_en_tools.py` 330개 통과(로컬) · `--base https://…/en/tools/` 344개 통과(라이브) |

| 경로 | 내용 | 기본값 결과 |
|---|---|---|
| `/en/tools/` | 허브 — 4종 카드, 원칙 4개, 가이드 6링크, 워크북·boilerplate 업셀, FAQ 4 | — |
| `/en/tools/compound-interest.html` | 복리 — 시작금액·월납입·연이율·기간·복리주기(월/분기/연), 연도표, SVG 성장차트 | $10,000 + $500/월 · 7% · 20년 → **$300,851** (이자 $170,850.72, APY 7.23%) |
| `/en/tools/freelance-rate.html` | 프리랜서 시급 — 세후 목표소득·경비·세율·청구가능시간 → 시급/일당/프로젝트 견적 | $80,000 · 25h/46주 → **$107/h**, $853/day, 견적 $2,453 |
| `/en/tools/creator-fee-calculator.html` | 협찬 단가 — 플랫폼 CPM·니치·포맷·사용권·독점·매니저 수수료 | 25,000뷰 YouTube 금융 → **$1,063** (범위 $850–$1,380) |
| `/en/tools/break-even-roas.html` | 손익분기 ROAS — 가격·원가·배송·수수료·목표마진·현재 ROAS | $49.99/기여 $26.99 → **1.85×**, 15% 목표 2.56×, CPA $26.99 |

- 외부 요청 0건: 스타일시트만 `../../assets/style.css`(자체 호스팅), 폰트·스크립트·분석·픽셀 없음. 통화 12종은 표시용.
- 연결 상품(모두 HTTP 200 확인): Gumroad `freelancer-finance-os` $9 · `invoice-quote-contract-kit` $9 · `creator-sponsorship-os` $9 · `ecommerce-profit-calculator` $7 · itch `html-microtools-starter-kit` $12(정가 $15).
- `/en/index.html`에 "Four free calculators" 섹션과 내비 링크 추가, `/en/sitemap.xml`에 5 URL 추가(총 16 URL).
- 화면 증거: `_screenshots/2026-12-17/live-en-*.png` (라이브 5장), `en-*.png` (로컬, 폰트 대체 상태), `en-mobile-roas.png`.


## 3탄 4종 — 중개보수·취득세·4대보험료·전월세 전환율 (2026-12-18 14:20 KST 배포)

| 항목 | 값 |
|---|---|
| 라이브 | <https://newn8402-wq.github.io/> (허브 21종) |
| 루트 커밋 | `06649fa` Add 4 Korean calculators: brokerage fee, acquisition tax, social insurance and rent conversion (HTML 4 + `index.html` + `sitemap.xml`) |
| 자산 커밋 | `1f6c7d0` Add calculation and page scripts for the 4 new calculators and i18n entries (`calc-*`·`page-*` 8 + `i18n.js`) |
| OG 커밋 | `84e42ca` Add OG images for the 4 new calculators and refresh the hub OG for 21 tools |
| 링크허브 커밋 | `3cbdfbe` Update link hub: 21 calculators with 4 new tools and Gumroad 16 products (미배포였던 Gumroad 11~16번 카드 포함) |
| 검증 | 로컬: `test_static.py` **605** · `test_calc.py` 287 · `test_calc2.py` 101 · `test_calc3.py` **114** · `test_dom.py` **272** — 실패 0. 라이브: 신규 4개 URL·`/links/`·허브·`sitemap.xml`·신규 자산(JS 8·i18n·OG 5) 모두 HTTP 200 |

| 경로 | 내용 | 기본값 결과 |
|---|---|---|
| `/brokerage-fee-calculator.html` | 부동산 중개보수(복비) — 매매·임대차·주거용 오피스텔·상가·토지, 5천만~15억 상한요율표, 부가세, 협의 요율 초과 경고 | 매매 5억 → **2,000,000원** (부가세 200,000원, 쌍방 4,400,000원) |
| `/acquisition-tax-calculator.html` | 부동산 취득세 — 1주택 1%/6억~9억 누진/3%, 다주택 8%·12%, 지방교육세, 85㎡ 초과 농특세, 생애최초 감면(200만·소형 300만) | 5억 1주택 → **5,500,000원** · 7억 생애최초 85㎡ 초과 → **12,659,000원** |
| `/social-insurance-calculator.html` | 4대보험료 — 국민연금 9.5%(상한 6,590,000·하한 410,000), 건강 7.19%(상한 9,183,480), 장기요양 13.14%, 고용 1.8% + 사업주 0.25~0.85%, 산재, 2027 예고 인상분 | 월 400만 → 근로자 **388,690원** · 사업주 426,690원 · 합계 815,380원 |
| `/rent-conversion-calculator.html` | 전월세 전환율 — 법정 상한 min(연 10%, 기준금리+2%p)=5.25%, 상한 월세, 초과 경고, 환산보증금, 전세대출 이자 비교 | 전세 3억→보증금 1억·월 80만 → **4.80%**, 상한 월세 875,000원, 대출 월이자 700,000원 |

계산 근거 대조:
- 중개보수: 공인중개사법 시행규칙 별표 1 — 매매 5억 0.4% = 2,000,000원, 4,500만 0.6%는 한도 250,000원, 1.8억 0.5%는 한도 800,000원, 임대차 3억 0.3% = 900,000원, 5천만 미만 임대차(5천만? 보증금 500만·월 30만) ×70 재계산 2,600만 → 0.5% = 130,000원
- 취득세: 지방세법 제11조 — 6억 1% 6,600,000원, 7억 누진 1.67% 11,690,000원(+교육세 1,169,000), 9억 3% 29,700,000원, 13억 3% 42,900,000원, 조정 2주택 8% 42,000,000원, 생애최초 7억·85㎡ 초과 감면 후 12,659,000원(감면분 농특세 400,000)
- 4대보험: 2026년 요율 — 월 400만 국민연금 190,000 · 건강 143,800 · 장기요양 18,890 · 고용 36,000 = 388,690원. 1,000만 국민연금 상한 6,590,000 → 313,020원, 2억 건강 상한 → 4,591,740원, 30만 하한 410,000 → 19,470원
- 전월세 전환율: 주택임대차보호법 제7조의2 — 기준금리 3.25% + 2%p = 5.25%, 전환금액 2억·월 80만 = 4.80%, 상한 월세 875,000원, 월 90만은 5.40%로 초과(월 25,000원)
- 라이브 화면 확인: 중개보수 5억 → 2,000,000원, 취득세 5억 → 5,500,000원, 4대보험 월 400만 → 388,690원, 전환율 → 4.80% (KR·EN 모두 렌더 확인)
- 화면 증거: `_screenshots/2026-12-18/` (`01-hub-21tools.png`, `02-brokerage.png`, `03-acquisition.png`, `04-insurance.png`, `05-rentconv.png`)

## 앞으로 사이트를 고칠 때 (중요)

Pickle의 GitHub 연결은 **저장소 쓰기 권한이 없는 '승인만 된' 상태**다. `git push`는 403, `gh api` 쓰기도 `Resource not accessible by integration`으로 막힌다(2026-12-17 재확인).
따라서 배포는 다음 중 하나로 한다.

1. (권장) 사용자가 <https://github.com/apps/pickle/installations/new> 에서 Pickle 앱을 **Only select repositories → newn8402-wq.github.io** 로 설치. 이후에는 `git push`로 바로 반영된다.
2. 설치 전이라면: 로그인된 브라우저에서 `https://github.com/newn8402-wq/newn8402-wq.github.io/upload/main/<경로>` 로 파일 업로드 → Commit.
   - 한 화면에서 파일을 여러 개 붙이면 **한 커밋**으로 모인다(같은 폴더 안의 파일만).
   - 루트·`assets`·`assets/og` 는 경로별로 업로드 세션이 따로라 커밋이 3개로 나뉜다.

> 주의: GitHub Pages는 `cache-control: max-age=600`으로 CSS·JS를 캐시한다. 수정 직후 10분 정도는 브라우저·CDN이 옛 파일을 쓸 수 있다.

## 남은 선택 작업

- **2026-12-17 11:57 갱신**: 루트 `sitemap.xml`에 신규 국문 가이드 4편(퇴직금·실업급여·주휴수당·적금)을 추가해 **22 URL**로 확장(커밋 `1b97203`). `/links/`는 계산기 13종과 유튜브 '동방' 섹션으로 갱신(커밋 `15f122e`).

- Google Search Console · 네이버 서치어드바이저에 사이트 등록 후 `sitemap.xml` 제출 (사용자 계정 로그인 필요) — 네이버 유입이 목표라면 특히 중요
- 쇼츠 12편 제작·업로드 (`handoffs/demand-first-routes/REPORT.md` 4절 D4~D6)
- `/links/` 링크 허브 문구를 13종 기준으로 갱신
