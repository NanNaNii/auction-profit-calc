#!/usr/bin/env python3
"""
2026 부동산 경매 순수익·취득세·대출이자 계산기 — 실제 브라우저 스모크 테스트

로컬 HTTP 서버(127.0.0.1, 임의 포트)를 띄우고 Playwright Chromium(헤드리스)으로
index.html 을 열어 샘플 클릭·입력 변경·결과 갱신·모바일 뷰포트 레이아웃을 확인하고
데스크톱·모바일 스크린샷을 저장합니다.

준비:
  python3 -m pip install playwright
  python3 -m playwright install chromium
실행:
  python3 tests/browser_smoke.py
"""
import functools
import http.server
import pathlib
import socketserver
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORKSPACE = ROOT.parent.parent
DOWNLOADS = WORKSPACE / "downloads"

DESKTOP_SHOT = DOWNLOADS / "auction-profit-calc-preview.png"
MOBILE_SHOT = DOWNLOADS / "auction-profit-calc-mobile.png"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):  # noqa: A003
        pass


class LocalServer:
    def __init__(self, directory: pathlib.Path):
        handler = functools.partial(QuietHandler, directory=str(directory))
        self.httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
        self.httpd.daemon_threads = True
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, *exc):
        self.httpd.shutdown()
        self.httpd.server_close()


