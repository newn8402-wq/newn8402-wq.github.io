/* =========================================================
   CalcKit — 부가세·퍼센트·할인 계산기 페이지 UI
   계산 로직은 assets/calc-vat.js (CalcVat) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcVat;

  var DEFAULTS = {
    vatMode: "supply",
    vatAmount: 1000000,
    pctBase: 50000,
    pctRate: 15,
    sharePart: 30,
    shareWhole: 250,
    changeFrom: 30000,
    changeTo: 45000,
    discPrice: 39900,
    discPct: 30,
    revFinal: 27930,
    revPct: 30,
    stackPrice: 39900,
    stackA: 10,
    stackB: 20
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }
  function won(n) { return CK.won(Math.round(n)); }

  function readNum(id, fallback) {
    var el = $(id);
    if (!el) return fallback;
    return CK.parseNum(el.value);
  }

  function readInputs() {
    state.vatAmount = Math.max(0, readNum("vatAmount", state.vatAmount));
    state.pctBase = Math.max(0, readNum("pctBase", state.pctBase));
    state.pctRate = readNum("pctRate", state.pctRate);
    state.sharePart = readNum("sharePart", state.sharePart);
    state.shareWhole = readNum("shareWhole", state.shareWhole);
    state.changeFrom = readNum("changeFrom", state.changeFrom);
    state.changeTo = readNum("changeTo", state.changeTo);
    state.discPrice = Math.max(0, readNum("discPrice", state.discPrice));
    state.discPct = Math.max(0, readNum("discPct", state.discPct));
    state.revFinal = Math.max(0, readNum("revFinal", state.revFinal));
    state.revPct = Math.max(0, readNum("revPct", state.revPct));
    state.stackPrice = Math.max(0, readNum("stackPrice", state.stackPrice));
    state.stackA = Math.max(0, readNum("stackA", state.stackA));
    state.stackB = Math.max(0, readNum("stackB", state.stackB));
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

    /* ---------- 부가세 ---------- */
    var v = Calc.splitVat(state.vatAmount, state.vatMode, 10);
    CK.setText("vatSupply", won(v.supply));
    CK.setText("vatTax", won(v.vat));
    CK.setText("vatTotal", won(v.total));
    CK.setText("vatHeadLabel", CK.t(state.vatMode === "total" ? "vat.head.taxFromTotal" : "vat.head.taxFromSupply"));
    CK.setText("vatHeadValue", won(v.vat));

    /* ---------- 퍼센트 ---------- */
    var of = Calc.percentOf(state.pctBase, state.pctRate);
    CK.setText("pctOfValue", CK.fmtDec(of, 2) + (CK.getLang() === "en" ? "" : "원"));

    var share = Calc.shareOf(state.sharePart, state.shareWhole);
    CK.setText("shareValue", state.shareWhole === 0 ? "—" : CK.fmtDec(share, 2) + "%");

    var change = Calc.changeRate(state.changeFrom, state.changeTo);
    var changeEl = $("changeValue");
    if (changeEl) {
      if (change === null) {
        changeEl.textContent = "—";
        changeEl.classList.remove("is-pos", "is-neg");
      } else {
        var sign = change > 0 ? "+" : "";
        changeEl.textContent = sign + CK.fmtDec(change, 2) + "%";
        changeEl.classList.remove("is-pos", "is-neg");
        if (change > 0) changeEl.classList.add("is-pos");
        if (change < 0) changeEl.classList.add("is-neg");
      }
    }

    /* ---------- 할인 ---------- */
    var d = Calc.discount(state.discPrice, state.discPct);
    CK.setText("discFinal", won(d.final));
    CK.setText("discSave", "−" + won(d.save));

    var rev = Calc.reverseDiscount(state.revFinal, state.revPct);
    if (rev) {
      CK.setText("revOriginal", won(rev.original));
      CK.setText("revSave", "−" + won(rev.save));
    } else {
      CK.setText("revOriginal", "—");
      CK.setText("revSave", "—");
    }

    var st = Calc.stacked(state.stackPrice, [state.stackA, state.stackB]);
    CK.setText("stackFinal", won(st.final));
    CK.setText("stackTotalPct", CK.t("vat.stack.total")
      .replace("{pct}", CK.pct(st.totalPct / 100, 2))
      .replace("{save}", won(st.save)));

    CK.miniResult(CK.t("vat.head.tax"), won(v.vat));
    syncUrl();
  }

  function syncUrl() {
    CK.saveState({
      va: state.vatAmount,
      vm: state.vatMode,
      dp: state.discPrice,
      dr: state.discPct
    });
  }

  function setValues() {
    var map = {
      vatAmount: state.vatAmount,
      pctBase: state.pctBase,
      pctRate: state.pctRate,
      sharePart: state.sharePart,
      shareWhole: state.shareWhole,
      changeFrom: state.changeFrom,
      changeTo: state.changeTo,
      discPrice: state.discPrice,
      discPct: state.discPct,
      revFinal: state.revFinal,
      revPct: state.revPct,
      stackPrice: state.stackPrice,
      stackA: state.stackA,
      stackB: state.stackB
    };
    for (var id in map) {
      if (!Object.prototype.hasOwnProperty.call(map, id)) continue;
      var el = $(id);
      if (!el) continue;
      if (id === "vatAmount" || id === "pctBase" || id === "sharePart" || id === "shareWhole" ||
          id === "changeFrom" || id === "changeTo" || id === "discPrice" || id === "revFinal" || id === "stackPrice") {
        el.value = CK.fmt(map[id]);
      } else {
        el.value = String(map[id]);
      }
    }
  }

  function reset() {
    for (var k in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) state[k] = DEFAULTS[k];
    }
    setValues();
    setSeg("vatModeSeg", "vatmode", state.vatMode);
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
    if (q.va) state.vatAmount = Math.max(0, CK.parseNum(q.va));
    if (q.vm === "total" || q.vm === "supply") state.vatMode = q.vm;
    if (q.dp) state.discPrice = Math.max(0, CK.parseNum(q.dp));
    if (q.dr) state.discPct = Math.max(0, CK.parseNum(q.dr));
  }

  function wire() {
    var ids = ["vatAmount", "pctBase", "pctRate", "sharePart", "shareWhole", "changeFrom", "changeTo",
      "discPrice", "discPct", "revFinal", "revPct", "stackPrice", "stackA", "stackB"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id === "vatAmount" || id === "pctBase" || id === "sharePart" || id === "shareWhole" ||
            id === "changeFrom" || id === "changeTo" || id === "discPrice" || id === "revFinal" || id === "stackPrice") {
          CK.attachNumField(el);
        }
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }

    var box = $("vatModeSeg");
    if (box) {
      var buttons = box.querySelectorAll("button[data-vatmode]");
      for (var j = 0; j < buttons.length; j++) {
        buttons[j].addEventListener("click", function (ev) {
          state.vatMode = ev.currentTarget.getAttribute("data-vatmode") === "total" ? "total" : "supply";
          setSeg("vatModeSeg", "vatmode", state.vatMode);
          update();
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
    setSeg("vatModeSeg", "vatmode", state.vatMode);
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitVat = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
