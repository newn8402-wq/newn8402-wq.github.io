/* =========================================================
   CalcKit — 연봉 실수령액 / 4대보험 / 퇴직금 계산 로직 (2026년 기준)
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.

   2026년 근로자 부담 요율 (요율 출처: 보건복지부·국민연금공단·근로복지공단 고시)
     국민연금  기준소득월액 9.5% 중 근로자 4.75%
                상한 6,590,000원 / 하한 410,000원 (2026.7.1~2027.6.30)
     건강보험  보수월액 7.19% 중 근로자 3.595%
     장기요양  건강보험료의 0.9448%/7.19% (=13.14%) 중 근로자 몫
     고용보험  보수월액 1.8% 중 근로자 0.9% (실업급여분)

   소득세는 연말정산을 단순화한 모델입니다.
     총급여 → 근로소득공제 → 근로소득금액 → 인적공제·연금보험료·건강보험료 공제
     → 과세표준 → 기본세율(8구간) → 근로소득세액공제·자녀세액공제 → 지방소득세 10%
   실제 원천징수는 매월 간이세액표로 떼고 다음 해 연말정산에서 정산합니다.
   ========================================================= */
(function (global) {
  "use strict";

  /* 2026년 귀속 종합소득세 기본세율 (8구간) */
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

  var RATES = {
    pension: 0.0475,        /* 국민연금 근로자 */
    pensionMin: 410000,
    pensionMax: 6590000,
    health: 0.03595,        /* 건강보험 근로자 (7.19% ÷ 2) */
    careRatio: 0.9448 / 7.19, /* 장기요양 = 건강보험료 × 13.14% */
    employment: 0.009,      /* 고용보험 근로자 (실업급여분) */
    localTax: 0.1,          /* 개인지방소득세 = 소득세의 10% */
    basicDeduction: 1500000,
    earnedDeductionCap: 20000000
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  /* 10원 미만 절사 (부동소수 오차 보정) */
  function floor10(v) {
    return Math.floor(n(v) / 10 + 1e-6) * 10;
  }

  /* 근로소득공제 (2026년, 소득세법 제47조) */
  function earnedIncomeDeduction(totalSalary) {
    var s = Math.max(0, n(totalSalary));
    var d;
    if (s <= 5000000) d = s * 0.7;
    else if (s <= 15000000) d = 3500000 + (s - 5000000) * 0.4;
    else if (s <= 45000000) d = 7500000 + (s - 15000000) * 0.15;
    else if (s <= 100000000) d = 12000000 + (s - 45000000) * 0.05;
    else d = 14750000 + (s - 100000000) * 0.02;
    return Math.min(RATES.earnedDeductionCap, Math.round(d));
  }

  function bracketFor(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i].upTo) return i;
    }
    return BRACKETS.length - 1;
  }

  /* 근로소득세액공제 (한도: 총급여 구간별) */
  function earnedTaxCredit(grossTax, totalSalary) {
    var tax = Math.max(0, n(grossTax));
    var credit = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
    var limit;
    if (totalSalary <= 33000000) limit = 740000;
    else if (totalSalary <= 70000000) limit = 660000;
    else if (totalSalary <= 120000000) limit = 500000;
    else limit = 200000;
    return Math.min(Math.round(credit), limit);
  }

  /* 자녀세액공제 (2026년): 1명 25만, 2명 55만, 3명 이상 55만 + 1명당 40만 */
  function childTaxCredit(children) {
    var c = Math.max(0, Math.floor(n(children)));
    if (c <= 0) return 0;
    if (c === 1) return 250000;
    if (c === 2) return 550000;
    return 550000 + (c - 2) * 400000;
  }

  /**
   * @param {Object} input
   *   annualSalary: number      연봉 총액 (세전, 비과세 포함)
   *   monthlyNonTaxable: number 월 비과세액 (식대 등)
   *   dependents: number        부양가족 수 (본인 포함)
   *   children: number          20세 이하 자녀 수
   *   years: number             근속연수 (퇴직금 계산용)
   */
  function compute(input) {
    var i = input || {};
    var annualSalary = Math.max(0, n(i.annualSalary));
    var nonTaxable = Math.min(Math.max(0, n(i.monthlyNonTaxable)), annualSalary / 12);
    var dependents = Math.max(1, Math.floor(n(i.dependents) || 1));
    var children = Math.max(0, Math.floor(n(i.children)));
    var years = Math.max(0, n(i.years));

    var monthlyGross = annualSalary / 12;
    var monthlyTaxable = Math.max(0, monthlyGross - nonTaxable);

    /* 4대보험 (10원 미만 절사, 근로자 부담분) */
    var pensionBase = monthlyTaxable > 0 ? Math.min(RATES.pensionMax, Math.max(RATES.pensionMin, monthlyTaxable)) : 0;
    var pension = floor10(pensionBase * RATES.pension);
    var health = floor10(monthlyTaxable * RATES.health);
    var care = floor10(health * RATES.careRatio);
    var employment = floor10(monthlyTaxable * RATES.employment);
    var insurance = pension + health + care + employment;

    /* 소득세 (연말정산 단순 모델) */
    var totalSalary = monthlyTaxable * 12;              /* 총급여 (비과세 제외) */
    var earnedDeduction = earnedIncomeDeduction(totalSalary);
    var earnedIncome = Math.max(0, totalSalary - earnedDeduction);
    var personalDeduction = RATES.basicDeduction * dependents;
    var pensionDeduction = pension * 12;
    var healthDeduction = (health + care) * 12;
    var taxBase = Math.max(0, Math.round(earnedIncome - personalDeduction - pensionDeduction - healthDeduction));

    var idx = bracketFor(taxBase);
    var rate = taxBase > 0 ? BRACKETS[idx].rate : 0;
    var grossTax = taxBase > 0 ? Math.max(0, Math.round(taxBase * rate - BRACKETS[idx].progressive)) : 0;
    var creditEarned = earnedTaxCredit(grossTax, totalSalary);
    var creditChild = childTaxCredit(children);
    var creditTotal = Math.min(grossTax, creditEarned + creditChild);
    var incomeTax = Math.max(0, grossTax - creditTotal);
    var localTax = Math.round(incomeTax * RATES.localTax);
    var totalTax = incomeTax + localTax;

    /* 월 실수령 */
    var monthlyTax = Math.round(totalTax / 12);
    var monthlyNet = Math.round(monthlyTaxable + nonTaxable - insurance - monthlyTax);
    var yearlyNet = monthlyNet * 12;

    /* 퇴직금: 1/12 × 3개월 평균임금 × 근속연수 (평균임금 ≈ 월 급여 총액) */
    var severancePerYear = Math.round(monthlyGross);
    var severance = Math.round(monthlyGross * years);

    var takeHomeRate = annualSalary > 0 ? yearlyNet / annualSalary : 0;
    var deductionRate = annualSalary > 0 ? (insurance * 12 + totalTax) / annualSalary : 0;

    return {
      annualSalary: annualSalary,
      monthlyGross: monthlyGross,
      monthlyNonTaxable: nonTaxable,
      monthlyTaxable: monthlyTaxable,
      pensionBase: pensionBase,
      pension: pension,
      health: health,
      care: care,
      employment: employment,
      insurance: insurance,
      insuranceYear: insurance * 12,
      totalSalary: totalSalary,
      earnedDeduction: earnedDeduction,
      earnedIncome: earnedIncome,
      personalDeduction: personalDeduction,
      pensionDeduction: pensionDeduction,
      healthDeduction: healthDeduction,
      taxBase: taxBase,
      bracketIndex: idx,
      rate: rate,
      grossTax: grossTax,
      creditEarned: creditEarned,
      creditChild: creditChild,
      creditTotal: creditTotal,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      monthlyTax: monthlyTax,
      monthlyNet: monthlyNet,
      yearlyNet: yearlyNet,
      monthlyDeduction: insurance + monthlyTax,
      deductionRate: deductionRate,
      takeHomeRate: takeHomeRate,
      severancePerYear: severancePerYear,
      severance: severance,
      years: years,
      dependents: dependents,
      children: children
    };
  }

  /* 연봉 구간별 실수령 비교표 */
  function ladder(annualSalary, opts) {
    var o = opts || {};
    var salaries = [30000000, 40000000, 50000000, 60000000, 80000000, 100000000];
    var current = Math.max(0, n(annualSalary));
    if (current > 0 && salaries.indexOf(current) === -1) salaries.push(current);
    salaries.sort(function (a, b) { return a - b; });
    return salaries.map(function (s) {
      var r = compute({
        annualSalary: s,
        monthlyNonTaxable: o.monthlyNonTaxable,
        dependents: o.dependents,
        children: o.children,
        years: 0
      });
      return {
        salary: s,
        monthlyNet: Math.round(r.monthlyNet),
        takeHomeRate: r.takeHomeRate,
        isCurrent: s === current
      };
    });
  }

  var api = {
    RATES: RATES,
    BRACKETS: BRACKETS,
    bracketFor: bracketFor,
    earnedIncomeDeduction: earnedIncomeDeduction,
    earnedTaxCredit: earnedTaxCredit,
    childTaxCredit: childTaxCredit,
    compute: compute,
    ladder: ladder
  };

  global.CalcSalary = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