def main() -> int:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.stderr.write("playwright 모듈이 필요합니다.\n  python3 -m pip install playwright\n")
        return 2

    passed = 0
    failed = 0

    def check(cond, label, extra=""):
        nonlocal passed, failed
        if cond:
            passed += 1
            print(f"  ✓ {label}" + (f" → {extra}" if extra != "" else ""))
        else:
            failed += 1
            print(f"  ✗ {label}" + (f" → {extra}" if extra != "" else ""))

    def text(page, sel):
        return page.locator(sel).inner_text().strip()

    with LocalServer(ROOT) as srv:
        base = f"http://127.0.0.1:{srv.port}/index.html"
        print("=" * 66)
        print(f" 실제 브라우저 스모크 테스트 — {base}")
        print("=" * 66)

        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                # ── 데스크톱 ──────────────────────────────────────
                ctx = browser.new_context(viewport={"width": 1280, "height": 900}, locale="ko-KR")
                # 애드센스 등 외부 요청은 오프라인 환경에서 응답을 기다리지 않도록 막습니다.
                ctx.route("**/*", lambda route: route.continue_()
                          if route.request.url.startswith(f"http://127.0.0.1:{srv.port}/")
                          else route.abort())
                page = ctx.new_page()
                page_errors = []
                page.on("pageerror", lambda exc: page_errors.append(str(exc)))

                page.goto(base, wait_until="domcontentloaded")
                page.wait_for_selector("#r-badge")
                print("\n[1] 데스크톱 — 초기 렌더링")
                check(page.title().startswith("2026 부동산 경매 순수익"), "문서 제목", page.title())
                check(text(page, "#r-badge") == "조건 입력", "결과 배지", text(page, "#r-badge"))
                check(text(page, "#r-total") == "—", "결과 미표시", text(page, "#r-total"))
                check(text(page, "#f-bid-ratio") == "—", "낙찰가율 미표시", text(page, "#f-bid-ratio"))
                check(page.locator("#tax-note").is_hidden(), "취득세 안내 기본 숨김")
                check(page.locator("#f-sample-status").is_hidden(), "샘플 안내 기본 숨김")
                check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                      "데스크톱 가로 넘침 없음",
                      page.evaluate("document.documentElement.scrollWidth + '/' + window.innerWidth"))

                print("\n[2] 데스크톱 — 소액 빌라 8천만 원 샘플 클릭")
                page.click("#f-sample-villa")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.1%'")
                check(text(page, "#r-badge") == "무주택·1주택 · 1.1%", "취득세 배지", text(page, "#r-badge"))
                check(text(page, "#r-total") == "11,203,334", "예상 세전 순수익", text(page, "#r-total"))
                check(text(page, "#r-invest") == "40,380,000원", "필요 실투자금", text(page, "#r-invest"))
                check(text(page, "#r-cost-total") == "98,796,666원", "총 비용 합계", text(page, "#r-cost-total"))
                check(text(page, "#r-roi") == "27.74%", "ROI", text(page, "#r-roi"))
                check(text(page, "#r-annual") == "연 41.62%", "연환산 수익률", text(page, "#r-annual"))
                check(text(page, "#r-breakeven") == "98,740,367원", "손익분기 매도가", text(page, "#r-breakeven"))
                check(text(page, "#r-bid-ratio2") == "80.0%", "낙찰가율", text(page, "#r-bid-ratio2"))
                check(text(page, "#f-bid-ratio") == "80.0%", "입력 카드 낙찰가율", text(page, "#f-bid-ratio"))
                check(text(page, "#f-loan-preview") == "56,000,000원 (낙찰가의 70.0%)",
                      "대출금액 미리보기", text(page, "#f-loan-preview"))
                check("550,000원" in text(page, "#f-fee-auto"), "중개수수료 자동 미리보기",
                      text(page, "#f-fee-auto"))
                check(page.locator("#tax-note").is_visible(), "취득세 안내 표시")
                check("합계 세율 1.1%" in text(page, "#tax-note-text"), "취득세 안내 문구",
                      text(page, "#tax-note-text")[:70] + "…")
                check(text(page, "#bd-total") == "98,796,666원", "상세 내역 — 총 비용",
                      text(page, "#bd-total"))
                check(text(page, "#bd-tax") == "880,000원", "상세 내역 — 취득세",
                      text(page, "#bd-tax"))
                check(text(page, "#bd-interest") == "1,866,666원", "상세 내역 — 대출이자",
                      text(page, "#bd-interest"))
                check(text(page, "#bd-fee") == "550,000원", "상세 내역 — 중개수수료",
                      text(page, "#bd-fee"))
                check(page.locator("#bar-bid").evaluate("el => el.style.width") == "100%",
                      "낙찰가 막대 100%", page.locator("#bar-bid").evaluate("el => el.style.width"))
                check(page.locator("#bar-tax").evaluate("el => el.style.width") == "4.2%",
                      "취득세·등기 막대 4.2%", page.locator("#bar-tax").evaluate("el => el.style.width"))
                check(page.locator("#bar-work").evaluate("el => el.style.width") == "16.3%",
                      "수리·명도 막대 16.3%", page.locator("#bar-work").evaluate("el => el.style.width"))
                check(page.locator("#bar-profit").evaluate("el => el.style.width") == "14%",
                      "순수익 막대 14%", page.locator("#bar-profit").evaluate("el => el.style.width"))
                check(page.locator("#f-sample-status").is_visible(), "샘플 안내 표시")
                check(page.locator("#field-area").is_visible(), "면적 체크 표시")
                check(page.locator("#field-ltv").is_visible(), "LTV 입력 표시")
                check(page.locator("#field-loan-amount").is_hidden(), "대출금액 입력칸 숨김")
                check(page.locator("#field-fee-direct").is_hidden(), "수수료 직접 입력칸 숨김")

                print("\n[3] 데스크톱 — 입력 변경 → 결과 갱신")
                page.select_option("#f-house-type", "two")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '조정지역 2주택 · 8.4%'")
                check(text(page, "#bd-tax") == "6,720,000원", "조정 2주택 → 취득세 6,720,000",
                      text(page, "#bd-tax"))
                page.select_option("#f-house-type", "commercial")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '비주거 상가·토지 · 4.6%'")
                check(text(page, "#bd-tax") == "3,680,000원", "비주거 → 취득세 3,680,000",
                      text(page, "#bd-tax"))
                check(page.locator("#field-area").is_hidden(), "비주거 선택 → 면적 체크 숨김")
                page.select_option("#f-house-type", "free")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.1%'")
                page.check("#f-area-over")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.3%'")
                check(text(page, "#bd-tax") == "1,040,000원", "85㎡ 초과 → 취득세 1,040,000",
                      text(page, "#bd-tax"))
                page.uncheck("#f-area-over")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.1%'")

                page.fill("#f-sale", "95000000")
                page.wait_for_function(
                    "document.getElementById('r-total-label').textContent === '예상 세전 손실'")
                check(text(page, "#r-total") == "-3,721,666", "손실 → 세전 순수익 -3,721,666",
                      text(page, "#r-total"))
                check(text(page, "#r-roi") == "-9.22%", "손실 → ROI -9.22%", text(page, "#r-roi"))
                check("is-neg" in page.locator("#bar-profit-row").get_attribute("class"),
                      "손실 → 순수익 막대 붉게 표시")
                page.fill("#f-sale", "110000000")
                page.wait_for_function(
                    "document.getElementById('r-total-label').textContent === '예상 세전 순수익'")

                page.select_option("#f-loan-mode", "amount")
                check(page.locator("#field-ltv").is_hidden(), "대출금액 모드 → LTV 숨김")
                check(page.locator("#field-loan-amount").is_visible(), "대출금액 모드 → 금액칸 표시")
                page.fill("#f-loan-amount", "50000000")
                page.wait_for_function(
                    "document.getElementById('bd-interest').textContent === '1,666,666원'")
                check(text(page, "#r-invest") == "46,380,000원", "대출금액 직접 → 실투자금",
                      text(page, "#r-invest"))
                check(text(page, "#r-total") == "11,403,334", "대출금액 직접 → 순수익",
                      text(page, "#r-total"))
                page.select_option("#f-loan-mode", "ltv")
                page.wait_for_function(
                    "document.getElementById('bd-interest').textContent === '1,866,666원'")
                page.fill("#f-ltv", "0")
                page.wait_for_function(
                    "document.getElementById('bd-interest').textContent === '0원'")
                check(text(page, "#r-invest") == "96,380,000원", "LTV 0 → 실투자금 96,380,000",
                      text(page, "#r-invest"))
                page.fill("#f-ltv", "70")
                page.wait_for_function(
                    "document.getElementById('bd-interest').textContent === '1,866,666원'")

                page.select_option("#f-fee-mode", "direct")
                check(page.locator("#field-fee-direct").is_visible(), "수수료 직접 → 입력칸 표시")
                check(page.locator("#field-fee-auto").is_hidden(), "수수료 직접 → 자동 숨김")
                page.fill("#f-fee-direct", "500000")
                page.wait_for_function(
                    "document.getElementById('bd-fee').textContent === '500,000원'")
                check(text(page, "#r-cost-total") == "98,746,666원", "수수료 직접 → 총비용",
                      text(page, "#r-cost-total"))
                page.select_option("#f-fee-mode", "auto")
                page.wait_for_function(
                    "document.getElementById('bd-fee').textContent === '550,000원'")

                page.click("#f-reset")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '조건 입력'")
                check(text(page, "#r-total") == "—" and page.input_value("#f-bid") == "", "초기화")
                check(page.locator("#f-sample-status").is_hidden(), "초기화 후 샘플 안내 숨김")

                print("\n[4] 데스크톱 — 대구 아파트 3억 원 샘플 클릭")
                page.click("#f-sample-apt")
                page.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.3%'")
                check(text(page, "#r-total") == "11,180,000", "아파트 세전 순수익",
                      text(page, "#r-total"))
                check(text(page, "#r-invest") == "153,400,000원", "아파트 실투자금",
                      text(page, "#r-invest"))
                check(text(page, "#r-roi") == "7.29%", "아파트 ROI", text(page, "#r-roi"))
                check(text(page, "#r-breakeven") == "343,775,100원", "아파트 손익분기 매도가",
                      text(page, "#r-breakeven"))
                check(text(page, "#f-bid-ratio") == "78.9%", "아파트 낙찰가율",
                      text(page, "#f-bid-ratio"))
                check(page.is_checked("#f-area-over"), "아파트 85㎡ 초과 체크")
                check("전용 85㎡ 초과 농어촌특별세 포함" in text(page, "#tax-note-text"),
                      "아파트 농특세 안내")
                check(page.locator("#bar-bid").evaluate("el => el.style.width") == "100%",
                      "아파트 낙찰가 막대 100%")
                check(page.locator("#bar-tax").evaluate("el => el.style.width") == "3.5%",
                      "아파트 취득세·등기 막대 3.5%",
                      page.locator("#bar-tax").evaluate("el => el.style.width"))

                page.evaluate("window.scrollTo(0, 0)")
                DOWNLOADS.mkdir(parents=True, exist_ok=True)
                # 미리보기: 히어로·입력·결과가 한눈에 보이는 데스크톱 화면
                page.set_viewport_size({"width": 1280, "height": 1700})
                page.evaluate("window.scrollTo(0, 0)")
                page.screenshot(path=str(DESKTOP_SHOT), full_page=False)
                check(DESKTOP_SHOT.exists() and DESKTOP_SHOT.stat().st_size > 50000,
                      "데스크톱 미리보기 스크린샷 저장",
                      f"{DESKTOP_SHOT} ({DESKTOP_SHOT.stat().st_size:,} bytes)")
                check(len(page_errors) == 0, "자바스크립트 예외 없음", "; ".join(page_errors)[:120])
                ctx.close()

                # ── 모바일 ────────────────────────────────────────
                print("\n[5] 모바일(390×844) — 레이아웃·동작 확인")
                mctx = browser.new_context(
                    viewport={"width": 390, "height": 844},
                    device_scale_factor=2, is_mobile=True, has_touch=True, locale="ko-KR",
                )
                mctx.route("**/*", lambda route: route.continue_()
                           if route.request.url.startswith(f"http://127.0.0.1:{srv.port}/")
                           else route.abort())
                mpage = mctx.new_page()
                m_errors = []
                mpage.on("pageerror", lambda exc: m_errors.append(str(exc)))
                mpage.goto(base, wait_until="domcontentloaded")
                mpage.wait_for_selector("#r-badge")
                check(mpage.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                      "모바일 가로 넘침 없음",
                      mpage.evaluate("document.documentElement.scrollWidth + '/' + window.innerWidth"))
                header_h = mpage.evaluate(
                    "document.querySelector('.site-header').getBoundingClientRect().height")
                check(header_h <= 170, "모바일 헤더가 화면을 과하게 차지하지 않음", f"{header_h:.0f}px")
                nav_h = mpage.evaluate("document.querySelector('.nav').getBoundingClientRect().height")
                check(nav_h <= 60, "모바일 메뉴 한 줄(가로 스크롤)", f"{nav_h:.0f}px")

                mpage.tap("#f-sample-villa")
                mpage.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.1%'")
                check(text(mpage, "#r-total") == "11,203,334", "모바일 빌라 샘플 결과",
                      text(mpage, "#r-total"))

                geo = mpage.evaluate("""() => {
                    const inputCard = document.querySelector('#calc .layout-2 > .card').getBoundingClientRect();
                    const result = document.querySelector('.result').getBoundingClientRect();
                    const total = document.getElementById('r-total').getBoundingClientRect();
                    const table = document.querySelector('.breakdown-table').closest('.table-wrap');
                    return { inputBottom: inputCard.bottom, resultTop: result.top,
                             totalLeft: total.left, totalRight: total.right,
                             wrapScroll: table.scrollWidth >= table.clientWidth,
                             wrapOverflow: getComputedStyle(table).overflowX,
                             vw: window.innerWidth };
                }""")
                check(geo["resultTop"] >= geo["inputBottom"] - 1, "모바일 1열 세로 배치",
                      f"입력 카드 하단 {geo['inputBottom']:.0f} ≤ 결과 상단 {geo['resultTop']:.0f}")
                check(geo["totalLeft"] >= 0 and geo["totalRight"] <= geo["vw"],
                      "결과 숫자 화면 안에 들어옴", f"{geo['totalRight']:.0f} ≤ {geo['vw']}")
                check(geo["wrapScroll"] and geo["wrapOverflow"] == "auto",
                      "상세 내역 표는 가로 스크롤 영역 안에 있음")

                mpage.tap("#f-sample-apt")
                mpage.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.3%'")
                check(text(mpage, "#r-total") == "11,180,000", "모바일 아파트 샘플 결과",
                      text(mpage, "#r-total"))

                mpage.tap("#f-sample-villa")
                mpage.wait_for_function(
                    "document.getElementById('r-badge').textContent === '무주택·1주택 · 1.1%'")
                # 모바일은 결과 카드부터 보이도록 스크롤한 화면을 저장합니다.
                mpage.evaluate("""() => {
                    document.documentElement.style.scrollBehavior = 'auto';
                    const el = document.querySelector('.result');
                    window.scrollTo(0, el.getBoundingClientRect().top + window.pageYOffset - 10);
                }""")
                mpage.wait_for_timeout(250)
                mpage.screenshot(path=str(MOBILE_SHOT), full_page=False)
                check(MOBILE_SHOT.exists() and MOBILE_SHOT.stat().st_size > 30000,
                      "모바일 스크린샷 저장",
                      f"{MOBILE_SHOT} ({MOBILE_SHOT.stat().st_size:,} bytes)")
                check(len(m_errors) == 0, "모바일 자바스크립트 예외 없음", "; ".join(m_errors)[:120])
                mctx.close()
            finally:
                browser.close()

    print("\n" + ("✅ 브라우저 스모크 테스트 통과" if failed == 0 else "❌ 브라우저 스모크 테스트 실패"))
    print(f"(통과 {passed}개 / 실패 {failed}개)")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
