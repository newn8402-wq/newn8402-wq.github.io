/* =========================================================
   CalcKit — 주휴수당 계산 로직 (2026년 최저임금 기준)
   Pure functions only (no DOM).

   주휴수당 (근로기준법 제55조, 5인 이상 사업장)
     4주 평균 주 소정근로시간이 15시간 이상이면 지급
     주휴시간 = 8시간 × (주 소정근로시간 ÷ 40)  → 40시간 이상은 8시간
     주휴수당 = 주휴시간 × 시급
   월 환산 시간 = (주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12 (반올림)
     → 주 40시간이면 209시간 (2026년 최저임금 월 환산액 2,156,880원과 같음)
   ========================================================= */
(function (global) {
  "use strict";

  var RULES = {
    year: 2026,
    minWage: 10320,          /* 2026년 적용 최저임금 */
    minWageMonthly: 2156880, /* 시급 × 209시간 */
    fullWeekHours: 40,
    holidayHoursFull: 8,
    minWeeklyHours: 15
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function monthlyHours(weeklyHours, holidayHours) {
    return Math.round((weeklyHours + holidayHours) * 365 / 7 / 12);
  }

  /**
   * @param {Object} input
   *   hourlyWage: number    시급 (세전)
   *   weeklyHours: number   주 소정근로시간
   *   workDays: number      주 근무일수 (참고 표시용)
   */
  function compute(input) {
    var o = input || {};
    var wage = Math.max(0, n(o.hourlyWage));
    var weekly = Math.max(0, Math.min(168, n(o.weeklyHours)));
    var days = Math.max(0, Math.min(7, Math.floor(n(o.workDays) || 0)));

    var eligible = weekly >= RULES.minWeeklyHours && wage > 0;
    var holidayHours = weekly >= RULES.fullWeekHours
      ? RULES.holidayHoursFull
      : RULES.holidayHoursFull * weekly / RULES.fullWeekHours;

    var holidayPay = eligible ? Math.floor(holidayHours * wage) : 0;
    var workPay = Math.floor(weekly * wage);
    var weeklyTotal = workPay + holidayPay;
    var effectiveHourly = weekly > 0 ? weeklyTotal / weekly : 0;

    var mHours = monthlyHours(weekly, eligible ? holidayHours : 0);
    var monthlyPay = Math.floor(monthlyHours(weekly, holidayHours) * wage);
    var monthlyPayNoHoliday = Math.floor(monthlyHours(weekly, 0) * wage);

    var belowMinimum = wage > 0 && wage < RULES.minWage;
    var shortfallPerHour = belowMinimum ? RULES.minWage - wage : 0;
    var monthlyShortfall = belowMinimum ? Math.floor(monthlyHours(weekly, holidayHours) * shortfallPerHour) : 0;

    return {
      hourlyWage: wage,
      weeklyHours: weekly,
      workDays: days,
      eligible: eligible,
      holidayHours: Math.round(holidayHours * 100) / 100,
      holidayPay: holidayPay,
      workPay: workPay,
      weeklyTotal: weeklyTotal,
      effectiveHourly: effectiveHourly,
      monthlyHours: mHours,
      monthlyPay: monthlyPay,
      monthlyPayNoHoliday: monthlyPayNoHoliday,
      holidayMonthly: monthlyPay - monthlyPayNoHoliday,
      minWage: RULES.minWage,
      minWageMonthly: RULES.minWageMonthly,
      belowMinimum: belowMinimum,
      shortfallPerHour: shortfallPerHour,
      monthlyShortfall: monthlyShortfall
    };
  }

  /* 주 소정근로시간별 주휴수당 표 */
  function table(hourlyWage) {
    var wage = Math.max(0, n(hourlyWage));
    var hours = [40, 35, 30, 25, 20, 15, 10];
    return hours.map(function (h) {
      var r = compute({ hourlyWage: wage, weeklyHours: h });
      return {
        weeklyHours: h,
        holidayHours: r.holidayHours,
        holidayPay: r.holidayPay,
        weeklyTotal: r.weeklyTotal,
        monthlyPay: r.monthlyPay,
        eligible: r.eligible
      };
    });
  }

  var api = {
    RULES: RULES,
    monthlyHours: monthlyHours,
    compute: compute,
    table: table
  };

  global.CalcWeekly = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
