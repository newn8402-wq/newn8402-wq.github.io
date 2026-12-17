/* =========================================================
   CalcKit — 2026년 귀속 월세액 세액공제 계산 로직
   Pure functions only (no DOM).

   근거: 조세특례제한법 제95조의2, 같은 법 시행령 제95조
     2026년 귀속(2026.1.1.~12.31. 지급분) 기준
     · 대상   총급여 8,000만원 이하(종합소득금액 7,000만원 초과 제외)
              무주택 세대의 세대주(세대주가 주택 관련 공제를 받지 않으면 세대원)
              과세기간 종료일(12.31.) 기준 무주택
     · 주택   국민주택규모(85㎡, 수도권 및 도시지역 외 100㎡) 이하
              또는 기준시가 4억원 이하 (주거용 오피스텔·고시원 포함)
              기본공제대상 자녀·손자녀 3인 이상이면 100㎡ 이하
     · 한도   연 1,000만원 (2026년부터 세대주·배우자 합산)
     · 공제율 총급여 5,500만원 이하·종합소득금액 4,500만원 이하 17%
              그 밖의 대상자 15%
   · 월세액 세액공제를 신청하면 표준세액공제(연 13만원)는 받을 수 없고,
     공제받은 월세는 신용카드 등 소득공제 사용액에서 제외됩니다.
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
    salaryLimit: 80000000,
    comprehensiveLimit: 70000000,
    rateHigh: 0.17,          /* 총급여 5,500만 이하 + 종합소득금액 4,500만 이하 */
    rateLow: 0.15,
    salaryForHigh: 55000000,
    comprehensiveForHigh: 45000000,
    rentCap: 10000000,
    areaCap: 85,
    areaCapRural: 100,
    areaCapManyChildren: 100,
    baseValueCap: 400000000,
    standardTaxCredit: 130000,
    localTaxRate: 0.1,
    earnedDeductionCap: 20000000
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function earnedIncomeDeduction(totalSalary) {
    var s = Math.max(0, n(totalSalary));
    var d;
    if (s <= 5000000) d = s * 0.7;
    else if (s <= 15000000) d = 3500000 + (s - 5000000) * 0.4;
    else if (s <= 45000000) d = 7500000 + (s - 15000000) * 0.15;
    else if (s <= 100000000) d = 12000000 + (s - 45000000) * 0.05;
    else d = 14750000 + (s - 100000000) * 0.02;
    return Math.min(RULES.earnedDeductionCap, Math.round(d));
  }

  /**
   * @param {Object} input
   *   salary          number   총급여 (비과세 제외)
   *   comprehensive   number   종합소득금액 (0이면 근로소득금액으로 추정)
   *   monthlyRent     number   월 임차료
   *   months          number   납부 개월 수 (1~12)
   *   area            number   전용면적 ㎡
   *   baseValue       number   기준시가 (원)
   *   rural           boolean  수도권·도시지역 외 읍·면 (면적 100㎡)
   *   manyChildren    boolean  기본공제대상 자녀·손자녀 3인 이상
   *   householder     boolean  무주택 세대주(또는 세대주가 공제를 받지 않는 세대원)
   *   registered      boolean  임대차계약서 주소 = 주민등록 주소(전입신고)
   *   ownName         boolean  본인 또는 기본공제대상자 명의 계약
   */
  function compute(input) {
    var i = input || {};
    var salary = Math.max(0, n(i.salary));
    var comprehensive = n(i.comprehensive) > 0 ? n(i.comprehensive) : Math.max(0, salary - earnedIncomeDeduction(salary));
    var monthlyRent = Math.max(0, n(i.monthlyRent));
    var months = Math.min(12, Math.max(0, Math.floor(n(i.months) || 12)));
    var area = Math.max(0, n(i.area));
    var baseValue = Math.max(0, n(i.baseValue));
    var manyChildren = !!i.manyChildren;
    var rural = !!i.rural;
    var householder = i.householder !== false;
    var registered = i.registered !== false;
    var ownName = i.ownName !== false;

    var rentYear = monthlyRent * months;
    var rate = (salary <= RULES.salaryForHigh && comprehensive <= RULES.comprehensiveForHigh)
      ? RULES.rateHigh : RULES.rateLow;

    var incomeOK = salary <= RULES.salaryLimit && comprehensive <= RULES.comprehensiveLimit;

    var areaCap = manyChildren ? RULES.areaCapManyChildren : (rural ? RULES.areaCapRural : RULES.areaCap);
    var areaOK = area > 0 && area <= areaCap;
    var valueOK = baseValue > 0 && baseValue <= RULES.baseValueCap;
    var housingOK = areaOK || valueOK;

    var eligible = incomeOK && housingOK && householder && registered && ownName && rentYear > 0;

    var base = Math.min(rentYear, RULES.rentCap);
    var credit = eligible ? Math.floor(base * rate) : 0;
    var creditLimitNote = !eligible ? 0 : Math.floor(RULES.rentCap * rate);

    /* 표준세액공제 13만원을 포기하는 효과까지 반영한 순이익 */
    var standardLost = eligible ? Math.min(RULES.standardTaxCredit, credit) : 0;
    var netBenefit = Math.max(0, credit - standardLost);
    var withLocal = Math.round(credit * (1 + RULES.localTaxRate));
    var netWithLocal = Math.round(netBenefit * (1 + RULES.localTaxRate));

    var reasons = [];
    if (rentYear <= 0) reasons.push("rent");
    if (!incomeOK) reasons.push("income");
    if (!housingOK) reasons.push("housing");
    if (!householder) reasons.push("householder");
    if (!registered) reasons.push("registered");
    if (!ownName) reasons.push("ownName");

    return {
      salary: salary,
      comprehensive: comprehensive,
      monthlyRent: monthlyRent,
      months: months,
      rentYear: Math.round(rentYear),
      rate: rate,
      incomeOK: incomeOK,
      areaOK: areaOK,
      valueOK: valueOK,
      housingOK: housingOK,
      areaCap: areaCap,
      householder: householder,
      registered: registered,
      ownName: ownName,
      eligible: eligible,
      reasons: reasons,
      base: Math.round(base),
      credit: credit,
      creditLimitNote: creditLimitNote,
      standardLost: standardLost,
      netBenefit: netBenefit,
      withLocal: withLocal,
      netWithLocal: netWithLocal,
      effectiveRateOnRent: rentYear > 0 ? credit / rentYear : 0
    };
  }

  /* 월세 구간별 공제액 비교 */
  function table(input) {
    var rents = [300000, 400000, 500000, 600000, 700000, 800000, 1000000];
    return rents.map(function (r) {
      var merged = {};
      for (var k in input) if (Object.prototype.hasOwnProperty.call(input, k)) merged[k] = input[k];
      merged.monthlyRent = r;
      var out = compute(merged);
      return { monthlyRent: r, credit: out.credit, withLocal: out.withLocal };
    });
  }

  var api = {
    RULES: RULES,
    earnedIncomeDeduction: earnedIncomeDeduction,
    compute: compute,
    table: table
  };

  global.CalcRent = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
