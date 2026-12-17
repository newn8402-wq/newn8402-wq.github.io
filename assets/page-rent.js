/* =========================================================
   CalcKit — 월세 세액공제 계산기 페이지 UI
   계산 로직은 assets/calc-rent.js (CalcRent) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcRent;

  var DEFAULTS = {
    salary: 42000000,
    comprehensive: 0,
    monthlyRent: 550000,
    months: 12,
    area: 59,
    baseValue: 300000000,
    householder: true,
    registered: true,
    ownName: true,
    manyChildren: false,
    rural: false
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  var NUM_FIELDS = ["salary", "comprehensive", "monthlyRent", "months", "area", "baseValue"];
  var MONEY_FIELDS = ["salary", "comprehensive", "monthlyRent", "baseValue"];
  var CHECKS = ["householder", "registered", "ownName", "manyChildren", "rural"];

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    for (var i = 0; i < NUM_FIELDS.length; i++) {
      var el = $(NUM_FIELDS[i]);
      if (el) state[NUM_FIELDS[i]] = Math.max(0, CK.parseNum(el.value));
    }
    for (var j = 0; j < CHECKS.length; j++) {
      var c = $(CHECKS[j]);
      if (c) state[CHECKS[j]] = !!c.checked;
    }
  }

  function won(n) { return CK.won(Math.round(n)); }

  function update() {
    readInputs();
    var r = Calc.compute({
      salary: state.salary,
      comprehensive: state.comprehensive,
      monthlyRent: state.monthlyRent,
      months: state.months,
      area: state.area,
      baseValue: state.baseValue,
      manyChildren: state.manyChildren,
      rural: state.rural,
      householder: state.householder,
      registered: state.registered,
      ownName: state.ownName
    });

    var label = CK.t(r.eligible ? "rent.result.label" : "rent.result.labelNone");
    CK.setText("resultLabel", label);
    CK.setText("resultValue", won(r.credit));
    CK.setText("resultSub", CK.t("rent.result.sub")
      .replace("{rate}", CK.pct(r.rate, 0))
      .replace("{base}", won(r.base)));

    CK.setText("rowRentYear", won(r.rentYear));
    CK.setText("rowBase", won(r.base));
    CK.setText("rowRate", CK.pct(r.rate, 0));
    CK.setText("rowCredit", won(r.credit));
    CK.setText("rowStandard", r.eligible ? "−" + won(r.standardLost) : "—");
    CK.setText("rowLocal", won(r.withLocal));
    CK.setText("rowNet", won(r.netBenefit));

    CK.setText("kpiRate", CK.pct(r.rate, 0));
    CK.setText("kpiMonthly", won(r.credit / 12));
    CK.setText("kpiMax", won(r.creditLimitNote));
    CK.setText("kpiRateEff", CK.pct(r.effectiveRateOnRent, 1));

    var maxCredit = Math.floor(Calc.RULES.rentCap * r.rate);
    var pct = maxCredit > 0 ? Math.min(100, (r.credit / maxCredit) * 100) : 0;
    setWidth("barCredit", pct);
    CK.setText("barCreditValue", won(r.credit) + " · " + CK.pct(r.credit / Math.max(1, maxCredit), 1));
    CK.setText("barRoomValue", won(Math.max(0, maxCredit - r.credit)));

    var notice = $("noticeBox");
    if (notice) {
      if (r.eligible) {
        notice.setAttribute("hidden", "");
      } else {
        notice.removeAttribute("hidden");
        var parts = [];
        for (var i = 0; i < r.reasons.length; i++) {
          parts.push(CK.t("rent.reason." + r.reasons[i]));
        }
        notice.textContent = parts.join(" · ");
      }
    }

    paintTable(r);
    CK.miniResult(label, won(r.credit));
    syncUrl();
  }

  function setWidth(id, pct) {
    var el = $(id);
    if (el && el.style) el.style.width = (isFinite(pct) ? pct : 0).toFixed(3) + "%";
  }

  function paintTable(r) {
    var body = $("tableBody");
    if (!body) return;
    var rows = Calc.table({
      salary: state.salary,
      comprehensive: state.comprehensive,
      months: state.months,
      area: state.area,
      baseValue: state.baseValue,
      manyChildren: state.manyChildren,
      rural: state.rural,
      householder: state.householder,
      registered: state.registered,
      ownName: state.ownName
    });
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var cls = row.monthlyRent === state.monthlyRent ? " class=\"is-active\"" : "";
      html += "<tr" + cls + ">" +
        "<td class=\"num\">" + CK.fmt(row.monthlyRent) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.monthlyRent * state.months) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.credit) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.withLocal) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      s: state.salary,
      ci: state.comprehensive,
      r: state.monthlyRent,
      m: state.months,
      a: state.area,
      b: state.baseValue,
      h: state.householder ? 1 : 0,
      rg: state.registered ? 1 : 0,
      o: state.ownName ? 1 : 0,
      mc: state.manyChildren ? 1 : 0,
      ru: state.rural ? 1 : 0
    });
  }

  function setValues() {
    for (var i = 0; i < MONEY_FIELDS.length; i++) {
      var el = $(MONEY_FIELDS[i]);
      if (el) el.value = CK.fmt(state[MONEY_FIELDS[i]]);
    }
    var m = $("months");
    if (m) m.value = String(state.months);
    var a = $("area");
    if (a) a.value = String(state.area);
    for (var j = 0; j < CHECKS.length; j++) {
      var c = $(CHECKS[j]);
      if (c) c.checked = !!state[CHECKS[j]];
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
    if (q.ci) state.comprehensive = CK.parseNum(q.ci);
    if (q.r) state.monthlyRent = CK.parseNum(q.r);
    if (q.m) state.months = CK.parseNum(q.m);
    if (q.a) state.area = CK.parseNum(q.a);
    if (q.b) state.baseValue = CK.parseNum(q.b);
    if (q.h === "0") state.householder = false;
    if (q.rg === "0") state.registered = false;
    if (q.o === "0") state.ownName = false;
    if (q.mc === "1") state.manyChildren = true;
    if (q.ru === "1") state.rural = true;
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
    for (var j = 0; j < CHECKS.length; j++) {
      (function (id) {
        var el = $(id);
        if (el) el.addEventListener("change", update);
      })(CHECKS[j]);
    }

    var chips = document.querySelectorAll("[data-rent-salary]");
    for (var k = 0; k < chips.length; k++) {
      chips[k].addEventListener("click", function (ev) {
        state.salary = CK.parseNum(ev.currentTarget.getAttribute("data-rent-salary"));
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

  global.CalcKitRent = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
