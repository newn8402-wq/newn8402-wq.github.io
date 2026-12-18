/* =========================================================
   CalcKit — 4대보험료 모의 계산 로직 (2026년 요율)
   Pure functions only (no DOM).

   근거: 4대사회보험 정보연계센터 모의계산(2026년 기준), 국민연금공단,
        보건복지부 고시, 고용노동부 고용보험 요율

   국민연금   기준소득월액의 9.5% (근로자 4.75% · 사업주 4.75%)
              기준소득월액 상한 6,590,000원 / 하한 410,000원 (2026.7.1~2027.6.30)
              2026년부터 매년 0.5%p씩 올라 2033년 13% (연금개혁)
   건강보험   보수월액의 7.19% (근로자 3.595% · 사업주 3.595%)
              보험료 상한 월 9,183,480원 / 하한 20,160원 (노사 합계 기준)
   장기요양   건강보험료의 13.14% (0.9448% ÷ 7.19%, 2026년 11월분부터 0.1314)
   고용보험   실업급여 1.8% (근로자 0.9% · 사업주 0.9%)
              + 고용안정·직업능력개발(사업주만) 0.25% / 0.45% / 0.65% / 0.85%
   산재보험   업종별 요율, 전액 사업주 부담

   각 보험료는 10원 미만을 절사합니다(공단 고지·급여명세서 실무).
   비과세액(식대 등)은 보수월액에서 뺍니다.
   ========================================================= */
(function (global) {
  "use strict";

  var RATES = {
    pension: 0.095,
    pensionEmployee: 0.0475,
    pensionMin: 410000,
    pensionMax: 6590000,
    health: 0.0719,
    healthEmployee: 0.03595,
    healthMin: 20160,
    healthMax: 9183480,
    careRatio: 0.1314,
    employment: 0.018,
    employmentEmployee: 0.009,
    injuryDefault: 0.7
  };

  var STABILITY = [
    { key: "under150", rate: 0.0025 },
    { key: "over150", rate: 0.0045 },
    { key: "mid", rate: 0.0065 },
    { key: "over1000", rate: 0.0085 }
  ];

  /* 2027년 1월 예고 요율 (국민연금은 법률 확정, 장기요양·고용은 개정 전) */
  var PREVIEW = {
    pension: 0.10,
    pensionEmployee: 0.05,
    health: 0.0719,
    healthEmployee: 0.03595,
    careRatio: 0.1390,
    employment: 0.02,
    employmentEmployee: 0.01
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function floor10(v) {
    return Math.floor(n(v) / 10 + 1e-6) * 10;
  }

  function floor1000(v) {
    return Math.floor(n(v) / 1000 + 1e-6) * 1000;
  }

  function stabilityRate(key) {
    for (var i = 0; i < STABILITY.length; i++) {
      if (STABILITY[i].key === key) return STABILITY[i].rate;
    }
    return STABILITY[0].rate;
  }

  function pensionBase(taxable) {
    var t = Math.max(0, n(taxable));
    if (t <= 0) return 0;
    var base = floor1000(t);
    if (base < RATES.pensionMin) base = RATES.pensionMin;
    if (base > RATES.pensionMax) base = RATES.pensionMax;
    return base;
  }

  function healthTotal(taxable) {
    var t = Math.max(0, n(taxable));
    if (t <= 0) return 0;
    var v = floor10(t * RATES.health);
    if (v < RATES.healthMin) v = RATES.healthMin;
    if (v > RATES.healthMax) v = RATES.healthMax;
    return v;
  }

  function lines(taxable, opts) {
    var o = opts || {};
    var r = o.rates || RATES;
    var base = pensionBase(taxable);
    var pen = floor10(base * r.pensionEmployee);
    var hTotal = healthTotal(taxable);
    var health = floor10(hTotal / 2);
    var care = floor10(health * r.careRatio);
    var emp = floor10(taxable * r.employmentEmployee);
    var empEmployer = floor10(taxable * (r.employment - r.employmentEmployee));
    var stability = floor10(taxable * stabilityRate(o.size));
    var injury = floor10(taxable * Math.max(0, n(o.injuryRate)) / 100);

    return {
      pensionBase: base,
      pension: pen,
      pensionEmployer: pen,
      health: health,
      healthEmployer: health,
      healthTotal: hTotal,
      healthCapped: hTotal >= RATES.healthMax,
      pensionCapped: base >= RATES.pensionMax,
      pensionFloored: base <= RATES.pensionMin && taxable > 0 && floor1000(taxable) < RATES.pensionMin,
      care: care,
      careEmployer: care,
      employment: emp,
      employmentEmployer: empEmployer + stability,
      employmentStability: stability,
      injury: injury
    };
  }

  /**
   * @param {Object} input
   *   gross       number 월 급여(세전)
   *   nonTaxable  number 월 비과세액 (식대·차량 등)
   *   size        string 'under150' | 'over150' | 'mid' | 'over1000'
   *   injuryRate  number 산재보험 업종 요율 (%)
   */
  function compute(input) {
    var i = input || {};
    var gross = Math.max(0, n(i.gross));
    var nonTaxable = Math.min(Math.max(0, n(i.nonTaxable)), gross);
    var taxable = Math.max(0, gross - nonTaxable);
    var l = lines(taxable, { size: i.size, injuryRate: i.injuryRate, rates: RATES });

    var employee = l.pension + l.health + l.care + l.employment;
    var employer = l.pensionEmployer + l.healthEmployer + l.careEmployer + l.employmentEmployer + l.injury;

    return {
      gross: gross,
      nonTaxable: nonTaxable,
      taxable: taxable,
      lines: l,
      employee: employee,
      employer: employer,
      total: employee + employer,
      employeeYear: employee * 12,
      employerYear: employer * 12,
      totalYear: (employee + employer) * 12,
      companyCost: taxable + employer + nonTaxable,
      takeHome: gross - employee,
      employeeRate: gross > 0 ? employee / gross : 0,
      employerRate: gross > 0 ? employer / gross : 0
    };
  }

  /** 2027년 1월 예고 요율로 같은 급여를 다시 계산 (국민연금만 법률 확정) */
  function preview(input) {
    var i = input || {};
    var gross = Math.max(0, n(i.gross));
    var nonTaxable = Math.min(Math.max(0, n(i.nonTaxable)), gross);
    var taxable = Math.max(0, gross - nonTaxable);
    var l = lines(taxable, { size: i.size, injuryRate: i.injuryRate, rates: PREVIEW });
    var employee = l.pension + l.health + l.care + l.employment;
    var employer = l.pensionEmployer + l.healthEmployer + l.careEmployer + l.employmentEmployer + l.injury;
    return { lines: l, employee: employee, employer: employer, total: employee + employer };
  }

  /** 급여별 근로자 부담 표 */
  function ladder(input) {
    var base = input || {};
    var list = [2000000, 3000000, 4000000, 5000000, 7000000, 10000000];
    return list.map(function (g) {
      var c = compute({ gross: g, nonTaxable: 0, size: base.size, injuryRate: base.injuryRate });
      return {
        gross: g,
        employee: c.employee,
        pension: c.lines.pension,
        health: c.lines.health,
        care: c.lines.care,
        employment: c.lines.employment,
        rate: c.employeeRate
      };
    });
  }

  var api = {
    RATES: RATES,
    PREVIEW: PREVIEW,
    STABILITY: STABILITY,
    floor10: floor10,
    floor1000: floor1000,
    stabilityRate: stabilityRate,
    pensionBase: pensionBase,
    healthTotal: healthTotal,
    compute: compute,
    preview: preview,
    ladder: ladder
  };

  global.CalcInsurance = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
