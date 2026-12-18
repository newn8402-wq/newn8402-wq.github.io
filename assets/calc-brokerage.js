/* =========================================================
   CalcKit — 부동산 중개보수(복비) 계산 로직
   Pure functions only (no DOM).

   근거: 공인중개사법 시행규칙 제20조·별표 1(주택 중개보수 상한요율,
   2021.10.19 신설), 같은 규칙 제20조 제4항(주거용 오피스텔), 별표 2(주택 외).
   요율·한도는 2026년 12월 현재 시행본 그대로입니다.

   주택 매매·교환 상한요율
     5천만원 미만        0.6%  (한도 25만원)
     5천만원~2억원 미만  0.5%  (한도 80만원)
     2억원~9억원 미만    0.4%
     9억원~12억원 미만   0.5%
     12억원~15억원 미만  0.6%
     15억원 이상         0.7%
   주택 임대차 상한요율
     5천만원 미만        0.5%  (한도 20만원)
     5천만원~1억원 미만  0.4%  (한도 30만원)
     1억원~6억원 미만    0.3%
     6억원~12억원 미만   0.4%
     12억원~15억원 미만  0.5%
     15억원 이상         0.6%

   임대차 거래금액 = 보증금 + 월세 × 100
     계산한 금액이 5천만원 미만이면 보증금 + 월세 × 70 으로 다시 계산합니다.
   주거용 오피스텔(전용 85㎡ 이하 + 입식 부엌·수세식 화장실·목욕시설):
     매매·교환 0.5%, 임대차 0.4%
   그 밖의 상가·토지 등: 0.9% 이내에서 협의 (법정 한도)

   중개보수는 거래 당사자 쌍방이 각각 부담하고, 일반과세자 사무소는 부가세 10%를 따로 받습니다.
   ========================================================= */
