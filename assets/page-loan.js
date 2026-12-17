/* =========================================================
   CalcKit — 대출 이자 계산기 페이지 UI
   계산 로직은 assets/calc-loan.js (CalcLoan) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcLoan;

  var DEFAULTS = {
    principal: 300000000,
    annualRatePct: 4.5,
    years: 30,
    graceYears: 0,
    method: "equal-payment"
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }
  function won(n) { return CK.won(Math.round(n)); }

  function readInputs() {
    state.principal = Math.max(0, CK.parseNum($("principal").value));
    state.annualRatePct = CK.clamp(CK.parseNum($("annualRatePct").value), 0, 30);
    state.years = CK.clamp(CK.parseNum($("years").value), 0.1, 50);
    state.graceYears = CK.clamp(CK.parseNum($("graceYears").value), 0, state.years);
  }

  function setSeg(containerId, attr, value) {
    var box = $(containerId);
    if (!box) return;
    var buttons = box.querySelectorAll("button[data-" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-" + attr) === value ? "true" : "false");
    }
  }

  function update() {
    readInputs();
    var months = Math.max(1, Math.round(state.years * 12));
    var graceMonths = Math.max(0, Math.round(state.graceYears * 12));
    var r = Calc.compute({
      principal: state.principal,
      annualRatePct: state.annualRatePct,
      months: months,
      method: state.method,
      graceMonths: graceMonths
    });

    var headline = r.graceMonths > 0 ? r.firstRepayPayment : r.firstPayment;
    CK.setText("resultValue", won(headline));
    CK.setText("resultLabel", CK.t(r.graceMonths > 0 ? "loan.result.labelAfterGrace" : "loan.result.label"));
    CK.setText("resultSub", CK.t("loan.result.sub")
      .replace("{interest}", won(r.totalInterest))
      .replace("{total}", won(r.totalPayment)));

    CK.setText("rowPrincipal", won(r.principal));
    CK.setText("rowTerm", CK.t("loan.row.termValue")
      .replace("{n}", CK.fmt(months))
      .replace("{years}", CK.fmtDec(state.years, 1)));
    CK.setText("rowGrace", r.graceMonths > 0
      ? CK.t("loan.row.graceValue").replace("{n}", CK.fmt(r.graceMonths))
      : CK.t("loan.row.graceNone"));
    CK.setText("rowTotalInterest", won(r.totalInterest));
    CK.setText("rowTotalPayment", won(r.totalPayment));
    CK.setText("rowInterestRatio", CK.pct(r.interestRatio, 1));

    CK.setText("kpiFirst", won(r.firstPayment));
    CK.setText("kpiLast", won(r.lastPayment));
    CK.setText("kpiInterest", won(r.totalInterest));
    CK.setText("kpiTotal", won(r.totalPayment));
    CK.setText("kpiRatio", CK.pct(r.interestRatio, 1));
    CK.setText("kpiFirstInterest", won(r.schedule.length ? r.schedule[0].interest : 0));

    /* 원금·이자 비율 막대 */
    var denom = Math.max(r.totalPayment, 1);
    var principalShare = (r.principal / denom) * 100;
    var interestShare = (r.totalInterest / denom) * 100;
    var bp = $("barPrincipal");
    if (bp) bp.style.width = Math.min(100, principalShare).toFixed(3) + "%";
    var bi = $("barInterest");
    if (bi) bi.style.width = Math.min(100, interestShare).toFixed(3) + "%";
    CK.setText("barPrincipalValue", won(r.principal) + " · " + CK.pct(principalShare / 100, 1));
    CK.setText("barInterestValue", won(r.totalInterest) + " · " + CK.pct(interestShare / 100, 1));

    paintCompare();
    paintSchedule(r);

    CK.miniResult(CK.t("loan.result.label"), won(headline));
    syncUrl();
  }

  function paintCompare() {
    var body = $("compareBody");
    if (!body) return;
    var months = Math.max(1, Math.round(state.years * 12));
    var graceMonths = Math.max(0, Math.round(state.graceYears * 12));
    var rates = [3, 3.5, 4, 4.5, 5, 6];
    var current = state.annualRatePct;
    if (rates.indexOf(current) === -1) {
      rates.push(current);
      rates.sort(function (a, b) { return a - b; });
    }
    var rows = Calc.compare({
      principal: state.principal,
      months: months,
      method: state.method,
      graceMonths: graceMonths
    }, rates);
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var isCurrent = Math.abs(row.rate - current) < 0.001;
      html += "<tr" + (isCurrent ? " class=\"is-active\"" : "") + ">" +
        "<td class=\"num\">" + CK.fmtDec(row.rate, 1) + "%</td>" +
        "<td class=\"num\">" + CK.fmt(row.payment) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.totalInterest) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function paintSchedule(r) {
    var body = $("scheduleBody");
    if (!body) return;
    var html = "";
    var yearly = r.yearly || [];
    for (var i = 0; i < yearly.length; i++) {
      var y = yearly[i];
      html += "<tr>" +
        "<td class=\"num\">" + CK.fmt(y.year) + "</td>" +
        "<td class=\"num\">" + CK.fmt(y.payment) + "</td>" +
        "<td class=\"num\">" + CK.fmt(y.interest) + "</td>" +
        "<td class=\"num\">" + CK.fmt(y.principal) + "</td>" +
        "<td class=\"num\">" + CK.fmt(y.balance) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      p: state.principal,
      r: state.annualRatePct,
      y: state.years,
      g: state.graceYears,
      m: state.method
    });
  }

  function setValues() {
    var p = $("principal");
    if (p) p.value = CK.fmt(state.principal);
    var r = $("annualRatePct");
    if (r) r.value = String(state.annualRatePct);
    var y = $("years");
    if (y) y.value = String(state.years);
    var g = $("graceYears");
    if (g) g.value = String(state.graceYears);
  }

  function setMethod(method) {
    state.method = Calc.METHODS.indexOf(method) >= 0 ? method : "equal-payment";
    setSeg("methodSeg", "method", state.method);
    update();
  }

  function reset() {
    for (var k in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) state[k] = DEFAULTS[k];
    }
    setValues();
    setSeg("methodSeg", "method", state.method);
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
    if (q.p) state.principal = Math.max(0, CK.parseNum(q.p));
    if (q.r) state.annualRatePct = CK.clamp(CK.parseNum(q.r), 0, 30);
    if (q.y) state.years = CK.clamp(CK.parseNum(q.y), 0.1, 50);
    if (q.g) state.graceYears = Math.max(0, CK.parseNum(q.g));
    if (q.m && Calc.METHODS.indexOf(q.m) >= 0) state.method = q.m;
  }

  function wire() {
    var ids = ["principal", "annualRatePct", "years", "graceYears"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id === "principal") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }

    var chips = document.querySelectorAll("[data-loan-preset]");
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener("click", function (ev) {
        state.principal = CK.parseNum(ev.currentTarget.getAttribute("data-loan-preset"));
        setValues();
        update();
      });
    }

    var box = $("methodSeg");
    if (box) {
      var buttons = box.querySelectorAll("button[data-method]");
      for (var k = 0; k < buttons.length; k++) {
        buttons[k].addEventListener("click", function (ev) {
          setMethod(ev.currentTarget.getAttribute("data-method"));
        });
      }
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
    setSeg("methodSeg", "method", state.method);
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitLoan = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
