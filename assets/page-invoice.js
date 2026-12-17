/* =========================================================
   CalcKit — 인보이스·견적서 생성기 페이지 UI
   계산 로직은 assets/calc-invoice.js (CalcInvoice) 사용.
   입력값은 서버로 전송되지 않습니다 (새로고침하면 사라집니다).
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcInvoice;

  function today() {
    var d = new Date();
    return Calc.toISODate(d);
  }

  var state = {
    kind: "invoice",
    currency: "KRW",
    docNo: "",
    issueDate: today(),
    dueDate: Calc.toISODate(Calc.addDays(new Date(), 14)),
    taxPct: 10,
    discountMode: "none",
    discountValue: 0,
    from: { name: "", regNo: "", address: "", contact: "" },
    to: { name: "", address: "", contact: "" },
    note: "",
    pay: "",
    items: [{ description: "", qty: 1, unitPrice: 0 }]
  };

  function $(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function money(v) {
    return Calc.formatMoney(v, state.currency, CK.getLang());
  }

  function readField(id, fallback) {
    var el = $(id);
    return el ? el.value : fallback;
  }

  function readState() {
    var cur = readField("currencySel", "");
    if (cur) state.currency = cur;
    var docNo = readField("docNo", "");
    if (docNo) state.docNo = docNo;
    var issue = readField("issueDate", "");
    if (issue) state.issueDate = issue;
    var due = readField("dueDate", "");
    if (due) state.dueDate = due;
    var tax = readField("taxSel", "");
    if (tax !== "" && tax !== null) state.taxPct = CK.parseNum(tax);
    var disc = readField("discountSel", "");
    if (disc) state.discountMode = disc;
    state.discountValue = Math.max(0, CK.parseNum(readField("discountValue", "0")));
    state.from.name = readField("fromName", "");
    state.from.regNo = readField("fromRegNo", "");
    state.from.address = readField("fromAddress", "");
    state.from.contact = readField("fromContact", "");
    state.to.name = readField("toName", "");
    state.to.address = readField("toAddress", "");
    state.to.contact = readField("toContact", "");
    state.note = readField("invoiceNote", "");
    state.pay = readField("payInfo", "");
  }

  function totals() {
    return Calc.compute({
      items: state.items,
      taxPct: state.taxPct,
      discountMode: state.discountMode,
      discountValue: state.discountValue
    });
  }

  /* ---------- 품목 입력 행 ---------- */
  function renderItems() {
    var body = $("itemsBody");
    if (!body) return;
    body.innerHTML = "";
    for (var i = 0; i < state.items.length; i++) {
      body.appendChild(itemRow(i));
    }
  }

  function itemRow(index) {
    var item = state.items[index];
    var row = document.createElement("div");
    row.className = "item-row";

    var desc = document.createElement("input");
    desc.type = "text";
    desc.className = "item-row__desc";
    desc.value = item.description;
    desc.setAttribute("placeholder", CK.t("invoice.items.descPh"));
    desc.setAttribute("aria-label", CK.t("invoice.doc.desc"));
    desc.addEventListener("input", function () {
      state.items[index].description = desc.value;
      update();
    });
    row.appendChild(desc);

    var qty = document.createElement("input");
    qty.type = "text";
    qty.inputMode = "decimal";
    qty.className = "item-row__qty";
    qty.value = String(item.qty);
    qty.setAttribute("aria-label", CK.t("invoice.doc.qty"));
    qty.addEventListener("input", function () {
      state.items[index].qty = Math.max(0, CK.parseNum(qty.value));
      update();
    });
    row.appendChild(qty);

    var price = document.createElement("input");
    price.type = "text";
    price.inputMode = "numeric";
    price.className = "item-row__price";
    price.value = CK.fmt(item.unitPrice);
    price.setAttribute("aria-label", CK.t("invoice.doc.price"));
    price.addEventListener("input", function () {
      state.items[index].unitPrice = Math.max(0, CK.parseNum(price.value));
      update();
    });
    price.addEventListener("blur", function () {
      price.value = CK.fmt(CK.parseNum(price.value));
    });
    row.appendChild(price);

    var amount = document.createElement("span");
    amount.className = "item-row__amount";
    amount.textContent = money(Math.round(item.qty * item.unitPrice));
    row.appendChild(amount);

    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn--sm btn--ghost item-row__remove";
    remove.textContent = "×";
    remove.setAttribute("aria-label", CK.t("invoice.items.remove"));
    remove.addEventListener("click", function () {
      if (state.items.length <= 1) {
        state.items[0] = { description: "", qty: 1, unitPrice: 0 };
      } else {
        state.items.splice(index, 1);
      }
      renderItems();
      update();
    });
    row.appendChild(remove);

    return row;
  }

  function refreshAmounts() {
    var body = $("itemsBody");
    if (!body) return;
    var rows = body.querySelectorAll(".item-row");
    for (var i = 0; i < rows.length && i < state.items.length; i++) {
      var amount = rows[i].querySelector(".item-row__amount");
      if (amount) amount.textContent = money(Math.round(state.items[i].qty * state.items[i].unitPrice));
    }
  }

  /* ---------- 미리보기 ---------- */
  function previewHTML(r) {
    var t = CK.t;
    var rowsHtml = "";
    for (var i = 0; i < r.lines.length; i++) {
      var line = r.lines[i];
      if (!line.description && !line.qty && !line.unitPrice) continue;
      rowsHtml += "<tr>" +
        "<td>" + escapeHtml(line.description || t("invoice.doc.noDesc")) + "</td>" +
        "<td class=\"num\">" + CK.fmtDec(line.qty, 2).replace(/\.00$/, "") + "</td>" +
        "<td class=\"num\">" + escapeHtml(money(line.unitPrice)) + "</td>" +
        "<td class=\"num\">" + escapeHtml(money(line.amount)) + "</td>" +
        "</tr>";
    }
    if (!rowsHtml) {
      rowsHtml = "<tr><td colspan=\"4\" class=\"invoice-empty\">" + escapeHtml(t("invoice.doc.emptyItems")) + "</td></tr>";
    }

    var fromLines = [];
    if (state.from.name) fromLines.push("<strong>" + escapeHtml(state.from.name) + "</strong>");
    if (state.from.regNo) fromLines.push(escapeHtml(t("invoice.doc.regNo") + " " + state.from.regNo));
    if (state.from.address) fromLines.push(escapeHtml(state.from.address));
    if (state.from.contact) fromLines.push(escapeHtml(state.from.contact));

    var toLines = [];
    if (state.to.name) toLines.push("<strong>" + escapeHtml(state.to.name) + "</strong>");
    if (state.to.address) toLines.push(escapeHtml(state.to.address));
    if (state.to.contact) toLines.push(escapeHtml(state.to.contact));

    var discountRow = r.discount > 0
      ? "<tr><td>" + escapeHtml(t("invoice.doc.discount")) + "</td><td class=\"num\">-" + escapeHtml(money(r.discount)) + "</td></tr>"
      : "";

    var taxRow = r.taxPct > 0
      ? "<tr><td>" + escapeHtml(t("invoice.doc.tax") + " (" + r.taxPct + "%)") + "</td><td class=\"num\">" + escapeHtml(money(r.tax)) + "</td></tr>"
      : "";

    var noteBlock = state.note
      ? "<div class=\"invoice-note\"><span class=\"invoice-note__k\">" + escapeHtml(t("invoice.doc.note")) + "</span><p>" + escapeHtml(state.note) + "</p></div>"
      : "";

    var payBlock = state.pay
      ? "<div class=\"invoice-note\"><span class=\"invoice-note__k\">" + escapeHtml(t("invoice.doc.pay")) + "</span><p>" + escapeHtml(state.pay) + "</p></div>"
      : "";

    return "<div class=\"invoice-doc\">" +
      "<div class=\"invoice-doc__head\">" +
        "<div>" +
          "<div class=\"invoice-doc__title\">" + escapeHtml(t(state.kind === "quote" ? "invoice.doc.quote" : "invoice.doc.invoice")) + "</div>" +
          "<div class=\"invoice-doc__no\">" + escapeHtml(state.docNo) + "</div>" +
        "</div>" +
        "<div class=\"invoice-doc__meta\">" +
          "<div><span>" + escapeHtml(t("invoice.doc.issue")) + "</span><strong>" + escapeHtml(state.issueDate) + "</strong></div>" +
          "<div><span>" + escapeHtml(t("invoice.doc.due")) + "</span><strong>" + escapeHtml(state.dueDate) + "</strong></div>" +
        "</div>" +
      "</div>" +
      "<div class=\"invoice-parties\">" +
        "<div class=\"invoice-party\"><span class=\"invoice-party__k\">" + escapeHtml(t("invoice.doc.from")) + "</span>" +
          (fromLines.length ? fromLines.join("<br>") : "<span class=\"invoice-empty\">" + escapeHtml(t("invoice.doc.emptyParty")) + "</span>") + "</div>" +
        "<div class=\"invoice-party\"><span class=\"invoice-party__k\">" + escapeHtml(t("invoice.doc.to")) + "</span>" +
          (toLines.length ? toLines.join("<br>") : "<span class=\"invoice-empty\">" + escapeHtml(t("invoice.doc.emptyParty")) + "</span>") + "</div>" +
      "</div>" +
      "<table class=\"invoice-table\">" +
        "<thead><tr>" +
          "<th>" + escapeHtml(t("invoice.doc.desc")) + "</th>" +
          "<th class=\"num\">" + escapeHtml(t("invoice.doc.qty")) + "</th>" +
          "<th class=\"num\">" + escapeHtml(t("invoice.doc.price")) + "</th>" +
          "<th class=\"num\">" + escapeHtml(t("invoice.doc.amount")) + "</th>" +
        "</tr></thead>" +
        "<tbody>" + rowsHtml + "</tbody>" +
      "</table>" +
      "<div class=\"invoice-totals\">" +
        "<table>" +
          "<tr><td>" + escapeHtml(t("invoice.doc.subtotal")) + "</td><td class=\"num\">" + escapeHtml(money(r.subtotal)) + "</td></tr>" +
          discountRow +
          "<tr><td>" + escapeHtml(t("invoice.doc.net")) + "</td><td class=\"num\">" + escapeHtml(money(r.net)) + "</td></tr>" +
          taxRow +
          "<tr class=\"invoice-totals__total\"><td>" + escapeHtml(t("invoice.doc.total")) + "</td><td class=\"num\">" + escapeHtml(money(r.total)) + "</td></tr>" +
        "</table>" +
      "</div>" +
      noteBlock +
      payBlock +
      "<div class=\"invoice-foot\">" + escapeHtml(t("invoice.doc.thankyou")) + "</div>" +
    "</div>";
  }

  function update() {
    readState();
    var r = totals();
    refreshAmounts();

    var preview = $("invoicePreview");
    if (preview) preview.innerHTML = previewHTML(r);

    CK.setText("invSubtotal", money(r.subtotal));
    CK.setText("invDiscount", r.discount > 0 ? "-" + money(r.discount) : money(0));
    CK.setText("invTax", money(r.tax));
    CK.setText("invTotal", money(r.total));
    CK.setText("invLines", CK.t("invoice.sum.lines").replace("{n}", CK.fmt(r.lineCount)));
  }

  function regenerateDocNo() {
    var prefix = state.kind === "quote" ? "quote" : "invoice";
    state.docNo = Calc.docNumber(prefix, new Date(), 1);
    var el = $("docNo");
    if (el) el.value = state.docNo;
  }

  function setKind(kind) {
    state.kind = kind === "quote" ? "quote" : "invoice";
    var box = $("kindSeg");
    if (box) {
      var buttons = box.querySelectorAll("button[data-kind]");
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-kind") === state.kind ? "true" : "false");
      }
    }
    regenerateDocNo();
    update();
  }

  function reset() {
    state.items = [{ description: "", qty: 1, unitPrice: 0 }];
    state.from = { name: "", regNo: "", address: "", contact: "" };
    state.to = { name: "", address: "", contact: "" };
    state.note = "";
    state.pay = "";
    state.taxPct = 10;
    state.discountMode = "none";
    state.discountValue = 0;
    var ids = ["fromName", "fromRegNo", "fromAddress", "fromContact", "toName", "toAddress", "toContact", "invoiceNote", "payInfo", "discountValue"];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el) el.value = "";
    }
    var tax = $("taxSel");
    if (tax) tax.value = "10";
    var disc = $("discountSel");
    if (disc) disc.value = "none";
    renderItems();
    regenerateDocNo();
    update();
    CK.toast(CK.t("invoice.reset"));
  }

  function print() {
    update();
    if (global.print) global.print();
    else CK.toast(CK.t("invoice.printHint"));
  }

  function wire() {
    var ids = ["currencySel", "docNo", "issueDate", "dueDate", "taxSel", "discountSel", "discountValue",
      "fromName", "fromRegNo", "fromAddress", "fromContact", "toName", "toAddress", "toContact", "invoiceNote", "payInfo"];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var el = $(id);
        if (!el) return;
        el.addEventListener("input", update);
        el.addEventListener("change", update);
      })(ids[i]);
    }

    var box = $("kindSeg");
    if (box) {
      var buttons = box.querySelectorAll("button[data-kind]");
      for (var j = 0; j < buttons.length; j++) {
        buttons[j].addEventListener("click", function (ev) {
          setKind(ev.currentTarget.getAttribute("data-kind"));
        });
      }
    }

    var addBtn = $("addItemBtn");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        state.items.push({ description: "", qty: 1, unitPrice: 0 });
        renderItems();
        update();
      });
    }

    var printBtn = $("printBtn");
    if (printBtn) printBtn.addEventListener("click", print);
    var resetBtn = $("resetBtn");
    if (resetBtn) resetBtn.addEventListener("click", reset);

    CK.onLangChange(function () {
      renderItems();
      update();
    });
  }

  function init() {
    regenerateDocNo();
    var issue = $("issueDate");
    if (issue) issue.value = state.issueDate;
    var due = $("dueDate");
    if (due) due.value = state.dueDate;
    setKind(state.kind);
    renderItems();
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitInvoice = { state: state, update: update };
})(typeof window !== "undefined" ? window : globalThis);
