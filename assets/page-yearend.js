/* =========================================================
   CalcKit — 연말정산 환급액 계산기 페이지 UI
   계산 로직은 assets/calc-yearend.js (CalcYearend) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcYearend;

  var DEFAULTS = {
    salary: 45000000,
    dependents: 3,
    children: 1,
    childCreditCount: 1,
    seniors: 0,
    disabled: 0,
    birthCredit: "none",
    singleParent: false,
    married: false,
    cardCredit: 12000000,
    cardDebit: 6000000,
    cardMarket: 0,
    cardTransit: 600000,
    rentLoan: 0,
    pensionAccount: 3000000,
    insuranceGeneral: 120000,
    medicalGeneral: 1200000,
    medicalSpecial: 0,
    medicalInfertility: 0,
    eduSelf: 0,
    eduSchoolChildren: 0,
    eduSchoolCost: 0,
    eduCollegeChildren: 0,
    eduCollegeCost: 0,
    donation: 0,
    withheldMode: "auto",
    withholding: 0
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  var NUM_FIELDS = [
    "salary", "dependents", "children", "childCreditCount", "seniors", "disabled",
    "cardCredit", "cardDebit", "cardMarket", "cardTransit", "rentLoan",
    "pensionAccount", "insuranceGeneral",
    "medicalGeneral", "medicalSpecial", "medicalInfertility",
    "eduSelf", "eduSchoolChildren", "eduSchoolCost", "eduCollegeChildren", "eduCollegeCost",
    "donation", "withholding"
  ];

  var MONEY_FIELDS = [
    "salary", "cardCredit", "cardDebit", "cardMarket", "cardTransit", "rentLoan",
    "pensionAccount", "insuranceGeneral",
    "medicalGeneral", "medicalSpecial", "medicalInfertility",
    "eduSelf", "eduSchoolCost", "eduCollegeCost", "donation", "withholding"
  ];

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    for (var i = 0; i < NUM_FIELDS.length; i++) {
      var el = $(NUM_FIELDS[i]);
      if (el) state[NUM_FIELDS[i]] = Math.max(0, CK.parseNum(el.value));
    }
    var birth = $("birthCredit");
    if (birth) state.birthCredit = birth.value;
    var sp = $("singleParent");
    if (sp) state.singleParent = !!sp.checked;
    var mr = $("married");
    if (mr) state.married = !!mr.checked;
  }

  function won(n) { return CK.won(Math.round(n)); }

  function neg(n) {
    var v = Math.round(n);
    return v > 0 ? "−" + CK.won(v) : CK.won(0);
  }

  function update() {
    readInputs();
    var r = Calc.compute({
      totalSalary: state.salary,
      dependents: state.dependents,
      children: state.children,
      childCreditCount: state.childCreditCount,
      seniors: state.seniors,
      disabled: state.disabled,
      singleParent: state.singleParent,
      birthCredit: state.birthCredit,
      married: state.married,
      card: {
        credit: state.cardCredit,
        debit: state.cardDebit,
        market: state.cardMarket,
        transit: state.cardTransit
      },
      medical: {
        general: state.medicalGeneral,
        special: state.medicalSpecial,
        infertility: state.medicalInfertility
      },
      education: {
        self: state.eduSelf,
        schoolChildren: state.eduSchoolChildren,
        schoolCost: state.eduSchoolCost,
        collegeChildren: state.eduCollegeChildren,
        collegeCost: state.eduCollegeCost
      },
      pensionAccount: state.pensionAccount,
      insurance: { general: state.insuranceGeneral },
      donation: state.donation,
      rentLoan: state.rentLoan,
      withholdingMode: state.withheldMode,
      withholding: state.withholding
    });

    var isRefund = r.resultType === "refund";
    var isEven = r.resultType === "even";
    var label = CK.t(isRefund ? "ye.result.refund" : isEven ? "ye.result.even" : "ye.result.pay");
    var value = isEven ? won(0) : won(isRefund ? r.refund : r.extraPay);

    CK.setText("resultLabel", label);
    CK.setText("resultValue", value);
    CK.setText("resultSub", CK.t("ye.result.sub")
      .replace("{tax}", won(r.totalTax))
      .replace("{withheld}", won(r.withholding))
      .replace("{rate}", CK.pct(r.effectiveRate, 1)));

    CK.setText("rowGross", won(r.totalSalary));
    CK.setText("rowEarnedDed", neg(r.earnedDeduction));
    CK.setText("rowPersonal", neg(r.personalDeduction));
    CK.setText("rowSocial", neg(r.insuranceDeduction));
    CK.setText("rowCard", neg(r.card.total));
    CK.setText("rowRentLoan", neg(r.rentLoanBase));
    CK.setText("rowTaxBase", won(r.taxBase));
    CK.setText("rowGrossTax", won(r.grossTax));
    CK.setText("rowCreditEarned", neg(r.creditEarned));
    CK.setText("rowCreditPension", neg(r.creditPension));
    CK.setText("rowCreditFamily", neg(r.creditChild + r.creditBirth + r.creditMarriage));
    CK.setText("rowSpecial", neg(r.specialCredits + r.creditStandard));
    CK.setText("rowTotalTax", won(r.totalTax));
    CK.setText("rowWithheld", won(r.withholding));
    CK.setText("rowBalance", (r.balance >= 0 ? "+" : "−") + won(Math.abs(r.balance)));

    CK.setText("kpiTaxBase", won(r.taxBase));
    CK.setText("kpiRate", CK.pct(r.effectiveRate, 1));
    CK.setText("kpiMonthly", won(r.balance / 12));
    CK.setText("kpiCredit", won(r.totalCredit));

    /* 기납부 vs 결정세액 막대 */
    var denom = Math.max(r.withholding, r.totalTax, 1);
    var taxPct = Math.min(100, (r.totalTax / denom) * 100);
    var refundPct = Math.min(100 - taxPct, (Math.max(0, r.balance) / denom) * 100);
    setWidth("barTax", taxPct);
    setWidth("barRefund", refundPct);
    CK.setText("barTaxValue", won(r.totalTax) + " · " + CK.pct(r.totalTax / denom, 1));
    CK.setText("barRefundValue", won(Math.max(0, r.balance)) + " · " + CK.pct(Math.max(0, r.balance) / denom, 1));

    /* 4대보험 자동 금액 안내 */
    var social = Calc.socialInsurance(r.totalSalary);
    CK.setText("socialAuto", won(social.total));

    /* 기납부 직접 입력은 manual 일 때만 활성화 */
    var manual = state.withheldMode === "manual";
    var wh = $("withholding");
    if (wh) {
      wh.disabled = !manual;
      if (!manual) wh.value = CK.fmt(r.withholding);
    }

    paintLadder(r);
    CK.miniResult(label, value);
    syncUrl();
  }

  function setWidth(id, pct) {
    var el = $(id);
    if (el && el.style) el.style.width = (isFinite(pct) ? pct : 0).toFixed(3) + "%";
  }

  function paintLadder(r) {
    var body = $("ladderBody");
    if (!body) return;
    var rows = Calc.ladder({
      totalSalary: state.salary,
      dependents: state.dependents,
      children: state.children,
      childCreditCount: state.childCreditCount,
      seniors: state.seniors,
      disabled: state.disabled,
      singleParent: state.singleParent,
      birthCredit: state.birthCredit,
      married: state.married,
      card: {
        credit: state.cardCredit, debit: state.cardDebit,
        market: state.cardMarket, transit: state.cardTransit
      },
      medical: {
        general: state.medicalGeneral, special: state.medicalSpecial,
        infertility: state.medicalInfertility
      },
      education: {
        self: state.eduSelf, schoolChildren: state.eduSchoolChildren, schoolCost: state.eduSchoolCost,
        collegeChildren: state.eduCollegeChildren, collegeCost: state.eduCollegeCost
      },
      pensionAccount: state.pensionAccount,
      insurance: { general: state.insuranceGeneral },
      donation: state.donation,
      rentLoan: state.rentLoan,
      withholdingMode: "auto"
    });
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var cls = row.isCurrent ? " class=\"is-active\"" : "";
      var bal = row.refund > 0
        ? "+" + CK.fmt(row.refund)
        : row.extraPay > 0 ? "−" + CK.fmt(row.extraPay) : "0";
      html += "<tr" + cls + ">" +
        "<td class=\"num\">" + CK.fmt(row.salary) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.taxBase) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.totalTax) + "</td>" +
        "<td class=\"num\">" + bal + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      s: state.salary,
      d: state.dependents,
      ch: state.children,
      c: state.childCreditCount,
      sn: state.seniors,
      di: state.disabled,
      cc: state.cardCredit,
      cd: state.cardDebit,
      cm: state.cardMarket,
      ct: state.cardTransit,
      rl: state.rentLoan,
      pa: state.pensionAccount,
      ig: state.insuranceGeneral,
      mg: state.medicalGeneral,
      ms: state.medicalSpecial,
      mi: state.medicalInfertility,
      es: state.eduSelf,
      sc: state.eduSchoolChildren,
      sk: state.eduSchoolCost,
      cn: state.eduCollegeChildren,
      ck: state.eduCollegeCost,
      do: state.donation,
      wm: state.withheldMode,
      wh: state.withholding
    });
  }

  function setValues() {
    for (var i = 0; i < MONEY_FIELDS.length; i++) {
      var el = $(MONEY_FIELDS[i]);
      if (el) el.value = CK.fmt(state[MONEY_FIELDS[i]]);
    }
    var counts = ["dependents", "children", "childCreditCount", "seniors", "disabled", "eduSchoolChildren", "eduCollegeChildren"];
    for (var j = 0; j < counts.length; j++) {
      var c = $(counts[j]);
      if (c) c.value = String(state[counts[j]]);
    }
    var birth = $("birthCredit");
    if (birth) birth.value = state.birthCredit;
    var sp = $("singleParent");
    if (sp) sp.checked = state.singleParent;
    var mr = $("married");
    if (mr) mr.checked = state.married;
    var seg = document.querySelectorAll("[data-withheld-mode]");
    for (var k = 0; k < seg.length; k++) {
      seg[k].setAttribute("aria-pressed", seg[k].getAttribute("data-withheld-mode") === state.withheldMode ? "true" : "false");
    }
  }

  function reset() {
    for (var k in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) state[k] = DEFAULTS[k];
    }
    setValues();
    update();
    CK.toast(CK.t("ui.reset"));
  }

  function share() {
    syncUrl();
    CK.copy(global.location ? location.href : "").then(function (ok) {
      CK.toast(CK.t(ok ? "ui.copied" : "ui.copyFailed"));
    });
  }

  function loadFromUrl() {
    var q = CK.readState();
    if (q.s) state.salary = CK.parseNum(q.s);
    if (q.d) state.dependents = CK.parseNum(q.d);
    if (q.ch) state.children = CK.parseNum(q.ch);
    if (q.c) state.childCreditCount = CK.parseNum(q.c);
    if (q.sn) state.seniors = CK.parseNum(q.sn);
    if (q.di) state.disabled = CK.parseNum(q.di);
    if (q.cc) state.cardCredit = CK.parseNum(q.cc);
    if (q.cd) state.cardDebit = CK.parseNum(q.cd);
    if (q.cm) state.cardMarket = CK.parseNum(q.cm);
    if (q.ct) state.cardTransit = CK.parseNum(q.ct);
    if (q.rl) state.rentLoan = CK.parseNum(q.rl);
    if (q.pa) state.pensionAccount = CK.parseNum(q.pa);
    if (q.ig) state.insuranceGeneral = CK.parseNum(q.ig);
    if (q.mg) state.medicalGeneral = CK.parseNum(q.mg);
    if (q.ms) state.medicalSpecial = CK.parseNum(q.ms);
    if (q.mi) state.medicalInfertility = CK.parseNum(q.mi);
    if (q.es) state.eduSelf = CK.parseNum(q.es);
    if (q.sc) state.eduSchoolChildren = CK.parseNum(q.sc);
    if (q.sk) state.eduSchoolCost = CK.parseNum(q.sk);
    if (q.cn) state.eduCollegeChildren = CK.parseNum(q.cn);
    if (q.ck) state.eduCollegeCost = CK.parseNum(q.ck);
    if (q.do) state.donation = CK.parseNum(q.do);
    if (q.wm === "manual") state.withheldMode = "manual";
    if (q.wh) state.withholding = CK.parseNum(q.wh);
  }

  function wire() {
    for (var i = 0; i < NUM_FIELDS.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (MONEY_FIELDS.indexOf(id) >= 0) CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(NUM_FIELDS[i]);
    }

    var birth = $("birthCredit");
    if (birth) birth.addEventListener("change", update);
    var sp = $("singleParent");
    if (sp) sp.addEventListener("change", update);
    var mr = $("married");
    if (mr) mr.addEventListener("change", update);

    var chips = document.querySelectorAll("[data-ye-salary]");
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener("click", function (ev) {
        state.salary = CK.parseNum(ev.currentTarget.getAttribute("data-ye-salary"));
        setValues();
        update();
      });
    }

    var seg = document.querySelectorAll("[data-withheld-mode]");
    for (var k = 0; k < seg.length; k++) {
      seg[k].addEventListener("click", function (ev) {
        state.withheldMode = ev.currentTarget.getAttribute("data-withheld-mode");
        if (state.withheldMode === "manual" && !state.withholding) {
          var auto = Calc.estimateWithholding(state.salary, state.dependents);
          state.withholding = auto;
          var wh = $("withholding");
          if (wh) wh.value = CK.fmt(auto);
        }
        setValues();
        update();
      });
    }

    var resetBtn = $("resetBtn");
    if (resetBtn) resetBtn.addEventListener("click", reset);
    var shareBtn = $("shareBtn");
    if (shareBtn) shareBtn.addEventListener("click", share);
    CK.onLangChange(update);
  }

  function init() {
    loadFromUrl();
    setValues();
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitYearend = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
