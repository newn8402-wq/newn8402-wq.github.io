/* =========================================================
   CalcKit — 연봉 실수령액 계산기 페이지 UI
   계산 로직은 assets/calc-salary.js (CalcSalary) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcSalary;

  var DEFAULTS = {
    annualSalary: 40000000,
    monthlyNonTaxable: 200000,
    dependents: 1,
    children: 0,
    years: 3
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    state.annualSalary = Math.max(0, CK.parseNum($("annualSalary").value));
    state.monthlyNonTaxable = Math.max(0, CK.parseNum($("monthlyNonTaxable").value));
    state.dependents = Math.max(1, Math.round(CK.parseNum($("dependents").value) || 1));
    state.children = Math.max(0, Math.round(CK.parseNum($("children").value)));
    state.years = Math.max(0, CK.parseNum($("years").value));
  }

  function won(n) { return CK.won(Math.round(n)); }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    CK.setText("resultValue", won(r.monthlyNet));
    CK.setText("resultSub", CK.t("salary.result.sub")
      .replace("{year}", won(r.yearlyNet))
      .replace("{rate}", CK.pct(r.takeHomeRate, 1)));
    CK.setText("resultLabel", CK.t("salary.result.label"));

    CK.setText("rowGross", won(r.monthlyGross));
    CK.setText("rowNonTaxable", r.monthlyNonTaxable > 0 ? "−" + won(r.monthlyNonTaxable) : won(0));
    CK.setText("rowTaxable", won(r.monthlyTaxable));
    CK.setText("rowPension", "−" + won(r.pension));
    CK.setText("rowHealth", "−" + won(r.health));
    CK.setText("rowCare", "−" + won(r.care));
    CK.setText("rowEmployment", "−" + won(r.employment));
    CK.setText("rowTax", "−" + won(r.monthlyTax));
    CK.setText("rowDeduction", "−" + won(r.monthlyDeduction));

    CK.setText("kpiTakeHomeYear", won(r.yearlyNet));
    CK.setText("kpiTakeHomeRate", CK.pct(r.takeHomeRate, 1));
    CK.setText("kpiInsuranceYear", won(r.insuranceYear));
    CK.setText("kpiTaxYear", won(r.totalTax));
    CK.setText("kpiDeductionRate", CK.pct(r.deductionRate, 1));
    CK.setText("kpiSeverance", won(r.severance));

    /* 월 급여 구성 막대 */
    var parts = [
      { id: "barNet", v: Math.max(0, r.monthlyNet) },
      { id: "barInsurance", v: r.insurance },
      { id: "barTax", v: r.monthlyTax }
    ];
    var denom = Math.max(r.monthlyGross, 1);
    for (var i = 0; i < parts.length; i++) {
      var el = $(parts[i].id);
      if (el) el.style.width = Math.min(100, (parts[i].v / denom) * 100).toFixed(3) + "%";
      var lbl = $(parts[i].id + "Value");
      if (lbl) lbl.textContent = won(parts[i].v) + " · " + CK.pct(parts[i].v / denom, 1);
    }

    /* 4대보험 요율 안내 */
    var rates = CK.t("salary.rates.summary")
      .replace("{pension}", CK.fmt(r.pension))
      .replace("{insurance}", CK.fmt(r.insurance))
      .replace("{rate}", CK.pct(r.insurance / Math.max(1, r.monthlyTaxable), 1));
    CK.setText("rateNote", rates);

    /* 퇴직금 */
    CK.setText("sevPerYear", won(r.severancePerYear));
    CK.setText("sevTotal", won(r.severance));
    CK.setText("sevYearsLabel", CK.t("salary.sev.years").replace("{n}", CK.fmt(r.years)));

    /* 연봉 비교표 */
    paintLadder(r);

    CK.miniResult(CK.t("salary.result.label"), won(r.monthlyNet));
    syncUrl();
  }

  function paintLadder(r) {
    var body = $("ladderBody");
    if (!body) return;
    var rows = Calc.ladder(r.annualSalary, {
      monthlyNonTaxable: state.monthlyNonTaxable,
      dependents: state.dependents,
      children: state.children
    });
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      html += "<tr" + (row.isCurrent ? " class=\"is-active\"" : "") + ">" +
        "<td class=\"num\">" + CK.fmt(row.salary) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.monthlyNet) + "</td>" +
        "<td class=\"num\">" + CK.pct(row.takeHomeRate, 1) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      s: state.annualSalary,
      nt: state.monthlyNonTaxable,
      d: state.dependents,
      c: state.children,
      y: state.years
    });
  }

  function setValues() {
    var el = $("annualSalary");
    if (el) el.value = CK.fmt(state.annualSalary);
    var nt = $("monthlyNonTaxable");
    if (nt) nt.value = CK.fmt(state.monthlyNonTaxable);
    var d = $("dependents");
    if (d) d.value = String(state.dependents);
    var c = $("children");
    if (c) c.value = String(state.children);
    var y = $("years");
    if (y) y.value = String(state.years);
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
    if (q.s) state.annualSalary = Math.max(0, CK.parseNum(q.s));
    if (q.nt) state.monthlyNonTaxable = Math.max(0, CK.parseNum(q.nt));
    if (q.d) state.dependents = Math.max(1, Math.round(CK.parseNum(q.d)));
    if (q.c) state.children = Math.max(0, Math.round(CK.parseNum(q.c)));
    if (q.y) state.years = Math.max(0, CK.parseNum(q.y));
  }

  function wire() {
    var ids = ["annualSalary", "monthlyNonTaxable", "dependents", "children", "years"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id === "annualSalary" || id === "monthlyNonTaxable") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }

    var chips = document.querySelectorAll("[data-salary-preset]");
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener("click", function (ev) {
        var v = ev.currentTarget.getAttribute("data-salary-preset");
        state.annualSalary = CK.parseNum(v);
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

  global.CalcKitSalary = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
