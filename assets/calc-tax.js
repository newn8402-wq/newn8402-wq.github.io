/* =========================================================
   CalcKit — 2026년 귀속 종합소득세 / 3.3% 원천징수 실수령 계산 로직
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.
   ========================================================= */
(function (global) {
  "use strict";

  /* 2026년 귀속 종합소득세 기본세율 (국세청, 8구간)
     [과세표준 상한, 세율, 누진공제] */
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

  var LOCAL_TAX_RATE = 0.1;      /* 개인지방소득세 = 결정세액의 10% */
  var WITHHOLDING_RATE = 0.033;  /* 인적용역 사업소득 원천징수 3.3% (소득세 3% + 지방소득세 0.3%) */
  var BASIC_DEDUCTION = 1500000;

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function bracketFor(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i].upTo) return i;
    }
    return BRACKETS.length - 1;
  }

  /**
   * @param {Object} input
   *   period: 'year' | 'month'   — 매출 입력 단위
   *   revenue: number            — 기간 매출 (공급가액)
   *   expenseMode: 'rate' | 'amount'
   *   expenseRate: number        — 단순경비율 (%)
   *   expenseAmount: number      — 연 경비액
   *   deduction: number          — 종합소득공제 합계
   *   taxCredit: number          — 세액공제 합계
   *   withholdingAuto: boolean   — 3.3% 자동 계산
   *   withholdingAmount: number  — 직접 입력한 기납부세액 (연)
   */
  function compute(input) {
    var i = input || {};
    var period = i.period === "month" ? "month" : "year";
    var revenueInput = Math.max(0, n(i.revenue));
    var revenueYear = period === "month" ? revenueInput * 12 : revenueInput;
    var revenueMonth = revenueYear / 12;

    var expenseMode = i.expenseMode === "amount" ? "amount" : "rate";
    var expenseRate = Math.max(0, Math.min(100, n(i.expenseRate)));
    var expense = expenseMode === "rate" ? revenueYear * (expenseRate / 100) : n(i.expenseAmount);
    expense = Math.max(0, Math.min(expense, revenueYear));
    expense = Math.round(expense);

    var businessIncome = Math.max(0, revenueYear - expense);
    var deductionInput = Math.max(0, n(i.deduction));
    var deduction = Math.min(deductionInput, businessIncome);
    var taxBase = Math.max(0, Math.round(businessIncome - deduction));

    var idx = bracketFor(taxBase);
    var rate = taxBase > 0 ? BRACKETS[idx].rate : 0;
    var progressive = taxBase > 0 ? BRACKETS[idx].progressive : 0;
    var grossTax = taxBase > 0 ? Math.max(0, Math.round(taxBase * rate - progressive)) : 0;

    var taxCreditInput = Math.max(0, n(i.taxCredit));
    var taxCredit = Math.min(taxCreditInput, grossTax);
    var incomeTax = Math.max(0, grossTax - taxCredit);
    var localTax = Math.round(incomeTax * LOCAL_TAX_RATE);
    var totalTax = incomeTax + localTax;

    var withholdingAuto = i.withholdingAuto !== false;
    var withholding = withholdingAuto
      ? Math.round(revenueYear * WITHHOLDING_RATE)
      : Math.max(0, Math.round(n(i.withholdingAmount)));

    var balance = totalTax - withholding;           /* + 추가 납부, - 환급 */
    var monthlyReserve = Math.round(totalTax / 12);

    var takeHomeYear = revenueYear - withholding;    /* 원천징수 후 통장 입금액 */
    var netAfterTaxYear = revenueYear - totalTax;    /* 세금 정산까지 끝난 순수익 */
    var revenueForRate = revenueYear > 0 ? revenueYear : businessIncome;

    return {
      period: period,
      revenueInput: revenueInput,
      revenueYear: revenueYear,
      revenueMonth: revenueMonth,
      expenseMode: expenseMode,
      expenseRate: expenseRate,
      expense: expense,
      businessIncome: businessIncome,
      deductionInput: deductionInput,
      deduction: deduction,
      taxBase: taxBase,
      bracketIndex: idx,
      bracketCap: BRACKETS[idx].upTo,
      rate: rate,
      progressive: progressive,
      grossTax: grossTax,
      taxCredit: taxCredit,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      withholdingAuto: withholdingAuto,
      withholding: withholding,
      balance: balance,
      resultType: balance > 0 ? "pay" : balance < 0 ? "refund" : "even",
      monthlyReserve: monthlyReserve,
      takeHomeYear: takeHomeYear,
      takeHomeMonth: takeHomeYear / 12,
      netAfterTaxYear: netAfterTaxYear,
      netAfterTaxMonth: netAfterTaxYear / 12,
      effectiveRate: revenueForRate > 0 ? totalTax / revenueForRate : 0,
      effectiveRateOnIncome: businessIncome > 0 ? totalTax / businessIncome : 0
    };
  }

  var api = {
    BRACKETS: BRACKETS,
    LOCAL_TAX_RATE: LOCAL_TAX_RATE,
    WITHHOLDING_RATE: WITHHOLDING_RATE,
    BASIC_DEDUCTION: BASIC_DEDUCTION,
    bracketFor: bracketFor,
    compute: compute
  };

  global.CalcTax = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
