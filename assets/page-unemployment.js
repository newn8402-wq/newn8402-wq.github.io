/* =========================================================
   CalcKit — 2026 실업급여(구직급여) 계산기 페이지 UI
   계산 로직은 assets/calc-unemployment.js (CalcUnemployment) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcUnemployment;

  var DEFAULTS = {
    monthlyWage: 3000000,
    age: 34,
    insuredYears: 4,
    dailyHours: 8,
    disabled: false
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }

  function won(n) { return CK.won(Math.round(n)); }

  function withUnit(value, key) {
    var label = CK.t(key);
    return CK.getLang() === "en" ? value + " " + label : value + label;
  }

  function readInputs() {
    state.monthlyWage = Math.max(0, CK.parseNum($("monthlyWage").value));
    state.age = Math.max(0, CK.parseNum($("age").value));
    state.insuredYears = Math.max(0, CK.parseNum($("insuredYears").value));
    state.dailyHours = Math.min(8, Math.max(1, Math.round(CK.parseNum($("dailyHours").value)) || 8));
    var cb = $("disabled");
    state.disabled = !!(cb && cb.checked);
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    CK.setText("resultValue", won(r.dailyBenefit));
    CK.setText("resultSub", CK.t("une.result.sub")
      .replace("{total}", won(r.total))
      .replace("{days}", CK.fmt(r.days))
      .replace("{months}", CK.fmtDec(r.months, 1)));

    CK.setText("rowDailyAvg", won(r.dailyAvg));
    CK.setText("rowBase", won(r.baseWage));
    CK.setText("rowRaw", won(r.raw) + " (60%)");
    CK.setText("rowLower", won(r.lower));
    CK.setText("rowUpper", won(r.upper));
    CK.setText("rowApplied", CK.t("une.applied." + r.applied));
    CK.setText("rowDays", withUnit(CK.fmt(r.days), "unit.days"));
    CK.setText("rowDailyBenefit", won(r.dailyBenefit));
    CK.setText("rowTotal", won(r.total));

    CK.setText("kpiTotal", won(r.total));
    CK.setText("kpiDaily", won(r.dailyBenefit));
    CK.setText("kpiDays", withUnit(CK.fmt(r.days), "unit.days"));
    CK.setText("kpiRatio", CK.pct(r.payRatio, 1));

    paintTable(r);
    CK.miniResult(CK.t("une.result.label"), won(r.total));
    syncUrl();
  }

  function paintTable(r) {
    var body = $("dayBody");
    if (!body) return;
    var rows = Calc.dayTable();
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var active = i === r.bucketIndex ? " class=\"is-active\"" : "";
      html += "<tr" + active + ">" +
        "<td>" + CK.t(row.key) + "</td>" +
        "<td class=\"num\">" + withUnit(CK.fmt(row.under50), "unit.days") + "</td>" +
        "<td class=\"num\">" + withUnit(CK.fmt(row.over50), "unit.days") + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      w: state.monthlyWage,
      a: state.age,
      y: state.insuredYears,
      h: state.dailyHours,
      d: state.disabled ? 1 : 0
    });
  }

  function setValues() {
    var el = $("monthlyWage");
    if (el) el.value = CK.fmt(state.monthlyWage);
    var age = $("age");
    if (age) age.value = String(state.age);
    var years = $("insuredYears");
    if (years) years.value = CK.fmtDec(state.insuredYears, 1).replace(/\.0$/, "");
    var hours = $("dailyHours");
    if (hours) hours.value = String(state.dailyHours);
    var cb = $("disabled");
    if (cb) {
      if (state.disabled) cb.setAttribute("checked", "");
      else cb.removeAttribute("checked");
      cb.checked = !!state.disabled;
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
    if (q.w) state.monthlyWage = Math.max(0, CK.parseNum(q.w));
    if (q.a) state.age = Math.max(0, CK.parseNum(q.a));
    if (q.y) state.insuredYears = Math.max(0, CK.parseNum(q.y));
    if (q.h) state.dailyHours = Math.min(8, Math.max(1, Math.round(CK.parseNum(q.h))));
    if (q.d) state.disabled = String(q.d) === "1";
  }

  function wire() {
    var ids = ["monthlyWage", "age", "insuredYears", "dailyHours"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id === "monthlyWage") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }
    var cb = $("disabled");
    if (cb) cb.addEventListener("change", update);

    var chips = document.querySelectorAll("[data-une-preset]");
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener("click", function (ev) {
        state.monthlyWage = CK.parseNum(ev.currentTarget.getAttribute("data-une-preset"));
        setValues();
        update();
      });
    }

    var yearChips = document.querySelectorAll("[data-une-years]");
    for (var k = 0; k < yearChips.length; k++) {
      yearChips[k].addEventListener("click", function (ev) {
        state.insuredYears = CK.parseNum(ev.currentTarget.getAttribute("data-une-years"));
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

  global.CalcKitUnemployment = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
