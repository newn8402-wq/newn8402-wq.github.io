/* =========================================================
   CalcKit — 전월세 전환율 · 전세대출 이자 비교 계산기 페이지 UI
   계산 로직은 assets/calc-rentconv.js (CalcRentConv) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcRentConv;

  var DEFAULTS = {
    jeonse: 300000000,
    deposit: 100000000,
    monthly: 800000,
    baseRate: 3.25,
    loanRatio: 80,
    loanRate: 3.5
  };

  var NUM_FIELDS = ["jeonse", "deposit", "monthly", "baseRate", "loanRatio", "loanRate"];

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }
  function won(n) { return CK.won(Math.round(n)); }

  function readInputs() {
    for (var i = 0; i < NUM_FIELDS.length; i++) {
      var el = $(NUM_FIELDS[i]);
      if (el) state[NUM_FIELDS[i]] = Math.max(0, CK.parseNum(el.value));
    }
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    var noConvert = r.converted <= 0;
    var over = !noConvert && r.overCap;
    var label = CK.t(noConvert ? "rconv.result.labelNone" : (over ? "rconv.result.labelOver" : "rconv.result.labelOk"));
    CK.setText("resultLabel", label);
    CK.setText("resultValue", CK.pct(r.rate, 2));
    CK.setText("resultSub", CK.t("rconv.result.sub")
      .replace("{cap}", CK.pct(r.cap, 2))
      .replace("{capMonthly}", won(r.capMonthly)));

    CK.setText("rowConverted", won(r.converted));
    CK.setText("rowMonthly", won(r.monthly));
    CK.setText("rowRate", CK.pct(r.rate, 2));
    CK.setText("rowCap", CK.pct(r.cap, 2));
    CK.setText("rowCapMonthly", won(r.capMonthly));
    CK.setText("rowExcess", over ? "+" + won(r.excess) : "—");
    CK.setText("rowEffective", won(r.effectiveDeposit));
    CK.setText("rowLoanAmount", won(r.loanAmount));
    CK.setText("rowLoanInterest", won(r.loanInterest));
    CK.setText("rowMonthDiff", won(Math.abs(r.monthlyCostDiff)));
    CK.setText("rowCheaper", CK.t("rconv.cheaper." + r.cheaper));

    CK.setText("kpiCap", CK.pct(r.cap, 2));
    CK.setText("kpiCapMonthly", won(r.capMonthly));
    CK.setText("kpiPer10m", won(r.per10m));
    CK.setText("kpiLoanInterest", won(r.loanInterest));

    var notice = $("noticeBox");
    if (notice) {
      var msgs = [];
      if (r.converted <= 0) msgs.push(CK.t("rconv.notice.noConvert"));
      if (r.overCap && !noConvert) msgs.push(CK.t("rconv.notice.over")
        .replace("{excess}", won(r.excess))
        .replace("{year}", won(r.excessYear)));
      if (r.cheaper === "jeonse") msgs.push(CK.t("rconv.notice.jeonse").replace("{year}", won(r.yearDiff)));
      if (r.cheaper === "monthly") msgs.push(CK.t("rconv.notice.monthly").replace("{year}", won(r.yearDiff)));
      if (msgs.length) {
        notice.removeAttribute("hidden");
        notice.textContent = msgs.join(" · ");
      } else {
        notice.setAttribute("hidden", "");
      }
    }

    paintTable(r);
    paintHistory();
    CK.miniResult(label, CK.pct(r.rate, 2));
    syncUrl();
  }

  function paintTable(r) {
    var body = $("tableBody");
    if (!body) return;
    var rows = Calc.table(state);
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var amount = rows[i].converted;
      var cls = amount === r.converted ? " class=\"is-active\"" : "";
      html += "<tr" + cls + ">" +
        "<td class=\"num\">" + CK.fmt(amount) + "</td>" +
        "<td class=\"num\">" + CK.fmt(Math.round(rows[i].monthly)) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function paintHistory() {
    var body = $("historyBody");
    if (!body) return;
    var list = Calc.HISTORY;
    var html = "";
    for (var i = 0; i < list.length; i++) {
      html += "<tr>" +
        "<td class=\"num\">" + list[i].date + "</td>" +
        "<td class=\"num\">" + list[i].base.toFixed(2) + "%</td>" +
        "<td class=\"num\">" + (list[i].cap * 100).toFixed(2) + "%</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      j: state.jeonse,
      d: state.deposit,
      m: state.monthly,
      b: state.baseRate,
      p: state.loanRatio,
      i: state.loanRate
    });
  }

  function setValues() {
    var j = $("jeonse");
    if (j) j.value = CK.fmt(state.jeonse);
    var d = $("deposit");
    if (d) d.value = CK.fmt(state.deposit);
    var m = $("monthly");
    if (m) m.value = CK.fmt(state.monthly);
    var b = $("baseRate");
    if (b) b.value = String(state.baseRate);
    var p = $("loanRatio");
    if (p) p.value = String(state.loanRatio);
    var i = $("loanRate");
    if (i) i.value = String(state.loanRate);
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
    if (q.j) state.jeonse = CK.parseNum(q.j);
    if (q.d) state.deposit = CK.parseNum(q.d);
    if (q.m) state.monthly = CK.parseNum(q.m);
    if (q.b) state.baseRate = CK.parseNum(q.b);
    if (q.p) state.loanRatio = CK.parseNum(q.p);
    if (q.i) state.loanRate = CK.parseNum(q.i);
  }

  function wire() {
    var moneyIds = ["jeonse", "deposit", "monthly"];
    for (var i = 0; i < moneyIds.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(moneyIds[i]);
    }
    var rateIds = ["baseRate", "loanRatio", "loanRate"];
    for (var j = 0; j < rateIds.length; j++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(rateIds[j]);
    }
    var chips = document.querySelectorAll("[data-jeonse]");
    for (var k = 0; k < chips.length; k++) {
      chips[k].addEventListener("click", function (ev) {
        state.jeonse = CK.parseNum(ev.currentTarget.getAttribute("data-jeonse"));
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

  global.CalcKitRentConv = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
