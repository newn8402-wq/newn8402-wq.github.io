/* =========================================================
   CalcKit — 2026년 귀속 연말정산 환급액 추정 로직
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.

   근거 (2026년 귀속 = 2026.1.1.~12.31. 소득, 2027년 2월 정산)
     · 소득세법 제47조 근로소득공제, 제50조 기본공제, 제51조 추가공제,
       제52조 종합소득공제, 제55조 기본세율, 제59조 자녀세액공제,
       제59조의2 출산·입양세액공제, 제59조의3 연금계좌세액공제,
       제59조의4 특별세액공제(보험료·의료비·교육비·기부금·표준세액공제),
       제59조의5 근로소득세액공제
     · 조세특례제한법 제92조 혼인세액공제, 제95조의2 월세액 세액공제(별도 계산기),
       제126조의2 신용카드 등 사용금액 소득공제
     · 국세청 2026.12.16. 보도참고자료 「연말정산 꼼꼼하게 챙겨서 혜택으로 돌려받으세요」
       — 2026년 귀속 개정: 신용카드 기본한도 자녀 수 가산, 교육비 학원비 확대,
         자녀세액공제 나이요건 9세 이상(경과규정), 월세 맞벌이 각각 공제
     · 4대보험료: 보건복지부·국민연금공단·근로복지공단 2026년 고시 요율
       (연봉 계산기와 같은 값: 국민연금 4.75%, 건강보험 3.595%,
        장기요양 건강보험료의 13.14%, 고용보험 0.9%)

   주의: 실제 연말정산은 원천징수영수증의 기납부세액과 회사·간소화자료 기준으로
   확정됩니다. 이 모델은 추정치입니다.
   ========================================================= */
