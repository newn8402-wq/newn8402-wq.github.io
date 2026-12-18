/* =========================================================
   CalcKit — 4대보험료 모의 계산기 페이지 UI
   계산 로직은 assets/calc-insure.js (CalcInsurance) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcInsurance;

  var DEFAULTS = {
    gross: 4000000,
    nonTaxable: 0,
    size: "under150",
    injuryRate: 0.7
  };

  var SIZES = ["under150", "over150", "mid", "over1000"];

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }
  function won(n) { return CK.won(Math.round(n)); }

  function readInputs() {
    var g = $("gross");
    if (g) state.gross = Math.max(0, CK.parseNum(g.value));
    var nt = $("nonTaxable");
    if (nt) state.nonTaxable = Math.max(0, CK.parseNum(nt.value));
    var ir = $("injuryRate");
    if (ir) state.injuryRate = Math.max(0, CK.parseNum(ir.value));
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);
    var p = Calc.preview(state);

    CK.setText("resultLabel", CK.t("ins.result.label"));
    CK.setText("resultValue", won(r.employee));
    CK.setText("resultSub", CK.t("ins.result.sub")
      .replace("{rate}", CK.pct(r.employeeRate, 1))
      .replace("{employer}", won(r.employer))
      .replace("{total}", won(r.total)));

    CK.setText("rowGross", won(r.gross));
    CK.setText("rowTaxable", won(r.taxable));
    CK.setText("rowPension", won(r.lines.pension));
    CK.setText("rowHealth", won(r.lines.health));
    CK.setText("rowCare", won(r.lines.care));
    CK.setText("rowEmployment", won(r.lines.employment));
    CK.setText("rowEmployeeTotal", won(r.employee));
    CK.setText("rowPensionEmp", won(r.lines.pensionEmployer));
    CK.setText("rowHealthEmp", won(r.lines.healthEmployer));
    CK.setText("rowCareEmp", won(r.lines.careEmployer));
    CK.setText("rowEmploymentEmp", won(r.lines.employmentEmployer));
    CK.setText("rowInjury", won(r.lines.injury));
    CK.setText("rowEmployerTotal", won(r.employer));
    CK.setText("rowTotal", won(r.total));
    CK.setText("rowTakeHome", won(r.takeHome));
    CK.setText("rowPreview", p.employee > r.employee ? "+" + won(p.employee - r.employee) : "—");

    CK.setText("kpiEmployee", won(r.employee));
    CK.setText("kpiEmployer", won(r.employer));
    CK.setText("kpiTotal", won(r.total));
    CK.setText("kpiTakeHome", won(r.takeHome));

    var notice = $("noticeBox");
    if (notice) {
      var msgs = [];
      if (r.lines.pensionCapped) msgs.push(CK.t("ins.notice.pensionCap"));
      if (r.lines.pensionFloored) msgs.push(CK.t("ins.notice.pensionFloor"));
      if (r.lines.healthCapped) msgs.push(CK.t("ins.notice.healthCap"));
      if (msgs.length) {
        notice.removeAttribute("hidden");
        notice.textContent = msgs.join(" · ");
      } else {
        notice.setAttribute("hidden", "");
      }
    }

    paintTable();
    CK.miniResult(CK.t("ins.result.label"), won(r.employee));
    syncUrl();
  }

  function paintTable() {
    var body = $("ladderBody");
    if (!body) return;
    var list = [2000000, 3000000, 4000000, 5000000, 7000000, 10000000];
    if (list.indexOf(state.gross) === -1 && state.gross > 0) list.push(state.gross);
    list.sort(function (a, b) { return a - b; });
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      var c = Calc.compute({ gross: g, nonTaxable: 0, size: state.size, injuryRate: state.injuryRate });
      var cls = g === state.gross ? " class=\"is-active\"" : "";
      html += "<tr" + cls + ">" +
        "<td class=\"num\">" + CK.fmt(g) + "</td>" +
        "<td class=\"num\">" + CK.fmt(c.lines.pension) + "</td>" +
        "<td class=\"num\">" + CK.fmt(c.lines.health + c.lines.care) + "</td>" +
        "<td class=\"num\">" + CK.fmt(c.lines.employment) + "</td>" +
        "<td class=\"num\">" + CK.fmt(c.employee) + "</td>" +
        "<td class=\"num\">" + CK.fmt(c.employer) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      g: state.gross,
      n: state.nonTaxable,
      s: state.size,
      i: state.injuryRate
    });
  }

  function setValues() {
    var g = $("gross");
    if (g) g.value = CK.fmt(state.gross);
    var nt = $("nonTaxable");
    if (nt) nt.value = CK.fmt(state.nonTaxable);
    var ir = $("injuryRate");
    if (ir) ir.value = String(state.injuryRate);
    var sizes = document.querySelectorAll("[data-size]");
    for (var i = 0; i < sizes.length; i++) {
      sizes[i].setAttribute("aria-pressed", sizes[i].getAttribute("data-size") === state.size ? "true" : "false");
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
    if (q.g) state.gross = CK.parseNum(q.g);
    if (q.n) state.nonTaxable = CK.parseNum(q.n);
    if (q.s && SIZES.indexOf(q.s) !== -1) state.size = q.s;
    if (q.i) state.injuryRate = CK.parseNum(q.i);
  }

  function wire() {
    var ids = ["gross", "nonTaxable", "injuryRate"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id !== "injuryRate") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }
    var sizes = document.querySelectorAll("[data-size]");
    for (var j = 0; j < sizes.length; j++) {
      sizes[j].addEventListener("click", function (ev) {
        state.size = ev.currentTarget.getAttribute("data-size");
        setValues();
        update();
      });
    }
    var chips = document.querySelectorAll("[data-gross]");
    for (var k = 0; k < chips.length; k++) {
      chips[k].addEventListener("click", function (ev) {
        state.gross = CK.parseNum(ev.currentTarget.getAttribute("data-gross"));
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

  global.CalcKitInsure = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
