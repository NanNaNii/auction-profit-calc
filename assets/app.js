/* ============================================================
   2026 부동산 경매 순수익·취득세·대출이자 계산기
   계산 엔진 + 화면 연결
   외부 라이브러리 없음. 모든 계산은 브라우저 안에서만 이루어지며
   서버로 전송되는 값은 없습니다.

   기준 (2026년 12월 현행 · 지방세법·소득세법·공인중개사법 시행규칙)
   - 취득세 (지방세법 제11조·제13조의2, 2026년 현행)
     · 무주택·1주택(비조정지역 2주택): 6억 원 이하 1%,
       6억 초과 9억 이하 (취득가액 × 2/3억 − 3)%, 9억 원 초과 3%
       (소수점 다섯째 자리 반올림해 넷째 자리까지)
     · 조정대상지역 2주택(비조정지역 3주택): 8%
     · 3주택 이상(조정 3주택+)·법인·비조정 4주택 이상: 12%
     · 비주거용 상가·토지 등 유상취득: 4%
     · 지방교육세: 일반세율 구간은 취득세율의 1/10, 8%·12% 중과는 0.4%
     · 농어촌특별세: 전용면적 85㎡ 이하 주택은 비과세, 85㎡ 초과 주택은
       일반 0.2% · 8% 중과 0.6% · 12% 중과 1.0%
       (비주거용은 0.2% 항상 포함 → 합계 4.6%)
     · 세목별 10원 미만 절사
   - 경락잔금대출: 낙찰가 × LTV% 또는 직접 입력, 단리 이자
     (대출금액 × 연이자율 × 보유개월/12, 보유기간 동안 대출금 전액 유지 가정)
   - 매도 중개수수료 (공인중개사법 시행규칙 별표 1 · 주택 매매 상한요율)
     · 5천만 원 미만 0.6%(한도 25만 원) · 5천만~2억 원 0.5%(한도 80만 원)
     · 2억~9억 원 0.4% · 9억~12억 원 0.5% · 12억~15억 원 0.6%
     · 15억 원 이상 0.7% · 주택 외 중개대상물 0.9% 이내 협의(상한 0.9% 적용)
     · 중개보수는 부가가치세 별도
   - 양도소득세는 계산에 포함하지 않고 안내 문구로만 다룹니다.
     (주택 1년 미만 70% · 1~2년 60% · 2년 이상 기본세율 6~45%,
      토지·상가 등 기타 부동산 1년 미만 50% · 1~2년 40% · 2년 이상 기본세율)

   ※ 화면의 샘플은 계산기를 체험하기 위한 가상의 예시입니다.
   ============================================================ */

