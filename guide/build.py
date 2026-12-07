"""완독 가이드 PDF 빌드: src/*.md → HTML → (Chromium) → dist/keras-deep-learning-study-guide.pdf

- {{card 15.3-attention}} : visual-notes 의 그림 카드(그림 + 불릿 + 결론)를 그대로 그리고, 내 손필기 사진이 있으면 옆에 붙인다.
- 그림은 visual-notes/kit.js 가 그린다 → 웹 공책과 PDF 가 같은 원본을 쓴다(한 곳만 고치면 둘 다 바뀜).

사용: python guide/build.py          (전체)
      python guide/build.py 1 2 3    (일부 장만 → dist/preview.pdf)
      python guide/build.py --solo   (독학판: solo/*.md 의 장별 보강과 부록을 끼워 넣는다 → dist/keras-deep-learning-solo.pdf)
"""
from __future__ import annotations

import html
import re
import sys
from pathlib import Path

import mistune
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
VN = ROOT / "visual-notes"
CACHE = HERE / ".cache"
TITLE = "케라스 딥러닝 완독 가이드"
SOLO = HERE / "solo"
SOLO_TITLE = "케라스 딥러닝 독학판"
QUOTE_KINDS = {"2026": "trend", "Q": "qa", "손으로": "hand", "핵심": "key", "읽는 법": "key", "주의": "warn"}


def shrink_photos():
    """손필기 사진을 PDF용으로 줄인다(원본 61장 약 15MB → 약 6MB)."""
    out = CACHE / "my-notes"
    out.mkdir(parents=True, exist_ok=True)
    for src in sorted((VN / "my-notes").iterdir()):
        dst = out / (src.stem + ".jpg")
        if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            continue
        im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        im.thumbnail((1150, 1150))
        im.save(dst, "JPEG", quality=74, optimize=True)


def slug(s: str) -> str:
    return re.sub(r"[^0-9a-z가-힣]+", "-", s.lower()).strip("-")


def render_markdown(md: str) -> str:
    # 카드 자리는 일단 평범한 문단으로 두었다가 변환 뒤에 div 로 바꾼다(HTML 블록이 뒤따르는 제목을 삼키지 않게).
    md = re.sub(r"^\{\{card ([\w.\-]+)\}\}\s*$", r"\n@@CARD:\1@@\n", md, flags=re.M)
    out = mistune.create_markdown(escape=False, plugins=["table", "strikethrough"])(md)
    out = re.sub(r"<p>@@CARD:([\w.\-]+)@@</p>", r'<div class="card" data-card="\1"></div>', out)
    out = re.sub(r"<blockquote>\s*<p><strong>필기 점검", '<blockquote class="check"><p><span class="lg lg-check">필기 점검</span><strong>', out)
    out = re.sub(r"<blockquote>\s*<p><strong>점검", '<blockquote class="quiz"><p><strong>점검', out)
    for word, kind in QUOTE_KINDS.items():
        out = re.sub(rf"<blockquote>\s*<p><strong>{word}", f'<blockquote class="{kind}"><p><strong>{word}', out)
    return out


def highlight_python(page_html: str) -> str:
    """독학판: 파이썬 코드 블록 전체에 구문 강조를 입힌다(pygments)."""
    from pygments import highlight
    from pygments.formatters import HtmlFormatter
    from pygments.lexers import PythonLexer
    fmt, lexer = HtmlFormatter(nowrap=True), PythonLexer()

    def paint(m):
        return m.group(1) + highlight(html.unescape(m.group(2)), lexer, fmt).rstrip("\n") + "</code></pre>"
    return re.sub(r'(<pre><code class="language-python">)(.*?)</code></pre>', paint, page_html, flags=re.S)


def solo_text(f: Path) -> str:
    """장 원고에 solo/ 의 보강 원고를 '스스로 점검' 바로 앞에 끼워 넣는다."""
    text = f.read_text(encoding="utf-8")
    extra = SOLO / f.name
    if not extra.exists():
        return text
    add = "\n\n" + extra.read_text(encoding="utf-8").strip() + "\n\n"
    cut = text.find("\n## 스스로 점검")
    return text + add if cut < 0 else text[:cut] + add + text[cut:]


