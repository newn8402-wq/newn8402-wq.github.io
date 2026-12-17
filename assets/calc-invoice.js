/* =========================================================
   CalcKit — 인보이스 / 견적서 금액 계산 로직
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.

     소계      = Σ(수량 × 단가)
     할인      = 소계 × 할인율  또는  고정 금액
     과세표준  = 소계 − 할인
     세액      = 과세표준 × 세율 (부가세 10% 또는 0%)
     합계      = 과세표준 + 세액
   ========================================================= */
(function (global) {
  "use strict";

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function round2(v) {
    return Math.round(n(v) * 100) / 100;
  }

  /**
   * @param {Object} input
   *   items: [{ description, qty, unitPrice }]
   *   taxPct: number                세율 (%) — 10 또는 0
   *   discountMode: 'none'|'pct'|'amount'
   *   discountValue: number         할인율(%) 또는 할인액
   */
  function compute(input) {
    var i = input || {};
    var items = i.items || [];
    var subtotal = 0;
    var totalQty = 0;
    var lines = [];

    for (var k = 0; k < items.length; k++) {
      var it = items[k] || {};
      var qty = Math.max(0, n(it.qty));
      var price = Math.max(0, n(it.unitPrice));
      var amount = qty * price;
      subtotal += amount;
      totalQty += qty;
      lines.push({
        description: String(it.description == null ? "" : it.description),
        qty: qty,
        unitPrice: price,
        amount: round2(amount)
      });
    }

    var taxPct = Math.max(0, Math.min(100, n(i.taxPct)));
    var mode = i.discountMode === "pct" ? "pct" : i.discountMode === "amount" ? "amount" : "none";
    var value = Math.max(0, n(i.discountValue));
    var discount = 0;
    if (mode === "pct") discount = (subtotal * Math.min(100, value)) / 100;
    else if (mode === "amount") discount = Math.min(subtotal, value);

    var net = Math.max(0, subtotal - discount);
    var tax = (net * taxPct) / 100;
    var total = net + tax;

    return {
      lines: lines,
      lineCount: lines.length,
      totalQty: round2(totalQty),
      subtotal: round2(subtotal),
      discountMode: mode,
      discountValue: value,
      discount: round2(discount),
      net: round2(net),
      taxPct: taxPct,
      tax: round2(tax),
      total: round2(total),
      discountRate: subtotal > 0 ? discount / subtotal : 0
    };
  }

  var CURRENCIES = {
    KRW: { code: "KRW", symbol: "\u20A9", decimals: 0, suffixKo: "\uC6D0" },
    USD: { code: "USD", symbol: "$", decimals: 2, suffixKo: "" },
    EUR: { code: "EUR", symbol: "\u20AC", decimals: 2, suffixKo: "" },
    JPY: { code: "JPY", symbol: "\u00A5", decimals: 0, suffixKo: "" }
  };

  function currencyOf(code) {
    return CURRENCIES[code] || CURRENCIES.KRW;
  }

  function group(numStr) {
    var parts = numStr.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }

  /* 금액 표기: KRW 1,234,567원 (ko) / ₩1,234,567 (en) */
  function formatMoney(amount, currency, lang) {
    var c = currencyOf(currency);
    var v = n(amount);
    var fixed = Math.abs(v).toFixed(c.decimals);
    var body = group(fixed);
    var sign = v < 0 ? "-" : "";
    if (c.code === "KRW" && lang !== "en") return sign + body + "\uC6D0";
    return sign + c.symbol + body;
  }

  /* 문서 번호: INV-20261217-01 / QUO-20261217-01 */
  function docNumber(kind, date, seq) {
    var d = date instanceof Date ? date : new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = "0" + m;
    if (day.length < 2) day = "0" + day;
    var prefix = kind === "quote" ? "QUO" : "INV";
    var tail = String(Math.max(1, Math.floor(n(seq) || 1)));
    if (tail.length < 2) tail = "0" + tail;
    return prefix + "-" + y + m + day + "-" + tail;
  }

  /* 지급기한 기본값: 발행일 + 30일 */
  function addDays(date, days) {
    var d = date instanceof Date ? new Date(date.getTime()) : new Date();
    d.setDate(d.getDate() + Math.floor(n(days)));
    return d;
  }

  function toISODate(date) {
    var d = date instanceof Date ? date : new Date();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = "0" + m;
    if (day.length < 2) day = "0" + day;
    return d.getFullYear() + "-" + m + "-" + day;
  }

  var api = {
    CURRENCIES: CURRENCIES,
    currencyOf: currencyOf,
    compute: compute,
    formatMoney: formatMoney,
    docNumber: docNumber,
    addDays: addDays,
    toISODate: toISODate,
    round2: round2
  };

  global.CalcInvoice = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
