/* =========================================================
   CalcKit — 대출 갈아타기 계산기 페이지 UI
   계산 로직은 assets/calc-refi.js (CalcRefi) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcRefi;

  var DEFAULTS = {
    balance: 200000000,
    oldRate: 5.2,
    oldMonths: 240,
    oldMethod: "equal",
    newRate: 4.1,
    newMonths: 240,
    newMethod: "equal",
    prepayRate: 1.2,
    fees: 600000
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    var bal = $("balance");
    if (bal) state.balance = Math.max(0, CK.parseNum(bal.value));
    var or = $("oldRate");
    if (or) state.oldRate = Math.max(0, CK.parseNum(or.value));
    var om = $("oldMonths");
    if (om) state.oldMonths = Math.max(1, CK.parseNum(om.value));
    var nr = $("newRate");
    if (nr) state.newRate = Math.max(0, CK.parseNum(nr.value));
    var nm = $("newMonths");
    if (nm) state.newMonths = Math.max(1, CK.parseNum(nm.value));
    var pr = $("prepayRate");
    if (pr) state.prepayRate = Math.max(0, CK.parseNum(pr.value));
    var fe = $("fees");
    if (fe) state.fees = Math.max(0, CK.parseNum(fe.value));
  }

  function won(n) { return CK.won(Math.round(n)); }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    var label = CK.t(r.netSavings > 0 ? "refi.result.good" : r.netSavings === 0 ? "refi.result.even" : "refi.result.bad");
    var value = won(Math.abs(r.netSavings));
    CK.setText("resultLabel", label);
    CK.setText("resultValue", value);
    CK.setText("resultSub", CK.t("refi.result.sub")
      .replace("{savings}", won(r.savings))
      .replace("{cost}", won(r.cost))
      .replace("{rate}", CK.pct((r.old.annualRate - r.next.annualRate) / 100, 2)));

    CK.setText("rowOldMonthly", won(r.old.firstPayment));
    CK.setText("rowNewMonthly", won(r.next.firstPayment));
    CK.setText("rowMonthlyDiff", (r.monthlySaving >= 0 ? "−" : "+") + won(Math.abs(r.monthlySaving)));
    CK.setText("rowOldInterest", won(r.old.totalInterest));
    CK.setText("rowNewInterest", won(r.next.totalInterest));
    CK.setText("rowSavings", (r.savings >= 0 ? "+" : "−") + won(Math.abs(r.savings)));
    CK.setText("rowPrepay", won(r.prepayFee));
    CK.setText("rowFees", won(r.fees));
    CK.setText("rowNet", (r.netSavings >= 0 ? "+" : "−") + won(Math.abs(r.netSavings)));
    CK.setText("rowBreakEven", r.breakEvenMonths !== null ? CK.t("refi.row.breakEvenValue").replace("{n}", CK.fmt(r.breakEvenMonths)) : "—");
    CK.setText("rowSameTerm", r.termChange === 0
      ? CK.t("refi.row.sameTermSame")
      : CK.t("refi.row.sameTermValue").replace("{n}", CK.fmt(r.sameTermMonths)).replace("{v}", won(r.sameTermSavings)));

    CK.setText("kpiMonthly", won(Math.abs(r.monthlySaving)));
    CK.setText("kpiInterest", won(Math.abs(r.savings)));
    CK.setText("kpiBreakeven", r.breakEvenMonths !== null ? CK.t("refi.kpi.breakevenValue").replace("{n}", CK.fmt(r.breakEvenMonths)) : "—");
    CK.setText("kpiTerm", (r.termChange > 0 ? "+" : r.termChange < 0 ? "−" : "±") + CK.fmt(Math.abs(r.termChange)));

    var denom = Math.max(r.old.totalInterest, r.next.totalInterest, 1);
    setWidth("barOld", (r.old.totalInterest / denom) * 100);
    setWidth("barNew", (r.next.totalInterest / denom) * 100);
    CK.setText("barOldValue", won(r.old.totalInterest));
    CK.setText("barNewValue", won(r.next.totalInterest));

    var notice = $("noticeBox");
    if (notice) {
      var msgs = [];
      if (r.netSavings <= 0) msgs.push(CK.t("refi.notice.loss"));
      if (r.termChange > 0) msgs.push(CK.t("refi.notice.longer"));
      if (r.monthlySaving <= 0) msgs.push(CK.t("refi.notice.noMonthly"));
      if (msgs.length) {
        notice.removeAttribute("hidden");
        notice.textContent = msgs.join(" · ");
      } else {
        notice.setAttribute("hidden", "");
      }
    }

    paintScenarios(r);
    paintSchedule(r);
    CK.miniResult(label, value);
    syncUrl();
  }

  function setWidth(id, pct) {
    var el = $(id);
    if (el && el.style) el.style.width = (isFinite(pct) ? pct : 0).toFixed(3) + "%";
  }

  function paintScenarios(r) {
    var body = $("scenarioBody");
    if (!body) return;
    var rows = r.scenarios.slice().sort(function (a, b) { return a.rate - b.rate; });
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var cls = row.delta === 0.5 || row.delta === -0.5 ? " class=\"is-active\"" : "";
      if (Math.abs(row.rate - r.next.annualRate) < 0.001) cls = " class=\"is-active\"";
      html += "<tr" + cls + ">" +
        "<td class=\"num\">" + CK.fmtDec(row.rate, 2) + "%</td>" +
        "<td class=\"num\">" + CK.fmt(row.monthlyPayment) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.savings) + "</td>" +
        "<td class=\"num\">" + (row.net >= 0 ? "+" : "−") + CK.fmt(Math.abs(row.net)) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function paintSchedule(r) {
    var body = $("scheduleBody");
    if (!body) return;
    var oldS = r.old.schedule;
    var newS = r.next.schedule;
    var max = Math.max(oldS.length, newS.length);
    var html = "";
    for (var i = 0; i < max; i++) {
      var o = oldS[i];
      var s = newS[i];
      html += "<tr>" +
        "<td class=\"num\">" + (i + 1) + "</td>" +
        "<td class=\"num\">" + (o ? CK.fmt(o.balance) : "—") + "</td>" +
        "<td class=\"num\">" + (o ? CK.fmt(o.interest) : "—") + "</td>" +
        "<td class=\"num\">" + (s ? CK.fmt(s.balance) : "—") + "</td>" +
        "<td class=\"num\">" + (s ? CK.fmt(s.interest) : "—") + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      b: state.balance,
      or: state.oldRate,
      om: state.oldMonths,
      ot: state.oldMethod,
      nr: state.newRate,
      nm: state.newMonths,
      nt: state.newMethod,
      pp: state.prepayRate,
      fe: state.fees
    });
  }

  function setValues() {
    var bal = $("balance");
    if (bal) bal.value = CK.fmt(state.balance);
    var or = $("oldRate");
    if (or) or.value = String(state.oldRate);
    var om = $("oldMonths");
    if (om) om.value = String(state.oldMonths);
    var nr = $("newRate");
    if (nr) nr.value = String(state.newRate);
    var nm = $("newMonths");
    if (nm) nm.value = String(state.newMonths);
    var pr = $("prepayRate");
    if (pr) pr.value = String(state.prepayRate);
    var fe = $("fees");
    if (fe) fe.value = CK.fmt(state.fees);

    var oldSeg = document.querySelectorAll("[data-old-method]");
    for (var i = 0; i < oldSeg.length; i++) {
      oldSeg[i].setAttribute("aria-pressed", oldSeg[i].getAttribute("data-old-method") === state.oldMethod ? "true" : "false");
    }
    var newSeg = document.querySelectorAll("[data-new-method]");
    for (var j = 0; j < newSeg.length; j++) {
      newSeg[j].setAttribute("aria-pressed", newSeg[j].getAttribute("data-new-method") === state.newMethod ? "true" : "false");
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
    if (q.b) state.balance = CK.parseNum(q.b);
    if (q.or) state.oldRate = CK.parseNum(q.or);
    if (q.om) state.oldMonths = CK.parseNum(q.om);
    if (q.ot) state.oldMethod = q.ot;
    if (q.nr) state.newRate = CK.parseNum(q.nr);
    if (q.nm) state.newMonths = CK.parseNum(q.nm);
    if (q.nt) state.newMethod = q.nt;
    if (q.pp) state.prepayRate = CK.parseNum(q.pp);
    if (q.fe) state.fees = CK.parseNum(q.fe);
  }

  function wire() {
    var ids = ["balance", "oldRate", "oldMonths", "newRate", "newMonths", "prepayRate", "fees"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id === "balance" || id === "fees") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }

    var chips = document.querySelectorAll("[data-refi-balance]");
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener("click", function (ev) {
        state.balance = CK.parseNum(ev.currentTarget.getAttribute("data-refi-balance"));
        setValues();
        update();
      });
    }

    var oldSeg = document.querySelectorAll("[data-old-method]");
    for (var k = 0; k < oldSeg.length; k++) {
      oldSeg[k].addEventListener("click", function (ev) {
        state.oldMethod = ev.currentTarget.getAttribute("data-old-method");
        setValues();
        update();
      });
    }
    var newSeg = document.querySelectorAll("[data-new-method]");
    for (var m = 0; m < newSeg.length; m++) {
      newSeg[m].addEventListener("click", function (ev) {
        state.newMethod = ev.currentTarget.getAttribute("data-new-method");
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

  global.CalcKitRefi = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
