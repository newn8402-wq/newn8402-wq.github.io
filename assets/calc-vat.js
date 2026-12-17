/* =========================================================
   CalcKit — 부가세(10%) · 공급가액 역산 · 퍼센트/할인 계산 로직
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.

   부가세: 공급가액 × 10% = 부가세, 공급가액 + 부가세 = 합계(공급대가)
   역산:   합계 ÷ 1.1 = 공급가액, 합계 − 공급가액 = 부가세
           (원 단위에서 반올림해 공급가액 + 부가세 = 합계가 되도록 맞춥니다)
   ========================================================= */
(function (global) {
  "use strict";

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  var DEFAULT_RATE = 10;

  /* 공급가액·부가세·합계 분해 */
  function splitVat(amount, mode, ratePct) {
    var rate = isFinite(Number(ratePct)) && Number(ratePct) >= 0 ? Number(ratePct) : DEFAULT_RATE;
    var value = Math.max(0, n(amount));
    var modeIsTotal = mode === "total";
    var supply, vat, total;

    if (modeIsTotal) {
      total = Math.round(value);
      supply = Math.round(total / (1 + rate / 100));
      vat = total - supply;
    } else {
      supply = Math.round(value);
      vat = Math.round((supply * rate) / 100);
      total = supply + vat;
    }

    return {
      mode: modeIsTotal ? "total" : "supply",
      ratePct: rate,
      supply: supply,
      vat: vat,
      total: total,
      vatOnSupply: supply > 0 ? vat / supply : 0
    };
  }

  /* 퍼센트 계산 묶음 */
  function percentOf(base, pct) {
    return (n(base) * n(pct)) / 100;
  }

  function shareOf(part, whole) {
    return whole === 0 ? 0 : (n(part) / n(whole)) * 100;
  }

  function changeRate(from, to) {
    var f = n(from);
    if (f === 0) return to === 0 ? 0 : null;
    return ((n(to) - f) / Math.abs(f)) * 100;
  }

  /* 증가/감소 적용 */
  function applyRate(base, pct) {
    return n(base) * (1 + n(pct) / 100);
  }

  /* 할인: 정가 − 할인액 */
  function discount(price, pct) {
    var p = Math.max(0, n(price));
    var rate = Math.min(100, Math.max(0, n(pct)));
    var save = Math.round((p * rate) / 100);
    return {
      price: Math.round(p),
      pct: rate,
      save: save,
      final: Math.round(p) - save
    };
  }

  /* 할인가에서 정가 역산: 정가 = 할인가 ÷ (1 − 할인율) */
  function reverseDiscount(finalPrice, pct) {
    var f = Math.max(0, n(finalPrice));
    var rate = Math.min(99.99, Math.max(0, n(pct)));
    var denom = 1 - rate / 100;
    if (denom <= 0) return null;
    var original = f / denom;
    return {
      final: Math.round(f),
      pct: rate,
      original: Math.round(original),
      save: Math.round(original) - Math.round(f)
    };
  }

  /* 중복 할인 (10% + 20% 처럼 순차 적용) */
  function stacked(price, rates) {
    var p = Math.max(0, n(price));
    var list = rates || [];
    var current = p;
    var steps = [];
    for (var i = 0; i < list.length; i++) {
      var rate = Math.min(100, Math.max(0, n(list[i])));
      var next = current * (1 - rate / 100);
      steps.push({
        pct: rate,
        before: Math.round(current),
        after: Math.round(next),
        save: Math.round(current) - Math.round(next)
      });
      current = next;
    }
    var finalPrice = Math.round(current);
    var totalRate = p > 0 ? (1 - finalPrice / p) * 100 : 0;
    return {
      price: Math.round(p),
      final: finalPrice,
      save: Math.round(p) - finalPrice,
      totalPct: totalRate,
      steps: steps
    };
  }

  /* 정산용: 합계에서 부가세만 뽑기 (신고서 참고) */
  function vatFromTotal(total) {
    return splitVat(total, "total", DEFAULT_RATE);
  }

  var api = {
    DEFAULT_RATE: DEFAULT_RATE,
    splitVat: splitVat,
    percentOf: percentOf,
    shareOf: shareOf,
    changeRate: changeRate,
    applyRate: applyRate,
    discount: discount,
    reverseDiscount: reverseDiscount,
    stacked: stacked,
    vatFromTotal: vatFromTotal
  };

  global.CalcVat = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
