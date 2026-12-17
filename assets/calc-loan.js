/* =========================================================
   CalcKit — 대출 이자 / 원리금균등·원금균등·만기일시 상환 계산 로직
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.

   원리금균등: 매달 같은 금액. 월 상환액 = P·r / (1 − (1+r)^−n)
   원금균등:   원금을 n으로 나눠 갚고 이자는 남은 잔액에만 부과 (첫 달 최대)
   만기일시:   매달 이자만 내고 만기에 원금 일시 상환
   거치기간:   해당 기간에는 이자만 내고, 남은 기간에 원금을 나눠 상환
   ========================================================= */
(function (global) {
  "use strict";

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  var METHODS = ["equal-payment", "equal-principal", "bullet"];

  /**
   * @param {Object} input
   *   principal: number       대출금액 (원)
   *   annualRatePct: number   연이율 (%)
   *   months: number          총 기간 (개월)
   *   method: 'equal-payment' | 'equal-principal' | 'bullet'
   *   graceMonths: number     거치기간 (개월)
   */
  function compute(input) {
    var i = input || {};
    var principal = Math.max(0, n(i.principal));
    var annualRatePct = Math.max(0, n(i.annualRatePct));
    var months = Math.max(1, Math.floor(n(i.months) || 1));
    var method = METHODS.indexOf(i.method) >= 0 ? i.method : "equal-payment";
    var graceMonths = Math.min(Math.max(0, Math.floor(n(i.graceMonths))), Math.max(0, months - 1));
    var r = annualRatePct / 12 / 100;
    var repayMonths = Math.max(1, months - graceMonths);

    var schedule = [];
    var balance = principal;
    var totalInterest = 0;
    var totalPayment = 0;

    /* 원리금균등 월 상환액 */
    var equalPayment = 0;
    if (method === "equal-payment" && principal > 0) {
      if (r === 0) equalPayment = principal / repayMonths;
      else equalPayment = (principal * r) / (1 - Math.pow(1 + r, -repayMonths));
    }
    var equalPrincipalPart = repayMonths > 0 ? principal / repayMonths : 0;

    for (var m = 1; m <= months; m++) {
      var interest = balance * r;
      var principalPart = 0;
      var payment = 0;
      var isGrace = m <= graceMonths;

      if (isGrace) {
        principalPart = 0;
        payment = interest;
      } else if (method === "bullet") {
        principalPart = m === months ? balance : 0;
        payment = interest + principalPart;
      } else if (method === "equal-principal") {
        principalPart = m === months ? balance : Math.min(balance, equalPrincipalPart);
        payment = interest + principalPart;
      } else {
        if (m === months) {
          principalPart = balance;               /* 마지막 달 잔액 정리 */
          payment = interest + principalPart;
        } else {
          principalPart = Math.min(balance, equalPayment - interest);
          if (principalPart < 0) principalPart = 0;
          payment = interest + principalPart;
        }
      }

      balance = Math.max(0, balance - principalPart);
      totalInterest += interest;
      totalPayment += payment;
      schedule.push({
        month: m,
        payment: payment,
        interest: interest,
        principal: principalPart,
        balance: balance
      });
    }

    /* 연도별 요약 */
    var yearly = [];
    for (var y = 0; y < schedule.length; y += 12) {
      var chunk = schedule.slice(y, y + 12);
      var sum = { year: y / 12 + 1, payment: 0, interest: 0, principal: 0, balance: 0 };
      for (var c = 0; c < chunk.length; c++) {
        sum.payment += chunk[c].payment;
        sum.interest += chunk[c].interest;
        sum.principal += chunk[c].principal;
        sum.balance = chunk[c].balance;
      }
      yearly.push({
        year: sum.year,
        payment: Math.round(sum.payment),
        interest: Math.round(sum.interest),
        principal: Math.round(sum.principal),
        balance: Math.round(sum.balance)
      });
    }

    /* 상환액 통계 */
    var firstPayment = 0;
    var lastPayment = 0;
    var maxPayment = 0;
    for (var k = 0; k < schedule.length; k++) {
      if (k === 0) firstPayment = schedule[k].payment;
      lastPayment = schedule[k].payment;
      if (schedule[k].payment > maxPayment) maxPayment = schedule[k].payment;
    }
    /* 거치기간이 있으면 '상환 시작 후 첫 달'을 따로 보여준다 */
    var firstRepayPayment = 0;
    if (schedule.length > graceMonths) firstRepayPayment = schedule[graceMonths].payment;
    else firstRepayPayment = firstPayment;

    return {
      principal: principal,
      annualRatePct: annualRatePct,
      monthlyRate: r,
      months: months,
      graceMonths: graceMonths,
      repayMonths: repayMonths,
      method: method,
      equalPayment: Math.round(equalPayment),
      firstPayment: Math.round(firstPayment),
      firstRepayPayment: Math.round(firstRepayPayment),
      lastPayment: Math.round(lastPayment),
      maxPayment: Math.round(maxPayment),
      totalInterest: Math.round(totalInterest),
      totalPayment: Math.round(totalPayment),
      interestRatio: totalPayment > 0 ? totalInterest / totalPayment : 0,
      yearly: yearly,
      schedule: schedule
    };
  }

  /* 여러 금리·기간을 한눈에 비교 */
  function compare(input, rateList) {
    var rates = rateList || [3, 4, 5, 6, 7];
    return rates.map(function (rate) {
      var o = {};
      for (var key in input) {
        if (Object.prototype.hasOwnProperty.call(input, key)) o[key] = input[key];
      }
      o.annualRatePct = rate;
      var res = compute(o);
      return {
        rate: rate,
        payment: res.firstRepayPayment,
        totalInterest: res.totalInterest,
        totalPayment: res.totalPayment
      };
    });
  }

  var api = {
    METHODS: METHODS,
    compute: compute,
    compare: compare
  };

  global.CalcLoan = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
