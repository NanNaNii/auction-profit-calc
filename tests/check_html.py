#!/usr/bin/env python3
"""
2026 부동산 경매 순수익·취득세·대출이자 계산기 — 정적 HTML·자산 점검

1) 태그 짜임새(열고 닫음) 검사
2) id 중복 검사
3) index.html 의 id 와 assets/app.js 가 참조하는 id 일치 검사
4) 내부 앵커(#...)·aria 참조 대상 존재 검사 + 로컬 파일 링크 존재 검사
5) 필수 메타태그 / 애드센스 슬롯 주석 / JSON-LD / FAQ 존재 검사
6) 배포 URL·상호 링크·ads.txt·robots.txt·sitemap.xml·서치콘솔 파일 점검
7) 문의 이메일·개인 이메일 노출 점검
8) 본문 텍스트 분량(애드센스 '콘텐츠 부족' 대비) 보고

실행: python3 tests/check_html.py
"""
import html.parser
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ["index.html", "about.html", "privacy.html"]
SITE = "https://nannanii.github.io/auction-profit-calc/"
SIBLINGS = [
    "https://nannanii.github.io/gongmuwon-calc/",
    "https://nannanii.github.io/year-end-tax-calc/",
    "https://nannanii.github.io/youth-savings-calc/",
]
CONTACT = "gongmuwon.calc.help@gmail.com"
PUB = "ca-pub-9350184726205705"

VOID = {
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
}
# 브라우저가 자동으로 닫아 주는 태그는 짝이 없어도 허용
OPTIONAL = {"li", "p", "tbody", "thead", "tr", "td", "th", "option"}


