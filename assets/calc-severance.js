/* =========================================================
   CalcKit — 퇴직금 / 퇴직소득세 계산 로직 (2026년 기준)
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.

   계산식 (근로자퇴직급여 보장법 제8조, 근로기준법 제2조)
     1일 평균임금 = 퇴직일 이전 3개월 임금총액 ÷ 그 3개월의 총일수
                    (3개월 임금 = 월급여 × 3 + 연간상여금 × 3/12 + 연차수당 × 3/12)
     퇴직금       = 1일 평균임금 × 30 × 재직일수 ÷ 365
     대상         = 계속근로 1년 이상 + 4주 평균 주 소정근로 15시간 이상

   퇴직소득세 (소득세법 제48조·제55조, 2026년 기본세율)
     근속연수공제 → 환산급여 = (퇴직금 − 근속연수공제) × 12 ÷ 근속연수
     → 환산급여공제 → 과세표준 → 기본세율·누진공제 → 산출세액
     → 퇴직소득세 = 산출세액 × 근속연수 ÷ 12 (연분연승) → 지방소득세 10%
   ========================================================= */
(function (global) {
  "use strict";

  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, progressive: 0 },
    { upTo: 50000000, rate: 0.15, progressive: 1260000 },
    { upTo: 88000000, rate: 0.24, progressive: 5760000 },
    { upTo: 150000000, rate: 0.35, progressive: 15440000 },
    { upTo: 300000000, rate: 0.38, progressive: 19940000 },
    { upTo: 500000000, rate: 0.40, progressive: 25940000 },
    { upTo: 1000000000, rate: 0.42, progressive: 35940000 },
    { upTo: Infinity, rate: 0.45, progressive: 65940000 }
  ];

  var RULES = {
    minServiceDays: 365,      /* 계속근로 1년 미만은 퇴직금 없음 */
    minWeeklyHours: 15,       /* 4주 평균 주 15시간 미만 제외 */
    localTaxRate: 0.1,        /* 개인지방소득세 = 퇴직소득세의 10% */
    monthsForAverage: 3
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  /* ---------- 날짜 (UTC 기준, 시간대 영향 없음) ---------- */

  function parseDate(value) {
    if (!value) return null;
    if (value instanceof Date) {
      return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / 86400000;
    }
    var m = String(value).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return Date.UTC(y, mo - 1, d) / 86400000;
  }

  function dayCount(value) {
    var t = parseDate(value);
    return t === null ? null : t;
  }

  /* 3개월 전 같은 날 (그 달에 없으면 그 달 말일) */
  function shiftMonths(dayNumber, months) {
    var d = new Date(dayNumber * 86400000);
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + months;
    var day = d.getUTCDate();
    var targetY = y + Math.floor(m / 12);
    var targetM = ((m % 12) + 12) % 12;
    var lastDay = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
    var useDay = Math.min(day, lastDay);
    return Date.UTC(targetY, targetM, useDay) / 86400000;
  }

  function isoDate(dayNumber) {
    var d = new Date(dayNumber * 86400000);
    var mm = d.getUTCMonth() + 1;
    var dd = d.getUTCDate();
    return d.getUTCFullYear() + "-" + (mm < 10 ? "0" : "") + mm + "-" + (dd < 10 ? "0" : "") + dd;
  }

  /* ---------- 세금 ---------- */

  function bracketFor(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i].upTo) return i;
    }
    return BRACKETS.length - 1;
  }

  /* 근속연수공제 (소득세법 제48조) */
  function serviceYearDeduction(years) {
    var y = Math.max(0, n(years));
    if (y <= 5) return 1000000 * y;
    if (y <= 10) return 5000000 + 2000000 * (y - 5);
    if (y <= 20) return 15000000 + 2500000 * (y - 10);
    return 40000000 + 3000000 * (y - 20);
  }

  /* 환산급여공제 (소득세법 제48조 제1항 제2호) */
  function convertedWageDeduction(converted) {
    var c = Math.max(0, n(converted));
    if (c <= 8000000) return c;
    if (c <= 70000000) return 8000000 + (c - 8000000) * 0.6;
    if (c <= 100000000) return 45200000 + (c - 70000000) * 0.55;
    if (c <= 300000000) return 61700000 + (c - 100000000) * 0.45;
    return 151700000 + (c - 300000000) * 0.35;
  }

  /* 퇴직소득세 계산 (퇴직금과 근속연수만 있으면 계산 가능) */
  function severanceTax(severancePay, serviceYears) {
    var pay = Math.max(0, n(severancePay));
    /* 근속연수: 1년 미만 기간은 1년으로 보고, 남는 개월도 1년으로 올린다 (소득세법 시행규칙 별지 제40호의2) */
    var years = Math.max(1, Math.ceil(n(serviceYears)));
    var yearDeduction = serviceYearDeduction(years);
    var afterYear = Math.max(0, pay - yearDeduction);
    var converted = afterYear * 12 / years;
    var convDeduction = Math.min(converted, convertedWageDeduction(converted));
    var taxBase = Math.max(0, Math.round(converted - convDeduction));
    var idx = bracketFor(taxBase);
    var rate = taxBase > 0 ? BRACKETS[idx].rate : 0;
    var grossTax = taxBase > 0 ? Math.max(0, Math.round(taxBase * rate - BRACKETS[idx].progressive)) : 0;
    var tax = Math.max(0, Math.floor(grossTax * years / 12));
    var localTax = Math.floor(tax * RULES.localTaxRate);
    return {
      serviceYears: years,
      yearDeduction: yearDeduction,
      convertedWage: Math.round(converted),
      convertedDeduction: Math.round(convDeduction),
      taxBase: taxBase,
      bracketIndex: idx,
      rate: rate,
      grossTax: grossTax,
      severanceTax: tax,
      localTax: localTax,
      totalTax: tax + localTax
    };
  }

  /**
   * @param {Object} input
   *   hireDate: 'YYYY-MM-DD'    입사일
   *   leaveDate: 'YYYY-MM-DD'   퇴사일 (마지막 근무일의 다음 날)
   *   monthlyWage: number       최근 3개월 월 급여 총액 (세전, 기본급 + 수당)
   *   annualBonus: number       연간 상여금 총액
   *   annualLeavePay: number    연차수당 (퇴직 전년도 발생분, 미사용 일수 × 지급기준액)
   *   weeklyHours: number       4주 평균 주 소정근로시간
   */
  function compute(input) {
    var i = input || {};
    var hire = dayCount(i.hireDate);
    var leave = dayCount(i.leaveDate);
    var monthlyWage = Math.max(0, n(i.monthlyWage));
    var annualBonus = Math.max(0, n(i.annualBonus));
    var annualLeavePay = Math.max(0, n(i.annualLeavePay));
    var weeklyHours = Math.max(0, n(i.weeklyHours || 40));

    var hasDates = hire !== null && leave !== null && leave >= hire;
    /* 재직일수 = 퇴사일 − 입사일 (퇴사일은 마지막 근무일의 다음 날) */
    var serviceDays = hasDates ? (leave - hire) : 0;

    /* 퇴직일 이전 3개월: 퇴사일 3개월 전 ~ 퇴사일 전날 */
    var periodStart = leave !== null ? shiftMonths(leave, -RULES.monthsForAverage) : null;
    var periodEnd = leave !== null ? leave - 1 : null;
    var periodDays = (periodStart !== null && periodEnd !== null) ? (periodEnd - periodStart + 1) : 91;

    var bonusAdd = annualBonus * 3 / 12;
    var leaveAdd = annualLeavePay * 3 / 12;
    var wage3 = monthlyWage * 3 + bonusAdd + leaveAdd;
    var dailyAvg = periodDays > 0 ? wage3 / periodDays : 0;
    var monthlyAvg = dailyAvg * 30;

    var eligibleService = serviceDays >= RULES.minServiceDays;
    var eligibleHours = weeklyHours >= RULES.minWeeklyHours;
    var eligible = eligibleService && eligibleHours;

    var severance = eligible ? Math.floor(dailyAvg * 30 * serviceDays / 365) : 0;
    var serviceYearsRaw = serviceDays / 365;
    var taxY = serviceDays > 0 ? Math.max(1, Math.ceil(serviceYearsRaw)) : 0;
    var tax = severanceTax(severance, taxY);
    var net = severance - tax.totalTax;

    return {
      hireDate: hasDates ? isoDate(hire) : "",
      leaveDate: hasDates ? isoDate(leave) : "",
      serviceDays: serviceDays,
      serviceYearsRaw: serviceYearsRaw,
      serviceYears: taxY,
      periodStart: periodStart !== null ? isoDate(periodStart) : "",
      periodEnd: periodEnd !== null ? isoDate(periodEnd) : "",
      periodDays: periodDays,
      monthlyWage: monthlyWage,
      annualBonus: annualBonus,
      annualLeavePay: annualLeavePay,
      bonusAdd: Math.round(bonusAdd),
      leaveAdd: Math.round(leaveAdd),
      wage3: Math.round(wage3),
      dailyAvg: dailyAvg,
      monthlyAvg: monthlyAvg,
      eligibleService: eligibleService,
      eligibleHours: eligibleHours,
      eligible: eligible,
      weeklyHours: weeklyHours,
      severance: severance,
      serviceYearDeduction: tax.yearDeduction,
      convertedWage: tax.convertedWage,
      convertedDeduction: tax.convertedDeduction,
      taxBase: tax.taxBase,
      bracketIndex: tax.bracketIndex,
      rate: tax.rate,
      grossTax: tax.grossTax,
      severanceTax: tax.severanceTax,
      localTax: tax.localTax,
      totalTax: tax.totalTax,
      netSeverance: net,
      effectiveRate: severance > 0 ? tax.totalTax / severance : 0
    };
  }

  /* 근속연수별 미리보기 (세전·세후) */
  function preview(monthlyWage, opts) {
    var o = opts || {};
    var wage = Math.max(0, n(monthlyWage));
    var bonus = Math.max(0, n(o.annualBonus));
    var monthlyAvg = (wage * 3 + bonus * 3 / 12) / 91 * 30;
    var years = [1, 2, 3, 5, 7, 10, 15, 20];
    return years.map(function (y) {
      var pay = Math.floor(monthlyAvg * y);
      var t = severanceTax(pay, y);
      return {
        years: y,
        severance: pay,
        tax: t.totalTax,
        net: pay - t.totalTax
      };
    });
  }

  var api = {
    BRACKETS: BRACKETS,
    RULES: RULES,
    parseDate: parseDate,
    isoDate: isoDate,
    shiftMonths: shiftMonths,
    bracketFor: bracketFor,
    serviceYearDeduction: serviceYearDeduction,
    convertedWageDeduction: convertedWageDeduction,
    severanceTax: severanceTax,
    compute: compute,
    preview: preview
  };

  global.CalcSeverance = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
