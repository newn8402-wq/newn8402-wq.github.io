/* =========================================================
   CalcKit — 전월세 전환율 · 전세대출 이자 비교 로직
   Pure functions only (no DOM).

   근거
     주택임대차보호법 제7조의2 (월차임 전환 시 제한 산정률)
       보증금을 월세로 바꿀 때 상한 = 연 10% 와 (한국은행 기준금리 + 연 2%p) 중 낮은 비율
     같은 법 시행령 제9조: 가산 이율 연 2%, 첫째 비율 연 10%
     같은 법 제10조·제10조의2: 상한을 넘긴 약정은 임차인에게 불리한 부분이 효력 없음,
       초과 지급한 차임은 반환 청구 가능
     한국은행 기준금리 2026년 11월 26일부터 연 3.25% → 법정 상한 연 5.25%

   전환율(%) = 월세 × 12 ÷ (전세보증금 − 월세보증금) × 100
   상한 월세  = 전환금액 × 법정 상한 ÷ 12
   전세대출 월이자 = 전세보증금 × 대출비율 × 대출금리 ÷ 12
   ========================================================= */
(function (global) {
  "use strict";

  var MAX_RATE = 0.10;
  var SPREAD = 0.02;
  var BOK_RATE = 3.25;

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  /** 법정 상한 전환율 (소수) = min(10%, 기준금리 + 2%p) */
  function legalCap(baseRate) {
    var b = Math.max(0, n(baseRate)) / 100;
    return Math.min(MAX_RATE, b + SPREAD);
  }

  /** 전환율 (소수) = 연 월세 ÷ 전환금액 */
  function conversionRate(jeonse, deposit, monthly) {
    var converted = Math.max(0, n(jeonse) - n(deposit));
    if (converted <= 0) return 0;
    return (Math.max(0, n(monthly)) * 12) / converted;
  }

  /**
   * @param {Object} input
   *   jeonse    number  기존 전세보증금
   *   deposit   number  전환 후 보증금
   *   monthly   number  전환 후 월세
   *   baseRate  number  한국은행 기준금리 (%)
   *   loanRatio number  전세대출 비율 (%) — 전세보증금 대비
   *   loanRate  number  전세대출 금리 (%)
   */
  function compute(input) {
    var i = input || {};
    var jeonse = Math.max(0, n(i.jeonse));
    var deposit = Math.max(0, n(i.deposit));
    var monthly = Math.max(0, n(i.monthly));
    var baseRate = n(i.baseRate);
    var converted = Math.max(0, jeonse - deposit);
    var cap = legalCap(baseRate);
    var rate = converted > 0 ? (monthly * 12) / converted : 0;
    var capMonthly = converted * cap / 12;
    var excess = Math.max(0, monthly - capMonthly);
    var within = monthly <= capMonthly + 0.5;

    var loanRatio = Math.max(0, Math.min(100, n(i.loanRatio)));
    var loanRate = Math.max(0, n(i.loanRate));
    var loanAmount = jeonse * loanRatio / 100;
    var loanInterest = loanAmount * loanRate / 100 / 12;
    /* 전세 유지 시 월 비용 = 대출이자, 월세 유지 시 월 비용 = 월세 */
    var monthlyCostDiff = monthly - loanInterest;

    var depositEquivalent = cap > 0 ? monthly * 12 / cap : 0;

    return {
      jeonse: jeonse,
      deposit: deposit,
      monthly: monthly,
      converted: converted,
      baseRate: baseRate,
      cap: cap,
      rate: rate,
      overCap: !within,
      excess: excess,
      excessYear: excess * 12,
      capMonthly: capMonthly,
      per10m: cap * 10000000 / 12,
      depositEquivalent: depositEquivalent,
      loanRatio: loanRatio,
      loanRate: loanRate,
      loanAmount: loanAmount,
      loanInterest: loanInterest,
      yearRent: monthly * 12,
      yearInterest: loanInterest * 12,
      monthlyCostDiff: monthlyCostDiff,
      cheaper: monthlyCostDiff > 0 ? "jeonse" : (monthlyCostDiff < 0 ? "monthly" : "even"),
      yearDiff: Math.abs(monthlyCostDiff) * 12,
      /* 환산보증금 (월세 × 12 ÷ 법정 상한 + 보증금) */
      effectiveDeposit: deposit + depositEquivalent
    };
  }

  /** 전환금액별 법정 상한 월세 표 */
  function table(input) {
    var i = input || {};
    var cap = legalCap(i.baseRate);
    var list = [50000000, 100000000, 200000000, 300000000, 500000000];
    return list.map(function (v) {
      return { converted: v, monthly: v * cap / 12 };
    });
  }

  var HISTORY = [
    { date: "2025-05-29", base: 2.50, cap: 0.045 },
    { date: "2026-07-16", base: 2.75, cap: 0.0475 },
    { date: "2026-08-27", base: 3.00, cap: 0.05 },
    { date: "2026-11-26", base: 3.25, cap: 0.0525 }
  ];

  var api = {
    MAX_RATE: MAX_RATE,
    SPREAD: SPREAD,
    BOK_RATE: BOK_RATE,
    HISTORY: HISTORY,
    legalCap: legalCap,
    conversionRate: conversionRate,
    compute: compute,
    table: table
  };

  global.CalcRentConv = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
