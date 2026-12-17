/* =========================================================
   CalcKit — 적금·예금 이자 계산 로직 (2026년 세율 기준)
   Pure functions only (no DOM).

   월 이자율 i = 연이율 ÷ 12
     적금 단리  = 월납입 × i × n(n+1)/2      (매월 초 납입)
     적금 월복리 = Σ 월납입 × ((1+i)^k − 1), k = 1…n
     예금 단리  = 예치금 × i × n
     예금 월복리 = 예치금 × ((1+i)^n − 1)

   이자 과세 (2026년)
     일반과세    소득세 14% + 지방소득세 1.4% = 15.4%
     세금우대    2014-12-31 이전 가입 계좌만. 소득세 9% + 농특세 0.5% = 9.5%
     비과세      비과세종합저축 등 요건 충족 계좌 0%
   ========================================================= */
(function (global) {
  "use strict";

  var TAX = {
    general: { rate: 0.154, income: 0.14, local: 0.014, rural: 0 },
    preferred: { rate: 0.095, income: 0.09, local: 0, rural: 0.005 },
    none: { rate: 0, income: 0, local: 0, rural: 0 }
  };

  var RULES = {
    taxTypes: ["general", "preferred", "none"],
    maxMonths: 600
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  /* 10원 미만 절사 (국고금 관리법 제47조) */
  function floor10(v) {
    return Math.floor(n(v) / 10) * 10;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  /* 누적 이자 (세전) — m개월까지 */
  function interestAt(opts, m) {
    var months = Math.max(0, Math.floor(n(m)));
    var amount = Math.max(0, n(opts.amount));
    var i = Math.max(0, n(opts.annualRatePct)) / 12 / 100;
    var installment = opts.mode === "installment";
    var compound = opts.interestType === "compound";

    if (months === 0 || amount === 0 || i === 0) return 0;

    if (!compound) {
      if (installment) return amount * i * months * (months + 1) / 2;
      return amount * i * months;
    }

    if (!installment) return amount * (Math.pow(1 + i, months) - 1);
    var sum = 0;
    for (var k = 1; k <= months; k++) sum += amount * (Math.pow(1 + i, k) - 1);
    return sum;
  }

  function taxOn(interest, taxType) {
    var t = TAX[taxType] || TAX.general;
    var base = Math.max(0, Math.floor(n(interest)));
    var income = floor10(base * t.income);
    var local = floor10(income * 0.1 > 0 && t.local > 0 ? income * 0.1 : base * t.local);
    var rural = floor10(base * t.rural);
    var total = income + local + rural;
    return {
      taxType: taxType,
      rate: t.rate,
      income: income,
      local: local,
      rural: rural,
      total: total
    };
  }

  /**
   * @param {Object} input
   *   mode: 'installment' (적금) | 'deposit' (예금)
   *   amount: number          월 납입액 또는 예치금
   *   annualRatePct: number   연 이율 (%)
   *   months: number          기간(개월)
   *   interestType: 'simple' | 'compound'
   *   taxType: 'general' | 'preferred' | 'none'
   */
  function compute(input) {
    var o = input || {};
    var mode = o.mode === "deposit" ? "deposit" : "installment";
    var months = clamp(Math.floor(n(o.months)), 1, RULES.maxMonths);
    var amount = Math.max(0, n(o.amount));
    var rate = Math.max(0, n(o.annualRatePct));
    var interestType = o.interestType === "compound" ? "compound" : "simple";
    var taxType = TAX[o.taxType] ? o.taxType : "general";

    var opts = { mode: mode, amount: amount, annualRatePct: rate, interestType: interestType };
    var paid = mode === "installment" ? amount * months : amount;
    var interest = interestAt(opts, months);
    var tax = taxOn(interest, taxType);
    var netInterest = interest - tax.total;
    var maturity = paid + netInterest;

    /* 연 환산 실효 수익률 (세후) */
    var effectiveRate = paid > 0 ? (netInterest / paid) * (12 / months) : 0;
    var simpleRate = paid > 0 ? (interest / paid) * (12 / months) : 0;

    var rows = [];
    for (var m = 12; m <= months; m += 12) rows.push(yearRow(opts, paid, months, m, taxType));
    if (months % 12 !== 0) rows.push(yearRow(opts, paid, months, months, taxType));

    var compare = RULES.taxTypes.map(function (key) {
      var t = taxOn(interest, key);
      return {
        taxType: key,
        rate: t.rate,
        tax: t.total,
        netInterest: interest - t.total,
        maturity: paid + interest - t.total
      };
    });

    return {
      mode: mode,
      amount: amount,
      annualRatePct: rate,
      months: months,
      interestType: interestType,
      taxType: taxType,
      paid: Math.round(paid),
      interest: Math.floor(interest),
      tax: tax.total,
      taxIncome: tax.income,
      taxLocal: tax.local,
      taxRural: tax.rural,
      taxRate: tax.rate,
      netInterest: Math.floor(netInterest),
      maturity: Math.floor(maturity),
      effectiveRate: effectiveRate,
      simpleRate: simpleRate,
      monthlyAvgInterest: Math.floor(interest / months),
      rows: rows,
      compare: compare
    };
  }

  function yearRow(opts, paid, months, m, taxType) {
    var interest = interestAt(opts, m);
    var paidSoFar = opts.mode === "installment" ? opts.amount * m : opts.amount;
    var tax = taxOn(interest, taxType);
    return {
      month: m,
      paid: Math.round(paidSoFar),
      interest: Math.floor(interest),
      tax: tax.total,
      balance: Math.floor(paidSoFar + interest - tax.total),
      isEnd: m === months
    };
  }

  var api = {
    TAX: TAX,
    RULES: RULES,
    interestAt: interestAt,
    taxOn: taxOn,
    compute: compute
  };

  global.CalcSavings = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
