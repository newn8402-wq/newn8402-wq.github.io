/* =========================================================
   CalcKit — 적금·예금 이자 계산기 페이지 UI
   계산 로직은 assets/calc-savings.js (CalcSavings) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcSavings;

  var DEFAULTS = {
    mode: "installment",
    amount: 500000,
    annualRatePct: 3.5,
    months: 36,
    interestType: "simple",
    taxType: "general"
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }

  function won(n) { return CK.won(Math.round(n)); }

  function neg(n) {
    var v = Math.round(n);
    return v > 0 ? "−" + CK.won(v) : CK.won(0);
  }

  function withUnit(value, key) {
    var label = CK.t(key);
    return CK.getLang() === "en" ? value + " " + label : value + label;
  }

  function readInputs() {
    state.amount = Math.max(0, CK.parseNum($("amount").value));
    state.annualRatePct = Math.max(0, CK.parseNum($("rate").value));
    state.months = Math.max(1, Math.round(CK.parseNum($("months").value)) || 1);
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    CK.setText("resultValue", won(r.maturity));
    CK.setText("resultSub", CK.t("sav.result.sub")
      .replace("{net}", won(r.netInterest))
      .replace("{rate}", CK.pct(r.effectiveRate, 2)));

    CK.setText("rowPaid", won(r.paid));
    CK.setText("rowInterest", won(r.interest));
    CK.setText("rowIncomeTax", neg(r.taxIncome));
    CK.setText("rowOtherTax", neg(r.taxLocal + r.taxRural));
    CK.setText("rowTaxTotal", neg(r.tax));
    CK.setText("rowNetInterest", won(r.netInterest));
    CK.setText("rowMaturity", won(r.maturity));

    CK.setText("kpiNetInterest", won(r.netInterest));
    CK.setText("kpiEffective", CK.pct(r.effectiveRate, 2));
    CK.setText("kpiMonthly", won(r.monthlyAvgInterest));
    CK.setText("kpiTaxShare", r.interest > 0 ? CK.pct(r.tax / r.interest, 1) : "—");

    /* 만기 수령액 구성 */
    var denom = Math.max(r.maturity, 1);
    setWidth("barPrincipal", (r.paid / denom) * 100);
    setWidth("barInterest", (r.netInterest / denom) * 100);
    setWidth("barTax", (r.tax / denom) * 100);
    CK.setText("barPrincipalValue", won(r.paid) + " · " + CK.pct(r.paid / denom, 1));
    CK.setText("barInterestValue", won(r.netInterest) + " · " + CK.pct(r.netInterest / denom, 1));
    CK.setText("barTaxValue", won(r.tax) + " · " + CK.pct(r.tax / denom, 1));

    paintCompare(r);
    paintYears(r);
    CK.miniResult(CK.t("sav.result.label"), won(r.maturity));
    syncUrl();
  }

  function setWidth(id, pct) {
    var el = $(id);
    if (el && el.style) el.style.width = (isFinite(pct) ? pct : 0).toFixed(3) + "%";
  }

  function paintCompare(r) {
    var body = $("compareBody");
    if (!body) return;
    var labels = { general: "sav.tax.general", preferred: "sav.tax.preferred", none: "sav.tax.none" };
    var html = "";
    for (var i = 0; i < r.compare.length; i++) {
      var row = r.compare[i];
      var active = row.taxType === r.taxType ? " class=\"is-active\"" : "";
      html += "<tr" + active + ">" +
        "<td>" + CK.t(labels[row.taxType]) + "</td>" +
        "<td class=\"num\">" + CK.pct(row.rate, 1) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.netInterest) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.maturity) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function paintYears(r) {
    var body = $("yearBody");
    if (!body) return;
    var html = "";
    for (var i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      var active = row.isEnd ? " class=\"is-active\"" : "";
      html += "<tr" + active + ">" +
        "<td class=\"num\">" + withUnit(CK.fmt(row.month), "unit.months") + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.paid) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.interest) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.balance) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function paintMode() {
    var installment = state.mode === "installment";
    CK.setText("amountLabel", CK.t(installment ? "sav.amount.labelMonthly" : "sav.amount.labelDeposit"));
    CK.setText("amountHint", CK.t(installment ? "sav.amount.hintMonthly" : "sav.amount.hintDeposit"));
    var unit = $("amountUnit");
    if (unit) unit.textContent = CK.t("sav.amount.unit");
    var seg = $("modeSeg");
    if (seg) {
      var buttons = seg.querySelectorAll("button[data-mode]");
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-mode") === state.mode ? "true" : "false");
      }
    }
  }

  function paintSeg(id, attr, value) {
    var seg = $(id);
    if (!seg) return;
    var buttons = seg.querySelectorAll("button[" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute(attr) === value ? "true" : "false");
    }
  }

  function syncUrl() {
    CK.saveState({
      m: state.mode,
      a: state.amount,
      r: state.annualRatePct,
      n: state.months,
      t: state.interestType,
      x: state.taxType
    });
  }

  function setValues() {
    var el = $("amount");
    if (el) el.value = CK.fmt(state.amount);
    var rate = $("rate");
    if (rate) rate.value = CK.fmtDec(state.annualRatePct, 2);
    var months = $("months");
    if (months) months.value = String(state.months);
    paintMode();
    paintSeg("typeSeg", "data-type", state.interestType);
    paintSeg("taxSeg", "data-tax", state.taxType);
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
    if (q.m === "deposit" || q.m === "installment") state.mode = q.m;
    if (q.a) state.amount = Math.max(0, CK.parseNum(q.a));
    if (q.r) state.annualRatePct = Math.max(0, CK.parseNum(q.r));
    if (q.n) state.months = Math.max(1, Math.round(CK.parseNum(q.n)));
    if (q.t === "compound" || q.t === "simple") state.interestType = q.t;
    if (q.x === "general" || q.x === "preferred" || q.x === "none") state.taxType = q.x;
  }

  function wireSeg(id, attr, assign) {
    var seg = $(id);
    if (!seg) return;
    var buttons = seg.querySelectorAll("button[" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (ev) {
        var value = ev.currentTarget.getAttribute(attr);
        assign(value);
        setValues();
        update();
      });
    }
  }

  function wire() {
    var amount = $("amount");
    if (amount) {
      CK.attachNumField(amount);
      amount.addEventListener("input", update);
      amount.addEventListener("change", update);
    }
    var rate = $("rate");
    if (rate) {
      CK.attachNumField(rate, { decimals: 2 });
      rate.addEventListener("input", update);
      rate.addEventListener("change", update);
    }
    var months = $("months");
    if (months) {
      months.addEventListener("input", update);
      months.addEventListener("change", update);
    }

    wireSeg("modeSeg", "data-mode", function (v) { state.mode = v === "deposit" ? "deposit" : "installment"; });
    wireSeg("typeSeg", "data-type", function (v) { state.interestType = v === "compound" ? "compound" : "simple"; });
    wireSeg("taxSeg", "data-tax", function (v) { state.taxType = v || "general"; });

    var presets = document.querySelectorAll("[data-sav-preset]");
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function (ev) {
        state.amount = CK.parseNum(ev.currentTarget.getAttribute("data-sav-preset"));
        setValues();
        update();
      });
    }

    var monthChips = document.querySelectorAll("[data-sav-months]");
    for (var j = 0; j < monthChips.length; j++) {
      monthChips[j].addEventListener("click", function (ev) {
        state.months = Math.max(1, Math.round(CK.parseNum(ev.currentTarget.getAttribute("data-sav-months"))));
        setValues();
        update();
      });
    }

    var resetBtn = $("resetBtn");
    if (resetBtn) resetBtn.addEventListener("click", reset);
    var shareBtn = $("shareBtn");
    if (shareBtn) shareBtn.addEventListener("click", share);
    CK.onLangChange(function () { setValues(); update(); });
  }

  function init() {
    loadFromUrl();
    setValues();
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitSavings = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
