/* =========================================================
   CalcKit — 주휴수당 계산기 페이지 UI
   계산 로직은 assets/calc-weekly.js (CalcWeekly) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcWeekly;

  var DEFAULTS = {
    hourlyWage: 10320,
    weeklyHours: 20,
    workDays: 3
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
    state.hourlyWage = Math.max(0, CK.parseNum($("hourlyWage").value));
    state.weeklyHours = Math.max(0, CK.parseNum($("weeklyHours").value));
    state.workDays = Math.max(0, Math.round(CK.parseNum($("workDays").value)));
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    CK.setText("resultValue", won(r.holidayPay));
    CK.setText("resultSub", CK.t("wk.result.sub")
      .replace("{effective}", won(r.effectiveHourly))
      .replace("{monthly}", won(r.monthlyPay)));

    CK.setText("rowWage", won(r.hourlyWage));
    CK.setText("rowWeeklyHours", withUnit(CK.fmt(r.weeklyHours), "unit.hours"));
    CK.setText("rowWorkPay", won(r.workPay));
    CK.setText("rowHolidayHours", withUnit(CK.fmtDec(r.holidayHours, 1), "unit.hours"));
    CK.setText("rowHolidayPay", won(r.holidayPay));
    CK.setText("rowWeeklyTotal", won(r.weeklyTotal));
    CK.setText("rowEffective", won(r.effectiveHourly));
    CK.setText("rowMonthlyHours", withUnit(CK.fmt(r.monthlyHours), "unit.hours"));
    CK.setText("rowMonthlyPay", won(r.monthlyPay));
    CK.setText("rowHolidayMonthly", won(r.holidayMonthly));

    CK.setText("kpiHoliday", won(r.holidayPay));
    CK.setText("kpiEffective", won(r.effectiveHourly));
    CK.setText("kpiMonthly", won(r.monthlyPay));
    CK.setText("kpiMinimum", CK.t(r.belowMinimum ? "wk.kpi.minimumBelow" : "wk.kpi.minimumOk"));

    var notice = $("noticeBox");
    if (notice) {
      if (r.belowMinimum) {
        notice.removeAttribute("hidden");
        notice.textContent = CK.t("wk.notice.minimum")
          .replace("{min}", CK.fmt(r.minWage))
          .replace("{gap}", CK.fmt(r.monthlyShortfall));
      } else if (!r.eligible) {
        notice.removeAttribute("hidden");
        notice.textContent = CK.t("wk.notice.hours");
      } else {
        notice.setAttribute("hidden", "");
      }
    }

    paintTable(r);
    CK.miniResult(CK.t("wk.result.label"), won(r.holidayPay));
    syncUrl();
  }

  function paintTable(r) {
    var body = $("tableBody");
    if (!body) return;
    var rows = Calc.table(r.hourlyWage);
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var active = Math.round(row.weeklyHours) === Math.round(r.weeklyHours) ? " class=\"is-active\"" : "";
      html += "<tr" + active + ">" +
        "<td class=\"num\">" + withUnit(CK.fmt(row.weeklyHours), "unit.hours") + "</td>" +
        "<td class=\"num\">" + withUnit(CK.fmtDec(row.holidayHours, 1), "unit.hours") + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.holidayPay) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.monthlyPay) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      w: state.hourlyWage,
      h: state.weeklyHours,
      d: state.workDays
    });
  }

  function setValues() {
    var el = $("hourlyWage");
    if (el) el.value = CK.fmt(state.hourlyWage);
    var h = $("weeklyHours");
    if (h) h.value = String(state.weeklyHours);
    var d = $("workDays");
    if (d) d.value = String(state.workDays);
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
    if (q.w) state.hourlyWage = Math.max(0, CK.parseNum(q.w));
    if (q.h) state.weeklyHours = Math.max(0, CK.parseNum(q.h));
    if (q.d) state.workDays = Math.max(0, Math.round(CK.parseNum(q.d)));
  }

  function wire() {
    var ids = ["hourlyWage", "weeklyHours", "workDays"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id === "hourlyWage") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }

    var presets = document.querySelectorAll("[data-wk-preset]");
    for (var j = 0; j < presets.length; j++) {
      presets[j].addEventListener("click", function (ev) {
        state.hourlyWage = CK.parseNum(ev.currentTarget.getAttribute("data-wk-preset"));
        setValues();
        update();
      });
    }

    var hourChips = document.querySelectorAll("[data-wk-hours]");
    for (var k = 0; k < hourChips.length; k++) {
      hourChips[k].addEventListener("click", function (ev) {
        state.weeklyHours = CK.parseNum(ev.currentTarget.getAttribute("data-wk-hours"));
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

  global.CalcKitWeekly = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