class Checker(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errors = []
        self.ids = []
        self.refs = []        # aria-controls / aria-labelledby / for / href="#..."
        self.links = []       # 로컬 파일 링크
        self.text_len = 0
        self.in_body = False

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if d.get("id"):
            self.ids.append(d["id"])
        for key in ("aria-controls", "aria-labelledby"):
            if d.get(key):
                self.refs.extend(d[key].split())
        if d.get("for"):
            self.refs.append(d["for"])
        href = d.get("href", "")
        if href.startswith("#") and len(href) > 1:
            self.refs.append(href[1:])
        elif href and not href.startswith(("http://", "https://", "mailto:", "tel:", "data:", "#")):
            self.links.append(href.split("#")[0])
        if tag == "body":
            self.in_body = True
        if tag in VOID:
            return
        self.stack.append((tag, self.getpos()))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                unclosed = [t for t, _ in self.stack[i + 1:]]
                if unclosed and any(t not in OPTIONAL for t in unclosed):
                    self.errors.append(
                        f"{self.getpos()}: </{tag}> 앞에 닫히지 않은 태그 {unclosed}"
                    )
                del self.stack[i:]
                return
        self.errors.append(f"{self.getpos()}: 짝이 없는 </{tag}>")

    def handle_data(self, data):
        if self.in_body:
            self.text_len += len(re.sub(r"\s", "", data))


def main() -> int:
    ok = True

    def fail(msg):
        nonlocal ok
        ok = False
        print("   ✗", msg)

    parsed = {}

    print("=" * 62)
    print(" HTML 정적 점검")
    print("=" * 62)

    for page in PAGES:
        path = ROOT / page
        if not path.exists():
            fail(f"[{page}] 파일이 없습니다")
            continue
        src = path.read_text(encoding="utf-8")
        chk = Checker()
        chk.feed(src)
        parsed[page] = chk

        print(f"\n[{page}]")
        leftover = [t for t, _ in chk.stack]
        if chk.errors:
            for e in chk.errors[:10]:
                fail(e)
        if leftover:
            fail(f"닫히지 않은 태그: {leftover}")
        if not chk.errors and not leftover:
            print(f"   ✓ 태그 짜임새 정상 (id {len(chk.ids)}개, 본문 텍스트 {chk.text_len:,}자)")

        dupes = {i for i in chk.ids if chk.ids.count(i) > 1}
        if dupes:
            fail(f"중복 id: {sorted(dupes)}")

        html_ids = set(chk.ids)
        broken = sorted({r for r in chk.refs if r not in html_ids})
        if broken:
            fail(f"대상이 없는 앵커/aria 참조: {broken}")
        else:
            print(f"   ✓ 내부 참조 {len(chk.refs)}건 연결됨")
        if chk.text_len < 1500:
            fail(f"본문 텍스트가 너무 짧습니다 ({chk.text_len:,}자)")

    # --- index.html ↔ app.js id 대조 ---
    print("\n[index.html ← assets/app.js]")
    app_js = (ROOT / "assets" / "app.js").read_text(encoding="utf-8")
    js_ids = set(re.findall(r"(?:setText|toggle)\('([A-Za-z0-9_-]+)'", app_js))
    js_ids |= set(re.findall(r"\$\('([A-Za-z0-9_-]+)'\)", app_js))
    html_ids = set(parsed["index.html"].ids) if "index.html" in parsed else set()
    missing = sorted(i for i in js_ids if i not in html_ids)
    if missing:
        fail(f"index.html 에 없는 id: {missing}")
    else:
        print(f"   ✓ JS 가 참조하는 id {len(js_ids)}개 모두 존재")

    # --- 로컬 링크 파일 존재 ---
    print("\n[로컬 링크 파일]")
    broken_links = []
    for page, chk in parsed.items():
        for link in set(chk.links):
            if not (ROOT / link).exists():
                broken_links.append(f"{page} → {link}")
    if broken_links:
        for b in broken_links:
            fail(b + " (파일 없음)")
    else:
        total = sum(len(set(c.links)) for c in parsed.values())
        print(f"   ✓ 모든 로컬 링크 파일 존재 ({total}건)")

    # --- 필수 메타 ---
    print("\n[index.html 필수 메타·슬롯]")
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    required = {
        "<title>": "<title>" in index,
        "meta description": 'name="description"' in index,
        "canonical": f'rel="canonical" href="{SITE}"' in index,
        "og:title": 'property="og:title"' in index,
        "og:description": 'property="og:description"' in index,
        "og:url": f'property="og:url" content="{SITE}"' in index,
        "twitter:card": 'name="twitter:card"' in index,
        "viewport": 'name="viewport"' in index,
        "lang=ko": 'lang="ko"' in index,
        "JSON-LD": "application/ld+json" in index,
        "stylesheet": 'href="assets/style.css"' in index,
        "script app.js": 'src="assets/app.js"' in index,
        "AdSense 스크립트": f"client={PUB}" in index,
        "h1 1개": index.count("<h1") == 1,
    }
    for name, present in required.items():
        if not present:
            fail(name)
    if all(required.values()):
        print("   ✓ 모두 존재")

    slots = index.count("[광고 슬롯")
    print(f"   · 애드센스 슬롯 주석 {slots}곳 (상단/본문 중간/하단)")
    if slots < 3:
        fail("슬롯 주석 3곳 이상 필요")

    # --- 구조화 데이터(JSON-LD) ---
    print("\n[구조화 데이터(JSON-LD)]")
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', index, re.S)
    if not blocks:
        fail("JSON-LD 블록 없음")
    for i, block in enumerate(blocks, 1):
        try:
            data = json.loads(block)
        except Exception as exc:  # noqa: BLE001
            fail(f"{i}번째 블록 JSON 오류: {exc}")
            continue
        nodes = data.get("@graph", [data])
        types = [n.get("@type") for n in nodes]
        print(f"   ✓ {i}번째 블록 파싱 성공 ({', '.join(str(t) for t in types if t)})")
        for node in nodes:
            if node.get("@type") == "FAQPage":
                n = len(node.get("mainEntity", []))
                print(f"     · FAQ {n}문항")
                if n < 3:
                    fail("FAQ 문항이 너무 적음")
            if node.get("@type") == "WebApplication":
                if node.get("url") != SITE:
                    fail(f"WebApplication url 불일치: {node.get('url')}")
                else:
                    print("     · WebApplication url 일치")

    # --- label for ---
    labels = re.findall(r'<label[^>]*\bfor="([^"]+)"', index)
    bad = [lab for lab in labels if lab not in html_ids]
    if bad:
        fail(f"입력 요소가 없는 label for: {bad}")
    else:
        print(f"   ✓ label {len(labels)}개 모두 연결됨")

    # --- 상호 링크 ---
    print("\n[형제 계산기 상호 링크]")
    for url in SIBLINGS:
        if url in index:
            print(f"   ✓ {url}")
        else:
            fail(f"index.html 에 링크 없음: {url}")

    # --- 정적 자산 ---
    print("\n[정적 자산]")
    ads = (ROOT / "ads.txt").read_text(encoding="utf-8") if (ROOT / "ads.txt").exists() else ""
    if "google.com, pub-9350184726205705, DIRECT, f08c47fec0942fa0" in ads:
        print("   ✓ ads.txt 게시자 ID")
    else:
        fail("ads.txt 게시자 ID 불일치 또는 파일 없음")

    verify = ROOT / "google8008f44aed7d1b7d.html"
    if verify.exists() and "google-site-verification: google8008f44aed7d1b7d.html" in verify.read_text(encoding="utf-8"):
        print("   ✓ 구글 서치콘솔 소유 확인 파일")
    else:
        fail("구글 서치콘솔 소유 확인 파일 없음/불일치")

    robots = (ROOT / "robots.txt").read_text(encoding="utf-8") if (ROOT / "robots.txt").exists() else ""
    for needle in ["User-agent: *", "Mediapartners-Google", f"Sitemap: {SITE}sitemap.xml"]:
        if needle not in robots:
            fail(f"robots.txt 에 '{needle}' 없음")
    if "Mediapartners-Google" in robots and f"Sitemap: {SITE}sitemap.xml" in robots:
        print("   ✓ robots.txt (검색·애드센스 크롤러 + sitemap)")

    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8") if (ROOT / "sitemap.xml").exists() else ""
    for page in ["", "about.html", "privacy.html"]:
        loc = f"<loc>{SITE}{page}</loc>"
        if loc not in sitemap:
            fail(f"sitemap.xml 에 {loc} 없음")
    if f"<loc>{SITE}</loc>" in sitemap and f"<loc>{SITE}privacy.html</loc>" in sitemap:
        print("   ✓ sitemap.xml (3개 URL, 배포 주소 일치)")

    for page in PAGES:
        src = (ROOT / page).read_text(encoding="utf-8")
        if f'rel="canonical" href="{SITE}{page if page != "index.html" else ""}"' not in src:
            fail(f"{page} canonical 불일치")
        if f'og:url" content="{SITE}{page if page != "index.html" else ""}"' not in src:
            fail(f"{page} og:url 불일치")
        if PUB not in src:
            fail(f"{page} AdSense 게시자 ID 없음")

    # --- 이메일 ---
    print("\n[이메일 노출 점검]")
    for page in PAGES:
        src = (ROOT / page).read_text(encoding="utf-8")
        if "gongmuwon.calc.help@gmail.com" in src:
            print(f"   ✓ {page}: 문의 이메일만 사용")
        if "dm930202" in src:
            fail(f"{page} 에 개인 이메일이 노출되어 있습니다")

    print("\n" + ("✅ 정적 점검 통과" if ok else "❌ 점검 실패"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