(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.AP = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', api._boot);
    } else {
      api._boot();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ------------------------------------------------------------
     1. 2026년 기준값 (금액: 원, 세율: % 숫자)
     ------------------------------------------------------------ */
  var LIMITS = {
    REF_YEAR: 2026,

    ACQ_BRACKET_LOW: 600000000,     // 6억 원 이하 1%
    ACQ_BRACKET_HIGH: 900000000,    // 9억 원 초과 3%
    ACQ_1HOUSE_LOW: 1,              // 1%
    ACQ_1HOUSE_HIGH: 3,             // 3%
    ACQ_TWO: 8,                     // 조정지역 2주택 · 비조정 3주택
    ACQ_HEAVY: 12,                  // 3주택 이상 · 법인
    ACQ_COMMERCIAL: 4,              // 비주거용 상가·토지
    EDU_TWO: 0.4,
    EDU_HEAVY: 0.4,
    EDU_COMMERCIAL: 0.4,
    RURAL_GENERAL: 0.2,             // 전용 85㎡ 초과 · 일반세율
    RURAL_TWO: 0.6,                 // 8% 중과
    RURAL_HEAVY: 1.0,               // 12% 중과
    RURAL_COMMERCIAL: 0.2,          // 비주거용
    AREA_EXEMPT_SQM: 85,

    DEFAULT_LTV: 60,
    DEFAULT_RATE: 5,
    DEFAULT_MONTHS: 12,

    // 주택 매매 중개보수 상한요율 (공인중개사법 시행규칙 별표 1)
    FEE_TIERS: [
      { below: 50000000, rate: 0.6, cap: 250000, label: '5천만 원 미만 0.6%(한도 25만 원)' },
      { below: 200000000, rate: 0.5, cap: 800000, label: '5천만~2억 원 0.5%(한도 80만 원)' },
      { below: 900000000, rate: 0.4, cap: null, label: '2억~9억 원 0.4%' },
      { below: 1200000000, rate: 0.5, cap: null, label: '9억~12억 원 0.5%' },
      { below: 1500000000, rate: 0.6, cap: null, label: '12억~15억 원 0.6%' },
      { below: Infinity, rate: 0.7, cap: null, label: '15억 원 이상 0.7%' }
    ],
    FEE_COMMERCIAL_RATE: 0.9,       // 주택 외 중개대상물 상한 (0.9% 이내 협의)
    FEE_COMMERCIAL_LABEL: '주택 외 중개대상물 0.9% 이내 협의(상한 0.9% 적용)',

    SAMPLE_VILLA: 'villa',
    SAMPLE_APT: 'apt'
  };

  var HOUSE_TYPES = {
    free: {
      key: 'free', label: '무주택·1주택', badge: '무주택·1주택',
      basis: '6억 원 이하 1% · 6억 초과 9억 이하 (취득가×2/3억−3)% · 9억 원 초과 3% (비조정지역 2주택 포함)'
    },
    two: {
      key: 'two', label: '조정지역 2주택', badge: '조정지역 2주택',
      basis: '조정대상지역 2주택(비조정지역 3주택) 유상취득 8% 중과'
    },
    heavy: {
      key: 'heavy', label: '3주택 이상·법인', badge: '3주택 이상·법인',
      basis: '조정대상지역 3주택 이상 · 비조정지역 4주택 이상 · 법인 주택 유상취득 12% 중과'
    },
    commercial: {
      key: 'commercial', label: '비주거 상가·토지', badge: '비주거 상가·토지',
      basis: '주택 외 부동산 유상취득 취득세 4% + 지방교육세 0.4% + 농어촌특별세 0.2% = 4.6%'
    }
  };
  var HOUSE_TYPE_KEYS = ['free', 'two', 'heavy', 'commercial'];

  /* ------------------------------------------------------------
     2. 공통 도우미
     ------------------------------------------------------------ */
  function num(v, fallback) {
    if (v === null || v === undefined || v === '') return fallback === undefined ? 0 : fallback;
    var n = Number(v);
    if (!isFinite(n) || n < 0) return fallback === undefined ? 0 : fallback;
    return n;
  }

  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function roundTo(v, digits) {
    var f = Math.pow(10, digits);
    var eps = v >= 0 ? 1e-9 : -1e-9;
    return Math.round((v + eps) * f) / f;
  }

  function won(n) {
    var v = Math.round(Number(n) || 0);
    var neg = v < 0;
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }

  function rateText(r) {
    if (r === null || r === undefined || !isFinite(r)) return '—';
    return String(roundTo(r, 4));
  }

  function pct2(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    return Number(v).toFixed(2) + '%';
  }

  function floorWon(x) {
    // 세목별 10원 미만 절사
    return Math.floor((x + 1e-6) / 10) * 10;
  }

  function houseTypeInfo(type) {
    return HOUSE_TYPES[type] || HOUSE_TYPES.free;
  }

  /* ------------------------------------------------------------
     3. 취득세 (지방세법 제11조·제13조의2, 2026년 현행)
     ------------------------------------------------------------ */
  function acquisitionRateByPrice(price) {
    var p = num(price);
    if (p <= 0) return 0;
    if (p <= LIMITS.ACQ_BRACKET_LOW) return LIMITS.ACQ_1HOUSE_LOW;
    if (p <= LIMITS.ACQ_BRACKET_HIGH) {
      // 법정 산식: (취득가액[억 원] × 2/3 − 3)%, 소수점 다섯째 자리 반올림 → 넷째 자리
      var raw = (p / 100000000) * 2 / 3 - 3;
      return roundTo(raw, 4);
    }
    return LIMITS.ACQ_1HOUSE_HIGH;
  }

  function calcAcquisitionTax(price, houseType, areaOver) {
    var p = Math.max(0, num(price));
    var type = HOUSE_TYPE_KEYS.indexOf(houseType) >= 0 ? houseType : 'free';
    var over = !!areaOver;
    var acqRate, eduRate, ruralRate;

    if (type === 'commercial') {
      acqRate = LIMITS.ACQ_COMMERCIAL;
      eduRate = LIMITS.EDU_COMMERCIAL;
      ruralRate = LIMITS.RURAL_COMMERCIAL;
    } else if (type === 'two') {
      acqRate = LIMITS.ACQ_TWO;
      eduRate = LIMITS.EDU_TWO;
      ruralRate = over ? LIMITS.RURAL_TWO : 0;
    } else if (type === 'heavy') {
      acqRate = LIMITS.ACQ_HEAVY;
      eduRate = LIMITS.EDU_HEAVY;
      ruralRate = over ? LIMITS.RURAL_HEAVY : 0;
    } else {
      acqRate = acquisitionRateByPrice(p);
      eduRate = roundTo(acqRate / 10, 4);
      ruralRate = over ? LIMITS.RURAL_GENERAL : 0;
    }

    var acq = floorWon(p * acqRate / 100);
    var edu = floorWon(p * eduRate / 100);
    var rural = floorWon(p * ruralRate / 100);
    var total = acq + edu + rural;
    var totalRate = roundTo(acqRate + eduRate + ruralRate, 4);
    var info = houseTypeInfo(type);

    return {
      houseType: type,
      label: info.label,
      badgeLabel: info.badge,
      basis: info.basis,
      areaOver: type === 'commercial' ? false : over,
      acqRate: acqRate,
      eduRate: eduRate,
      ruralRate: ruralRate,
      totalRate: totalRate,
      acqRateText: rateText(acqRate),
      eduRateText: rateText(eduRate),
      ruralRateText: rateText(ruralRate),
      totalRateText: rateText(totalRate),
      acq: acq,
      edu: edu,
      rural: rural,
      total: total
    };
  }

  /* ------------------------------------------------------------
     4. 경락잔금대출 · 이자
     ------------------------------------------------------------ */
  function calcLoan(bid, mode, ltv, amount) {
    var bidAmt = Math.max(0, num(bid));
    if (mode === 'amount') {
      var amt = Math.floor(Math.max(0, num(amount)));
      return {
        mode: 'amount',
        amount: amt,
        ltvPct: bidAmt > 0 ? roundTo(amt / bidAmt * 100, 1) : null
      };
    }
    var l = clamp(num(ltv, LIMITS.DEFAULT_LTV), 0, 100);
    return {
      mode: 'ltv',
      amount: Math.floor(bidAmt * l / 100),
      ltvPct: l
    };
  }

  function calcLoanInterest(loanAmount, ratePct, months) {
    var loan = Math.max(0, num(loanAmount));
    var rate = Math.max(0, num(ratePct));
    var m = Math.max(0, num(months));
    if (loan <= 0 || rate <= 0 || m <= 0) return 0;
    return Math.floor(loan * rate / 100 * m / 12 + 1e-6);
  }

  /* ------------------------------------------------------------
     5. 매도 중개수수료 (공인중개사법 시행규칙 별표 1)
     ------------------------------------------------------------ */
  function feeTierFor(price) {
    for (var i = 0; i < LIMITS.FEE_TIERS.length; i++) {
      if (price < LIMITS.FEE_TIERS[i].below) return LIMITS.FEE_TIERS[i];
    }
    return LIMITS.FEE_TIERS[LIMITS.FEE_TIERS.length - 1];
  }

  function calcBrokerFee(salePrice, houseType, feeMode, directFee) {
    var sale = Math.max(0, num(salePrice));

    if (feeMode === 'direct') {
      var amt = Math.floor(Math.max(0, num(directFee)));
      var eff = sale > 0 ? roundTo(amt / sale * 100, 2) : null;
      return {
        mode: 'direct',
        amount: amt,
        ratePct: eff,
        rateText: '직접 입력',
        capped: false,
        capApplied: null,
        note: sale > 0 && eff !== null
          ? '직접 입력 ' + won(amt) + '원(매도가의 ' + rateText(eff) + '%)'
          : '직접 입력 ' + won(amt) + '원'
      };
    }

    if (houseType === 'commercial') {
      var rate = LIMITS.FEE_COMMERCIAL_RATE;
      return {
        mode: 'auto',
        amount: Math.floor(sale * rate / 100 + 1e-6),
        ratePct: rate,
        rateText: rateText(rate) + '%',
        capped: false,
        capApplied: null,
        note: LIMITS.FEE_COMMERCIAL_LABEL
      };
    }

    var tier = feeTierFor(sale);
    var raw = Math.floor(sale * tier.rate / 100 + 1e-6);
    var capped = false;
    if (tier.cap !== null && raw > tier.cap) {
      raw = tier.cap;
      capped = true;
    }
    return {
      mode: 'auto',
      amount: raw,
      ratePct: tier.rate,
      rateText: rateText(tier.rate) + '%',
      capped: capped,
      capApplied: capped ? tier.cap : null,
      note: tier.label + (capped ? ' 한도 적용' : '')
    };
  }

  /* ------------------------------------------------------------
     6. 손익분기 매도가 (세전)
     자동 모드에서는 매도가에 연동되는 중개수수료까지 고려해
     고정점 반복으로 계산합니다.
     ------------------------------------------------------------ */
  function calcBreakEven(baseCosts, houseType, feeMode, directFee) {
    var base = Math.max(0, num(baseCosts));
    if (feeMode === 'direct') {
      return base + Math.floor(Math.max(0, num(directFee)));
    }
    var p = base;
    for (var i = 0; i < 80; i++) {
      var f = calcBrokerFee(p, houseType, 'auto', 0).amount;
      var np = base + f;
      if (Math.abs(np - p) < 1) { p = np; break; }
      p = np;
    }
    return Math.ceil(p - 1e-6);
  }

  /* ------------------------------------------------------------
     7. 입력 정리 · 전체 계산
     ------------------------------------------------------------ */
  function normalizeInput(raw) {
    raw = raw || {};
    var houseType = HOUSE_TYPE_KEYS.indexOf(raw.houseType) >= 0 ? raw.houseType : 'free';
    return {
      appraisal: num(raw.appraisal),
      bid: num(raw.bid),
      sale: num(raw.sale),
      houseType: houseType,
      areaOver: houseType === 'commercial' ? false : !!raw.areaOver,
      loanMode: raw.loanMode === 'amount' ? 'amount' : 'ltv',
      ltv: clamp(num(raw.ltv, LIMITS.DEFAULT_LTV), 0, 100),
      loanAmount: num(raw.loanAmount),
      rate: num(raw.rate, LIMITS.DEFAULT_RATE),
      months: num(raw.months, LIMITS.DEFAULT_MONTHS),
      evict: num(raw.evict),
      repair: num(raw.repair),
      legal: num(raw.legal),
      feeMode: raw.feeMode === 'direct' ? 'direct' : 'auto',
      feeDirect: num(raw.feeDirect)
    };
  }

  function calcAuctionProfit(raw) {
    var input = normalizeInput(raw);
    var bid = input.bid;
    var sale = input.sale;
    var ready = bid > 0 && sale > 0;

    var bidRatioPct = input.appraisal > 0 && bid > 0
      ? roundTo(bid / input.appraisal * 100, 1)
      : null;

    var tax = calcAcquisitionTax(bid, input.houseType, input.areaOver);
    var loan = calcLoan(bid, input.loanMode, input.ltv, input.loanAmount);
    var interest = calcLoanInterest(loan.amount, input.rate, input.months);
    var upfront = input.evict + input.repair + input.legal;
    var fee = calcBrokerFee(sale, input.houseType, input.feeMode, input.feeDirect);

    var baseCosts = bid + tax.total + interest + upfront;
    var totalCosts = baseCosts + fee.amount;
    var invest = bid - loan.amount + tax.total + upfront;
    var profit = sale - totalCosts;

    var roiPct = null;
    var annualPct = null;
    if (ready && invest > 0) {
      var roiRaw = profit / invest * 100;
      roiPct = roundTo(roiRaw, 2);
      if (input.months > 0) annualPct = roundTo(roiRaw * 12 / input.months, 2);
    }

    var breakEven = bid > 0
      ? calcBreakEven(baseCosts, input.houseType, input.feeMode, input.feeDirect)
      : null;

    var structure = [
      { key: 'bid', label: '낙찰가', value: bid },
      { key: 'tax', label: '취득세·등기', value: tax.total + input.legal },
      { key: 'finance', label: '금융·유지비', value: interest + fee.amount },
      { key: 'work', label: '수리·명도', value: input.evict + input.repair },
      { key: 'profit', label: '세전 순수익', value: profit }
    ];
    var maxAbs = 0;
    for (var i = 0; i < structure.length; i++) {
      var a = Math.abs(structure[i].value);
      if (a > maxAbs) maxAbs = a;
    }

    return {
      input: input,
      ready: ready,
      bidRatioPct: bidRatioPct,
      tax: tax,
      loan: loan,
      interest: interest,
      upfront: upfront,
      fee: fee,
      costs: {
        bid: bid,
        tax: tax.total,
        interest: interest,
        upfront: upfront,
        fee: fee.amount,
        total: totalCosts
      },
      invest: invest,
      profit: profit,
      roiPct: roiPct,
      annualPct: annualPct,
      breakEven: breakEven,
      structure: structure,
      maxAbs: maxAbs
    };
  }

  /* ------------------------------------------------------------
     8. 샘플 프리셋 (가상의 예시)
     ------------------------------------------------------------ */
  var SAMPLE_PRESETS = {
    villa: {
      key: 'villa',
      label: '소액 빌라 8천만 원 샘플',
      desc: '감정가 1억 · 낙찰가 8,000만 원 · 예상 매도가 1억 1,000만 원 · 무주택·1주택 · LTV 70% · 연 5% · 8개월',
      status: '소액 빌라 예시 값이 입력되었습니다. 감정가 1억 원 · 낙찰가 8,000만 원 · 예상 매도가 1억 1,000만 원 · 무주택·1주택(전용 85㎡ 이하) 기준 (가상의 금액)',
      appraisal: 100000000, bid: 80000000, sale: 110000000,
      houseType: 'free', areaOver: false,
      loanMode: 'ltv', ltv: 70, loanAmount: 0,
      rate: 5, months: 8,
      evict: 4000000, repair: 9000000, legal: 2500000,
      feeMode: 'auto', feeDirect: 0
    },
    apt: {
      key: 'apt',
      label: '대구 아파트 3억 원 샘플',
      desc: '감정가 3억 8,000만 원 · 낙찰가 3억 원 · 예상 매도가 3억 5,500만 원 · 무주택·1주택 · 전용 85㎡ 초과 · LTV 60% · 연 5% · 12개월',
      status: '대구 아파트 예시 값이 입력되었습니다. 감정가 3억 8,000만 원 · 낙찰가 3억 원 · 예상 매도가 3억 5,500만 원 · 무주택·1주택 · 전용 85㎡ 초과 기준 (가상의 금액)',
      appraisal: 380000000, bid: 300000000, sale: 355000000,
      houseType: 'free', areaOver: true,
      loanMode: 'ltv', ltv: 60, loanAmount: 0,
      rate: 5, months: 12,
      evict: 5000000, repair: 18000000, legal: 6500000,
      feeMode: 'auto', feeDirect: 0
    }
  };

  /* ------------------------------------------------------------
     9. 화면 연결
     ------------------------------------------------------------ */
  function $(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = String(text);
  }

  function toggle(id, show) {
    var el = $(id);
    if (el) el.hidden = !show;
  }

  function val(id) {
    var el = $(id);
    return el ? el.value : '';
  }

  function setVal(id, v) {
    var el = $(id);
    if (el) el.value = v === null || v === undefined ? '' : String(v);
  }

  function checked(id) {
    var el = $(id);
    return el ? !!el.checked : false;
  }

  function setChecked(id, v) {
    var el = $(id);
    if (el) el.checked = !!v;
  }

  function setClass(id, cls) {
    var el = $(id);
    if (el) el.className = cls;
  }

  function setBar(fillId, amountId, rowId, value, max, text, off, neg) {
    var fill = $(fillId);
    var ratio = max > 0 ? Math.max(0, Math.min(1, Math.abs(value) / max)) : 0;
    var pct = off ? 0 : Math.max(value !== 0 ? 3 : 0, Math.round(ratio * 1000) / 10);
    if (fill) {
      if (fill.setAttribute) fill.setAttribute('style', 'width: ' + pct + '%');
      else if (fill.style) fill.style.width = pct + '%';
    }
    setText(amountId, text);
    setClass(rowId, off ? 'bar-row is-off' : (neg ? 'bar-row is-neg' : 'bar-row'));
  }

  function readInput() {
    return {
      appraisal: num(val('f-appraisal')),
      bid: num(val('f-bid')),
      sale: num(val('f-sale')),
      houseType: val('f-house-type') || 'free',
      areaOver: checked('f-area-over'),
      loanMode: val('f-loan-mode') || 'ltv',
      ltv: num(val('f-ltv'), LIMITS.DEFAULT_LTV),
      loanAmount: num(val('f-loan-amount')),
      rate: num(val('f-rate'), LIMITS.DEFAULT_RATE),
      months: num(val('f-months'), LIMITS.DEFAULT_MONTHS),
      evict: num(val('f-evict')),
      repair: num(val('f-repair')),
      legal: num(val('f-legal')),
      feeMode: val('f-fee-mode') || 'auto',
      feeDirect: num(val('f-fee-direct'))
    };
  }

  function syncFields() {
    var amountMode = (val('f-loan-mode') || 'ltv') === 'amount';
    toggle('field-ltv', !amountMode);
    toggle('field-loan-amount', amountMode);

    var directFee = (val('f-fee-mode') || 'auto') === 'direct';
    toggle('field-fee-direct', directFee);
    toggle('field-fee-auto', !directFee);

    var commercial = (val('f-house-type') || 'free') === 'commercial';
    toggle('field-area', !commercial);
  }

  function render(res) {
    var inp = res.input;
    var tax = res.tax;
    var fee = res.fee;

    /* ── 입력 카드 보조 표시 ── */
    setText('f-bid-ratio', res.bidRatioPct === null ? '—' : res.bidRatioPct.toFixed(1) + '%');
    if (res.loan.amount > 0) {
      setText('f-loan-preview', won(res.loan.amount) + '원' +
        (res.loan.ltvPct === null ? '' : ' (낙찰가의 ' + res.loan.ltvPct.toFixed(1) + '%)'));
    } else {
      setText('f-loan-preview', '—');
    }
    if (inp.sale > 0) {
      setText('f-fee-auto', res.fee.mode === 'auto'
        ? won(res.fee.amount) + '원 (' + res.fee.note + ')'
        : '직접 입력 ' + won(res.fee.amount) + '원');
    } else {
      setText('f-fee-auto', '예상 매도가를 입력하면 상한요율로 자동 계산됩니다.');
    }

    if (!res.ready) {
      setText('r-badge', '조건 입력');
      setClass('r-badge', 'badge badge--unknown');
      setText('r-total-label', '예상 세전 순수익');
      setText('r-total', '—');
      setText('r-total-unit', '');
      setClass('r-total', 'result-value');
      setText('r-summary', '감정가·낙찰가·예상 매도가를 입력하면 취득세, 경락잔금대출 이자, 부대비용, 매도 중개수수료를 반영한 예상 세전 순수익과 수익률을 계산합니다. 처음이면 위의 샘플 버튼을 눌러 보세요.');
      setText('r-invest', '—');
      setText('r-cost-total', '—');
      setText('r-roi', '—');
      setText('r-annual', '—');
      setText('r-breakeven', '—');
      setText('r-bid-ratio2', '—');
      toggle('tax-note', false);
      setText('tax-note-text', '');

      setText('bd-bid', '—');
      setText('bd-tax', '—');
      setText('bd-tax-note', '주택 수 구분과 낙찰가를 입력하면 계산됩니다.');
      setText('bd-interest', '—');
      setText('bd-loan-note', '대출 조건을 입력하면 계산됩니다.');
      setText('bd-evict', '—');
      setText('bd-repair', '—');
      setText('bd-legal', '—');
      setText('bd-fee', '—');
      setText('bd-fee-note', '예상 매도가를 입력하면 계산됩니다.');
      setText('bd-total', '—');
      setText('bd-sale', '—');
      setText('bd-profit', '—');

      var barsOff = ['bid', 'tax', 'finance', 'work', 'profit'];
      for (var b = 0; b < barsOff.length; b++) {
        setBar('bar-' + barsOff[b], 'bar-' + barsOff[b] + '-amt', 'bar-' + barsOff[b] + '-row',
          0, 0, '—', true, false);
      }
      return;
    }

    /* ── 결과 카드 ── */
    var neg = res.profit < 0;
    setText('r-badge', tax.badgeLabel + ' · ' + tax.totalRateText + '%');
    setClass('r-badge', 'badge badge--' + tax.houseType);
    setText('r-total-label', neg ? '예상 세전 손실' : '예상 세전 순수익');
    setText('r-total', won(res.profit));
    setText('r-total-unit', '원');
    setClass('r-total', 'result-value' + (neg ? ' is-neg' : ''));

    var summary = '예상 매도가 ' + won(inp.sale) + '원 − 총비용 ' + won(res.costs.total) + '원' +
      ' · 취득세 ' + won(tax.total) + '원(' + tax.totalRateText + '%)' +
      ' · 필요 실투자금 ' + won(res.invest) + '원';
    if (res.invest <= 0) {
      summary += ' — 실투자금이 0원 이하로 수익률은 계산할 수 없습니다.';
    } else if (res.roiPct !== null) {
      summary += ' 대비 ' + pct2(res.roiPct) +
        (res.annualPct === null ? '' : ' · 연환산 ' + pct2(res.annualPct));
    }
    setText('r-summary', summary);

    setText('r-invest', won(res.invest) + '원');
    setText('r-cost-total', won(res.costs.total) + '원');
    setText('r-roi', res.roiPct === null ? '—' : pct2(res.roiPct));
    setText('r-annual', res.annualPct === null ? '—' : '연 ' + pct2(res.annualPct));
    setText('r-breakeven', res.breakEven === null ? '—' : won(res.breakEven) + '원');
    setText('r-bid-ratio2', res.bidRatioPct === null ? '—' : res.bidRatioPct.toFixed(1) + '%');

    /* ── 취득세 안내 ── */
    toggle('tax-note', true);
    var areaText = tax.houseType === 'commercial'
      ? '비주거용 4.6% 고정'
      : (tax.areaOver ? '전용 85㎡ 초과 농어촌특별세 포함' : '전용 85㎡ 이하 농어촌특별세 없음');
    setText('tax-note-text',
      tax.label + ' 기준 — 취득세 ' + tax.acqRateText + '%(' + won(tax.acq) + '원) + 지방교육세 ' +
      tax.eduRateText + '%(' + won(tax.edu) + '원) + 농어촌특별세 ' + tax.ruralRateText + '%(' +
      won(tax.rural) + '원) = ' + won(tax.total) + '원 (합계 세율 ' + tax.totalRateText + '%) · ' +
      areaText + ' · ' + tax.basis);

    /* ── 상세 내역 표 ── */
    setText('bd-bid', won(inp.bid) + '원');
    setText('bd-tax', won(tax.total) + '원');
    setText('bd-tax-note', '취득세 ' + tax.acqRateText + '% + 지방교육세 ' + tax.eduRateText +
      '% + 농어촌특별세 ' + tax.ruralRateText + '% = ' + tax.totalRateText + '%');
    setText('bd-interest', won(res.interest) + '원');
    setText('bd-loan-note', res.loan.amount > 0
      ? '대출 ' + won(res.loan.amount) + '원 × 연 ' + rateText(inp.rate) + '% × ' + rateText(inp.months) + '개월'
      : '대출 없음');
    setText('bd-evict', won(inp.evict) + '원');
    setText('bd-repair', won(inp.repair) + '원');
    setText('bd-legal', won(inp.legal) + '원');
    setText('bd-fee', won(fee.amount) + '원');
    setText('bd-fee-note', fee.note + (fee.mode === 'auto' && inp.sale > 0 ? ' · 중개보수 부가가치세 별도' : ''));
    setText('bd-total', won(res.costs.total) + '원');
    setText('bd-sale', won(inp.sale) + '원');
    setText('bd-profit', won(res.profit) + '원');

    /* ── 비용 구조 막대 ── */
    var max = res.maxAbs;
    var st = res.structure;
    for (var s = 0; s < st.length; s++) {
      var item = st[s];
      setBar('bar-' + item.key, 'bar-' + item.key + '-amt', 'bar-' + item.key + '-row',
        item.value, max, won(item.value) + '원', false, item.key === 'profit' && item.value < 0);
    }
  }

  function run() {
    var input = readInput();
    var res = calcAuctionProfit(input);
    render(res);
    return res;
  }

  function applySample(kind) {
    var s = SAMPLE_PRESETS[kind] || SAMPLE_PRESETS.villa;
    setVal('f-appraisal', s.appraisal);
    setVal('f-bid', s.bid);
    setVal('f-sale', s.sale);
    setVal('f-house-type', s.houseType);
    setChecked('f-area-over', s.areaOver);
    setVal('f-loan-mode', s.loanMode);
    setVal('f-ltv', s.ltv);
    setVal('f-loan-amount', s.loanAmount);
    setVal('f-rate', s.rate);
    setVal('f-months', s.months);
    setVal('f-evict', s.evict);
    setVal('f-repair', s.repair);
    setVal('f-legal', s.legal);
    setVal('f-fee-mode', s.feeMode);
    setVal('f-fee-direct', s.feeDirect);
    syncFields();
    toggle('f-sample-status', true);
    setText('f-sample-status-text', s.status);
    return run();
  }

  function resetForm() {
    setVal('f-appraisal', '');
    setVal('f-bid', '');
    setVal('f-sale', '');
    setVal('f-house-type', 'free');
    setChecked('f-area-over', false);
    setVal('f-loan-mode', 'ltv');
    setVal('f-ltv', LIMITS.DEFAULT_LTV);
    setVal('f-loan-amount', '');
    setVal('f-rate', LIMITS.DEFAULT_RATE);
    setVal('f-months', LIMITS.DEFAULT_MONTHS);
    setVal('f-evict', '');
    setVal('f-repair', '');
    setVal('f-legal', '');
    setVal('f-fee-mode', 'auto');
    setVal('f-fee-direct', '');
    syncFields();
    toggle('f-sample-status', false);
    return run();
  }

  function boot() {
    if (typeof document === 'undefined') return;
    var fieldIds = [
      'f-appraisal', 'f-bid', 'f-sale', 'f-house-type', 'f-area-over',
      'f-loan-mode', 'f-ltv', 'f-loan-amount', 'f-rate', 'f-months',
      'f-evict', 'f-repair', 'f-legal', 'f-fee-mode', 'f-fee-direct'
    ];
    function onChange() {
      syncFields();
      run();
    }
    for (var a = 0; a < fieldIds.length; a++) {
      var el = $(fieldIds[a]);
      if (!el) continue;
      el.addEventListener('input', run);
      el.addEventListener('change', onChange);
    }
    var b1 = $('f-sample-villa');
    if (b1) b1.addEventListener('click', function () { applySample('villa'); });
    var b2 = $('f-sample-apt');
    if (b2) b2.addEventListener('click', function () { applySample('apt'); });
    var btnReset = $('f-reset');
    if (btnReset) btnReset.addEventListener('click', resetForm);
    syncFields();
    run();
  }

  /* ------------------------------------------------------------
     10. 내보내기
     ------------------------------------------------------------ */
  return {
    LIMITS: LIMITS,
    HOUSE_TYPES: HOUSE_TYPES,
    SAMPLE_PRESETS: SAMPLE_PRESETS,
    won: won,
    rateText: rateText,
    pct2: pct2,
    roundTo: roundTo,
    acquisitionRateByPrice: acquisitionRateByPrice,
    calcAcquisitionTax: calcAcquisitionTax,
    calcLoan: calcLoan,
    calcLoanInterest: calcLoanInterest,
    feeTierFor: feeTierFor,
    calcBrokerFee: calcBrokerFee,
    calcBreakEven: calcBreakEven,
    normalizeInput: normalizeInput,
    calcAuctionProfit: calcAuctionProfit,
    applySample: applySample,
    resetForm: resetForm,
    run: run,
    _boot: boot
  };
});
