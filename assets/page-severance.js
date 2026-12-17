/* =========================================================
   CalcKit — 퇴직금 계산기 페이지 UI
   계산 로직은 assets/calc-severance.js (CalcSeverance) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcSeverance;

  var DEFAULTS = {
    hireDate: "2023-01-02",
    leaveDate: "2026-12-31",
    monthlyWage: 3500000,
    annualBonus: 4200000,
    annualLeavePay: 0,
    weeklyHours: 40
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    var h = $("hireDate");
    if (h && h.value) state.hireDate = h.value;
    var l = $("leaveDate");
    if (l && l.value) state.leaveDate = l.value;
    state.monthlyWage = Math.max(0, CK.parseNum($("monthlyWage").value));
    state.annualBonus = Math.max(0, CK.parseNum($("annualBonus").value));
    state.annualLeavePay = Math.max(0, CK.parseNum($("annualLeavePay").value));
    state.weeklyHours = Math.max(0, CK.parseNum($("weeklyHours").value));
  }

  function won(n) { return CK.won(Math.round(n)); }

  function neg(n) {
    var v = Math.round(n);
    return v > 0 ? "−" + CK.won(v) : CK.won(0);
  }

  function withUnit(value, key) {
    var label = CK.t(key);
    return CK.getLang() === "en" ? value + " " + label : value + label;
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    var label = CK.t(r.eligible ? "sev.result.label" : "sev.result.labelNone");
    CK.setText("resultValue", won(r.netSeverance));
    CK.setText("resultLabel", label);
    CK.setText("resultSub", CK.t("sev.result.sub")
      .replace("{sev}", won(r.severance))
      .replace("{rate}", CK.pct(r.effectiveRate, 1)));

    CK.setText("rowServiceDays", withUnit(CK.fmt(r.serviceDays), "unit.days"));
    CK.setText("rowPeriod", r.periodStart ? r.periodStart + " ~ " + r.periodEnd + " · " + withUnit(CK.fmt(r.periodDays), "unit.days") : "—");
    CK.setText("rowWage3", won(r.wage3));
    CK.setText("rowBonusAdd", r.bonusAdd > 0 ? "+" + won(r.bonusAdd) : won(0));
    CK.setText("rowLeaveAdd", r.leaveAdd > 0 ? "+" + won(r.leaveAdd) : won(0));
    CK.setText("rowDailyAvg", CK.won(Math.floor(r.dailyAvg)));
    CK.setText("rowSeverance", won(r.severance));
    CK.setText("rowYearDeduction", neg(r.serviceYearDeduction));
    CK.setText("rowConverted", won(r.convertedWage));
    CK.setText("rowConvDeduction", neg(r.convertedDeduction));
    CK.setText("rowTaxBase", won(r.taxBase));
    CK.setText("rowTax", neg(r.severanceTax));
    CK.setText("rowLocalTax", neg(r.localTax));
    CK.setText("rowNet", won(r.netSeverance));

    CK.setText("kpiYears", withUnit(CK.fmtDec(r.serviceYearsRaw, 1), "unit.years"));
    CK.setText("kpiDaily", CK.won(Math.floor(r.dailyAvg)));
    CK.setText("kpiTaxRate", CK.pct(r.effectiveRate, 1));
    CK.setText("kpiMonthly", won(r.monthlyAvg));

    /* 세후 / 세금 막대 */
    var denom = Math.max(r.severance, 1);
    var netPct = Math.min(100, (r.netSeverance / denom) * 100);
    var taxPct = Math.min(100 - netPct, (r.totalTax / denom) * 100);
    setWidth("barNet", netPct);
    setWidth("barTax", taxPct);
    CK.setText("barNetValue", won(r.netSeverance) + " · " + CK.pct(netPct / 100, 1));
    CK.setText("barTaxValue", won(r.totalTax) + " · " + CK.pct(taxPct / 100, 1));

    /* 지급 대상 안내 */
    var notice = $("noticeBox");
    if (notice) {
      if (r.eligible) {
        notice.setAttribute("hidden", "");
      } else {
        notice.removeAttribute("hidden");
        notice.textContent = !r.eligibleHours
          ? CK.t("sev.notice.hours")
          : CK.t("sev.notice.ineligible");
      }
    }

    paintPreview(r);
    CK.miniResult(label, won(r.netSeverance));
    syncUrl();
  }

  function setWidth(id, pct) {
    var el = $(id);
    if (el && el.style) el.style.width = (isFinite(pct) ? pct : 0).toFixed(3) + "%";
  }

  function paintPreview(r) {
    var body = $("previewBody");
    if (!body) return;
    var rows = Calc.preview(r.monthlyWage, { annualBonus: r.annualBonus });
    var current = Math.max(1, Math.floor(r.serviceYearsRaw));
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var active = row.years === current ? " class=\"is-active\"" : "";
      html += "<tr" + active + ">" +
        "<td class=\"num\">" + (CK.getLang() === "en" ? CK.fmt(row.years) + "y" : CK.fmt(row.years) + "년") + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.severance) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.tax) + "</td>" +
        "<td class=\"num\">" + CK.fmt(row.net) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      h: state.hireDate,
      l: state.leaveDate,
      w: state.monthlyWage,
      b: state.annualBonus,
      lp: state.annualLeavePay,
      wh: state.weeklyHours
    });
  }

  function setValues() {
    var h = $("hireDate");
    if (h) h.value = state.hireDate;
    var l = $("leaveDate");
    if (l) l.value = state.leaveDate;
    var w = $("monthlyWage");
    if (w) w.value = CK.fmt(state.monthlyWage);
    var b = $("annualBonus");
    if (b) b.value = CK.fmt(state.annualBonus);
    var lp = $("annualLeavePay");
    if (lp) lp.value = CK.fmt(state.annualLeavePay);
    var wh = $("weeklyHours");
    if (wh) wh.value = String(state.weeklyHours);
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
    if (q.h) state.hireDate = q.h;
    if (q.l) state.leaveDate = q.l;
    if (q.w) state.monthlyWage = Math.max(0, CK.parseNum(q.w));
    if (q.b) state.annualBonus = Math.max(0, CK.parseNum(q.b));
    if (q.lp) state.annualLeavePay = Math.max(0, CK.parseNum(q.lp));
    if (q.wh) state.weeklyHours = Math.max(0, CK.parseNum(q.wh));
  }

  function wire() {
    var ids = ["hireDate", "leaveDate", "monthlyWage", "annualBonus", "annualLeavePay", "weeklyHours"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id === "monthlyWage" || id === "annualBonus" || id === "annualLeavePay") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }

    var chips = document.querySelectorAll("[data-sev-preset]");
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener("click", function (ev) {
        var v = ev.currentTarget.getAttribute("data-sev-preset");
        state.monthlyWage = CK.parseNum(v);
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

  global.CalcKitSeverance = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