(function (global) {
  "use strict";

  var VAT_RATE = 0.10;
  var OTHER_RATE = 0.009;
  var OFFICETEL_RATE = { sale: 0.005, lease: 0.004 };
  var LOW_THRESHOLD = 50000000;

  var BANDS = {
    house: {
      sale: [
        { lt: 50000000, rate: 0.006, cap: 250000 },
        { lt: 200000000, rate: 0.005, cap: 800000 },
        { lt: 900000000, rate: 0.004, cap: 0 },
        { lt: 1200000000, rate: 0.005, cap: 0 },
        { lt: 1500000000, rate: 0.006, cap: 0 },
        { lt: Infinity, rate: 0.007, cap: 0 }
      ],
      lease: [
        { lt: 50000000, rate: 0.005, cap: 200000 },
        { lt: 100000000, rate: 0.004, cap: 300000 },
        { lt: 600000000, rate: 0.003, cap: 0 },
        { lt: 1200000000, rate: 0.004, cap: 0 },
        { lt: 1500000000, rate: 0.005, cap: 0 },
        { lt: Infinity, rate: 0.006, cap: 0 }
      ]
    }
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function won(v) {
    return Math.round(n(v));
  }

  function kindOf(k) {
    return k === "lease" ? "lease" : "sale";
  }

  function targetOf(t) {
    if (t === "officetel" || t === "other") return t;
    return "house";
  }

  /** 임대차 거래금액 (보증금 + 월세×100, 5천만원 미만이면 ×70) */
  function leaseAmount(deposit, monthly) {
    var d = Math.max(0, n(deposit));
    var m = Math.max(0, n(monthly));
    var a = d + m * 100;
    if (a < LOW_THRESHOLD) a = d + m * 70;
    return Math.round(a);
  }

  function dealAmount(input) {
    var i = input || {};
    if (kindOf(i.kind) === "lease") return leaseAmount(i.deposit, i.monthly);
    return Math.max(0, won(i.price));
  }

  /** 적용 상한요율과 한도액 */
  function rateFor(kind, target, amount) {
    var k = kindOf(kind);
    var t = targetOf(target);
    var a = Math.max(0, n(amount));

    if (t === "other") {
      return { rate: OTHER_RATE, cap: 0, band: -1, negotiated: true };
    }
    if (t === "officetel") {
      return { rate: OFFICETEL_RATE[k], cap: 0, band: -1, negotiated: false };
    }
    var list = BANDS.house[k];
    var prev = 0;
    for (var idx = 0; idx < list.length; idx++) {
      if (a < list[idx].lt) {
        return { rate: list[idx].rate, cap: list[idx].cap, band: idx, lo: prev, hi: list[idx].lt, negotiated: false };
      }
      prev = list[idx].lt;
    }
    return { rate: list[list.length - 1].rate, cap: 0, band: list.length - 1, lo: prev, hi: Infinity, negotiated: false };
  }

  /** 요율표 (표 렌더링용) */
  function bands(kind, target) {
    var k = kindOf(kind);
    var t = targetOf(target);
    var out = [];
    var prev = 0;
    var i;
    if (t === "house") {
      var list = BANDS.house[k];
      for (i = 0; i < list.length; i++) {
        out.push({ lo: prev, hi: list[i].lt, rate: list[i].rate, cap: list[i].cap });
        prev = list[i].lt;
      }
      return out;
    }
    if (t === "officetel") {
      return [{ lo: 0, hi: Infinity, rate: OFFICETEL_RATE[k], cap: 0 }];
    }
    return [{ lo: 0, hi: Infinity, rate: OTHER_RATE, cap: 0, negotiated: true }];
  }

  function clampCap(value, cap) {
    var v = won(value);
    if (cap > 0 && v > cap) return cap;
    return v;
  }

  /**
   * @param {Object} input
   *   kind    'sale' | 'lease'
   *   target  'house' | 'officetel' | 'other'
   *   price   number  매매가 (매매일 때)
   *   deposit number  보증금 (임대차일 때)
   *   monthly number  월세 (임대차일 때)
   *   vat     boolean 부가세 포함 여부 표시 (기본 true)
   *   rate    number  협의 요율 % (0이면 미입력)
   */
  function compute(input) {
    var i = input || {};
    var kind = kindOf(i.kind);
    var target = targetOf(i.target);
    var amount = dealAmount(i);
    var spec = rateFor(kind, target, amount);

    var fee = clampCap(amount * spec.rate, spec.cap);
    var vat = won(fee * VAT_RATE);
    var feeWithVat = fee + vat;

    var negotiatedRate = Math.max(0, n(i.rate));
    var negotiatedFee = negotiatedRate > 0 ? won(amount * negotiatedRate / 100) : 0;
    var overCap = spec.cap > 0 && negotiatedFee > spec.cap;
    var overLimit = negotiatedFee > fee && !overCap;

    var table = bands(kind, target).map(function (b) {
      var top = b.hi === Infinity ? Math.max(b.lo, 100000000) : b.hi - 1;
      return {
        lo: b.lo, hi: b.hi, rate: b.rate, cap: b.cap,
        topAmount: top,
        topFee: clampCap(top * b.rate, b.cap)
      };
    });

    return {
      kind: kind,
      target: target,
      amount: amount,
      rate: spec.rate,
      cap: spec.cap,
      band: spec.band,
      negotiatedOnly: !!spec.negotiated,
      fee: fee,
      vat: vat,
      feeWithVat: feeWithVat,
      both: fee * 2,
      bothWithVat: feeWithVat * 2,
      monthlyMultiplier: kind === "lease" && (Math.max(0, n(i.deposit)) + Math.max(0, n(i.monthly)) * 100) < LOW_THRESHOLD ? 70 : 100,
      negotiated: {
        rate: negotiatedRate,
        fee: negotiatedFee,
        vat: won(negotiatedFee * VAT_RATE),
        feeWithVat: negotiatedFee + won(negotiatedFee * VAT_RATE),
        overCap: overCap,
        overLimit: overLimit,
        ratio: fee > 0 ? negotiatedFee / fee : 0
      },
      table: table
    };
  }

  var api = {
    VAT_RATE: VAT_RATE,
    OTHER_RATE: OTHER_RATE,
    OFFICETEL_RATE: OFFICETEL_RATE,
    LOW_THRESHOLD: LOW_THRESHOLD,
    leaseAmount: leaseAmount,
    dealAmount: dealAmount,
    rateFor: rateFor,
    bands: bands,
    compute: compute
  };

  global.CalcBrokerage = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
