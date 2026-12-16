/* =========================================================
   CalcKit — 마진 / 손익분기 ROAS 계산기 페이지 UI
   계산 로직은 assets/calc-margin.js (CalcMargin) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcMargin;

  var state = {
    price: 29900,
    cost: 9000,
    shipping: 3000,
    feePct: 6,
    payFeePct: 3,
    adMode: "pct",
    adPct: 10,
    adAmount: 2500,
    targetMarginPct: 20,
    cvrPct: 3
  };

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    state.price = Math.max(0, CK.parseNum($("price").value));
    state.cost = Math.max(0, CK.parseNum($("cost").value));
    state.shipping = Math.max(0, CK.parseNum($("shipping").value));
    state.feePct = CK.clamp(CK.parseNum($("feePct").value), 0, 100);
    state.payFeePct = CK.clamp(CK.parseNum($("payFeePct").value), 0, 100);
    state.targetMarginPct = CK.clamp(CK.parseNum($("targetMargin").value), 0, 100);
    state.cvrPct = CK.clamp(CK.parseNum($("cvr").value), 0, 100);
    if (state.adMode === "pct") state.adPct = CK.clamp(CK.parseNum($("adPct").value), 0, 100);
    else state.adAmount = Math.max(0, CK.parseNum($("adAmount").value));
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
    var r = Calc.compute(state);

    /* 헤드라인 */
    var head = $("resultValue");
    if (head) {
      head.textContent = (r.netProfit < 0 ? "−" : "") + CK.won(Math.abs(r.netProfit));
      head.classList.remove("pos", "neg");
      if (r.netProfit < 0) head.classList.add("pos");
    }
    CK.setText("resultSub", CK.t("margin.result.sub"));

    /* 행 */
    CK.setText("rowPrice", CK.won(r.price));
    CK.setText("rowFee", "−" + CK.won(r.fee) + " · " + CK.pct(r.feeRate, 1));
    CK.setText("rowCost", "−" + CK.won(r.cost));
    CK.setText("rowShipping", "−" + CK.won(r.shipping));
    CK.setText("rowContribution", CK.won(r.contribution));
    CK.setText("rowAd", "−" + CK.won(r.adCost));
    var netRow = $("rowNet");
    if (netRow) {
      netRow.textContent = (r.netProfit < 0 ? "−" : "") + CK.won(Math.abs(r.netProfit));
      netRow.classList.remove("is-pos");
      if (r.netProfit < 0) netRow.classList.add("is-pos");
    }

    /* KPI */
    CK.setText("kpiMargin", CK.pct(r.netMargin, 1));
    CK.setText("kpiContributionRate", CK.pct(r.contributionRate, 1));
    CK.setText("kpiCurrentRoas", r.adCost > 0 && isFinite(r.currentRoas) ? CK.fmtDec(r.currentRoas, 2) + (CK.getLang() === "en" ? "x" : "배") : "—");

    var beVal = $("beValue");
    var beNote = $("beNote");
    if (r.breakEvenRoas === Infinity || !isFinite(r.breakEvenRoas)) {
      if (beVal) beVal.textContent = CK.t("margin.be.none");
      if (beNote) beNote.textContent = CK.t("margin.be.noneHint");
      CK.show("beBox", false);
      CK.show("beNone", true);
    } else {
      if (beVal) {
        beVal.textContent = CK.t("margin.be.value")
          .replace("{x}", CK.fmtDec(r.breakEvenRoas, 2))
          .replace("{pct}", CK.fmtDec(r.breakEvenRoas * 100, 1) + "%")
          .replace("배", CK.getLang() === "en" ? "" : "배");
      }
      if (beNote) beNote.textContent = CK.t("margin.be.hint");
      CK.show("beBox", true);
      CK.show("beNone", false);
    }

    /* CPC */
    var cpc = $("kpiMaxCpc");
    if (cpc) {
      if (r.maxCpc === null) cpc.textContent = "—";
      else cpc.textContent = CK.won(Math.round(r.maxCpc));
    }
    var cpcT = $("kpiMaxCpcTarget");
    if (cpcT) {
      if (r.maxCpcForTarget === null) cpcT.textContent = "—";
      else cpcT.textContent = CK.won(Math.round(r.maxCpcForTarget));
    }

    /* 권장 판매가 */
    if (r.targetPrice) {
      CK.show("targetBox", true);
      CK.show("targetNone", false);
      CK.setText("targetPrice", CK.won(r.targetPrice));
      CK.setText("targetProfit", r.profitAtTarget === null ? "—" : CK.won(r.profitAtTarget));
      CK.setText("targetMarginValue", r.marginAtTarget === null ? "—" : CK.pct(r.marginAtTarget, 1));
      var gap = r.priceGap;
      CK.setText("targetGap", gap === null ? "—" : (gap > 0 ? "+" + CK.won(gap) : gap === 0 ? CK.won(0) : "−" + CK.won(Math.abs(gap))));
    } else {
      CK.show("targetBox", false);
      CK.show("targetNone", true);
    }

    /* 판매가 구성 차트 */
    var parts = [
      { id: "barCost", v: Math.max(0, r.cost) },
      { id: "barShip", v: Math.max(0, r.shipping) },
      { id: "barFee", v: Math.max(0, r.fee) },
      { id: "barAd", v: Math.max(0, r.adCost) },
      { id: "barNet", v: Math.max(0, r.netProfit) }
    ];
    var denom = Math.max(r.price, 1);
    var acc = 0;
    for (var i = 0; i < parts.length; i++) {
      var el = $(parts[i].id);
      var share = (parts[i].v / denom) * 100;
      if (el) el.style.width = Math.min(100, share).toFixed(3) + "%";
      var lbl = $(parts[i].id + "Value");
      if (lbl) lbl.textContent = CK.won(parts[i].v) + " · " + CK.pct(parts[i].v / denom, 1);
      acc += share;
    }
    if (r.netProfit < 0) {
      var netBar = $("barNet");
      if (netBar) netBar.style.width = "0%";
    }

    /* 할인 시나리오 */
    var body = $("discountBody");
    if (body) {
      var html = "";
      for (var d = 0; d < r.discounts.length; d++) {
        var row = r.discounts[d];
        html += "<tr>" +
          "<td>" + CK.fmt(row.discount * 100) + "%</td>" +
          "<td class=\"num\">" + CK.fmt(row.price) + "</td>" +
          "<td class=\"num" + (row.net < 0 ? " neg" : "") + "\">" + (row.net < 0 ? "−" : "") + CK.fmt(Math.abs(row.net)) + "</td>" +
          "<td class=\"num" + (row.net < 0 ? " neg" : "") + "\">" + CK.pct(row.margin, 1) + "</td>" +
          "</tr>";
      }
      body.innerHTML = html;
    }

    paintWarning(r);
    CK.miniResult(CK.t("margin.result.label"), (r.netProfit < 0 ? "−" : "") + CK.won(Math.abs(r.netProfit)));
    syncUrl();
  }

  function paintWarning(r) {
    var box = $("warnBox");
    if (!box) return;
    var msg = "";
    var kind = "";
    if (r.price <= 0) {
      box.setAttribute("hidden", "");
      return;
    }
    if (r.netProfit < 0) {
      kind = "danger";
      msg = CK.t("margin.warn.loss")
        .replace("{net}", CK.fmt(Math.abs(r.netProfit)))
        .replace("{price}", CK.fmt(r.breakEvenPrice || r.price));
    } else if (r.netMargin < 0.05) {
      kind = "warn";
      msg = CK.t("margin.warn.thin").replace("{price}", CK.fmt(r.targetPrice || r.price));
    } else if (r.netMargin < r.targetMarginPct / 100) {
      kind = "warn";
      msg = CK.t("margin.warn.belowTarget")
        .replace("{target}", CK.pct(r.targetMarginPct / 100, 0))
        .replace("{price}", CK.fmt(r.targetPrice || r.price))
        .replace("{margin}", CK.pct(r.marginAtTarget || r.netMargin, 1));
    } else {
      kind = "ok";
      msg = CK.t("margin.warn.ok").replace("{roas}", CK.fmtDec(r.breakEvenRoas, 2));
    }
    box.className = "notice" + (kind === "danger" ? " notice--danger" : kind === "warn" ? " notice--warn" : "");
    box.innerHTML = "<span class=\"notice__icon\" aria-hidden=\"true\">" + (kind === "ok" ? "✓" : "!") + "</span><span>" + msg + "</span>";
    box.removeAttribute("hidden");
  }

  function syncUrl() {
    CK.saveState({
      pr: state.price, co: state.cost, sh: state.shipping, f: state.feePct, pf: state.payFeePct,
      am: state.adMode, ap: state.adMode === "pct" ? state.adPct : "", aa: state.adMode === "amount" ? state.adAmount : "",
      tm: state.targetMarginPct, cv: state.cvrPct
    });
  }

  function setValues() {
    var map = {
      price: state.price, cost: state.cost, shipping: state.shipping,
      targetMargin: state.targetMarginPct, cvr: state.cvrPct
    };
    for (var id in map) {
      if (Object.prototype.hasOwnProperty.call(map, id)) {
        var el = $(id);
        if (el) el.value = CK.fmt(map[id]);
      }
    }
    var pf = $("feePct"); if (pf) pf.value = String(state.feePct);
    var ppf = $("payFeePct"); if (ppf) ppf.value = String(state.payFeePct);
    var ap = $("adPct"); if (ap) ap.value = String(state.adPct);
    var aa = $("adAmount"); if (aa) aa.value = CK.fmt(state.adAmount);
  }

  function setAdMode(mode) {
    state.adMode = mode === "amount" ? "amount" : "pct";
    setSeg("adSeg", "ad", state.adMode);
    CK.show("adPctField", state.adMode === "pct");
    CK.show("adAmountField", state.adMode === "amount");
    update();
  }

  function reset() {
    state = {
      price: 29900, cost: 9000, shipping: 3000, feePct: 6, payFeePct: 3,
      adMode: "pct", adPct: 10, adAmount: 2500, targetMarginPct: 20, cvrPct: 3
    };
    setValues();
    setSeg("adSeg", "ad", state.adMode);
    CK.show("adPctField", true);
    CK.show("adAmountField", false);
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
    if (q.pr) state.price = Math.max(0, CK.parseNum(q.pr));
    if (q.co) state.cost = Math.max(0, CK.parseNum(q.co));
    if (q.sh) state.shipping = Math.max(0, CK.parseNum(q.sh));
    if (q.f) state.feePct = CK.clamp(CK.parseNum(q.f), 0, 100);
    if (q.pf) state.payFeePct = CK.clamp(CK.parseNum(q.pf), 0, 100);
    if (q.am === "pct" || q.am === "amount") state.adMode = q.am;
    if (q.ap) state.adPct = CK.clamp(CK.parseNum(q.ap), 0, 100);
    if (q.aa) state.adAmount = Math.max(0, CK.parseNum(q.aa));
    if (q.tm) state.targetMarginPct = CK.clamp(CK.parseNum(q.tm), 0, 100);
    if (q.cv) state.cvrPct = CK.clamp(CK.parseNum(q.cv), 0, 100);
  }

  function wire() {
    var i;
    var adBox = $("adSeg");
    if (adBox) {
      var ab = adBox.querySelectorAll("button[data-ad]");
      for (i = 0; i < ab.length; i++) {
        ab[i].addEventListener("click", function (ev) { setAdMode(ev.currentTarget.getAttribute("data-ad")); });
      }
    }
    var ids = ["price", "cost", "shipping", "feePct", "payFeePct", "adPct", "adAmount", "targetMargin", "cvr"];
    for (i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        if (id !== "feePct" && id !== "payFeePct" && id !== "adPct") CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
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
    setSeg("adSeg", "ad", state.adMode);
    CK.show("adPctField", state.adMode === "pct");
    CK.show("adAmountField", state.adMode === "amount");
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitMargin = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
