/* =========================================================
   CalcKit — 부동산 중개보수(복비) 계산기 페이지 UI
   계산 로직은 assets/calc-brokerage.js (CalcBrokerage) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcBrokerage;

  var DEFAULTS = {
    kind: "sale",
    target: "house",
    price: 500000000,
    deposit: 300000000,
    monthly: 0,
    rate: 0,
    vat: "excl"
  };

  var state = {};
  for (var key in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) state[key] = DEFAULTS[key];
  }

  function $(id) { return document.getElementById(id); }
  function won(n) { return CK.won(Math.round(n)); }

  function readInputs() {
    var p = $("price");
    if (p) state.price = Math.max(0, CK.parseNum(p.value));
    var d = $("deposit");
    if (d) state.deposit = Math.max(0, CK.parseNum(d.value));
    var m = $("monthly");
    if (m) state.monthly = Math.max(0, CK.parseNum(m.value));
    var r = $("rate");
    if (r) state.rate = Math.max(0, CK.parseNum(r.value));
  }

  function rangeText(lo, hi) {
    if (!isFinite(hi)) return CK.t("brok.band.over").replace("{lo}", CK.fmt(lo));
    if (lo <= 0) return CK.t("brok.band.under").replace("{hi}", CK.fmt(hi));
    return CK.fmt(lo) + " ~ " + CK.fmt(hi) + "원";
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);

    var incl = state.vat === "incl";
    var label = CK.t(incl ? "brok.result.labelIncl" : "brok.result.labelExcl");
    var value = won(incl ? r.feeWithVat : r.fee);
    CK.setText("resultLabel", label);
    CK.setText("resultValue", value);
    CK.setText("resultSub", CK.t("brok.result.sub")
      .replace("{amount}", won(r.amount))
      .replace("{rate}", CK.pct(r.rate, 2))
      .replace("{vat}", won(r.vat)));

    CK.setText("rowAmount", won(r.amount));
    CK.setText("rowRate", r.negotiatedOnly ? CK.t("brok.band.other") : CK.pct(r.rate, 1));
    CK.setText("rowCap", r.cap > 0 ? won(r.cap) : CK.t("brok.band.none"));
    CK.setText("rowFee", won(r.fee));
    CK.setText("rowVat", won(r.vat));
    CK.setText("rowTotal", won(r.feeWithVat));
    CK.setText("rowBoth", won(r.bothWithVat));

    var neg = r.negotiated;
    var hasNeg = neg.rate > 0;
    CK.setText("rowNegRate", hasNeg ? CK.pct(neg.rate / 100, 2) : "—");
    CK.setText("rowNegFee", hasNeg ? won(neg.feeWithVat) : "—");
    if (!hasNeg) {
      CK.setText("rowNegGap", "—");
    } else if (neg.overCap) {
      CK.setText("rowNegGap", CK.t("brok.neg.overCap"));
    } else if (neg.overLimit) {
      CK.setText("rowNegGap", "+" + won(neg.fee - r.fee));
    } else {
      CK.setText("rowNegGap", "−" + won(r.fee - neg.fee));
    }

    CK.setText("kpiRate", r.negotiatedOnly ? CK.t("brok.band.other") : CK.pct(r.rate, 1));
    CK.setText("kpiAmount", won(r.amount));
    CK.setText("kpiTotal", won(r.feeWithVat));
    CK.setText("kpiBoth", won(r.bothWithVat));

    setWidth("barFee", 100);
    var denom = Math.max(r.fee, hasNeg ? neg.fee : 0, 1);
    setWidth("barNegotiated", hasNeg ? (neg.fee / denom) * 100 : 0);
    CK.setText("barFeeValue", won(r.fee));
    CK.setText("barNegotiatedValue", hasNeg ? won(neg.fee) : "—");

    var priceField = $("priceField");
    var leaseFields = $("leaseFields");
    if (priceField) { if (r.kind === "sale") priceField.removeAttribute("hidden"); else priceField.setAttribute("hidden", ""); }
    if (leaseFields) { if (r.kind === "lease") leaseFields.removeAttribute("hidden"); else leaseFields.setAttribute("hidden", ""); }

    var notice = $("noticeBox");
    if (notice) {
      var msgs = [];
      if (r.negotiatedOnly) msgs.push(CK.t("brok.notice.other"));
      if (r.cap > 0) msgs.push(CK.t("brok.notice.cap").replace("{cap}", won(r.cap)));
      if (hasNeg && neg.overCap) msgs.push(CK.t("brok.notice.negOver"));
      if (r.kind === "lease") msgs.push(CK.t("brok.notice.lease").replace("{mul}", String(r.monthlyMultiplier)));
      if (msgs.length) {
        notice.removeAttribute("hidden");
        notice.textContent = msgs.join(" · ");
      } else {
        notice.setAttribute("hidden", "");
      }
    }

    paintBands(r);
    CK.miniResult(label, value);
    syncUrl();
  }

  function setWidth(id, pct) {
    var el = $(id);
    if (el && el.style) el.style.width = (isFinite(pct) ? pct : 0).toFixed(3) + "%";
  }

  function paintBands(r) {
    var body = $("bandBody");
    if (!body) return;
    var html = "";
    for (var i = 0; i < r.table.length; i++) {
      var b = r.table[i];
      var cls = (b.index === undefined ? i : b.index) === r.band ? " class=\"is-active\"" : "";
      html += "<tr" + cls + ">" +
        "<td>" + rangeText(b.lo, b.hi) + "</td>" +
        "<td class=\"num\">" + CK.pct(b.rate, 1) + "</td>" +
        "<td class=\"num\">" + (b.cap > 0 ? CK.fmt(b.cap) : CK.t("brok.band.none")) + "</td>" +
        "<td class=\"num\">" + CK.fmt(b.topFee) + "</td>" +
        "</tr>";
    }
    body.innerHTML = html;
  }

  function syncUrl() {
    CK.saveState({
      k: state.kind,
      t: state.target,
      p: state.price,
      d: state.deposit,
      m: state.monthly,
      r: state.rate,
      v: state.vat
    });
  }

  function setValues() {
    var p = $("price");
    if (p) p.value = CK.fmt(state.price);
    var d = $("deposit");
    if (d) d.value = CK.fmt(state.deposit);
    var m = $("monthly");
    if (m) m.value = CK.fmt(state.monthly);
    var r = $("rate");
    if (r) r.value = state.rate > 0 ? String(state.rate) : "";

    var kinds = document.querySelectorAll("[data-kind]");
    for (var i = 0; i < kinds.length; i++) {
      kinds[i].setAttribute("aria-pressed", kinds[i].getAttribute("data-kind") === state.kind ? "true" : "false");
    }
    var targets = document.querySelectorAll("[data-target]");
    for (var j = 0; j < targets.length; j++) {
      targets[j].setAttribute("aria-pressed", targets[j].getAttribute("data-target") === state.target ? "true" : "false");
    }
    var vats = document.querySelectorAll("[data-vat]");
    for (var k = 0; k < vats.length; k++) {
      vats[k].setAttribute("aria-pressed", vats[k].getAttribute("data-vat") === state.vat ? "true" : "false");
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
    if (q.k === "sale" || q.k === "lease") state.kind = q.k;
    if (q.t === "house" || q.t === "officetel" || q.t === "other") state.target = q.t;
    if (q.p) state.price = CK.parseNum(q.p);
    if (q.d) state.deposit = CK.parseNum(q.d);
    if (q.m) state.monthly = CK.parseNum(q.m);
    if (q.r) state.rate = CK.parseNum(q.r);
    if (q.v === "incl" || q.v === "excl") state.vat = q.v;
  }

  function wire() {
    var ids = ["price", "deposit", "monthly"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }
    var rate = $("rate");
    if (rate) {
      rate.addEventListener("input", update);
      rate.addEventListener("change", update);
    }

    var kinds = document.querySelectorAll("[data-kind]");
    for (var j = 0; j < kinds.length; j++) {
      kinds[j].addEventListener("click", function (ev) {
        state.kind = ev.currentTarget.getAttribute("data-kind");
        setValues();
        update();
      });
    }
    var targets = document.querySelectorAll("[data-target]");
    for (var k = 0; k < targets.length; k++) {
      targets[k].addEventListener("click", function (ev) {
        state.target = ev.currentTarget.getAttribute("data-target");
        setValues();
        update();
      });
    }
    var vats = document.querySelectorAll("[data-vat]");
    for (var m = 0; m < vats.length; m++) {
      vats[m].addEventListener("click", function (ev) {
        state.vat = ev.currentTarget.getAttribute("data-vat");
        setValues();
        update();
      });
    }

    var chips = document.querySelectorAll("[data-price]");
    for (var c = 0; c < chips.length; c++) {
      chips[c].addEventListener("click", function (ev) {
        state.price = CK.parseNum(ev.currentTarget.getAttribute("data-price"));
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

  global.CalcKitBrokerage = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
