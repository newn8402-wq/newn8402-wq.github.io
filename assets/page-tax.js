/* =========================================================
   CalcKit — 세금 계산기 페이지 UI
   계산 로직은 assets/calc-tax.js (CalcTax) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcTax;

  var state = {
    period: "year",
    revenue: 30000000,
    expenseMode: "rate",
    expenseRate: 60,
    expenseAmount: 0,
    deduction: 1500000,
    taxCredit: 0,
    withholdingAuto: true,
    withholdingAmount: 0
  };

  var last = null;

  function $(id) { return document.getElementById(id); }

  function readInputs() {
    var rev = $("revenue");
    state.revenue = CK.parseNum(rev ? rev.value : 0);
    state.expenseRate = CK.clamp(CK.parseNum($("expenseRate").value), 0, 100);
    state.expenseAmount = Math.max(0, CK.parseNum($("expenseAmount").value));
    state.deduction = Math.max(0, CK.parseNum($("deduction").value));
    state.taxCredit = Math.max(0, CK.parseNum($("taxCredit").value));
    if (!state.withholdingAuto) {
      state.withholdingAmount = Math.max(0, CK.parseNum($("withholding").value));
    }
  }

  function setSeg(containerId, attr, value) {
    var box = $(containerId);
    if (!box) return;
    var buttons = box.querySelectorAll("button[data-" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-" + attr) === value ? "true" : "false");
    }
  }

  function paintLadder(r) {
    var segs = document.querySelectorAll("#ladder .ladder__seg");
    for (var i = 0; i < segs.length; i++) {
      if (i === r.bracketIndex && r.taxBase > 0) segs[i].classList.add("is-active");
      else segs[i].classList.remove("is-active");
    }
    var cap = $("ladderCap");
    if (cap) {
      var text;
      if (r.taxBase <= 0) {
        text = CK.t("tax.ladder.hint");
      } else {
        var lo = r.bracketIndex === 0 ? 0 : Calc.BRACKETS[r.bracketIndex - 1].upTo;
        var hi = Calc.BRACKETS[r.bracketIndex].upTo;
        var range = CK.fmt(lo) + (hi === Infinity ? "+" : "~" + CK.fmt(hi));
        text = CK.t("tax.ladder.cap")
          .replace("{range}", range)
          .replace("{rate}", CK.pct(r.rate, 0));
      }
      cap.textContent = text;
    }
    var rows = document.querySelectorAll("#bracketsBody tr");
    for (var j = 0; j < rows.length; j++) {
      if (j === r.bracketIndex && r.taxBase > 0) rows[j].classList.add("is-active");
      else rows[j].classList.remove("is-active");
    }
  }

  function paintBar(r) {
    var revenue = r.revenueYear;
    var parts = [
      { id: "barExpense", key: "tax.chart.expense", value: r.expense, cls: "bg-expense" },
      { id: "barDeduction", key: "tax.chart.deduction", value: r.deduction, cls: "bg-deduction" },
      { id: "barTax", key: "tax.chart.tax", value: r.totalTax, cls: "bg-tax" },
      { id: "barMine", key: "tax.chart.mine", value: Math.max(0, revenue - r.expense - r.deduction - r.totalTax), cls: "bg-mine" }
    ];
    var sum = 0;
    for (var i = 0; i < parts.length; i++) sum += Math.max(0, parts[i].value);
    var denom = Math.max(sum, revenue);
    for (var j = 0; j < parts.length; j++) {
      var el = $(parts[j].id);
      if (!el) continue;
      var share = denom > 0 ? (Math.max(0, parts[j].value) / denom) * 100 : 0;
      el.style.width = share.toFixed(3) + "%";
      var val = $(parts[j].id + "Value");
      if (val) val.textContent = CK.fmt(parts[j].value) + (CK.getLang() === "en" ? "" : "원") + " · " + CK.pct(denom > 0 ? parts[j].value / denom : 0, 1);
    }
  }

  function update() {
    readInputs();
    var r = Calc.compute(state);
    last = r;

    /* 결과 헤드라인 */
    var headEl = $("resultValue");
    var labelEl = $("resultLabel");
    if (headEl) {
      var amount = Math.abs(r.balance);
      headEl.textContent = CK.won(amount);
      headEl.classList.remove("pos", "neg");
      if (r.balance > 0) headEl.classList.add("pos");
      else if (r.balance < 0) headEl.classList.add("neg");
    }
    if (labelEl) {
      labelEl.textContent = CK.t(r.balance > 0 ? "tax.result.labelPay" : r.balance < 0 ? "tax.result.labelRefund" : "tax.result.labelEven");
    }

    /* 행 */
    CK.setText("rowRevenue", CK.won(r.revenueYear));
    CK.setText("rowExpense", CK.won(r.expense));
    CK.setText("rowExpenseRate", r.expenseMode === "rate" ? CK.fmtDec(r.expenseRate, 1) + "%" : CK.t("tax.expense.amount"));
    CK.setText("rowBusinessIncome", CK.won(r.businessIncome));
    CK.setText("rowDeduction", CK.won(r.deduction));
    CK.setText("rowTaxBase", CK.won(r.taxBase));
    CK.setText("rowRate", r.taxBase > 0 ? CK.pct(r.rate, 0) : "—");
    CK.setText("rowProgressive", r.taxBase > 0 ? CK.won(r.progressive) : "—");
    CK.setText("rowGrossTax", CK.won(r.grossTax));
    CK.setText("rowTaxCredit", CK.won(r.taxCredit));
    CK.setText("rowIncomeTax", CK.won(r.incomeTax));
    CK.setText("rowLocalTax", CK.won(r.localTax));
    CK.setText("rowTotalTax", CK.won(r.totalTax));
    CK.setText("rowWithholding", CK.won(r.withholding));
    var balEl = $("rowBalance");
    if (balEl) {
      balEl.textContent = (r.balance > 0 ? "+" : r.balance < 0 ? "−" : "") + CK.won(Math.abs(r.balance));
      balEl.classList.remove("is-pos", "is-neg");
      if (r.balance > 0) balEl.classList.add("is-pos");
      else if (r.balance < 0) balEl.classList.add("is-neg");
    }

    /* KPI */
    CK.setText("kpiTakeHomeYear", CK.won(r.takeHomeYear));
    CK.setText("kpiTakeHomeMonth", CK.won(Math.round(r.takeHomeMonth)));
    CK.setText("kpiNetAfterTax", CK.won(r.netAfterTaxYear));
    CK.setText("kpiReserve", CK.won(r.monthlyReserve));
    CK.setText("kpiEffective", CK.pct(r.effectiveRate, 1));

    /* 원천징수 자동 계산 시 입력칸 표시 */
    var whInput = $("withholding");
    if (whInput) {
      if (state.withholdingAuto) {
        whInput.value = CK.fmt(r.withholding);
        whInput.setAttribute("readonly", "readonly");
        whInput.setAttribute("aria-readonly", "true");
      } else {
        whInput.removeAttribute("readonly");
        whInput.removeAttribute("aria-readonly");
      }
    }

    paintBar(r);
    paintLadder(r);
    CK.miniResult(labelEl ? labelEl.textContent : "", CK.won(Math.abs(r.balance)));
    syncUrl(r);
  }

  function syncUrl() {
    CK.saveState({
      p: state.period,
      r: state.revenue,
      em: state.expenseMode,
      er: state.expenseMode === "rate" ? state.expenseRate : "",
      ea: state.expenseMode === "amount" ? state.expenseAmount : "",
      d: state.deduction,
      c: state.taxCredit,
      wa: state.withholdingAuto ? "" : "0",
      wh: state.withholdingAuto ? "" : state.withholdingAmount
    });
  }

  function setFieldValue(id, num) {
    var el = $(id);
    if (el) el.value = CK.fmt(num);
  }

  function setPeriod(period) {
    state.period = period === "month" ? "month" : "year";
    setSeg("periodSeg", "period", state.period);
    var unit = $("revenueUnit");
    if (unit) unit.textContent = CK.t(state.period === "month" ? "tax.revenue.unitMonth" : "tax.revenue.unit");
    update();
  }

  function setExpenseMode(mode) {
    state.expenseMode = mode === "amount" ? "amount" : "rate";
    setSeg("expenseSeg", "expense", state.expenseMode);
    CK.show("rateField", state.expenseMode === "rate");
    CK.show("amountField", state.expenseMode === "amount");
    update();
    var field = $(state.expenseMode === "rate" ? "expenseRate" : "expenseAmount");
    if (field && field.focus) field.focus();
  }

  function setWithholdingAuto(auto) {
    state.withholdingAuto = !!auto;
    var sw = $("withholdingAuto");
    if (sw) sw.setAttribute("aria-checked", state.withholdingAuto ? "true" : "false");
    if (!state.withholdingAuto) {
      var cur = last ? last.withholding : 0;
      state.withholdingAmount = cur;
      var el = $("withholding");
      if (el) {
        el.value = CK.fmt(cur);
        el.removeAttribute("readonly");
      }
      if (el && el.focus) el.focus();
      if (el && el.select) el.select();
    }
    update();
  }

  function reset() {
    state.period = "year";
    state.revenue = 30000000;
    state.expenseMode = "rate";
    state.expenseRate = 60;
    state.expenseAmount = 0;
    state.deduction = 1500000;
    state.taxCredit = 0;
    state.withholdingAuto = true;
    state.withholdingAmount = 0;
    setFieldValue("revenue", state.revenue);
    setFieldValue("expenseRate", state.expenseRate);
    setFieldValue("expenseAmount", state.expenseAmount);
    setFieldValue("deduction", state.deduction);
    setFieldValue("taxCredit", state.taxCredit);
    setSeg("periodSeg", "period", state.period);
    setSeg("expenseSeg", "expense", state.expenseMode);
    CK.show("rateField", true);
    CK.show("amountField", false);
    setWithholdingAuto(true);
    update();
    CK.toast(CK.t("ui.reset"));
  }

  function share() {
    CK.saveState({
      p: state.period, r: state.revenue, em: state.expenseMode,
      er: state.expenseMode === "rate" ? state.expenseRate : "",
      ea: state.expenseMode === "amount" ? state.expenseAmount : "",
      d: state.deduction, c: state.taxCredit,
      wa: state.withholdingAuto ? "" : "0",
      wh: state.withholdingAuto ? "" : state.withholdingAmount
    });
    var url = global.location ? location.href : "";
    CK.copy(url).then(function (ok) {
      CK.toast(CK.t(ok ? "ui.copied" : "ui.copyFailed"));
    });
  }

  function loadFromUrl() {
    var q = CK.readState();
    if (q.p === "month" || q.p === "year") state.period = q.p;
    if (q.r !== undefined && q.r !== "") state.revenue = Math.max(0, CK.parseNum(q.r));
    if (q.em === "rate" || q.em === "amount") state.expenseMode = q.em;
    if (q.er) state.expenseRate = CK.clamp(CK.parseNum(q.er), 0, 100);
    if (q.ea) state.expenseAmount = Math.max(0, CK.parseNum(q.ea));
    if (q.d) state.deduction = Math.max(0, CK.parseNum(q.d));
    if (q.c) state.taxCredit = Math.max(0, CK.parseNum(q.c));
    if (q.wa === "0") {
      state.withholdingAuto = false;
      state.withholdingAmount = Math.max(0, CK.parseNum(q.wh));
    }
  }

  function wire() {
    var i;

    var periodBox = $("periodSeg");
    if (periodBox) {
      var pb = periodBox.querySelectorAll("button[data-period]");
      for (i = 0; i < pb.length; i++) {
        pb[i].addEventListener("click", function (ev) { setPeriod(ev.currentTarget.getAttribute("data-period")); });
      }
    }

    var expenseBox = $("expenseSeg");
    if (expenseBox) {
      var eb = expenseBox.querySelectorAll("button[data-expense]");
      for (i = 0; i < eb.length; i++) {
        eb[i].addEventListener("click", function (ev) { setExpenseMode(ev.currentTarget.getAttribute("data-expense")); });
      }
    }

    var presets = document.querySelectorAll("[data-preset]");
    for (i = 0; i < presets.length; i++) {
      presets[i].addEventListener("click", function (ev) {
        var v = CK.parseNum(ev.currentTarget.getAttribute("data-preset"));
        setPeriod("year");
        setSeg("periodSeg", "period", "year");
        var el = $("revenue");
        if (el) el.value = CK.fmt(v);
        update();
      });
    }

    var numIds = ["revenue", "expenseRate", "expenseAmount", "deduction", "taxCredit", "withholding"];
    for (i = 0; i < numIds.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        CK.attachNumField(el);
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(numIds[i]);
    }

    var sw = $("withholdingAuto");
    if (sw) {
      sw.addEventListener("click", function () { setWithholdingAuto(sw.getAttribute("aria-checked") !== "true"); });
      sw.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          setWithholdingAuto(sw.getAttribute("aria-checked") !== "true");
        }
      });
    }

    var resetBtn = $("resetBtn");
    if (resetBtn) resetBtn.addEventListener("click", reset);
    var shareBtn = $("shareBtn");
    if (shareBtn) shareBtn.addEventListener("click", share);

    CK.onLangChange(function () {
      var unit = $("revenueUnit");
      if (unit) {
        CK.setText("revenueUnit", CK.t(state.period === "month" ? "tax.revenue.unitMonth" : "tax.revenue.unit"));
      }
      /* 자동 계산 중이면 표시 금액도 언어에 맞춰 갱신 */
      update();
    });
  }

  function init() {
    loadFromUrl();
    setFieldValue("revenue", state.revenue);
    setFieldValue("expenseRate", state.expenseRate);
    setFieldValue("expenseAmount", state.expenseAmount);
    setFieldValue("deduction", state.deduction);
    setFieldValue("taxCredit", state.taxCredit);
    var wh = $("withholding");
    if (wh) wh.value = state.withholdingAuto ? "" : CK.fmt(state.withholdingAmount);
    setSeg("periodSeg", "period", state.period);
    setSeg("expenseSeg", "expense", state.expenseMode);
    CK.show("rateField", state.expenseMode === "rate");
    CK.show("amountField", state.expenseMode === "amount");
    var sw = $("withholdingAuto");
    if (sw) sw.setAttribute("aria-checked", state.withholdingAuto ? "true" : "false");
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitTax = { update: update, state: state };
})(typeof window !== "undefined" ? window : globalThis);
