/* =========================================================
   CalcKit — 근로장려금·자녀장려금 계산기 페이지 UI
   계산 로직은 assets/calc-eitc.js (CalcEitc) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcEitc;

  var DEFAULTS = {
    household: "one",
    income: 15000000,
    children: 2,
    assets: 0,
    childTaxCredit: 0,
    late: false
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    var inc = $("income");
    if (inc) state.income = Math.max(0, CK.parseNum(inc.value));
    var ch = $("children");
    if (ch) state.children = Math.max(0, CK.parseNum(ch.value));
    var as = $("assets");
    if (as) state.assets = Math.max(0, CK.parseNum(as.value));
    var dc = $("childTaxCredit");
    if (dc) state.childTaxCredit = Math.max(0, CK.parseNum(dc.value));
    var late = $("late");
    if (late) state.late = !!late.checked;
  }

  function won(n) { return CK.won(Math.round(n)); }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    CK.setText("resultLabel", CK.t("eitc.result.label"));
    CK.setText("resultValue", won(r.total));
    CK.setText("resultSub", CK.t("eitc.result.sub")
      .replace("{eitc}", won(r.eitc))
      .replace("{ctc}", won(r.ctc)));

    CK.setText("rowHouse", CK.t("eitc.house." + r.household));
    CK.setText("rowStage", CK.t("eitc.stage." + r.stage));
    CK.setText("rowEitcRaw", won(r.rawAmount));
    CK.setText("rowFactor", CK.pct(r.factor, 0));
    CK.setText("rowEitc", won(r.eitc));
    CK.setText("rowPerChild", r.childEligible ? won(r.perChild) : "—");
    CK.setText("rowCtcGross", r.childEligible ? won(r.childBeforeDeduct) : "—");
    CK.setText("rowDeduct", r.childEligible && state.childTaxCredit > 0 ? "−" + won(Math.min(state.childTaxCredit, r.childBeforeDeduct)) : "—");
    CK.setText("rowCtc", won(r.ctc));
    CK.setText("rowTotal", won(r.total));

    CK.setText("kpiMax", won(r.maxPossible));
    CK.setText("kpiRoom", won(Math.max(0, r.cap - r.income)));
    CK.setText("kpiMonthly", won(r.total / 12));
    CK.setText("kpiRatio", CK.pct(r.maxPossible > 0 ? r.eitc / r.maxPossible : 0, 0));

    var pct = r.cap > 0 ? Math.min(100, (r.income / r.cap) * 100) : 0;
    var fill = $("gaugeFill");
    if (fill) fill.style.width = pct.toFixed(2) + "%";
    CK.setText("gaugeLabel", CK.t("eitc.gauge.label")
      .replace("{income}", CK.fmt(r.income))
      .replace("{cap}", CK.fmt(r.cap)));

    var status = $("statusBox");
    if (status) {
      if (!r.incomeOK) {
        status.removeAttribute("hidden");
        status.textContent = CK.t("eitc.status.income").replace("{cap}", CK.fmt(r.cap));
      } else if (!r.assetOK) {
        status.removeAttribute("hidden");
        status.textContent = CK.t("eitc.status.assets");
      } else {
        status.setAttribute("hidden", "");
      }
    }

    var notice = $("noticeBox");
    if (notice) {
      var msg = [];
      if (r.assetHalf) msg.push(CK.t("eitc.notice.assets"));
      if (r.late) msg.push(CK.t("eitc.notice.late"));
      if (msg.length) {
        notice.removeAttribute("hidden");
        notice.textContent = msg.join(" · ");
      } else {
        notice.setAttribute("hidden", "");
      }
    }

    paintTable(r);
    CK.miniResult(CK.t("eitc.result.label"), won(r.total));
    syncUrl();
  }

  function paintTable(r) {
    var body = $("tableBody");
    if (!body) return;
    var incomes = [4000000, 7000000, 9000000, 12000000, 15000000, 18000000, 22000000, 26000000, 30000000, 35000000, 40000000];
    if (incomes.indexOf(state.income) === -1 && state.income > 0) incomes.push(state.income);
    incomes.sort(function (a, b) { return a - b; });
    var html = "";
    for (var i = 0; i < incomes.length; i++) {
      var x = incomes[i];
      var single = Calc.compute({ household: "single", income: x, children: 0, assets: 0 }).eitc;
      var one = Calc.compute({ household: "one", income: x, children: 0, assets: 0 }).eitc;
      var dual = Calc.compute({ household: "dual", income: x, children: 0, assets: 0 }).eitc;
      var cls = x === state.income ? " class=\"is-active\"" : "";
      html += "<tr" + cls + ">" +
        "<td class=\"num\">" + CK.fmt(x) + "</td>" +
        "<td class=\"num\">" + CK.fmt(single) + "</td>" +
        "<td class=\"num\">" + CK.fmt(one) + "</td>" +
        "<td class=\"num\">" + CK.fmt(dual) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      h: state.household,
      i: state.income,
      c: state.children,
      a: state.assets,
      d: state.childTaxCredit,
      l: state.late ? 1 : 0
    });
  }

  function setValues() {
    var inc = $("income");
    if (inc) inc.value = CK.fmt(state.income);
    var ch = $("children");
    if (ch) ch.value = String(state.children);
    var as = $("assets");
    if (as) as.value = CK.fmt(state.assets);
    var dc = $("childTaxCredit");
    if (dc) dc.value = CK.fmt(state.childTaxCredit);
    var late = $("late");
    if (late) late.checked = state.late;
    var seg = document.querySelectorAll("[data-house]");
    for (var i = 0; i < seg.length; i++) {
      seg[i].setAttribute("aria-pressed", seg[i].getAttribute("data-house") === state.household ? "true" : "false");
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
    if (q.h === "single" || q.h === "one" || q.h === "dual") state.household = q.h;
    if (q.i) state.income = CK.parseNum(q.i);
    if (q.c) state.children = CK.parseNum(q.c);
    if (q.a) state.assets = CK.parseNum(q.a);
    if (q.d) state.childTaxCredit = CK.parseNum(q.d);
    if (q.l === "1") state.late = true;
  }

  function wire() {
    var ids = ["income", "children", "assets", "childTaxCredit"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }
    var late = $("late");
    if (late) late.addEventListener("change", update);

    var seg = document.querySelectorAll("[data-house]");
    for (var j = 0; j < seg.length; j++) {
      seg[j].addEventListener("click", function (ev) {
        state.household = ev.currentTarget.getAttribute("data-house");
        setValues();
        update();
      });
    }

    var chips = document.querySelectorAll("[data-eitc-income]");
    for (var k = 0; k < chips.length; k++) {
      chips[k].addEventListener("click", function (ev) {
        state.income = CK.parseNum(ev.currentTarget.getAttribute("data-eitc-income"));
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

  global.CalcKitEitc = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
