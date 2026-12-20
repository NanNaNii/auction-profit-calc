/* ============================================================
   2026 부동산 경매 순수익·취득세·대출이자 계산기 — 계산 검증 스크립트
   실행 (Node):    node tests/calc.test.js
   실행 (Python):  python3 tests/run_tests.py
   외부 패키지 없이 돌아갑니다.
   ============================================================ */
(function () {
  'use strict';

  var AP = (typeof require === 'function' && typeof module !== 'undefined')
    ? require('../assets/app.js')
    : globalThis.AP;

  var OUT = [];
  var passed = 0;

  function log(line) {
    OUT.push(line);
    if (typeof console !== 'undefined' && console.log) console.log(line);
  }

  function fail(message) {
    throw new Error(message);
  }

  function show(v) {
    if (Array.isArray(v)) return JSON.stringify(v);
    if (v === null) return 'null';
    return String(v);
  }

  function check(label, actual, expected) {
    var ok = (actual === expected);
    if (!ok) {
      fail(label + ': 기대값 ' + show(expected) + ', 실제값 ' + show(actual));
    }
    passed += 1;
    log('  ✓ ' + label + ' → ' + show(actual));
  }

  function ok(cond, label, actual) {
    if (!cond) fail(label + ': ' + show(actual));
    passed += 1;
    log('  ✓ ' + label + (actual !== undefined ? ' → ' + show(actual) : ''));
  }

  function group(name) {
    log('');
    log('[' + name + ']');
  }

  /* ------------------------------------------------------------
     1. 표시 도우미
     ------------------------------------------------------------ */
  group('표시 도우미');
  check('won(1234567)', AP.won(1234567), '1,234,567');
  check('won(0)', AP.won(0), '0');
  check('won(-3721666)', AP.won(-3721666), '-3,721,666');
  check('rateText(1)', AP.rateText(1), '1');
  check('rateText(1.6667)', AP.rateText(1.6667), '1.6667');
  check('rateText(12.4)', AP.rateText(12.4), '12.4');
  check('rateText(4.6000000001)', AP.rateText(4.6000000001), '4.6');
  check('pct2(27.74)', AP.pct2(27.74), '27.74%');
  check('pct2(-9.22)', AP.pct2(-9.22), '-9.22%');
  check('roundTo(1.66666, 4)', AP.roundTo(1.66666, 4), 1.6667);
  check('roundTo(78.9473, 1)', AP.roundTo(78.9473, 1), 78.9);

  /* ------------------------------------------------------------
     2. 1주택 취득세율 구간
     ------------------------------------------------------------ */
  group('1주택 취득세율 구간 (지방세법 제11조)');
  check('0원 → 0%', AP.acquisitionRateByPrice(0), 0);
  check('1억 → 1%', AP.acquisitionRateByPrice(100000000), 1);
  check('3억 → 1%', AP.acquisitionRateByPrice(300000000), 1);
  check('6억 → 1%', AP.acquisitionRateByPrice(600000000), 1);
  check('6억 1원 → 1%', AP.acquisitionRateByPrice(600000001), 1);
  check('7억 → 1.6667%', AP.acquisitionRateByPrice(700000000), 1.6667);
  check('7억 5,000만 → 2%', AP.acquisitionRateByPrice(750000000), 2);
  check('8억 → 2.3333%', AP.acquisitionRateByPrice(800000000), 2.3333);
  check('8억 5,000만 → 2.6667%', AP.acquisitionRateByPrice(850000000), 2.6667);
  check('9억 → 3%', AP.acquisitionRateByPrice(900000000), 3);
  check('9억 1원 → 3%', AP.acquisitionRateByPrice(900000001), 3);
  check('20억 → 3%', AP.acquisitionRateByPrice(2000000000), 3);

  /* ------------------------------------------------------------
     3. 취득세 (지방교육세·농어촌특별세 포함)
     ------------------------------------------------------------ */
  group('취득세 — 무주택·1주택 (전용 85㎡ 이하 / 초과)');
  var t3 = AP.calcAcquisitionTax(300000000, 'free', false);
  check('3억 이하 세율 1%', t3.acqRate, 1);
  check('3억 지방교육세율 0.1%', t3.eduRate, 0.1);
  check('3억 85㎡ 이하 농특세 0%', t3.ruralRate, 0);
  check('3억 합계 세율 1.1%', t3.totalRate, 1.1);
  check('3억 취득세 3,000,000', t3.acq, 3000000);
  check('3억 지방교육세 300,000', t3.edu, 300000);
  check('3억 농특세 0', t3.rural, 0);
  check('3억 합계 3,300,000', t3.total, 3300000);
  check('3억 85㎡ 이하 areaOver false', t3.areaOver, false);
  check('3억 라벨', t3.label, '무주택·1주택');
  check('3억 합계 세율 표기', t3.totalRateText, '1.1');

  var t3o = AP.calcAcquisitionTax(300000000, 'free', true);
  check('3억 85㎡ 초과 농특세율 0.2%', t3o.ruralRate, 0.2);
  check('3억 85㎡ 초과 합계 세율 1.3%', t3o.totalRate, 1.3);
  check('3억 85㎡ 초과 농특세 600,000', t3o.rural, 600000);
  check('3억 85㎡ 초과 합계 3,900,000', t3o.total, 3900000);

  var t50m = AP.calcAcquisitionTax(50000000, 'free', false);
  check('5천만 취득세 500,000', t50m.acq, 500000);
  check('5천만 지방교육세 50,000', t50m.edu, 50000);
  check('5천만 합계 550,000', t50m.total, 550000);

  var t7 = AP.calcAcquisitionTax(700000000, 'free', false);
  check('7억 취득세율 1.6667%', t7.acqRate, 1.6667);
  check('7억 지방교육세율 0.1667%', t7.eduRate, 0.1667);
  check('7억 합계 세율 1.8334%', t7.totalRate, 1.8334);
  check('7억 취득세 11,666,900', t7.acq, 11666900);
  check('7억 지방교육세 1,166,900', t7.edu, 1166900);
  check('7억 합계 12,833,800', t7.total, 12833800);

  var t75 = AP.calcAcquisitionTax(750000000, 'free', true);
  check('7.5억 취득세율 2%', t75.acqRate, 2);
  check('7.5억 85㎡ 초과 취득세 15,000,000', t75.acq, 15000000);
  check('7.5억 지방교육세 1,500,000', t75.edu, 1500000);
  check('7.5억 농특세 1,500,000', t75.rural, 1500000);
  check('7.5억 합계 18,000,000', t75.total, 18000000);
  check('7.5억 합계 세율 2.4%', t75.totalRate, 2.4);

  var t9 = AP.calcAcquisitionTax(900000000, 'free', false);
  check('9억 취득세 27,000,000', t9.acq, 27000000);
  check('9억 지방교육세 2,700,000', t9.edu, 2700000);
  check('9억 합계 29,700,000', t9.total, 29700000);
  check('9억 합계 세율 3.3%', t9.totalRate, 3.3);

  var t10o = AP.calcAcquisitionTax(1000000000, 'free', true);
  check('10억 85㎡ 초과 취득세 30,000,000', t10o.acq, 30000000);
  check('10억 농특세 2,000,000', t10o.rural, 2000000);
  check('10억 85㎡ 초과 합계 35,000,000', t10o.total, 35000000);
  check('10억 85㎡ 초과 합계 세율 3.5%', t10o.totalRate, 3.5);

  group('취득세 — 조정지역 2주택 · 3주택 이상·법인 · 비주거');
  var tTwoS = AP.calcAcquisitionTax(300000000, 'two', false);
  check('조정 2주택 취득세율 8%', tTwoS.acqRate, 8);
  check('조정 2주택 지방교육세율 0.4%', tTwoS.eduRate, 0.4);
  check('조정 2주택 85㎡ 이하 농특세 0%', tTwoS.ruralRate, 0);
  check('조정 2주택 합계 세율 8.4%', tTwoS.totalRate, 8.4);
  check('조정 2주택 취득세 24,000,000', tTwoS.acq, 24000000);
  check('조정 2주택 지방교육세 1,200,000', tTwoS.edu, 1200000);
  check('조정 2주택 합계 25,200,000', tTwoS.total, 25200000);
  check('조정 2주택 라벨', tTwoS.label, '조정지역 2주택');

  var tTwoO = AP.calcAcquisitionTax(300000000, 'two', true);
  check('조정 2주택 85㎡ 초과 농특세율 0.6%', tTwoO.ruralRate, 0.6);
  check('조정 2주택 85㎡ 초과 농특세 1,800,000', tTwoO.rural, 1800000);
  check('조정 2주택 85㎡ 초과 합계 27,000,000', tTwoO.total, 27000000);
  check('조정 2주택 85㎡ 초과 합계 세율 9%', tTwoO.totalRate, 9);
  check('조정 2주택 합계 세율 표기 9', tTwoO.totalRateText, '9');

  var tHeavyS = AP.calcAcquisitionTax(300000000, 'heavy', false);
  check('3주택+ 취득세율 12%', tHeavyS.acqRate, 12);
  check('3주택+ 지방교육세율 0.4%', tHeavyS.eduRate, 0.4);
  check('3주택+ 85㎡ 이하 합계 세율 12.4%', tHeavyS.totalRate, 12.4);
  check('3주택+ 취득세 36,000,000', tHeavyS.acq, 36000000);
  check('3주택+ 합계 37,200,000', tHeavyS.total, 37200000);
  check('3주택+ 라벨', tHeavyS.label, '3주택 이상·법인');

  var tHeavyO = AP.calcAcquisitionTax(300000000, 'heavy', true);
  check('3주택+ 85㎡ 초과 농특세율 1%', tHeavyO.ruralRate, 1);
  check('3주택+ 85㎡ 초과 농특세 3,000,000', tHeavyO.rural, 3000000);
  check('3주택+ 85㎡ 초과 합계 40,200,000', tHeavyO.total, 40200000);
  check('3주택+ 85㎡ 초과 합계 세율 13.4%', tHeavyO.totalRate, 13.4);

  var tComm = AP.calcAcquisitionTax(300000000, 'commercial', true);
  check('비주거 취득세율 4%', tComm.acqRate, 4);
  check('비주거 지방교육세율 0.4%', tComm.eduRate, 0.4);
  check('비주거 농특세율 0.2%', tComm.ruralRate, 0.2);
  check('비주거 합계 세율 4.6%', tComm.totalRate, 4.6);
  check('비주거 취득세 12,000,000', tComm.acq, 12000000);
  check('비주거 지방교육세 1,200,000', tComm.edu, 1200000);
  check('비주거 농특세 600,000', tComm.rural, 600000);
  check('비주거 합계 13,800,000', tComm.total, 13800000);
  check('비주거 areaOver 무시', tComm.areaOver, false);
  check('비주거 라벨', tComm.label, '비주거 상가·토지');

  var tZero = AP.calcAcquisitionTax(0, 'free', false);
  check('0원 취득세 0', tZero.total, 0);
  var tUnknown = AP.calcAcquisitionTax(300000000, 'nope', false);
  check('알 수 없는 구분 → 무주택·1주택', tUnknown.houseType, 'free');
  var tFreeArea = AP.calcAcquisitionTax(300000000, 'free', true);
  check('free 85㎡ 초과 areaOver true', tFreeArea.areaOver, true);

  /* ------------------------------------------------------------
     4. 경락잔금대출 · 이자
     ------------------------------------------------------------ */
  group('경락잔금대출 · 이자');
  var l1 = AP.calcLoan(300000000, 'ltv', 60, 0);
  check('LTV 60% · 3억 → 대출 180,000,000', l1.amount, 180000000);
  check('LTV 60% ltvPct', l1.ltvPct, 60);
  var l2 = AP.calcLoan(80000000, 'ltv', 70, 0);
  check('LTV 70% · 8천만 → 대출 56,000,000', l2.amount, 56000000);
  var l3 = AP.calcLoan(80000000, 'ltv', 0, 0);
  check('LTV 0% → 대출 0', l3.amount, 0);
  var l4 = AP.calcLoan(300000000, 'ltv', 150, 0);
  check('LTV 150% → 100% 상한', l4.ltvPct, 100);
  check('LTV 100% → 대출 300,000,000', l4.amount, 300000000);
  var l5 = AP.calcLoan(300000000, 'ltv', undefined, 0);
  check('LTV 미입력 → 기본 60%', l5.amount, 180000000);
  var l6 = AP.calcLoan(300000000, 'amount', 60, 150000000);
  check('대출금액 직접 150,000,000', l6.amount, 150000000);
  check('대출금액 직접 → ltvPct 50', l6.ltvPct, 50);
  var l7 = AP.calcLoan(0, 'amount', 60, 150000000);
  check('낙찰가 0 · 직접 입력 → ltvPct null', l7.ltvPct, null);
  var l8 = AP.calcLoan(80000000, 'ltv', 70.5, 0);
  check('LTV 70.5% → 56,400,000', l8.amount, 56400000);

  check('180,000,000 · 5% · 12개월 → 9,000,000', AP.calcLoanInterest(180000000, 5, 12), 9000000);
  check('56,000,000 · 5% · 8개월 → 1,866,666', AP.calcLoanInterest(56000000, 5, 8), 1866666);
  check('100,000,000 · 4.5% · 6개월 → 2,250,000', AP.calcLoanInterest(100000000, 4.5, 6), 2250000);
  check('100,000,000 · 5% · 1개월 → 416,666', AP.calcLoanInterest(100000000, 5, 1), 416666);
  check('금리 0% → 이자 0', AP.calcLoanInterest(100000000, 0, 12), 0);
  check('대출 0원 → 이자 0', AP.calcLoanInterest(0, 5, 12), 0);
  check('보유 0개월 → 이자 0', AP.calcLoanInterest(100000000, 5, 0), 0);

  /* ------------------------------------------------------------
     5. 매도 중개수수료 (공인중개사법 시행규칙 별표 1)
     ------------------------------------------------------------ */
  group('매도 중개수수료 상한요율');
  check('3천만 0.6% → 180,000', AP.calcBrokerFee(30000000, 'free', 'auto', 0).amount, 180000);
  var f49 = AP.calcBrokerFee(49000000, 'free', 'auto', 0);
  check('4,900만 0.6% → 한도 250,000', f49.amount, 250000);
  check('4,900만 한도 적용 capped', f49.capped, true);
  check('4,900만 capApplied 250,000', f49.capApplied, 250000);
  check('4,900만 요율 0.6', f49.ratePct, 0.6);
  var f50 = AP.calcBrokerFee(50000000, 'free', 'auto', 0);
  check('5천만 0.5% → 250,000', f50.amount, 250000);
  check('5천만 요율 0.5', f50.ratePct, 0.5);
  check('5천만 capped false', f50.capped, false);
  check('1.5억 0.5% → 750,000', AP.calcBrokerFee(150000000, 'free', 'auto', 0).amount, 750000);
  var f170 = AP.calcBrokerFee(170000000, 'free', 'auto', 0);
  check('1.7억 0.5% → 한도 800,000', f170.amount, 800000);
  check('1.7억 한도 적용', f170.capped, true);
  check('2억 0.4% → 800,000', AP.calcBrokerFee(200000000, 'free', 'auto', 0).amount, 800000);
  check('2억 요율 0.4', AP.calcBrokerFee(200000000, 'free', 'auto', 0).ratePct, 0.4);
  check('3.55억 0.4% → 1,420,000', AP.calcBrokerFee(355000000, 'free', 'auto', 0).amount, 1420000);
  check('1.1억 0.5% → 550,000', AP.calcBrokerFee(110000000, 'free', 'auto', 0).amount, 550000);
  check('9억 0.5% → 4,500,000', AP.calcBrokerFee(900000000, 'free', 'auto', 0).amount, 4500000);
  check('12억 0.6% → 7,200,000', AP.calcBrokerFee(1200000000, 'free', 'auto', 0).amount, 7200000);
  check('15억 0.7% → 10,500,000', AP.calcBrokerFee(1500000000, 'free', 'auto', 0).amount, 10500000);
  var fComm = AP.calcBrokerFee(355000000, 'commercial', 'auto', 0);
  check('비주거 3.55억 0.9% → 3,195,000', fComm.amount, 3195000);
  check('비주거 요율 0.9', fComm.ratePct, 0.9);
  var fDir = AP.calcBrokerFee(355000000, 'free', 'direct', 1000000);
  check('직접 입력 1,000,000', fDir.amount, 1000000);
  check('직접 입력 환산 요율 0.28', fDir.ratePct, 0.28);
  check('직접 입력 rateText', fDir.rateText, '직접 입력');
  check('매도가 0 · 자동 → 0', AP.calcBrokerFee(0, 'free', 'auto', 0).amount, 0);
  check('매도가 0 · 직접 → 직접 금액', AP.calcBrokerFee(0, 'free', 'direct', 500000).amount, 500000);
  check('매도가 0 · 직접 · ratePct null', AP.calcBrokerFee(0, 'free', 'direct', 500000).ratePct, null);

  /* ------------------------------------------------------------
     6. 손익분기 매도가
     ------------------------------------------------------------ */
  group('손익분기 매도가 (세전)');
  check('직접 입력 모드 = base + 중개수수료',
    AP.calcBreakEven(342400000, 'free', 'direct', 1000000), 343400000);
  var beApt = AP.calcBreakEven(342400000, 'free', 'auto', 0);
  check('대구 아파트 손익분기 매도가 343,775,100', beApt, 343775100);
  check('손익분기에서 중개수수료 회수',
    342400000 + AP.calcBrokerFee(beApt, 'free', 'auto', 0).amount, beApt);
  var beVilla = AP.calcBreakEven(98246666, 'free', 'auto', 0);
  check('소액 빌라 손익분기 매도가 98,740,367', beVilla, 98740367);
  check('빌라 손익분기에서 중개수수료 회수',
    98246666 + AP.calcBrokerFee(beVilla, 'free', 'auto', 0).amount, beVilla);
  var beCross = AP.calcBreakEven(898000000, 'free', 'auto', 0);
  check('9억 구간 경계 손익분기 902,512,562', beCross, 902512562);
  check('9억 구간 경계 요율 0.5%', AP.calcBrokerFee(beCross, 'free', 'auto', 0).ratePct, 0.5);
  check('경계 손익분기 합산 일치', 898000000 + AP.calcBrokerFee(beCross, 'free', 'auto', 0).amount, beCross);
  check('base 0 → 0', AP.calcBreakEven(0, 'free', 'auto', 0), 0);
  check('base 0 · 직접 → 직접 금액', AP.calcBreakEven(0, 'free', 'direct', 300000), 300000);

  /* ------------------------------------------------------------
     7. 입력 정리
     ------------------------------------------------------------ */
  group('입력 정리 (normalizeInput)');
  var n0 = AP.normalizeInput({});
  check('기본 houseType free', n0.houseType, 'free');
  check('기본 areaOver false', n0.areaOver, false);
  check('기본 loanMode ltv', n0.loanMode, 'ltv');
  check('기본 ltv 60', n0.ltv, 60);
  check('기본 rate 5', n0.rate, 5);
  check('기본 months 12', n0.months, 12);
  check('기본 feeMode auto', n0.feeMode, 'auto');
  check('기본 금액 0', n0.bid + n0.sale + n0.appraisal, 0);
  var n1 = AP.normalizeInput({ houseType: 'weird', loanMode: 'weird', feeMode: 'weird', ltv: 150, appraisal: -100 });
  check('알 수 없는 houseType → free', n1.houseType, 'free');
  check('알 수 없는 loanMode → ltv', n1.loanMode, 'ltv');
  check('알 수 없는 feeMode → auto', n1.feeMode, 'auto');
  check('LTV 150 → 100', n1.ltv, 100);
  check('음수 감정가 → 0', n1.appraisal, 0);
  var n2 = AP.normalizeInput({ houseType: 'commercial', areaOver: true });
  check('비주거 areaOver → false', n2.areaOver, false);
  var n3 = AP.normalizeInput({ houseType: 'two', areaOver: true, loanMode: 'amount', loanAmount: 50000000, feeMode: 'direct', feeDirect: 700000 });
  check('two areaOver 유지', n3.areaOver, true);
  check('대출금액 직접 유지', n3.loanAmount, 50000000);
  check('수수료 직접 유지', n3.feeDirect, 700000);
  var n4 = AP.normalizeInput({ bid: '80000000', sale: '110000000', ltv: '70', rate: '5', months: '8' });
  check('문자열 숫자 변환 bid', n4.bid, 80000000);
  check('문자열 숫자 변환 ltv', n4.ltv, 70);

  /* ------------------------------------------------------------
     8. 샘플 전체 계산 — 소액 빌라 8천만 원
     ------------------------------------------------------------ */
  group('샘플 — 소액 빌라 8천만 원');
  var v = AP.calcAuctionProfit(AP.SAMPLE_PRESETS.villa);
  check('빌라 ready', v.ready, true);
  check('빌라 낙찰가율 80.0', v.bidRatioPct, 80);
  check('빌라 취득세율 1%', v.tax.acqRate, 1);
  check('빌라 취득세 합계 세율 1.1%', v.tax.totalRate, 1.1);
  check('빌라 취득세 880,000', v.tax.total, 880000);
  check('빌라 취득세 본세 800,000', v.tax.acq, 800000);
  check('빌라 지방교육세 80,000', v.tax.edu, 80000);
  check('빌라 농특세 0', v.tax.rural, 0);
  check('빌라 대출 56,000,000', v.loan.amount, 56000000);
  check('빌라 대출 ltvPct 70', v.loan.ltvPct, 70);
  check('빌라 대출이자 1,866,666', v.interest, 1866666);
  check('빌라 초기 부대비용 15,500,000', v.upfront, 15500000);
  check('빌라 중개수수료 550,000', v.fee.amount, 550000);
  check('빌라 중개수수료 요율 0.5', v.fee.ratePct, 0.5);
  check('빌라 총 비용 98,796,666', v.costs.total, 98796666);
  check('빌라 필요 실투자금 40,380,000', v.invest, 40380000);
  check('빌라 세전 순수익 11,203,334', v.profit, 11203334);
  check('빌라 ROI 27.74', v.roiPct, 27.74);
  check('빌라 연환산 41.62', v.annualPct, 41.62);
  check('빌라 손익분기 매도가 98,740,367', v.breakEven, 98740367);
  check('빌라 최대 막대 80,000,000', v.maxAbs, 80000000);
  check('빌라 구조[0] 낙찰가', v.structure[0].value, 80000000);
  check('빌라 구조[1] 취득세·등기 3,380,000', v.structure[1].value, 3380000);
  check('빌라 구조[2] 금융·유지비 2,416,666', v.structure[2].value, 2416666);
  check('빌라 구조[3] 수리·명도 13,000,000', v.structure[3].value, 13000000);
  check('빌라 구조[4] 순수익 11,203,334', v.structure[4].value, 11203334);
  var vSum = 0;
  for (var i = 0; i < v.structure.length; i++) vSum += v.structure[i].value;
  check('빌라 구조 합계 = 예상 매도가', vSum, 110000000);
  check('빌라 손익분기 매도시 순수익 0',
    AP.calcAuctionProfit({
      appraisal: 100000000, bid: 80000000, sale: v.breakEven,
      houseType: 'free', ltv: 70, rate: 5, months: 8,
      evict: 4000000, repair: 9000000, legal: 2500000
    }).profit, 0);
  ok(AP.calcAuctionProfit({
      appraisal: 100000000, bid: 80000000, sale: v.breakEven - 1,
      houseType: 'free', ltv: 70, rate: 5, months: 8,
      evict: 4000000, repair: 9000000, legal: 2500000
    }).profit < 0, '빌라 손익분기 - 1원 → 손실');

  /* ------------------------------------------------------------
     9. 샘플 전체 계산 — 대구 아파트 3억 원
     ------------------------------------------------------------ */
  group('샘플 — 대구 아파트 3억 원');
  var a = AP.calcAuctionProfit(AP.SAMPLE_PRESETS.apt);
  check('아파트 ready', a.ready, true);
  check('아파트 낙찰가율 78.9', a.bidRatioPct, 78.9);
  check('아파트 취득세 합계 세율 1.3%', a.tax.totalRate, 1.3);
  check('아파트 취득세 3,900,000', a.tax.total, 3900000);
  check('아파트 취득세 본세 3,000,000', a.tax.acq, 3000000);
  check('아파트 지방교육세 300,000', a.tax.edu, 300000);
  check('아파트 농특세 600,000', a.tax.rural, 600000);
  check('아파트 areaOver true', a.tax.areaOver, true);
  check('아파트 대출 180,000,000', a.loan.amount, 180000000);
  check('아파트 대출이자 9,000,000', a.interest, 9000000);
  check('아파트 초기 부대비용 29,500,000', a.upfront, 29500000);
  check('아파트 중개수수료 1,420,000', a.fee.amount, 1420000);
  check('아파트 중개수수료 요율 0.4', a.fee.ratePct, 0.4);
  check('아파트 총 비용 343,820,000', a.costs.total, 343820000);
  check('아파트 필요 실투자금 153,400,000', a.invest, 153400000);
  check('아파트 세전 순수익 11,180,000', a.profit, 11180000);
  check('아파트 ROI 7.29', a.roiPct, 7.29);
  check('아파트 연환산 7.29', a.annualPct, 7.29);
  check('아파트 손익분기 매도가 343,775,100', a.breakEven, 343775100);
  check('아파트 최대 막대 300,000,000', a.maxAbs, 300000000);
  check('아파트 구조[0] 낙찰가', a.structure[0].value, 300000000);
  check('아파트 구조[1] 취득세·등기 10,400,000', a.structure[1].value, 10400000);
  check('아파트 구조[2] 금융·유지비 10,420,000', a.structure[2].value, 10420000);
  check('아파트 구조[3] 수리·명도 23,000,000', a.structure[3].value, 23000000);
  check('아파트 구조[4] 순수익 11,180,000', a.structure[4].value, 11180000);
  var aSum = 0;
  for (var j = 0; j < a.structure.length; j++) aSum += a.structure[j].value;
  check('아파트 구조 합계 = 예상 매도가', aSum, 355000000);
  check('아파트 손익분기 매도시 순수익 0',
    AP.calcAuctionProfit({
      appraisal: 380000000, bid: 300000000, sale: a.breakEven,
      houseType: 'free', areaOver: true, ltv: 60, rate: 5, months: 12,
      evict: 5000000, repair: 18000000, legal: 6500000
    }).profit, 0);
  ok(AP.calcAuctionProfit({
      appraisal: 380000000, bid: 300000000, sale: a.breakEven - 1,
      houseType: 'free', areaOver: true, ltv: 60, rate: 5, months: 12,
      evict: 5000000, repair: 18000000, legal: 6500000
    }).profit < 0, '아파트 손익분기 - 1원 → 손실');

  /* ------------------------------------------------------------
     10. 준비되지 않은 입력 · 손실 · 대출 방식 · 구분별 계산
     ------------------------------------------------------------ */
  group('준비되지 않은 입력');
  var e0 = AP.calcAuctionProfit({});
  check('입력 없음 ready false', e0.ready, false);
  check('입력 없음 낙찰가율 null', e0.bidRatioPct, null);
  check('입력 없음 ROI null', e0.roiPct, null);
  check('입력 없음 연환산 null', e0.annualPct, null);
  check('입력 없음 손익분기 null', e0.breakEven, null);
  check('입력 없음 취득세 0', e0.tax.total, 0);
  var e1 = AP.calcAuctionProfit({ bid: 300000000 });
  check('낙찰가만 입력 ready false', e1.ready, false);
  check('낙찰가만 입력 손익분기 계산됨', e1.breakEven !== null, true);
  var e2 = AP.calcAuctionProfit({ bid: 300000000, sale: 355000000 });
  check('감정가 없음 → 낙찰가율 null', e2.bidRatioPct, null);
  check('감정가 없음 ready true', e2.ready, true);

  group('손실·대출금액 직접·비주거·직접 수수료');
  var neg = AP.calcAuctionProfit({
    appraisal: 100000000, bid: 80000000, sale: 95000000,
    houseType: 'free', ltv: 70, rate: 5, months: 8,
    evict: 4000000, repair: 9000000, legal: 2500000
  });
  check('손실 중개수수료 475,000', neg.fee.amount, 475000);
  check('손실 총비용 98,721,666', neg.costs.total, 98721666);
  check('손실 세전 순수익 -3,721,666', neg.profit, -3721666);
  check('손실 ROI -9.22', neg.roiPct, -9.22);
  check('손실 연환산 -13.82', neg.annualPct, -13.82);
  check('손실 구조[4] 음수', neg.structure[4].value, -3721666);
  var negSum = 0;
  for (var k = 0; k < neg.structure.length; k++) negSum += neg.structure[k].value;
  check('손실 구조 합계 = 예상 매도가', negSum, 95000000);

  var amt = AP.calcAuctionProfit({
    appraisal: 100000000, bid: 80000000, sale: 110000000,
    houseType: 'free', loanMode: 'amount', loanAmount: 50000000, rate: 5, months: 8,
    evict: 4000000, repair: 9000000, legal: 2500000
  });
  check('대출금액 직접 50,000,000', amt.loan.amount, 50000000);
  check('대출금액 직접 ltvPct 62.5', amt.loan.ltvPct, 62.5);
  check('대출금액 직접 이자 1,666,666', amt.interest, 1666666);
  check('대출금액 직접 실투자금 46,380,000', amt.invest, 46380000);
  check('대출금액 직접 순수익 11,403,334', amt.profit, 11403334);
  check('대출금액 직접 ROI 24.59', amt.roiPct, 24.59);
  check('대출금액 직접 연환산 36.88', amt.annualPct, 36.88);
  check('대출금액 직접 손익분기 98,539,362', amt.breakEven, 98539362);

  var comm = AP.calcAuctionProfit({
    bid: 200000000, sale: 260000000, houseType: 'commercial', areaOver: true,
    ltv: 50, rate: 5, months: 6, evict: 2000000, repair: 10000000, legal: 4000000
  });
  check('비주거 취득세 9,200,000', comm.tax.total, 9200000);
  check('비주거 합계 세율 4.6', comm.tax.totalRate, 4.6);
  check('비주거 대출 100,000,000', comm.loan.amount, 100000000);
  check('비주거 이자 2,500,000', comm.interest, 2500000);
  check('비주거 중개수수료 2,340,000', comm.fee.amount, 2340000);
  check('비주거 총비용 230,040,000', comm.costs.total, 230040000);
  check('비주거 실투자금 125,200,000', comm.invest, 125200000);
  check('비주거 순수익 29,960,000', comm.profit, 29960000);
  check('비주거 ROI 23.93', comm.roiPct, 23.93);
  check('비주거 연환산 47.86', comm.annualPct, 47.86);
  check('비주거 손익분기 229,767,911', comm.breakEven, 229767911);

  var dir = AP.calcAuctionProfit({
    appraisal: 380000000, bid: 300000000, sale: 355000000,
    houseType: 'free', areaOver: true, ltv: 60, rate: 5, months: 12,
    evict: 5000000, repair: 18000000, legal: 6500000,
    feeMode: 'direct', feeDirect: 1000000
  });
  check('수수료 직접 1,000,000', dir.fee.amount, 1000000);
  check('수수료 직접 총비용 343,400,000', dir.costs.total, 343400000);
  check('수수료 직접 순수익 11,600,000', dir.profit, 11600000);
  check('수수료 직접 ROI 7.56', dir.roiPct, 7.56);
  check('수수료 직접 손익분기 343,400,000', dir.breakEven, 343400000);

  var negInvest = AP.calcAuctionProfit({
    appraisal: 100000000, bid: 80000000, sale: 110000000,
    houseType: 'free', loanMode: 'amount', loanAmount: 100000000, rate: 5, months: 8,
    evict: 4000000, repair: 9000000, legal: 2500000
  });
  check('실투자금 음수 -3,620,000', negInvest.invest, -3620000);
  check('실투자금 음수 ROI null', negInvest.roiPct, null);
  check('실투자금 음수 연환산 null', negInvest.annualPct, null);
  check('실투자금 음수 순수익 계산 유지', negInvest.profit, 9736667);

  var m0 = AP.calcAuctionProfit({
    bid: 300000000, sale: 355000000, houseType: 'free', areaOver: true,
    ltv: 60, rate: 5, months: 0, evict: 5000000, repair: 18000000, legal: 6500000
  });
  check('보유 0개월 이자 0', m0.interest, 0);
  check('보유 0개월 ROI 13.16', m0.roiPct, 13.16);
  check('보유 0개월 연환산 null', m0.annualPct, null);
  check('보유 0개월 손익분기 334,738,955', m0.breakEven, 334738955);

  var two = AP.calcAuctionProfit({
    bid: 300000000, sale: 355000000, houseType: 'two', areaOver: false,
    ltv: 60, rate: 5, months: 12, evict: 5000000, repair: 18000000, legal: 6500000
  });
  check('조정 2주택 취득세 25,200,000', two.tax.total, 25200000);
  check('조정 2주택 총비용 365,120,000', two.costs.total, 365120000);
  check('조정 2주택 순수익 -10,120,000', two.profit, -10120000);

  var heavy = AP.calcAuctionProfit({
    bid: 300000000, sale: 355000000, houseType: 'heavy', areaOver: true,
    ltv: 60, rate: 5, months: 12, evict: 5000000, repair: 18000000, legal: 6500000
  });
  check('3주택+ 취득세 40,200,000', heavy.tax.total, 40200000);
  check('3주택+ 총비용 380,120,000', heavy.costs.total, 380120000);
  check('3주택+ 순수익 -25,120,000', heavy.profit, -25120000);

  var ltv0 = AP.calcAuctionProfit({
    bid: 300000000, sale: 355000000, houseType: 'free', areaOver: true,
    ltv: 0, rate: 5, months: 12, evict: 5000000, repair: 18000000, legal: 6500000
  });
  check('LTV 0 대출 0', ltv0.loan.amount, 0);
  check('LTV 0 이자 0', ltv0.interest, 0);
  check('LTV 0 실투자금 333,400,000', ltv0.invest, 333400000);
  check('LTV 0 순수익 20,180,000', ltv0.profit, 20180000);

  /* ------------------------------------------------------------
     11. 기준값 상수 확인
     ------------------------------------------------------------ */
  group('기준값 상수');
  check('기준연도 2026', AP.LIMITS.REF_YEAR, 2026);
  check('6억 구간', AP.LIMITS.ACQ_BRACKET_LOW, 600000000);
  check('9억 구간', AP.LIMITS.ACQ_BRACKET_HIGH, 900000000);
  check('조정 2주택 8%', AP.LIMITS.ACQ_TWO, 8);
  check('3주택+ 12%', AP.LIMITS.ACQ_HEAVY, 12);
  check('비주거 4%', AP.LIMITS.ACQ_COMMERCIAL, 4);
  check('농특세 85㎡ 기준', AP.LIMITS.AREA_EXEMPT_SQM, 85);
  check('중개요율 구간 6개', AP.LIMITS.FEE_TIERS.length, 6);
  check('중개요율 첫 구간 0.6%', AP.LIMITS.FEE_TIERS[0].rate, 0.6);
  check('중개요율 첫 구간 한도 250,000', AP.LIMITS.FEE_TIERS[0].cap, 250000);
  check('중개요율 마지막 구간 0.7%', AP.LIMITS.FEE_TIERS[5].rate, 0.7);
  check('샘플 빌라 감정가 1억', AP.SAMPLE_PRESETS.villa.appraisal, 100000000);
  check('샘플 빌라 낙찰가 8천만', AP.SAMPLE_PRESETS.villa.bid, 80000000);
  check('샘플 아파트 낙찰가 3억', AP.SAMPLE_PRESETS.apt.bid, 300000000);
  check('샘플 아파트 면적 85㎡ 초과', AP.SAMPLE_PRESETS.apt.areaOver, true);
  check('샘플 라벨 — 소액 빌라', AP.SAMPLE_PRESETS.villa.label, '소액 빌라 8천만 원 샘플');
  check('샘플 라벨 — 대구 아파트', AP.SAMPLE_PRESETS.apt.label, '대구 아파트 3억 원 샘플');

  globalThis.__AP_TEST = { output: OUT.join('\n'), passed: passed };
})();
