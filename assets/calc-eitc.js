/* =========================================================
   CalcKit — 2026년 귀속 근로장려금·자녀장려금 계산 로직
   Pure functions only (no DOM).

   근거: 조세특례제한법 제100조의3(신청자격)·제100조의5(근로장려금 산정)
         ·제100조의7(결정·감액)·제100조의28·제100조의29(자녀장려금)
         조세특례제한법 시행령 별표 11(근로장려금 산정표)·별표 11의2(자녀장려금 산정표)

   근로장려금 (총급여액 등 기준, 부부합산)
     단독가구   점증 400만 미만 (×165/400) · 평탄 400만~900만 (165만)
                점감 900만~2,200만 (165만 − (x−900만)×165/1,300)
     홑벌이     점증 700만 미만 (×285/700) · 평탄 700만~1,400만 (285만)
                점감 1,400만~3,200만 (285만 − (x−1,400만)×285/1,800)
     맞벌이     점증 800만 미만 (×330/800) · 평탄 800만~1,700만 (330만)
                점감 1,700만~4,400만 (330만 − (x−1,700만)×330/2,700)

   자녀장려금 (부양자녀 1인당)
     홑벌이  2,100만 미만 100만 · 2,100만~7,000만 100만 − (x−2,100만)×50/4,900
     맞벌이  2,500만 미만 100만 · 2,500만~7,000만 100만 − (x−2,500만)×50/4,500

   공통
     · 총소득(신청자격) 7,000만원 미만(자녀장려금), 가구원 재산 2억 4천만원 미만
     · 재산 1억 7천만원 이상~2억 4천만원 미만이면 산정액의 50%만 지급
     · 기한 후 신청이면 산정액의 95%만 지급
     · 감액 후 1만 5천원 미만이면 0원, 점증구간 10만원 미만이면 10만원,
       점감구간 3만원 미만이면 3만원으로 결정(조특법 제100조의7③)
     · 자녀장려금은 연말정산에서 받은 자녀세액공제를 차감

   주의: 실제 지급액은 시행령 산정표(10만원·50만원 구간)로 확정되어
   이 연속식과 구간별로 수천 원 차이가 날 수 있습니다.
   ========================================================= */
