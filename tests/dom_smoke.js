/* ============================================================
   화면 연결 스모크 테스트 (검증 전용)
   dom_shim.js 로 만든 가짜 document 위에서 assets/app.js 를 실행한 뒤,
   실제로 화면 값이 채워지는지 확인합니다.
   실행: python3 tests/run_dom_test.py
   ============================================================ */
(function () {
  'use strict';

  var OUT = [];
  var passed = 0;
  var failed = 0;

  function log(s) { OUT.push(s); }
  function $(id) { return document.getElementById(id); }
  function txt(id) {
    var el = $(id);
    return el ? String(el.textContent) : '(요소 없음: ' + id + ')';
  }
  function ok(cond, label, extra) {
    if (cond) {
      passed += 1;
      log('  ✓ ' + label + (extra ? ' → ' + extra : ''));
    } else {
      failed += 1;
      log('  ✗ ' + label + (extra ? ' → ' + extra : ''));
    }
  }
  function eq(actual, expected, label) {
    ok(String(actual) === String(expected), label, actual + ' (기대 ' + expected + ')');
  }
  function has(actual, needle, label) {
    ok(String(actual).indexOf(needle) >= 0, label, actual);
  }
  function setVal(id, value) {
    var el = $(id);
    el.value = String(value);
    __fire(el, 'input');
    __fire(el, 'change');
  }
  function setCheck(id, value) {
    var el = $(id);
    el.checked = !!value;
    __fire(el, 'change');
  }
  function cls(id) { return String($(id).className || ''); }
  function styleOf(id) {
    var el = $(id);
    return el && el.getAttribute ? String(el.getAttribute('style') || '') : '';
  }

  log('');
  log('[1] 초기 렌더링 (물건 조건 입력 전)');
  eq(txt('r-badge'), '조건 입력', '결과 배지');
  eq(txt('r-total'), '—', '예상 세전 순수익 미표시');
  eq(txt('r-total-label'), '예상 세전 순수익', '결과 제목');
  has(txt('r-summary'), '감정가·낙찰가·예상 매도가를 입력하면', '안내 문구');
  eq(txt('r-invest'), '—', '필요 실투자금 —');
  eq(txt('r-cost-total'), '—', '총 비용 합계 —');
  eq(txt('r-roi'), '—', 'ROI —');
  eq(txt('r-annual'), '—', '연환산 —');
  eq(txt('r-breakeven'), '—', '손익분기 매도가 —');
  eq(txt('r-bid-ratio2'), '—', '낙찰가율 —');
  eq(txt('f-bid-ratio'), '—', '입력 카드 낙찰가율 —');
  eq(txt('f-loan-preview'), '—', '대출금액 미리보기 —');
  has(txt('f-fee-auto'), '예상 매도가를 입력하면', '중개수수료 미리보기 안내');
  eq($('f-house-type').value, 'free', '주택 수 구분 기본값');
  eq($('f-loan-mode').value, 'ltv', '대출 입력 방식 기본값');
  eq($('f-ltv').value, '60', 'LTV 기본값');
  eq($('f-rate').value, '5', '연 이자율 기본값');
  eq($('f-months').value, '12', '보유기간 기본값');
  eq($('f-fee-mode').value, 'auto', '중개수수료 모드 기본값');
  ok($('f-area-over').checked === false, '85㎡ 초과 체크 해제');
  ok($('f-sample-status').hidden === true, '샘플 안내 기본 숨김');
  ok($('tax-note').hidden === true, '취득세 안내 기본 숨김');
  ok($('field-ltv').hidden === false, 'LTV 입력칸 표시');
  ok($('field-loan-amount').hidden === true, '대출금액 입력칸 숨김');
  ok($('field-fee-direct').hidden === true, '수수료 직접 입력칸 숨김');
  ok($('field-fee-auto').hidden === false, '수수료 자동 미리보기 표시');
  ok($('field-area').hidden === false, '85㎡ 체크 표시');
  eq(txt('bar-bid-amt'), '—', '낙찰가 막대 라벨');
  has(cls('bar-bid-row'), 'is-off', '낙찰가 막대 비활성');
  has(cls('bar-profit-row'), 'is-off', '순수익 막대 비활성');
  has(styleOf('bar-bid'), 'width: 0%', '낙찰가 막대 0%');
  eq(txt('bd-bid'), '—', '내역 — 낙찰가');
  eq(txt('bd-profit'), '—', '내역 — 순수익');
  has(txt('bd-tax-note'), '주택 수 구분과 낙찰가를 입력하면', '취득세 내역 기본 안내');
  has(txt('bd-fee-note'), '예상 매도가를 입력하면', '중개수수료 내역 기본 안내');

  log('');
  log('[2] 소액 빌라 8천만 원 샘플 불러오기');
  __fire($('f-sample-villa'), 'click');
  eq($('f-appraisal').value, '100000000', '감정가');
  eq($('f-bid').value, '80000000', '낙찰가');
  eq($('f-sale').value, '110000000', '예상 매도가');
  eq($('f-house-type').value, 'free', '주택 수 구분');
  ok($('f-area-over').checked === false, '85㎡ 초과 체크 해제');
  eq($('f-ltv').value, '70', 'LTV');
  eq($('f-rate').value, '5', '연 이자율');
  eq($('f-months').value, '8', '보유기간');
  eq($('f-evict').value, '4000000', '명도비·이사비');
  eq($('f-repair').value, '9000000', '수리·인테리어비');
  eq($('f-legal').value, '2500000', '법무사·등기·채권할인');
  eq($('f-fee-mode').value, 'auto', '중개수수료 자동');
  ok($('f-sample-status').hidden === false, '샘플 안내 표시');
  has(txt('f-sample-status-text'), '소액 빌라', '샘플 안내 문구');
  eq(txt('f-bid-ratio'), '80.0%', '낙찰가율 80.0%');
  eq(txt('f-loan-preview'), '56,000,000원 (낙찰가의 70.0%)', '대출금액 미리보기');
  has(txt('f-fee-auto'), '550,000원', '중개수수료 자동 미리보기 금액');
  has(txt('f-fee-auto'), '0.5%', '중개수수료 자동 미리보기 요율');

  eq(txt('r-badge'), '무주택·1주택 · 1.1%', '결과 배지');
  has(cls('r-badge'), 'badge--free', '배지 클래스 free');
  eq(txt('r-total-label'), '예상 세전 순수익', '결과 제목');
  eq(txt('r-total'), '11,203,334', '예상 세전 순수익');
  eq(txt('r-total-unit'), '원', '단위');
  has(cls('r-total'), 'result-value', '결과 숫자 클래스');
  ok(cls('r-total').indexOf('is-neg') < 0, '손실 클래스 아님');
  has(txt('r-summary'), '총비용 98,796,666원', '요약 — 총비용');
  has(txt('r-summary'), '취득세 880,000원(1.1%)', '요약 — 취득세');
  has(txt('r-summary'), '필요 실투자금 40,380,000원', '요약 — 실투자금');
  has(txt('r-summary'), '27.74%', '요약 — ROI');
  has(txt('r-summary'), '연환산 41.62%', '요약 — 연환산');
  eq(txt('r-invest'), '40,380,000원', '필요 실투자금');
  eq(txt('r-cost-total'), '98,796,666원', '총 비용 합계');
  eq(txt('r-roi'), '27.74%', 'ROI');
  eq(txt('r-annual'), '연 41.62%', '연환산 수익률');
  eq(txt('r-breakeven'), '98,740,367원', '손익분기 매도가');
  eq(txt('r-bid-ratio2'), '80.0%', '낙찰가율');

  ok($('tax-note').hidden === false, '취득세 안내 표시');
  has(txt('tax-note-text'), '취득세 1%(800,000원)', '취득세 안내 — 본세');
  has(txt('tax-note-text'), '지방교육세 0.1%(80,000원)', '취득세 안내 — 지방교육세');
  has(txt('tax-note-text'), '농어촌특별세 0%(0원) = 880,000원', '취득세 안내 — 농특세·합계');
  has(txt('tax-note-text'), '합계 세율 1.1%', '취득세 안내 — 합계 세율');
  has(txt('tax-note-text'), '전용 85㎡ 이하 농어촌특별세 없음', '취득세 안내 — 면적');

  eq(txt('bd-bid'), '80,000,000원', '내역 — 낙찰가');
  eq(txt('bd-tax'), '880,000원', '내역 — 취득세');
  eq(txt('bd-tax-note'), '취득세 1% + 지방교육세 0.1% + 농어촌특별세 0% = 1.1%', '내역 — 취득세 요율');
  eq(txt('bd-interest'), '1,866,666원', '내역 — 대출이자');
  eq(txt('bd-loan-note'), '대출 56,000,000원 × 연 5% × 8개월', '내역 — 대출 조건');
  eq(txt('bd-evict'), '4,000,000원', '내역 — 명도비·이사비');
  eq(txt('bd-repair'), '9,000,000원', '내역 — 수리·인테리어비');
  eq(txt('bd-legal'), '2,500,000원', '내역 — 법무사·등기·채권할인');
  eq(txt('bd-fee'), '550,000원', '내역 — 매도 중개수수료');
  has(txt('bd-fee-note'), '5천만~2억 원 0.5%', '내역 — 중개수수료 요율');
  has(txt('bd-fee-note'), '부가가치세 별도', '내역 — 중개수수료 부가세 안내');
  eq(txt('bd-total'), '98,796,666원', '내역 — 총 비용 합계');
  eq(txt('bd-sale'), '110,000,000원', '내역 — 예상 매도가');
  eq(txt('bd-profit'), '11,203,334원', '내역 — 세전 순수익');

  eq(txt('bar-bid-amt'), '80,000,000원', '낙찰가 막대 금액');
  eq(txt('bar-tax-amt'), '3,380,000원', '취득세·등기 막대 금액');
  eq(txt('bar-finance-amt'), '2,416,666원', '금융·유지비 막대 금액');
  eq(txt('bar-work-amt'), '13,000,000원', '수리·명도 막대 금액');
  eq(txt('bar-profit-amt'), '11,203,334원', '세전 순수익 막대 금액');
  has(styleOf('bar-bid'), 'width: 100%', '낙찰가 막대 100%');
  has(styleOf('bar-tax'), 'width: 4.2%', '취득세·등기 막대 4.2%');
  has(styleOf('bar-finance'), 'width: 3%', '금융·유지비 막대 3%');
  has(styleOf('bar-work'), 'width: 16.3%', '수리·명도 막대 16.3%');
  has(styleOf('bar-profit'), 'width: 14%', '세전 순수익 막대 14%');
  eq(cls('bar-bid-row'), 'bar-row', '낙찰가 행 활성');
  eq(cls('bar-profit-row'), 'bar-row', '순수익 행 활성');

  log('');
  log('[3] 대구 아파트 3억 원 샘플 불러오기');
  __fire($('f-sample-apt'), 'click');
  eq($('f-appraisal').value, '380000000', '감정가');
  eq($('f-bid').value, '300000000', '낙찰가');
  eq($('f-sale').value, '355000000', '예상 매도가');
  eq($('f-ltv').value, '60', 'LTV');
  eq($('f-months').value, '12', '보유기간');
  eq($('f-evict').value, '5000000', '명도비·이사비');
  eq($('f-repair').value, '18000000', '수리·인테리어비');
  eq($('f-legal').value, '6500000', '법무사·등기·채권할인');
  ok($('f-area-over').checked === true, '85㎡ 초과 체크');
  has(txt('f-sample-status-text'), '대구 아파트', '샘플 안내 문구');
  eq(txt('f-bid-ratio'), '78.9%', '낙찰가율 78.9%');
  eq(txt('f-loan-preview'), '180,000,000원 (낙찰가의 60.0%)', '대출금액 미리보기');
  has(txt('f-fee-auto'), '1,420,000원', '중개수수료 자동 금액');
  has(txt('f-fee-auto'), '2억~9억 원 0.4%', '중개수수료 자동 요율');
  eq(txt('r-badge'), '무주택·1주택 · 1.3%', '결과 배지 1.3%');
  eq(txt('r-total'), '11,180,000', '예상 세전 순수익');
  eq(txt('r-invest'), '153,400,000원', '필요 실투자금');
  eq(txt('r-cost-total'), '343,820,000원', '총 비용 합계');
  eq(txt('r-roi'), '7.29%', 'ROI');
  eq(txt('r-annual'), '연 7.29%', '연환산 수익률');
  eq(txt('r-breakeven'), '343,775,100원', '손익분기 매도가');
  eq(txt('r-bid-ratio2'), '78.9%', '낙찰가율');
  has(txt('tax-note-text'), '취득세 1%(3,000,000원)', '취득세 안내 — 본세');
  has(txt('tax-note-text'), '농어촌특별세 0.2%(600,000원) = 3,900,000원', '취득세 안내 — 농특세 포함');
  has(txt('tax-note-text'), '전용 85㎡ 초과 농어촌특별세 포함', '취득세 안내 — 면적');
  eq(txt('bd-tax'), '3,900,000원', '내역 — 취득세');
  eq(txt('bd-tax-note'), '취득세 1% + 지방교육세 0.1% + 농어촌특별세 0.2% = 1.3%', '내역 — 취득세 요율');
  eq(txt('bd-interest'), '9,000,000원', '내역 — 대출이자');
  eq(txt('bd-loan-note'), '대출 180,000,000원 × 연 5% × 12개월', '내역 — 대출 조건');
  eq(txt('bd-fee'), '1,420,000원', '내역 — 매도 중개수수료');
  eq(txt('bar-bid-amt'), '300,000,000원', '낙찰가 막대');
  eq(txt('bar-tax-amt'), '10,400,000원', '취득세·등기 막대');
  eq(txt('bar-finance-amt'), '10,420,000원', '금융·유지비 막대');
  eq(txt('bar-work-amt'), '23,000,000원', '수리·명도 막대');
  eq(txt('bar-profit-amt'), '11,180,000원', '순수익 막대');
  has(styleOf('bar-bid'), 'width: 100%', '낙찰가 막대 100%');
  has(styleOf('bar-tax'), 'width: 3.5%', '취득세·등기 막대 3.5%');
  has(styleOf('bar-finance'), 'width: 3.5%', '금융·유지비 막대 3.5%');
  has(styleOf('bar-work'), 'width: 7.7%', '수리·명도 막대 7.7%');
  has(styleOf('bar-profit'), 'width: 3.7%', '순수익 막대 3.7%');

  log('');
  log('[4] 주택 수 구분·면적·대출 방식·수수료 모드 변경');
  setVal('f-house-type', 'two');
  eq(txt('r-badge'), '조정지역 2주택 · 9%', '조정 2주택 · 85㎡ 초과 배지');
  eq(txt('bd-tax'), '27,000,000원', '조정 2주택 취득세');
  has(txt('tax-note-text'), '지방교육세 0.4%(1,200,000원)', '조정 2주택 지방교육세');
  eq(txt('bar-tax-amt'), '33,500,000원', '조정 2주택 취득세·등기 막대');

  setVal('f-house-type', 'heavy');
  eq(txt('r-badge'), '3주택 이상·법인 · 13.4%', '3주택+ 배지');
  eq(txt('bd-tax'), '40,200,000원', '3주택+ 취득세');

  setVal('f-house-type', 'commercial');
  eq(txt('r-badge'), '비주거 상가·토지 · 4.6%', '비주거 배지');
  eq(txt('bd-tax'), '13,800,000원', '비주거 취득세 4.6%');
  ok($('field-area').hidden === true, '비주거 선택 시 면적 체크 숨김');
  has(txt('tax-note-text'), '비주거용 4.6% 고정', '비주거 안내');
  has(txt('f-fee-auto'), '3,195,000원', '비주거 중개수수료 0.9%');
  has(txt('f-fee-auto'), '0.9%', '비주거 중개수수료 요율');
  eq(txt('bd-tax-note'), '취득세 4% + 지방교육세 0.4% + 농어촌특별세 0.2% = 4.6%', '비주거 취득세 요율');

  setVal('f-house-type', 'free');
  ok($('field-area').hidden === false, '주택 선택 시 면적 체크 표시');
  eq(txt('r-badge'), '무주택·1주택 · 1.3%', '무주택 복귀');
  setCheck('f-area-over', false);
  eq(txt('r-badge'), '무주택·1주택 · 1.1%', '85㎡ 이하 배지');
  eq(txt('bd-tax'), '3,300,000원', '85㎡ 이하 취득세');
  has(txt('tax-note-text'), '전용 85㎡ 이하 농어촌특별세 없음', '85㎡ 이하 안내');
  setCheck('f-area-over', true);
  eq(txt('bd-tax'), '3,900,000원', '85㎡ 초과 복귀');

  setVal('f-loan-mode', 'amount');
  ok($('field-ltv').hidden === true, '대출금액 직접 모드 → LTV 숨김');
  ok($('field-loan-amount').hidden === false, '대출금액 직접 모드 → 금액칸 표시');
  setVal('f-loan-amount', '150000000');
  eq(txt('bd-interest'), '7,500,000원', '대출금액 직접 → 이자 7,500,000');
  eq(txt('bd-loan-note'), '대출 150,000,000원 × 연 5% × 12개월', '대출금액 직접 → 조건 문구');
  eq(txt('r-invest'), '183,400,000원', '대출금액 직접 → 실투자금');
  eq(txt('r-total'), '12,680,000', '대출금액 직접 → 순수익');
  eq(txt('r-roi'), '6.91%', '대출금액 직접 → ROI');
  eq(txt('f-loan-preview'), '150,000,000원 (낙찰가의 50.0%)', '대출금액 미리보기 50%');
  setVal('f-loan-mode', 'ltv');
  ok($('field-ltv').hidden === false, 'LTV 모드 → LTV 표시');
  ok($('field-loan-amount').hidden === true, 'LTV 모드 → 금액칸 숨김');
  eq(txt('bd-interest'), '9,000,000원', 'LTV 모드 복귀 이자');

  setVal('f-ltv', '0');
  eq(txt('bd-interest'), '0원', 'LTV 0 → 이자 0');
  eq(txt('bd-loan-note'), '대출 없음', 'LTV 0 → 대출 없음 문구');
  eq(txt('r-invest'), '333,400,000원', 'LTV 0 → 실투자금');
  eq(txt('r-total'), '20,180,000', 'LTV 0 → 순수익');
  eq(txt('f-loan-preview'), '—', 'LTV 0 → 대출금액 미리보기 —');
  setVal('f-ltv', '60');

  setVal('f-rate', '4');
  eq(txt('bd-interest'), '7,200,000원', '금리 4% → 이자 7,200,000');
  eq(txt('r-total'), '12,980,000', '금리 4% → 순수익');
  setVal('f-rate', '5');
  setVal('f-months', '6');
  eq(txt('bd-interest'), '4,500,000원', '6개월 → 이자 4,500,000');
  eq(txt('r-roi'), '10.22%', '6개월 → ROI');
  eq(txt('r-annual'), '연 20.44%', '6개월 → 연환산');
  setVal('f-months', '12');
  eq(txt('r-roi'), '7.29%', '12개월 복귀 ROI');

  setVal('f-fee-mode', 'direct');
  ok($('field-fee-direct').hidden === false, '수수료 직접 → 입력칸 표시');
  ok($('field-fee-auto').hidden === true, '수수료 직접 → 자동 미리보기 숨김');
  setVal('f-fee-direct', '1000000');
  eq(txt('bd-fee'), '1,000,000원', '수수료 직접 1,000,000');
  eq(txt('bd-fee-note'), '직접 입력 1,000,000원(매도가의 0.28%)', '수수료 직접 안내');
  eq(txt('r-cost-total'), '343,400,000원', '수수료 직접 → 총비용');
  eq(txt('r-total'), '11,600,000', '수수료 직접 → 순수익');
  eq(txt('r-roi'), '7.56%', '수수료 직접 → ROI');
  eq(txt('r-breakeven'), '343,400,000원', '수수료 직접 → 손익분기');
  setVal('f-fee-mode', 'auto');
  ok($('field-fee-direct').hidden === true, '수수료 자동 → 직접칸 숨김');
  eq(txt('bd-fee'), '1,420,000원', '수수료 자동 복귀');

  log('');
  log('[5] 손실·낙찰가 변경·입력 비움');
  setVal('f-sale', '330000000');
  eq(txt('r-total-label'), '예상 세전 손실', '손실 결과 제목');
  eq(txt('r-total'), '-13,720,000', '손실 세전 순수익');
  has(cls('r-total'), 'is-neg', '손실 결과 클래스');
  eq(txt('r-summary').indexOf('예상 매도가 330,000,000원'), 0, '손실 요약 시작 문구');
  eq(txt('r-roi'), '-8.94%', '손실 ROI');
  eq(txt('r-annual'), '연 -8.94%', '손실 연환산');
  has(cls('bar-profit-row'), 'is-neg', '손실 순수익 막대 클래스');
  eq(txt('bar-profit-amt'), '-13,720,000원', '손실 순수익 막대 금액');
  eq(txt('bd-profit'), '-13,720,000원', '손실 내역 순수익');
  eq(txt('r-cost-total'), '343,720,000원', '손실 총비용');
  setVal('f-sale', '355000000');
  eq(txt('r-total-label'), '예상 세전 순수익', '수익 복귀 제목');
  eq(txt('r-total'), '11,180,000', '수익 복귀 순수익');
  ok(cls('r-total').indexOf('is-neg') < 0, '손실 클래스 해제');

  setVal('f-bid', '280000000');
  eq(txt('f-bid-ratio'), '73.7%', '낙찰가 2.8억 → 낙찰가율 73.7%');
  eq(txt('r-total'), '32,040,000', '낙찰가 2.8억 → 순수익');
  eq(txt('r-invest'), '145,140,000원', '낙찰가 2.8억 → 실투자금');
  eq(txt('r-roi'), '22.08%', '낙찰가 2.8억 → ROI');
  setVal('f-bid', '300000000');
  eq(txt('r-total'), '11,180,000', '낙찰가 3억 복귀');

  setVal('f-sale', '');
  eq(txt('r-badge'), '조건 입력', '예상 매도가 비움 → 조건 입력');
  eq(txt('r-total'), '—', '예상 매도가 비움 → 결과 —');
  ok($('tax-note').hidden === true, '예상 매도가 비움 → 취득세 안내 숨김');
  setVal('f-sale', '355000000');
  eq(txt('r-badge'), '무주택·1주택 · 1.3%', '예상 매도가 복귀');

  log('');
  log('[6] 초기화');
  __fire($('f-reset'), 'click');
  eq($('f-appraisal').value, '', '감정가 비움');
  eq($('f-bid').value, '', '낙찰가 비움');
  eq($('f-sale').value, '', '예상 매도가 비움');
  eq($('f-house-type').value, 'free', '주택 수 구분 기본값');
  ok($('f-area-over').checked === false, '85㎡ 체크 해제');
  eq($('f-loan-mode').value, 'ltv', '대출 방식 기본값');
  eq($('f-ltv').value, '60', 'LTV 기본값');
  eq($('f-rate').value, '5', '연 이자율 기본값');
  eq($('f-months').value, '12', '보유기간 기본값');
  eq($('f-evict').value, '', '명도비 비움');
  eq($('f-repair').value, '', '수리비 비움');
  eq($('f-legal').value, '', '법무사 비용 비움');
  eq($('f-fee-mode').value, 'auto', '수수료 모드 기본값');
  ok($('f-sample-status').hidden === true, '샘플 안내 숨김');
  eq(txt('r-badge'), '조건 입력', '초기화 후 배지');
  eq(txt('r-total'), '—', '초기화 후 결과');
  eq(txt('f-bid-ratio'), '—', '초기화 후 낙찰가율');
  has(cls('bar-bid-row'), 'is-off', '초기화 후 막대 비활성');

  globalThis.__DOM_TEST = {
    output: OUT.join('\n'),
    passed: passed,
    failed: failed
  };
})();
