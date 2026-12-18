/* =========================================================
   CalcKit — 부동산 취득세 계산 로직 (2026년 현행)
   Pure functions only (no DOM).

   근거
     지방세법 제11조 제1항 제8호 (주택 유상취득 표준세율)
       취득당시가액 6억원 이하          1%
       6억원 초과 9억원 이하            (가액 × 2 ÷ 3억원 − 3) × 1/100
                                        → 소수점 다섯째자리 반올림, 넷째자리까지 (0.01% 단위)
       9억원 초과                       3%
     지방세법 제13조의2 (주택 중과세율)
       조정대상지역 2주택 / 비조정 3주택  8%
       조정대상지역 3주택 이상 / 비조정 4주택 이상 12%
     지방세법 제151조 (지방교육세)  취득세율의 10%
       중과(8%·12%)는 (표준세율 4% − 중과기준세율 2%) × 20% = 0.4%
     농어촌특별세법 제5조 (농특세) 85㎡ 초과 주택만
       표준세율 0.2% · 8% 중과 0.6% · 12% 중과 1.0%
     지방세특례제한법 제36조의3 (생애최초 감면, 2028.12.31까지)
       본인·배우자 무주택, 취득당시가액 12억원 이하, 본인 거주 목적, 유상거래, 성년
       산출세액이 한도 이하 → 전액 면제(이때 지방교육세도 0)
       산출세액이 한도 초과 → 한도만큼 공제
       한도: 일반 200만원 · 소형주택/인구감소지역 300만원
       감면분 농특세: 감면세액의 20% (85㎡ 이하 서민주택은 비과세)
   세액은 원 단위로 반올림한 뒤 10원 미만을 절사합니다(지방세 실무).
   ========================================================= */