(function (global) {
  "use strict";

  var RULES = {
    single: { cap: 22000000, max: 1650000, riseTo: 4000000, flatTo: 9000000 },
    one: { cap: 32000000, max: 2850000, riseTo: 7000000, flatTo: 14000000 },
    dual: { cap: 44000000, max: 3300000, riseTo: 8000000, flatTo: 17000000 },
    assetCap: 240000000,
    assetHalfFrom: 170000000,
    childCap: 70000000,
    childRiseOne: 21000000,
    childRiseDual: 25000000,
    childMax: 1000000,
    childMin: 500000,
    lateRate: 0.95,
    assetRate: 0.5,
    minNoPay: 15000,
    minRise: 100000,
    minFall: 30000
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function floorWon(v) {
    return Math.floor(n(v) + 1e-6);
  }

  function householdKey(h) {
    return h === "one" || h === "dual" ? h : "single";
  }

  /* 근로장려금 산식 (연속식) */
  function eitcRaw(hh, income) {
    var r = RULES[householdKey(hh)];
    var x = Math.max(0, n(income));
    if (x <= 0 || x >= r.cap) return { stage: x >= r.cap ? "none" : "none", amount: 0 };
    if (x < r.riseTo) return { stage: "rise", amount: x * r.max / r.riseTo };
    if (x < r.flatTo) return { stage: "flat", amount: r.max };
    return { stage: "fall", amount: r.max - (x - r.flatTo) * r.max / (r.cap - r.flatTo) };
  }

  /* 자녀장려금 1인당 산식 */
  function ctcPerChild(hh, income) {
    var key = householdKey(hh);
    if (key === "single") return 0;
    var x = Math.max(0, n(income));
    if (x >= RULES.childCap) return 0;
    var start = key === "dual" ? RULES.childRiseDual : RULES.childRiseOne;
    if (x < start) return RULES.childMax;
    var span = RULES.childCap - start;
    var amount = RULES.childMax - (x - start) * (RULES.childMax - RULES.childMin) / span;
    return Math.max(RULES.childMin, amount);
  }

  /* 최소 지급 규칙 (조특법 제100조의7③) */
  function applyMinimum(amount, stage) {
    var v = n(amount);
    if (!(v > 0)) return 0;
    if (v < RULES.minNoPay) return 0;
    if (stage === "rise" && v < RULES.minRise) return RULES.minRise;
    if (stage === "fall" && v < RULES.minFall) return RULES.minFall;
    if (stage === "flat" && v < RULES.minFall) return RULES.minFall;
    return floorWon(v);
  }

  /**
   * @param {Object} input
   *   household     'single' | 'one' | 'dual'
   *   income        number   총급여액 등 (부부합산, 근로·사업·종교인소득)
   *   children      number   부양자녀 수 (18세 미만)
   *   assets        number   가구원 재산 합계액
   *   late          boolean  기한 후 신청
   *   childTaxCredit number  연말정산 자녀세액공제 받은 금액 (자녀장려금에서 차감)
   */
  function compute(input) {
    var i = input || {};
    var hh = householdKey(i.household);
    var income = Math.max(0, n(i.income));
    var children = Math.max(0, Math.floor(n(i.children)));
    var assets = Math.max(0, n(i.assets));
    var late = !!i.late;
    var childTaxCredit = Math.max(0, n(i.childTaxCredit));

    var cap = RULES[hh].cap;
    var incomeOK = income > 0 && income < cap;
    var assetOK = assets < RULES.assetCap;
    var assetHalf = assets >= RULES.assetHalfFrom && assets < RULES.assetCap;

    var raw = eitcRaw(hh, income);
    var factor = (assetHalf ? RULES.assetRate : 1) * (late ? RULES.lateRate : 1);

    var eitc = incomeOK && assetOK ? applyMinimum(raw.amount * factor, raw.stage) : 0;

    /* 자녀장려금 */
    var childEligible = children > 0 && income > 0 && income < RULES.childCap && assetOK
      && (hh === "one" || hh === "dual");
    var perChild = childEligible ? ctcPerChild(hh, income) : 0;
    var childRaw = perChild * children;
    var childBeforeDeduct = childEligible ? floorWon(childRaw * factor) : 0;
    var childAfterDeduct = Math.max(0, childBeforeDeduct - (childEligible ? childTaxCredit : 0));
    var ctc = childEligible ? applyMinimum(childAfterDeduct, "flat") : 0;
    /* 자녀장려금은 감액 후 3만원 미만이면 0원, 3만원 이상~3만원 미만이면 3만원 */
    if (childEligible && childAfterDeduct > 0 && childAfterDeduct < RULES.minFall) ctc = RULES.minFall;
    if (childEligible && childAfterDeduct <= 0) ctc = 0;

    var total = eitc + ctc;

    return {
      household: hh,
      income: income,
      children: children,
      assets: assets,
      late: late,
      childTaxCredit: childTaxCredit,
      cap: cap,
      incomeOK: incomeOK,
      assetOK: assetOK,
      assetHalf: assetHalf,
      factor: factor,
      stage: raw.stage,
      rawAmount: floorWon(raw.amount),
      eitc: eitc,
      childEligible: childEligible,
      perChild: floorWon(perChild),
      childBeforeDeduct: childBeforeDeduct,
      childAfterDeduct: floorWon(childAfterDeduct),
      ctc: ctc,
      total: total,
      maxPossible: RULES[hh].max,
      remainingToMax: Math.max(0, RULES[hh].max - eitc)
    };
  }

  /* 가구유형·소득별 지급액 곡선 */
  function curve(household, step) {
    var r = RULES[householdKey(household)];
    var inc = Math.max(500000, n(step) || 1000000);
    var out = [];
    for (var x = 0; x <= r.cap; x += inc) {
      var e = eitcRaw(household, x);
      var stage = e.stage;
      var amount = applyMinimum(e.amount, stage);
      out.push({ income: x, eitc: amount, stage: stage });
    }
    return out;
  }

  /* 세 가구유형을 같은 소득에서 비교 */
  function compare(income) {
    var x = Math.max(0, n(income));
    return ["single", "one", "dual"].map(function (hh) {
      var e = eitcRaw(hh, x);
      return { household: hh, eitc: applyMinimum(e.amount, e.stage), stage: e.stage };
    });
  }

  var api = {
    RULES: RULES,
    eitcRaw: eitcRaw,
    ctcPerChild: ctcPerChild,
    applyMinimum: applyMinimum,
    compute: compute,
    curve: curve,
    compare: compare
  };

  global.CalcEitc = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
