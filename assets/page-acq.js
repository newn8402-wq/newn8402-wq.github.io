/* =========================================================
   CalcKit — 부동산 취득세 계산기 페이지 UI
   계산 로직은 assets/calc-acq.js (CalcAcquisition) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcAcquisition;

  var DEFAULTS = {
    price: 500000000,
    homes: 1,
    adjust: false,
    over85: false,
    first: false,
    small: false
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  var CHECKS = ["adjust", "over85", "first", "small"];

  function $(id) { return document.getElementById(id); }
  function won(n) { return CK.won(Math.round(n)); }

  function readInputs() {
    var p = $("price");
    if (p) state.price = Math.max(0, CK.parseNum(p.value));
    for (var i = 0; i < CHECKS.length; i++) {
      var c = $(CHECKS[i]);
      if (c) state[CHECKS[i]] = !!c.checked;
    }
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);
    var applied = r.relief.applied;
    var total = applied ? r.relief.totalAfter : r.total;
    var label = CK.t(applied ? "acq.result.labelRelief" : (r.heavy > 0 ? "acq.result.labelHeavy" : "acq.result.label"));

    CK.setText("resultLabel", label);
    CK.setText("resultValue", won(total));
    CK.setText("resultSub", CK.t("acq.result.sub")
      .replace("{price}", won(r.price))
      .replace("{rate}", CK.pct(r.rate, 2)));

    CK.setText("rowPrice", won(r.price));
    CK.setText("rowRate", CK.pct(r.rate, 2));
    CK.setText("rowAcq", won(r.acquisition));
    CK.setText("rowEdu", won(r.edu));
    CK.setText("rowRural", r.over85 ? won(r.rural) : "—");
    CK.setText("rowBefore", won(r.total));
    CK.setText("rowRelief", applied ? "−" + won(r.saved) : "—");
    CK.setText("rowTotal", won(total));
    CK.setText("rowEffective", CK.pct(applied ? r.effectiveRateAfter : r.effectiveRate, 2));

    CK.setText("kpiRate", CK.pct(r.rate, 2));
    CK.setText("kpiEdu", won(r.edu));
    CK.setText("kpiRural", won(r.rural));
    CK.setText("kpiEffective", CK.pct(applied ? r.effectiveRateAfter : r.effectiveRate, 2));

    var notice = $("noticeBox");
    if (notice) {
      var msgs = [];
      if (r.heavy > 0) msgs.push(CK.t("acq.notice.heavy").replace("{rate}", CK.pct(r.heavy, 0)));
      if (applied && r.relief.full) msgs.push(CK.t("acq.notice.reliefFull"));
      if (applied && !r.relief.full) msgs.push(CK.t("acq.notice.reliefLimit").replace("{limit}", won(r.relief.limit)));
      if (applied && r.relief.ruralRelief > 0) msgs.push(CK.t("acq.notice.ruralRelief").replace("{amount}", won(r.relief.ruralRelief)));
      if (state.first && r.homes !== 1) msgs.push(CK.t("acq.notice.reliefHomes"));
      if (state.first && r.homes === 1 && !r.relief.eligible) msgs.push(CK.t("acq.notice.reliefPrice"));
      if (state.small && !state.first) msgs.push(CK.t("acq.notice.smallFirst"));
      if (msgs.length) {
        notice.removeAttribute("hidden");
        notice.textContent = msgs.join(" · ");
      } else {
        notice.setAttribute("hidden", "");
      }
    }

    paintTable();
    CK.miniResult(label, won(total));
    syncUrl();
  }

  function paintTable() {
    var body = $("tableBody");
    if (!body) return;
    var prices = [300000000, 500000000, 600000000, 700000000, 800000000, 900000000, 1200000000, 1500000000];
    var html = "";
    for (var i = 0; i < prices.length; i++) {
      var c = Calc.compute({
        price: prices[i],
        homes: state.homes,
        adjust: state.adjust,
        over85: state.over85,
        first: state.first,
        small: state.small
      });
      var finalTotal = c.relief.applied ? c.relief.totalAfter : c.total;
      var cls = prices[i] === state.price ? " class=\"is-active\"" : "";
      html += "<tr" + cls + ">" +
        "<td class=\"num\">" + CK.fmt(prices[i]) + "</td>" +
        "<td class=\"num\">" + CK.pct(c.rate, 2) + "</td>" +
        "<td class=\"num\">" + CK.fmt(c.acquisition) + "</td>" +
        "<td class=\"num\">" + (c.over85 ? CK.fmt(c.rural) : "—") + "</td>" +
        "<td class=\"num\">" + CK.fmt(finalTotal) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      p: state.price,
      h: state.homes,
      a: state.adjust ? 1 : 0,
      o: state.over85 ? 1 : 0,
      f: state.first ? 1 : 0,
      s: state.small ? 1 : 0
    });
  }

  function setValues() {
    var p = $("price");
    if (p) p.value = CK.fmt(state.price);
    for (var i = 0; i < CHECKS.length; i++) {
      var c = $(CHECKS[i]);
      if (c) c.checked = !!state[CHECKS[i]];
    }
    var homes = document.querySelectorAll("[data-homes]");
    for (var j = 0; j < homes.length; j++) {
      homes[j].setAttribute("aria-pressed", homes[j].getAttribute("data-homes") === String(state.homes) ? "true" : "false");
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
    if (q.p) state.price = CK.parseNum(q.p);
    if (q.h) state.homes = Math.min(4, Math.max(1, Math.floor(CK.parseNum(q.h))));
    if (q.a === "1") state.adjust = true;
    if (q.a === "0") state.adjust = false;
    if (q.o === "1") state.over85 = true;
    if (q.f === "1") state.first = true;
    if (q.s === "1") state.small = true;
  }

  function wire() {
    var price = $("price");
    if (price) {
      CK.attachNumField(price);
      price.addEventListener("input", update);
      price.addEventListener("change", update);
    }
    for (var i = 0; i < CHECKS.length; i++) {
      (function (id) {
        var el = $(id);
        if (el) el.addEventListener("change", update);
      })(CHECKS[i]);
    }
    var homes = document.querySelectorAll("[data-homes]");
    for (var j = 0; j < homes.length; j++) {
      homes[j].addEventListener("click", function (ev) {
        state.homes = CK.parseNum(ev.currentTarget.getAttribute("data-homes"));
        setValues();
        update();
      });
    }
    var chips = document.querySelectorAll("[data-acq-price]");
    for (var k = 0; k < chips.length; k++) {
      chips[k].addEventListener("click", function (ev) {
        state.price = CK.parseNum(ev.currentTarget.getAttribute("data-acq-price"));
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

  global.CalcKitAcq = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
