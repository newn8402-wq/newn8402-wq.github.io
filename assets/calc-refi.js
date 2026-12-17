/* =========================================================
   CalcKit — 대출 이자·갈아타기(대환) 비교 로직
   Pure functions only (no DOM).

   상환방식
     원리금균등: 매월 같은 금액. 월 상환액 = P·i / (1 − (1+i)^-n)
     원금균등:   매월 원금 P/n + 남은 잔액 이자 → 상환액이 매달 줄어든다
     만기일시:   매월 이자만 내고 만기에 원금 상환

   갈아타기 판단
     이자 절감 = 기존 대출의 남은 총이자 − 새 대출의 총이자
     비용     = 중도상환수수료 + 인지세·설정·말소 등 부대비용
     순절감   = 이자 절감 − 비용
     손익분기 = 비용 ÷ 월 상환액 감소분 (상환액 기준, 개월)
   기간을 늘리면 월 상환액은 줄지만 총이자가 늘 수 있어 같은 기간 비교를 함께 보여줍니다.
   ========================================================= */
(function (global) {
  "use strict";

  var METHODS = ["equal", "principal", "bullet"];

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function methodOf(m) {
    return METHODS.indexOf(m) >= 0 ? m : "equal";
  }

  /**
   * @param {number} principal 원금(잔액)
   * @param {number} annualRate 연 금리 (%)
   * @param {number} months 기간(개월)
   * @param {string} method 'equal'|'principal'|'bullet'
   */
  function amortize(principal, annualRate, months, method) {
    var P = Math.max(0, n(principal));
    var rate = Math.max(0, n(annualRate)) / 100 / 12;
    var m = Math.max(1, Math.round(n(months)));
    var type = methodOf(method);

    var schedule = [];
    var totalInterest = 0;
    var totalPayment = 0;
    var firstPayment = 0;
    var balance = P;
    var yearSum = { payment: 0, interest: 0, principal: 0 };

    var fixedPayment = 0;
    if (type === "equal") {
      fixedPayment = rate > 0
        ? P * rate / (1 - Math.pow(1 + rate, -m))
        : P / m;
    } else if (type === "principal") {
      fixedPayment = 0;
    }

    for (var k = 1; k <= m; k++) {
      var interest = balance * rate;
      var principalPart;
      var payment;

      if (type === "bullet") {
        principalPart = k === m ? balance : 0;
        payment = interest + principalPart;
      } else if (type === "principal") {
        principalPart = k === m ? balance : P / m;
        payment = interest + principalPart;
      } else {
        principalPart = k === m ? balance : Math.min(balance, fixedPayment - interest);
        payment = interest + principalPart;
      }

      if (principalPart > balance) principalPart = balance;
      balance = Math.max(0, balance - principalPart);

      totalInterest += interest;
      totalPayment += payment;
      if (k === 1) firstPayment = payment;

      yearSum.payment += payment;
      yearSum.interest += interest;
      yearSum.principal += principalPart;

      if (k % 12 === 0 || k === m) {
        schedule.push({
          year: Math.ceil(k / 12),
          payment: Math.round(yearSum.payment),
          interest: Math.round(yearSum.interest),
          principal: Math.round(yearSum.principal),
          balance: Math.round(balance)
        });
        yearSum = { payment: 0, interest: 0, principal: 0 };
      }
    }

    return {
      principal: Math.round(P),
      annualRate: n(annualRate),
      months: m,
      method: type,
      firstPayment: Math.round(firstPayment),
      totalInterest: Math.round(totalInterest),
      totalPayment: Math.round(totalPayment),
      monthlyInterestOnly: Math.round(P * rate),
      schedule: schedule
    };
  }

  function prepayFeeOf(input, balance) {
    var manual = Math.max(0, n(input && input.prepayAmount));
    if (manual > 0) return manual;
    var rate = Math.max(0, n(input && input.prepayRate));
    return Math.round(Math.max(0, balance) * rate / 100);
  }

  /**
   * @param {Object} input
   *   balance      number  기존 대출 잔액
   *   oldRate      number  기존 금리 (%)
   *   oldMonths    number  남은 기간(개월)
   *   oldMethod    string  기존 상환방식
   *   newRate      number  새 대출 금리 (%)
   *   newMonths    number  새 대출 기간(개월)
   *   newMethod    string  새 상환방식
   *   prepayRate   number  중도상환수수료율 (%)
   *   prepayAmount number  중도상환수수료 직접 입력 (있으면 우선)
   *   fees         number  인지세·근저당 설정·말소 등 부대비용
   */
  function compute(input) {
    var i = input || {};
    var balance = Math.max(0, n(i.balance));
    var oldMonths = Math.max(1, Math.round(n(i.oldMonths) || 0) || 1);
    var newMonths = Math.max(1, Math.round(n(i.newMonths) || 0) || 1);

    var oldLoan = amortize(balance, i.oldRate, oldMonths, i.oldMethod);
    var newLoan = amortize(balance, i.newRate, newMonths, i.newMethod);

    var prepayFee = prepayFeeOf(i, balance);
    var fees = Math.max(0, n(i.fees));
    var cost = prepayFee + fees;

    var savings = oldLoan.totalInterest - newLoan.totalInterest;
    var netSavings = savings - cost;
    var monthlySaving = oldLoan.firstPayment - newLoan.firstPayment;
    var breakEvenMonths = monthlySaving > 0 ? Math.ceil(cost / monthlySaving) : null;
    var termChange = newMonths - oldMonths;

    /* 기간이 다를 때는 같은 기간(짧은 쪽)으로 맞춘 참고 비교 */
    var horizon = Math.min(oldMonths, newMonths);
    var sameTerm = {
      months: horizon,
      old: amortize(balance, i.oldRate, oldMonths, i.oldMethod),
      new: amortize(balance, i.newRate, newMonths, i.newMethod)
    };
    var sameTermSavings = termChange === 0
      ? savings
      : (amortize(balance, i.oldRate, oldMonths, i.oldMethod).totalInterest
        - amortize(balance, i.newRate, oldMonths, i.newMethod).totalInterest);

    /* 금리 민감도 */
    var baseRate = n(i.newRate);
    var deltas = [-1.0, -0.5, 0.5, 1.0];
    var scenarios = deltas.map(function (d) {
      var loan = amortize(balance, Math.max(0, baseRate + d), newMonths, i.newMethod);
      var s = oldLoan.totalInterest - loan.totalInterest;
      return {
        delta: d,
        rate: Math.max(0, baseRate + d),
        totalInterest: loan.totalInterest,
        monthlyPayment: loan.firstPayment,
        savings: Math.round(s),
        net: Math.round(s - cost)
      };
    });

    return {
      balance: balance,
      old: oldLoan,
      next: newLoan,
      prepayFee: prepayFee,
      fees: fees,
      cost: cost,
      savings: Math.round(savings),
      netSavings: Math.round(netSavings),
      monthlySaving: Math.round(monthlySaving),
      breakEvenMonths: breakEvenMonths,
      termChange: termChange,
      sameTermMonths: horizon,
      sameTermSavings: Math.round(sameTermSavings),
      scenarios: scenarios,
      verdict: netSavings > 0 ? (breakEvenMonths !== null ? "good" : "good") : (netSavings === 0 ? "even" : "bad")
    };
  }

  var api = {
    METHODS: METHODS,
    amortize: amortize,
    prepayFeeOf: prepayFeeOf,
    compute: compute
  };

  global.CalcRefi = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