(function (global) {
  "use strict";

  var STANDARD_MAX = 600000000;
  var HIGH_MAX = 900000000;
  var RELIEF_PRICE_MAX = 1200000000;
  var RELIEF_LIMIT = 2000000;
  var RELIEF_LIMIT_SMALL = 3000000;
  var RURAL_BASE = 0.002;
  var RURAL_HEAVY = { 0.08: 0.006, 0.12: 0.010 };
  var EDU_STANDARD_SHARE = 0.10;
  var EDU_HEAVY_RATE = 0.004;

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  /** 10원 미만 절사 (부동소수 오차 보정) */
  function r10(v) {
    return Math.floor(Math.round(n(v)) / 10 + 1e-6) * 10;
  }

  /** 6억~9억 구간 누진세율 — 소수점 넷째자리(0.01% 단위)까지 */
  function progressiveRate(price) {
    var raw = (n(price) * 2 / 300000000 - 3) / 100;
    return Math.round(raw * 10000) / 10000;
  }

  function homesOf(v) {
    var h = Math.floor(n(v));
    if (h < 1) return 1;
    return h > 4 ? 4 : h;
  }

  /** 표준세율 (1주택 또는 중과 제외) */
  function standardRate(price) {
    var p = Math.max(0, n(price));
    if (p <= STANDARD_MAX) return 0.01;
    if (p <= HIGH_MAX) return progressiveRate(p);
    return 0.03;
  }

  /** 적용 세율: 주택 수 + 조정대상지역 */
  function appliedRate(price, homes, adjust) {
    var h = homesOf(homes);
    var heavy = 0;
    if (h >= 2) {
      if (adjust) {
        heavy = h === 2 ? 0.08 : 0.12;
      } else {
        heavy = h === 3 ? 0.08 : (h >= 4 ? 0.12 : 0);
      }
    }
    if (heavy > 0) return { rate: heavy, heavy: heavy, standard: false };
    return { rate: standardRate(price), heavy: 0, standard: true };
  }

  function r10relief(v) { return r10(v); }

  /**
   * @param {Object} input
   *   price    number  취득가액(취득당시가액)
   *   homes    number  취득 후 세대 주택 수 (1~4, 4 = 4주택 이상)
   *   adjust   boolean 조정대상지역 여부
   *   over85   boolean 전용면적 85㎡ 초과 여부
   *   first    boolean 생애최초 무주택 여부
   *   small    boolean 소형주택·인구감소지역(한도 300만원) 여부
   */
  function compute(input) {
    var i = input || {};
    var price = Math.max(0, n(i.price));
    var homes = homesOf(i.homes);
    var adjust = !!i.adjust;
    var over85 = !!i.over85;
    var first = !!i.first && homes === 1;
    var small = !!i.small && first;

    var applied = appliedRate(price, homes, adjust);
    var rate = applied.rate;
    var heavy = applied.heavy;

    var acquisition = r10(price * rate);
    var edu = heavy > 0 ? r10(price * EDU_HEAVY_RATE) : r10(acquisition * EDU_STANDARD_SHARE);
    var ruralRate = 0;
    if (over85) ruralRate = heavy > 0 ? (RURAL_HEAVY[heavy] || 0) : RURAL_BASE;
    var rural = r10(price * ruralRate);

    var relief = {
      applied: false,
      eligible: first && price <= RELIEF_PRICE_MAX,
      limit: small ? RELIEF_LIMIT_SMALL : RELIEF_LIMIT,
      amount: 0,
      full: false,
      acquisitionAfter: acquisition,
      eduAfter: edu,
      ruralAfter: rural,
      ruralRelief: 0,
      totalAfter: acquisition + edu + rural
    };

    if (relief.eligible) {
      relief.applied = true;
      if (acquisition <= relief.limit) {
        relief.full = true;
        relief.amount = acquisition;
        relief.acquisitionAfter = 0;
        relief.eduAfter = 0;
      } else {
        relief.amount = relief.limit;
        relief.acquisitionAfter = acquisition - relief.limit;
        relief.eduAfter = edu;
      }
      /* 감면분 농특세 = 감면세액의 20%. 전액 면제면 기존 0.2% 부분은 사라진다. */
      if (over85) {
        relief.ruralRelief = r10(relief.amount * 0.2);
        relief.ruralAfter = (relief.full ? 0 : rural) + relief.ruralRelief;
      } else {
        relief.ruralAfter = 0;
      }
      relief.totalAfter = relief.acquisitionAfter + relief.eduAfter + relief.ruralAfter;
    }

    var total = acquisition + edu + rural;

    return {
      price: price,
      homes: homes,
      adjust: adjust,
      over85: over85,
      first: !!i.first,
      small: small,
      rate: rate,
      heavy: heavy,
      standard: applied.standard,
      acquisition: acquisition,
      edu: edu,
      rural: rural,
      ruralRate: ruralRate,
      total: total,
      relief: relief,
      effectiveRate: price > 0 ? total / price : 0,
      effectiveRateAfter: price > 0 ? relief.totalAfter / price : 0,
      saved: total - relief.totalAfter
    };
  }

  /** 조건이 같을 때 가액별 세액 표 */
  function scale(input, prices) {
    var list = prices || [300000000, 500000000, 600000000, 700000000, 800000000, 900000000, 1200000000, 1500000000];
    var base = input || {};
    return list.map(function (p) {
      var c = compute({
        price: p,
        homes: base.homes,
        adjust: base.adjust,
        over85: base.over85,
        first: base.first,
        small: base.small
      });
      return c;
    });
  }

  var api = {
    STANDARD_MAX: STANDARD_MAX,
    HIGH_MAX: HIGH_MAX,
    RELIEF_LIMIT: RELIEF_LIMIT,
    RELIEF_LIMIT_SMALL: RELIEF_LIMIT_SMALL,
    progressiveRate: progressiveRate,
    standardRate: standardRate,
    appliedRate: appliedRate,
    compute: compute,
    scale: scale,
    r10: r10
  };

  global.CalcAcquisition = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
