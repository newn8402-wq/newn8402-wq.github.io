/* =========================================================
   CalcKit — 스마트스토어·쿠팡 마진 & 손익분기 ROAS 계산 로직
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.

   Model (same as the paid E-commerce Profit Calculator workbook):
     수수료      = 판매가 × (플랫폼 수수료율 + 결제·기타 수수료율)
     공헌이익    = 판매가 − 매입원가 − 배송비(셀러 부담) − 수수료
     광고비      = 판매가 × 광고비율  또는  건당 고정 금액
     순이익      = 공헌이익 − 광고비
     손익분기 ROAS = 판매가 ÷ 공헌이익   (광고비가 공헌이익과 같아지는 매출/광고비 비율)
   ========================================================= */
(function (global) {
  "use strict";

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function pctOfPrice(price, percent) {
    return price * (n(percent) / 100);
  }

  /**
   * @param {Object} input
   *   price: number        판매가 (VAT 포함, 고객 결제 금액)
   *   cost: number         매입원가 (개당)
   *   shipping: number     배송비 (셀러 부담, 개당)
   *   feePct: number       플랫폼 수수료율 (%)
   *   payFeePct: number    결제·기타 수수료율 (%)
   *   adMode: 'pct'|'amount'
   *   adPct: number        광고비율 (% of 판매가)
   *   adAmount: number     광고비 (건당 원)
   *   targetMarginPct: number  목표 순이익률 (%)
   *   cvrPct: number       전환율 (%) — 선택, 손익분기 CPC 계산용
   */
  function compute(input) {
    var i = input || {};
    var price = Math.max(0, n(i.price));
    var cost = Math.max(0, n(i.cost));
    var shipping = Math.max(0, n(i.shipping));
    var feePct = Math.max(0, n(i.feePct));
    var payFeePct = Math.max(0, n(i.payFeePct));
    var feeRate = (feePct + payFeePct) / 100;
    var adMode = i.adMode === "amount" ? "amount" : "pct";
    var adPct = Math.max(0, n(i.adPct));
    var adAmount = Math.max(0, n(i.adAmount));
    var targetMarginPct = Math.max(0, n(i.targetMarginPct));
    var cvrPct = Math.max(0, n(i.cvrPct));

    var fee = Math.round(pctOfPrice(price, feePct + payFeePct));
    var contribution = price - cost - shipping - fee;
    var contributionRate = price > 0 ? contribution / price : 0;

    var adCost = adMode === "pct" ? Math.round(pctOfPrice(price, adPct)) : Math.round(adAmount);
    var netProfit = contribution - adCost;
    var netMargin = price > 0 ? netProfit / price : 0;

    /* 손익분기 ROAS: 광고비 = 공헌이익이 되는 지점의 매출 ÷ 광고비 */
    var breakEvenRoas = contribution > 0 ? price / contribution : Infinity;
    var breakEvenAdCost = contribution > 0 ? contribution : 0;

    /* 현재 광고비 기준 실제 ROAS와 여유 */
    var currentRoas = adCost > 0 ? price / adCost : Infinity;
    var roasHeadroom = adCost > 0 && contribution > 0 ? (contribution - adCost) / adCost : 0;

    /* 판매가 계산: P(1 − feeRate − 광고비율 − 목표마진) = 원가+배송  (광고비율 모드)
                    P(1 − feeRate − 목표마진) = 원가+배송+광고비    (건당 모드) */
    var target = targetMarginPct / 100;

    function priceFor(margin, includeAd) {
      var fixed = cost + shipping;
      var variable = feeRate + margin + (adMode === "pct" ? adPct / 100 : 0);
      if (adMode === "amount" && includeAd) fixed += adAmount;
      var denom = 1 - variable;
      if (denom <= 0.0001) return null;
      var p = fixed / denom;
      return isFinite(p) && p > 0 ? p : null;
    }

    var targetPriceRaw = priceFor(target, true);
    var breakEvenPriceRaw = priceFor(0, true);
    var breakEvenPriceNoAdRaw = priceFor(0, false);

    var targetPriceRounded = targetPriceRaw ? Math.ceil(targetPriceRaw / 100) * 100 : null;
    var breakEvenPriceRounded = breakEvenPriceRaw ? Math.ceil(breakEvenPriceRaw / 100) * 100 : null;

    var atTarget = targetPriceRounded ? netAt(targetPriceRounded) : null;

    function netAt(p) {
      var f = Math.round(pctOfPrice(p, feePct + payFeePct));
      var c = p - cost - shipping - f;
      var a = adMode === "pct" ? Math.round(pctOfPrice(p, adPct)) : Math.round(adAmount);
      return {
        price: p,
        fee: f,
        contribution: c,
        adCost: a,
        net: c - a,
        margin: p > 0 ? (c - a) / p : 0
      };
    }

    /* 손익분기 CPC: 클릭 1회당 허용 광고비 = (건당 공헌이익 − 목표 순이익) × 전환율 */
    var cvr = cvrPct / 100;
    var maxCpc = cvr > 0 ? contribution * cvr : null;
    var maxCpcForTarget = cvr > 0 && price > 0 ? Math.max(0, contribution - price * target) * cvr : null;

    /* 지금 구조에서 목표 마진을 맞추려면 가격을 얼마나 올려야 하는가 */
    var priceGap = targetPriceRounded ? targetPriceRounded - price : null;

    /* 할인 시나리오 */
    var discounts = [0, 5, 10, 15, 20, 25].map(function (d) {
      var p = Math.round(price * (1 - d / 100));
      var r = netAt(p);
      return {
        discount: d / 100,
        price: p,
        net: r.net,
        margin: r.margin,
        isLoss: r.net < 0
      };
    });

    var level = "ok";
    if (price <= 0) level = "empty";
    else if (netProfit < 0) level = "loss";
    else if (netMargin < 0.05) level = "thin";
    else if (netMargin < target) level = "below-target";

    return {
      price: price,
      cost: cost,
      shipping: shipping,
      feePct: feePct,
      payFeePct: payFeePct,
      feeRate: feeRate,
      fee: fee,
      contribution: contribution,
      contributionRate: contributionRate,
      adMode: adMode,
      adPct: adPct,
      adAmount: adAmount,
      adCost: adCost,
      netProfit: netProfit,
      netMargin: netMargin,
      breakEvenRoas: breakEvenRoas,
      breakEvenAdCost: breakEvenAdCost,
      currentRoas: currentRoas,
      roasHeadroom: roasHeadroom,
      breakEvenPrice: breakEvenPriceRounded,
      breakEvenPriceNoAd: breakEvenPriceNoAdRaw ? Math.ceil(breakEvenPriceNoAdRaw / 100) * 100 : null,
      targetMarginPct: targetMarginPct,
      targetPriceRaw: targetPriceRaw,
      targetPrice: targetPriceRounded,
      profitAtTarget: atTarget ? atTarget.net : null,
      marginAtTarget: atTarget ? atTarget.margin : null,
      priceGap: priceGap,
      maxCpc: maxCpc,
      maxCpcForTarget: maxCpcForTarget,
      cvrPct: cvrPct,
      discounts: discounts,
      level: level
    };
  }

  var api = { compute: compute };
  global.CalcMargin = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