def highlight_comments(page_html: str) -> str:
    """파이썬 코드 블록의 주석(# …)만 색을 입힌다. 문자열 안의 # 는 건드리지 않는다."""
    def paint(m):
        lines = []
        for line in m.group(2).split("\n"):
            q, cut, i = None, -1, 0
            while i < len(line):
                ch = line[i]
                if line.startswith("&quot;", i):
                    q, i = (None if q == '"' else '"' if q is None else q), i + 6
                    continue
                if line.startswith("&#x27;", i) or line.startswith("&#39;", i):
                    q, i = (None if q == "'" else "'" if q is None else q), i + (6 if line.startswith("&#x27;", i) else 5)
                    continue
                if ch == "#" and q is None and not line.startswith("#x27;", i):
                    cut = i
                    break
                i += 1
            lines.append(line if cut < 0 else f'{line[:cut]}<span class="cm">{line[cut:]}</span>')
        return m.group(1) + "\n".join(lines) + "</code></pre>"
    return re.sub(r'(<pre><code class="language-python">)(.*?)</code></pre>', paint, page_html, flags=re.S)


def build(only: list[int] | None = None, solo: bool = False):
    shrink_photos()
    title = SOLO_TITLE if solo else TITLE
    files = sorted((HERE / "src").glob("*.md"))
    if only:
        files = [f for f in files if (m := re.match(r"ch(\d+)", f.name)) and int(m.group(1)) in only]
    if solo:  # 독학 안내는 맨 앞, 부록은 맨 뒤
        files = sorted(SOLO.glob("s*.md")) + files + sorted(SOLO.glob("a*.md"))
    body, toc = [], []
    for f in files:
        h = render_markdown(solo_text(f) if solo and f.parent != SOLO else f.read_text(encoding="utf-8"))
        first = True

        def anchor(m):
            nonlocal first
            lvl, text = m.group(1), m.group(2)
            plain = html.unescape(re.sub(r"<[^>]+>", "", text))
            sid = slug(plain)
            if lvl == "1":
                toc.append((1, plain, sid))
            elif lvl == "2" and not plain.startswith(("스스로 점검", "점검 답")):
                toc.append((2, plain, sid))
            return f'<h{lvl} id="{sid}">{text}</h{lvl}>'
        h = re.sub(r"<h([12])>(.*?)</h\1>", anchor, h, flags=re.S)
        body.append(f'<section class="chapter" data-file="{f.stem}">{h}</section>')

    toc_html = "".join(f'<li class="l{l}"><a href="#{sid}">{html.escape(t)}</a></li>' for l, t, sid in toc)
    data_scripts = "".join(f'<script src="{(VN / "data" / f"ch{n:02d}.js").as_uri()}"></script>' for n in range(1, 21))
    page = (HERE / "template.html").read_text(encoding="utf-8")
    if solo:
        page = (page.replace("<span>완독 가이드</span>", "<span>독학판</span>")
                .replace("따라 읽기만 하면 책 한 권의 흐름이 이어지도록,<br>그림 85장 · 손필기 61장 · 예제 코드를 한 줄기로 엮었다.",
                         "검색도 AI도 없는 자리에서 이 한 권만으로 공부할 수 있도록,<br>완독 가이드에 코드 해부 · 막히는 곳 Q&amp;A · 2026년 관점 · 연습 문제 · 부록을 더했다."))
    paint_code = highlight_python if solo else highlight_comments
    page = (page.replace("{{TITLE}}", title).replace("{{TOC}}", toc_html).replace("{{BODY}}", paint_code("\n".join(body)))
            .replace("{{KIT}}", (VN / "kit.js").as_uri()).replace("{{DATA}}", data_scripts)
            .replace("{{PHOTOS}}", (CACHE / "my-notes").as_uri()).replace("{{CSS}}", (HERE / "style.css").read_text(encoding="utf-8")))
    out_html = CACHE / "guide.html"
    out_html.write_text(page, encoding="utf-8")

    from playwright.sync_api import sync_playwright
    pdf = HERE / "dist" / ("preview.pdf" if only else "keras-deep-learning-solo.pdf" if solo else "keras-deep-learning-study-guide.pdf")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(out_html.as_uri())
        pg.wait_for_function("window.__ready === true", timeout=120000)
        pg.evaluate("document.fonts.ready")
        missing = pg.evaluate("window.__missing")
        footer = ('<div style="width:100%;font-size:8px;color:#888;padding:0 14mm;display:flex;justify-content:space-between;font-family:Malgun Gothic,sans-serif">'
                  f'<span>{title}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>')
        pg.pdf(path=str(pdf), format="A4", print_background=True, display_header_footer=True, header_template="<span></span>",
               footer_template=footer, margin={"top": "16mm", "bottom": "18mm", "left": "15mm", "right": "15mm"}, outline=True, tagged=True)
        b.close()
    print(f"{pdf.relative_to(ROOT)}  {pdf.stat().st_size / 1e6:.1f} MB  · 장 {len(files)}개 · 없는 카드 {missing} · 오류 {errors}")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--solo"]
    build([int(a) for a in args] or None, solo="--solo" in sys.argv)
