/* =========================================================
   CalcKit — 2026 실업급여(구직급여) 계산 로직
   Pure functions only (no DOM).

   근거 (2026년 1월 1일 이후 이직자)
     1일 평균임금 = 퇴직 전 3개월 임금총액 ÷ 그 3개월 총일수 (간편식: 월 급여 ÷ 30)
     1일 구직급여  = 평균임금의 60% (기초일액은 113,500원 상한)
     1일 상한액    = 68,100원  (기초일액 113,500원 × 60%)
     1일 하한액    = 최저임금 10,320원 × 1일 소정근로시간(최대 8시간) × 80%
                     → 8시간 기준 66,048원
     소정급여일수  = 고용보험법 별표 1 (나이·피보험기간별 120~270일)
   ========================================================= */
(function (global) {
  "use strict";

  var RULES = {
    year: 2026,
    minWage: 10320,            /* 2026년 적용 최저임금 (고용노동부고시 제2025-47호) */
    dailyWageCap: 113500,      /* 급여기초임금일액 상한 (2026.1.1 이후 이직자) */
    upperBound: 68100,         /* 1일 상한액 = 113,500 × 60% */
    lowerRate: 0.8,            /* 하한액 = 최저임금 × 근로시간 × 80% */
    benefitRate: 0.6,          /* 구직급여 = 기초일액의 60% */
    maxDailyHours: 8,
    waitingDays: 7,            /* 실업 신고 후 7일 대기기간(지급 없음) */
    maxReceiveMonths: 12       /* 이직일 다음 날부터 12개월 내 수급 */
  };

  /* 고용보험법 제50조 별표 1 — 소정급여일수 */
  var DAY_TABLE = [
    { minYears: 0, maxYears: 1, under50: 120, over50: 120, key: "une.period.under1" },
    { minYears: 1, maxYears: 3, under50: 150, over50: 180, key: "une.period.1to3" },
    { minYears: 3, maxYears: 5, under50: 180, over50: 210, key: "une.period.3to5" },
    { minYears: 5, maxYears: 10, under50: 210, over50: 240, key: "une.period.5to10" },
    { minYears: 10, maxYears: Infinity, under50: 240, over50: 270, key: "une.period.over10" }
  ];

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function floor10(v) {
    return Math.floor(n(v) / 10) * 10;
  }

  function bucketFor(insuredYears) {
    var y = Math.max(0, n(insuredYears));
    for (var i = 0; i < DAY_TABLE.length; i++) {
      if (y >= DAY_TABLE[i].minYears && y < DAY_TABLE[i].maxYears) return i;
    }
    return DAY_TABLE.length - 1;
  }

  function benefitDays(insuredYears, age, disabled) {
    var idx = bucketFor(insuredYears);
    var senior = Math.max(0, n(age)) >= 50 || !!disabled;
    var row = DAY_TABLE[idx];
    return {
      days: senior ? row.over50 : row.under50,
      bucketIndex: idx,
      senior: senior,
      key: row.key
    };
  }

  function lowerBound(dailyHours) {
    var h = Math.min(RULES.maxDailyHours, Math.max(0, n(dailyHours)));
    return Math.floor(RULES.minWage * h * RULES.lowerRate);
  }

  /**
   * @param {Object} input
   *   monthlyWage: number    퇴직 전 3개월 월 평균임금 (세전)
   *   age: number            이직일 당시 만 나이
   *   insuredYears: number   고용보험 피보험기간 (년, 소수 허용)
   *   dailyHours: number     퇴직 전 1일 소정근로시간 (기본 8)
   *   disabled: boolean      장애인 여부 (나이와 무관하게 50세 이상 일수)
   */
  function compute(input) {
    var o = input || {};
    var monthlyWage = Math.max(0, n(o.monthlyWage));
    var age = Math.max(0, n(o.age));
    var insuredYears = Math.max(0, n(o.insuredYears));
    var dailyHours = Math.min(RULES.maxDailyHours, Math.max(1, n(o.dailyHours) || 8));

    var dailyAvg = Math.floor(monthlyWage / 30);
    var baseWage = Math.min(dailyAvg, RULES.dailyWageCap);
    var raw = Math.floor(baseWage * RULES.benefitRate);
    var lower = lowerBound(dailyHours);
    var upper = RULES.upperBound;

    var dailyBenefit = Math.min(upper, Math.max(lower, raw));
    var applied = dailyBenefit === upper ? "upper" : (dailyBenefit === lower ? "lower" : "rate");

    var d = benefitDays(insuredYears, age, o.disabled);
    var total = dailyBenefit * d.days;

    return {
      monthlyWage: monthlyWage,
      dailyAvg: dailyAvg,
      baseWage: baseWage,
      raw: raw,
      lower: lower,
      upper: upper,
      dailyBenefit: dailyBenefit,
      applied: applied,
      dailyHours: dailyHours,
      days: d.days,
      bucketIndex: d.bucketIndex,
      senior: d.senior,
      total: total,
      monthlyEquivalent: dailyBenefit * 30,
      months: d.days / 30,
      waitingDays: RULES.waitingDays,
      payRatio: monthlyWage > 0 ? (dailyBenefit * 30) / monthlyWage : 0,
      age: age,
      insuredYears: insuredYears,
      disabled: !!o.disabled
    };
  }

  /* 나이·가입기간별 표 (현재 조건 강조용) */
  function dayTable() {
    return DAY_TABLE.map(function (row) {
      return {
        key: row.key,
        under50: row.under50,
        over50: row.over50
      };
    });
  }

  var api = {
    RULES: RULES,
    DAY_TABLE: DAY_TABLE,
    bucketFor: bucketFor,
    benefitDays: benefitDays,
    lowerBound: lowerBound,
    compute: compute,
    dayTable: dayTable
  };

  global.CalcUnemployment = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