(function (global) {
  "use strict";

  /* 2026년 귀속 종합소득세 기본세율 (8구간) */
  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, progressive: 0 },
    { upTo: 50000000, rate: 0.15, progressive: 1260000 },
    { upTo: 88000000, rate: 0.24, progressive: 5760000 },
    { upTo: 150000000, rate: 0.35, progressive: 15440000 },
    { upTo: 300000000, rate: 0.38, progressive: 19940000 },
    { upTo: 500000000, rate: 0.40, progressive: 25940000 },
    { upTo: 1000000000, rate: 0.42, progressive: 35940000 },
    { upTo: Infinity, rate: 0.45, progressive: 65940000 }
  ];

  var RULES = {
    earnedDeductionCap: 20000000,
    basicDeduction: 1500000,          /* 1인당 기본공제 */
    seniorDeduction: 1000000,         /* 70세 이상 경로우대 */
    disabledDeduction: 2000000,       /* 장애인 */
    singleParentDeduction: 1000000,   /* 한부모 */
    standardTaxCredit: 130000,        /* 표준세액공제 (특별세액공제 미신청 시) */
    localTaxRate: 0.1,
    /* 4대보험 (근로자 부담) */
    pension: 0.0475,
    pensionMin: 410000,
    pensionMax: 6590000,
    health: 0.03595,
    careRatio: 0.9448 / 7.19,
    employment: 0.009,
    /* 신용카드 등 */
    cardThresholdRate: 0.25,
    cardRateCredit: 0.15,
    cardRateDebit: 0.30,
    cardRateMarket: 0.40,
    cardRateTransit: 0.40,
    /* 세액공제 */
    pensionCreditCap: 9000000,        /* 연금저축 600만 + IRP 등 300만 */
    pensionCreditRateLow: 0.15,       /* 총급여 5,500만 이하 (지방세 포함 16.5%) */
    pensionCreditRateHigh: 0.12,      /* 총급여 5,500만 초과 (지방세 포함 13.2%) */
    insuranceCreditCap: 1000000,
    insuranceCreditRate: 0.12,
    insuranceCreditRateDisabled: 0.15,
    medicalCap: 7000000,              /* 일반 의료비 한도 */
    medicalThresholdRate: 0.03,
    medicalRate: 0.15,
    medicalRatePremature: 0.20,
    medicalRateInfertility: 0.30,
    eduRate: 0.15,
    eduCapSchool: 3000000,            /* 취학 전·초중고 1인당 */
    eduCapCollege: 9000000,           /* 대학생 1인당 */
    donationLowRate: 0.15,
    donationHighRate: 0.30,
    donationHighLimit: 10000000,
    rentLoanRate: 0.40,               /* 주택임차차입금 원리금상환액 */
    rentLoanCap: 3000000,
    /* 자녀세액공제 (2026년: 9세 이상) */
    childCredit1: 250000,
    childCredit2: 550000,
    childCreditExtra: 400000,
    /* 출산·입양세액공제 */
    birthCredit: { first: 300000, second: 500000, third: 700000 },
    marriageCredit: 500000
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function floorWon(v) {
    return Math.floor(n(v) + 1e-6);
  }

  /* ---------- 기본 계산 ---------- */

  function earnedIncomeDeduction(totalSalary) {
    var s = Math.max(0, n(totalSalary));
    var d;
    if (s <= 5000000) d = s * 0.7;
    else if (s <= 15000000) d = 3500000 + (s - 5000000) * 0.4;
    else if (s <= 45000000) d = 7500000 + (s - 15000000) * 0.15;
    else if (s <= 100000000) d = 12000000 + (s - 45000000) * 0.05;
    else d = 14750000 + (s - 100000000) * 0.02;
    return Math.min(RULES.earnedDeductionCap, Math.round(d));
  }

  function bracketFor(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i].upTo) return i;
    }
    return BRACKETS.length - 1;
  }

  function taxOf(taxBase) {
    var b = Math.max(0, Math.round(n(taxBase)));
    if (b <= 0) return 0;
    var idx = bracketFor(b);
    return Math.max(0, Math.round(b * BRACKETS[idx].rate - BRACKETS[idx].progressive));
  }

  /* 근로소득세액공제 (소득세법 제59조의5, 한도는 총급여 구간별) */
  function earnedTaxCredit(grossTax, totalSalary) {
    var tax = Math.max(0, n(grossTax));
    var credit = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
    var limit;
    if (totalSalary <= 33000000) limit = 740000;
    else if (totalSalary <= 70000000) limit = 660000;
    else if (totalSalary <= 120000000) limit = 500000;
    else limit = 200000;
    return Math.min(Math.round(credit), limit);
  }

  /* 자녀세액공제 (2026년 귀속: 9세 이상 자녀 기준) */
  function childTaxCredit(count) {
    var c = Math.max(0, Math.floor(n(count)));
    if (c <= 0) return 0;
    if (c === 1) return RULES.childCredit1;
    if (c === 2) return RULES.childCredit2;
    return RULES.childCredit2 + (c - 2) * RULES.childCreditExtra;
  }

  /* 4대보험료 소득공제 (본인 부담분, 연간) */
  function socialInsurance(totalSalary) {
    var monthly = Math.max(0, n(totalSalary)) / 12;
    var base = Math.min(RULES.pensionMax, Math.max(RULES.pensionMin, monthly));
    if (monthly <= 0) base = 0;
    var pension = Math.round(base * RULES.pension) * 12;
    var health = Math.round(monthly * RULES.health) * 12;
    var care = Math.round(Math.round(monthly * RULES.health) * RULES.careRatio) * 12;
    var employment = Math.round(monthly * RULES.employment) * 12;
    return {
      monthlyTaxable: monthly,
      pension: pension,
      health: health,
      care: care,
      employment: employment,
      total: pension + health + care + employment
    };
  }

  /* 신용카드 등 사용금액 소득공제 (조특법 제126조의2) */
  function cardDeduction(input, totalSalary) {
    var i = input || {};
    var credit = Math.max(0, n(i.credit));
    var debit = Math.max(0, n(i.debit));
    var market = Math.max(0, n(i.market));
    var transit = Math.max(0, n(i.transit));
    var children = Math.max(0, Math.floor(n(i.children)));
    var sum = credit + debit + market + transit;
    var threshold = Math.max(0, n(totalSalary)) * RULES.cardThresholdRate;

    if (sum <= threshold || sum <= 0) {
      return {
        sum: sum, threshold: threshold, eligible: 0,
        usedCredit: 0, usedDebit: 0, usedMarket: 0, usedTransit: 0,
        deduction: 0, basicCap: 0, extraCap: 0, extra: 0, total: 0
      };
    }

    /* 최저사용금액(25%)은 공제율이 낮은 결제수단부터 채운다 */
    var rem = threshold;
    var takeCredit = Math.min(credit, rem); rem -= takeCredit;
    var takeDebit = Math.min(debit, rem); rem -= takeDebit;
    var takeMarket = Math.min(market, rem); rem -= takeMarket;
    var takeTransit = Math.min(transit, rem);

    var usedCredit = credit - takeCredit;
    var usedDebit = debit - takeDebit;
    var usedMarket = market - takeMarket;
    var usedTransit = transit - takeTransit;
    var deduction = usedCredit * RULES.cardRateCredit
      + usedDebit * RULES.cardRateDebit
      + usedMarket * RULES.cardRateMarket
      + usedTransit * RULES.cardRateTransit;

    /* 기본한도: 총급여 7천만 이하 300만 / 초과 250만 + 자녀 1명당 50만·25만 (최대 100만·50만) */
    var base = totalSalary <= 70000000 ? 3000000 : 2500000;
    var perChild = totalSalary <= 70000000 ? 500000 : 250000;
    var childCap = totalSalary <= 70000000 ? 1000000 : 500000;
    var basicCap = base + Math.min(childCap, children * perChild);
    var extraCap = totalSalary <= 70000000 ? 3000000 : 2000000;
    var extraPool = usedMarket * RULES.cardRateMarket + usedTransit * RULES.cardRateTransit;

    var basic = Math.min(deduction, basicCap);
    var extra = Math.min(Math.max(0, deduction - basicCap), Math.min(extraPool, extraCap));
    var total = basic + extra;

    return {
      sum: sum,
      threshold: threshold,
      eligible: sum - threshold,
      usedCredit: usedCredit,
      usedDebit: usedDebit,
      usedMarket: usedMarket,
      usedTransit: usedTransit,
      deduction: Math.round(deduction),
      basicCap: basicCap,
      extraCap: extraCap,
      extra: Math.round(extra),
      total: Math.round(total)
    };
  }

  /* 의료비 세액공제 (소득세법 제59조의4②) */
  function medicalCredit(input, totalSalary) {
    var i = input || {};
    var general = Math.max(0, n(i.general));
    var special = Math.max(0, n(i.special));           /* 본인·6세 이하·65세 이상·장애인 */
    var premature = Math.max(0, n(i.premature));       /* 미숙아·선천성이상아 */
    var infertility = Math.max(0, n(i.infertility));   /* 난임시술비 */
    var threshold = Math.max(0, n(totalSalary)) * RULES.medicalThresholdRate;
    var total = general + special + premature + infertility;
    if (total <= threshold) {
      return {
        threshold: threshold, total: total, base: 0, generalBase: 0,
        specialBase: 0, credit: 0, creditGeneral: 0, creditSpecial: 0
      };
    }
    var generalBase = Math.min(Math.max(0, general - threshold), RULES.medicalCap);
    var deficit = Math.max(0, threshold - general);     /* 일반의료비가 문턱에 못 미친 금액 */
    var specialBase = Math.max(0, special - deficit);
    var prematureBase = Math.max(0, premature);
    var infertilityBase = Math.max(0, infertility);
    /* 미숙아·난임은 일반·특수 의료비 합계가 문턱에 못 미치면 그 부족액을 뺀다 */
    var afterSpecial = Math.max(0, threshold - general - special);
    if (afterSpecial > 0) {
      prematureBase = Math.max(0, prematureBase - afterSpecial);
      infertilityBase = Math.max(0, infertilityBase - afterSpecial);
    }
    var creditGeneral = generalBase * RULES.medicalRate;
    var creditSpecial = specialBase * RULES.medicalRate;
    var creditPremature = prematureBase * RULES.medicalRatePremature;
    var creditInfertility = infertilityBase * RULES.medicalRateInfertility;
    return {
      threshold: threshold,
      total: total,
      generalBase: Math.round(generalBase),
      specialBase: Math.round(specialBase),
      base: Math.round(generalBase + specialBase + prematureBase + infertilityBase),
      creditGeneral: Math.round(creditGeneral),
      creditSpecial: Math.round(creditSpecial),
      credit: Math.round(creditGeneral + creditSpecial + creditPremature + creditInfertility)
    };
  }

  /* 교육비 세액공제 (소득세법 제59조의4③) */
  function educationCredit(input) {
    var i = input || {};
    var self = Math.max(0, n(i.self));
    var schoolChildren = Math.max(0, Math.floor(n(i.schoolChildren)));
    var schoolCost = Math.max(0, n(i.schoolCost));
    var collegeChildren = Math.max(0, Math.floor(n(i.collegeChildren)));
    var collegeCost = Math.max(0, n(i.collegeCost));
    var schoolBase = Math.min(schoolCost, schoolChildren * RULES.eduCapSchool);
    var collegeBase = Math.min(collegeCost, collegeChildren * RULES.eduCapCollege);
    var base = self + schoolBase + collegeBase;
    return {
      self: self,
      schoolBase: Math.round(schoolBase),
      collegeBase: Math.round(collegeBase),
      base: Math.round(base),
      credit: Math.round(base * RULES.eduRate)
    };
  }

  /* 기부금 세액공제 (1천만원 이하 15%, 초과 30%) */
  function donationCredit(amount) {
    var a = Math.max(0, n(amount));
    var low = Math.min(a, RULES.donationHighLimit) * RULES.donationLowRate;
    var high = Math.max(0, a - RULES.donationHighLimit) * RULES.donationHighRate;
    return { base: Math.round(a), credit: Math.round(low + high) };
  }

  /* 기납부세액 자동 추정: 간이세액표를 단순화한 모델
     (근로소득공제 + 기본공제 + 4대보험료만 반영한 연간 소득세 × 1.1)
     실제 기납부세액은 원천징수영수증의 기납부세액으로 확인해야 한다. */
  function estimateWithholding(totalSalary, dependents) {
    var salary = Math.max(0, n(totalSalary));
    var deps = Math.max(1, Math.floor(n(dependents) || 1));
    var earnedIncome = Math.max(0, salary - earnedIncomeDeduction(salary));
    var social = socialInsurance(salary);
    var taxBase = Math.max(0, earnedIncome - RULES.basicDeduction * deps - social.total);
    var gross = taxOf(taxBase);
    var credit = earnedTaxCredit(gross, salary);
    var tax = Math.max(0, gross - credit);
    return Math.round(tax * (1 + RULES.localTaxRate));
  }

  /**
   * @param {Object} input
   *   totalSalary      number   총급여 (비과세 제외)
   *   dependents       number   부양가족 수 (본인 포함)
   *   children         number   부양자녀 수 (20세 이하)
   *   childCreditCount number   자녀세액공제 대상 (2026년 9세 이상)
   *   seniors          number   70세 이상 부양가족 수
   *   disabled         number   장애인 수
   *   singleParent     boolean  한부모
   *   birthCredit      'none'|'first'|'second'|'third'
   *   married          boolean  2026년 혼인신고
   *   insuranceMode    'auto'|'manual'
   *   pensionPaid/healthPaid/employmentPaid number  (manual)
   *   card             {credit, debit, market, transit}
   *   medical          {general, special, premature, infertility}
   *   education        {self, schoolChildren, schoolCost, collegeChildren, collegeCost}
   *   pensionAccount   number   연금저축·IRP 납입액
   *   insurance        {general, disabled}
   *   donation         number
   *   rentLoan         number   주택임차차입금 원리금상환액
   *   withholdingMode  'auto'|'manual'
   *   withholding      number   기납부세액 (manual)
   */
  function compute(input) {
    var i = input || {};
    var totalSalary = Math.max(0, n(i.totalSalary));
    var dependents = Math.max(1, Math.floor(n(i.dependents) || 1));
    var children = Math.max(0, Math.floor(n(i.children)));
    var childCreditCount = Math.max(0, Math.floor(n(i.childCreditCount)));
    var seniors = Math.max(0, Math.floor(n(i.seniors)));
    var disabled = Math.max(0, Math.floor(n(i.disabled)));
    var singleParent = !!i.singleParent;
    var birth = i.birthCredit || "none";
    var married = !!i.married;

    var earnedDeduction = earnedIncomeDeduction(totalSalary);
    var earnedIncome = Math.max(0, totalSalary - earnedDeduction);

    /* 인적공제 */
    var basic = RULES.basicDeduction * dependents;
    var seniorDed = RULES.seniorDeduction * seniors;
    var disabledDed = RULES.disabledDeduction * disabled;
    var singleDed = singleParent ? RULES.singleParentDeduction : 0;
    var personalDeduction = Math.min(earnedIncome, basic + seniorDed + disabledDed + singleDed);

    /* 연금·건강·고용보험료 */
    var auto = socialInsurance(totalSalary);
    var insuranceMode = i.insuranceMode === "manual" ? "manual" : "auto";
    var pensionPaid = insuranceMode === "manual" ? Math.max(0, n(i.pensionPaid)) : auto.pension;
    var healthPaid = insuranceMode === "manual" ? Math.max(0, n(i.healthPaid)) : auto.health + auto.care;
    var employmentPaid = insuranceMode === "manual" ? Math.max(0, n(i.employmentPaid)) : auto.employment;
    var insuranceDeduction = Math.min(
      Math.max(0, earnedIncome - personalDeduction),
      pensionPaid + healthPaid + employmentPaid
    );

    /* 주택임차차입금 원리금상환액 40%, 300만원 한도 */
    var rentLoanBase = Math.min(Math.max(0, n(i.rentLoan)) * RULES.rentLoanRate, RULES.rentLoanCap);

    /* 신용카드 등 */
    var card = cardDeduction({
      credit: i.card && i.card.credit,
      debit: i.card && i.card.debit,
      market: i.card && i.card.market,
      transit: i.card && i.card.transit,
      children: children
    }, totalSalary);

    var incomeDeductions = personalDeduction + insuranceDeduction + rentLoanBase + card.total;
    var taxBase = Math.max(0, Math.round(earnedIncome - incomeDeductions));
    var grossTax = taxOf(taxBase);
    var bracketIndex = bracketFor(taxBase);
    var marginalRate = taxBase > 0 ? BRACKETS[bracketIndex].rate : 0;

    /* 세액공제 */
    var creditEarned = earnedTaxCredit(grossTax, totalSalary);
    var creditChild = childTaxCredit(childCreditCount);
    var creditBirth = RULES.birthCredit[birth] || 0;
    var creditMarriage = married ? RULES.marriageCredit : 0;

    var pensionBase = Math.min(Math.max(0, n(i.pensionAccount)), RULES.pensionCreditCap);
    var pensionRate = totalSalary <= 55000000 ? RULES.pensionCreditRateLow : RULES.pensionCreditRateHigh;
    var creditPension = Math.round(pensionBase * pensionRate);

    var insGeneral = Math.min(Math.max(0, n(i.insurance && i.insurance.general)), RULES.insuranceCreditCap);
    var insDisabled = Math.min(Math.max(0, n(i.insurance && i.insurance.disabled)), RULES.insuranceCreditCap);
    var creditInsurance = Math.round(insGeneral * RULES.insuranceCreditRate + insDisabled * RULES.insuranceCreditRateDisabled);

    var medical = medicalCredit(i.medical, totalSalary);
    var education = educationCredit(i.education);
    var donation = donationCredit(i.donation);

    var specialCredits = creditInsurance + medical.credit + education.credit + donation.credit;
    var creditStandard = specialCredits <= 0 ? RULES.standardTaxCredit : 0;

    var creditBeforeCap = creditEarned + creditChild + creditBirth + creditMarriage
      + creditPension + specialCredits + creditStandard;
    var totalCredit = Math.min(grossTax, creditBeforeCap);
    var incomeTax = Math.max(0, grossTax - totalCredit);
    var localTax = Math.round(incomeTax * RULES.localTaxRate);
    var totalTax = incomeTax + localTax;

    /* 기납부 / 환급 */
    var withholdingMode = i.withholdingMode === "manual" ? "manual" : "auto";
    var withholding = withholdingMode === "manual"
      ? Math.max(0, n(i.withholding))
      : estimateWithholding(totalSalary, dependents);
    var balance = withholding - totalTax;   /* + 환급, − 추가납부 */
    var refund = balance > 0 ? balance : 0;
    var extraPay = balance < 0 ? -balance : 0;

    var effectiveRate = totalSalary > 0 ? totalTax / totalSalary : 0;
    var deductionTotal = incomeDeductions + totalCredit;

    return {
      totalSalary: totalSalary,
      earnedDeduction: earnedDeduction,
      earnedIncome: earnedIncome,
      personalDeduction: personalDeduction,
      basicDeduction: basic,
      seniorDeduction: seniorDed,
      disabledDeduction: disabledDed,
      singleParentDeduction: singleDed,
      pensionPaid: pensionPaid,
      healthPaid: healthPaid,
      employmentPaid: employmentPaid,
      socialTotal: pensionPaid + healthPaid + employmentPaid,
      insuranceDeduction: insuranceDeduction,
      rentLoanBase: Math.round(rentLoanBase),
      rentLoanInput: Math.max(0, n(i.rentLoan)),
      card: card,
      incomeDeductions: Math.round(incomeDeductions),
      taxBase: taxBase,
      bracketIndex: bracketIndex,
      marginalRate: marginalRate,
      grossTax: grossTax,
      creditEarned: creditEarned,
      creditChild: creditChild,
      creditBirth: creditBirth,
      creditMarriage: creditMarriage,
      creditPension: creditPension,
      pensionBase: pensionBase,
      pensionRate: pensionRate,
      creditInsurance: creditInsurance,
      medical: medical,
      education: education,
      donation: donation,
      specialCredits: specialCredits,
      creditStandard: creditStandard,
      creditBeforeCap: creditBeforeCap,
      totalCredit: totalCredit,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      withholdingMode: withholdingMode,
      withholding: withholding,
      balance: balance,
      refund: refund,
      extraPay: extraPay,
      resultType: balance > 0 ? "refund" : balance < 0 ? "pay" : "even",
      effectiveRate: effectiveRate,
      deductionTotal: Math.round(deductionTotal),
      dependents: dependents,
      children: children,
      childCreditCount: childCreditCount
    };
  }

  /* 총급여 구간별 결정세액·환급 미리보기 */
  function ladder(input, salaries) {
    var list = salaries || [30000000, 40000000, 50000000, 60000000, 80000000, 100000000];
    var current = Math.max(0, n(input && input.totalSalary));
    if (current > 0 && list.indexOf(current) === -1) list = list.concat([current]);
    list = list.slice().sort(function (a, b) { return a - b; });
    return list.map(function (s) {
      var merged = {};
      for (var k in input) if (Object.prototype.hasOwnProperty.call(input, k)) merged[k] = input[k];
      merged.totalSalary = s;
      var r = compute(merged);
      return {
        salary: s,
        taxBase: r.taxBase,
        totalTax: r.totalTax,
        refund: r.refund,
        extraPay: r.extraPay,
        isCurrent: s === current
      };
    });
  }

  var api = {
    BRACKETS: BRACKETS,
    RULES: RULES,
    earnedIncomeDeduction: earnedIncomeDeduction,
    bracketFor: bracketFor,
    taxOf: taxOf,
    earnedTaxCredit: earnedTaxCredit,
    childTaxCredit: childTaxCredit,
    socialInsurance: socialInsurance,
    cardDeduction: cardDeduction,
    medicalCredit: medicalCredit,
    educationCredit: educationCredit,
    donationCredit: donationCredit,
    estimateWithholding: estimateWithholding,
    compute: compute,
    ladder: ladder
  };

  global.CalcYearend = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
