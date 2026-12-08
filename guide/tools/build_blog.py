"""완독 가이드 블로그판: src/*.md → dist/blog.md (+ dist/blog-img/)

PDF(build.py)와 같은 원고·같은 그림 원본을 쓴다. 마크다운에는 SVG와 스타일을 넣을 수 없으므로
- 정리 그림은 kit.js 가 그린 것을 PNG로 찍어 dist/blog-img/ 에 두고,
- 카드의 불릿·결론은 글자로, 내 필기 사진은 줄인 JPG로 싣는다.

사용: python guide/tools/build_blog.py            (기본: 그림을 base64 로 글 안에 넣는다. blog.md 하나만 있으면 된다)
      python guide/tools/build_blog.py --files    (그림을 dist/blog-img/ 파일로 두고 상대 경로로 건다)
      python guide/tools/build_blog.py --base https://raw.githubusercontent.com/JimProKing/AI-Study/main/guide/dist/
      (--base: 그림 파일 주소 앞에 붙일 URL)
"""
from __future__ import annotations

import base64
import io
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
import build as B  # noqa: E402

DIST = HERE / "dist"
IMG = DIST / "blog-img"   # --files / --base 일 때만. 기본(그림을 글 안에 넣기)은 .cache/blog-img 를 쓴다
CARD = re.compile(r"^\{\{card ([\w.\-]+)\}\}[ \t]*$", re.M)

INTRO = """# 케라스 딥러닝 완독 가이드

『케라스 창시자에게 배우는 딥러닝』 개정 3판 · 전 20장

따라 읽기만 하면 책 한 권의 흐름이 이어지도록, 그림 {cards}장 · 손필기 {photos}장 · 예제 코드를 한 줄기로 엮었다.

- **정리 그림** 책의 한 절을 그림 한 장으로 줄인 것
- **내 필기** 그 그림을 보고 공책에 직접 옮겨 쓴 것
- **필기 점검** 내 필기에서 틀렸거나 빠진 부분
- **코드** 책의 예제 코드 (원서 공개 노트북, MIT 라이선스)

> **깃허브** 원고 · 그림 · 실습 노트북 전체: [github.com/JimProKing/AI-Study](https://github.com/JimProKing/AI-Study)
>
> **PDF로 받기** [keras-deep-learning-study-guide.pdf](https://github.com/JimProKing/AI-Study/blob/main/guide/dist/keras-deep-learning-study-guide.pdf)
"""

OUTRO = """---

이 글의 원고와 그림, 실습 노트북은 모두 깃허브에 있다.

- 저장소: [github.com/JimProKing/AI-Study](https://github.com/JimProKing/AI-Study)
- 같은 내용의 PDF: [keras-deep-learning-study-guide.pdf](https://github.com/JimProKing/AI-Study/blob/main/guide/dist/keras-deep-learning-study-guide.pdf)
"""


def outside_code(text: str, fn_line, fn_span) -> str:
    """코드 블록과 `코드` 밖에만 손을 댄다. fn_line: 줄 전체, fn_span: 코드가 아닌 조각."""
    out, fence = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            fence = not fence
            out.append(line)
            continue
        if fence:
            out.append(line)
            continue
        line = fn_line(line)
        parts = re.split(r"(`+[^`]*`+)", line)
        out.append("".join(p if i % 2 else fn_span(p) for i, p in enumerate(parts)))
    return "\n".join(out)


def tilde(s: str) -> str:
    # 0~255 … 0~1 처럼 물결표가 한 문단에 둘 있으면 GFM 이 취소선으로 읽는다.
    return s.replace("~", r"\~")


def card_text(s: str) -> str:
    """카드 표기(==밑줄==, !!펜!!)를 마크다운으로."""
    s = re.sub(r"==([^=]+)==", r"**\1**", s)
    s = re.sub(r"!!([^!]+)!!", r"**\1**", s)
    return outside_code(s, lambda l: l, lambda p: p.replace("<", "&lt;"))  # 물결표는 장 전체를 훑을 때 처리한다


def data_uri(path: Path) -> str:
    """그림 파일을 글 안에 넣을 data URI 로. 용량을 줄이려고 그림은 256색 PNG, 사진은 긴 변 900px JPEG 로 바꾼다."""
    from PIL import Image
    buf, im = io.BytesIO(), Image.open(path).convert("RGB")
    if path.suffix == ".png":
        im.quantize(colors=256, dither=Image.Dither.NONE).save(buf, "PNG", optimize=True)
        kind = "png"
    else:
        im.thumbnail((900, 900))
        im.save(buf, "JPEG", quality=68, optimize=True)
        kind = "jpeg"
    return f"data:image/{kind};base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def card_md(k: dict, src) -> str:
    alt = (k.get("alt") or k["title"]).replace("[", "(").replace("]", ")")
    lines = [f"**정리 그림 · §{k['sec']} {k['title']}**", "", f"![{alt}]({src(k['id'] + ".png")})", ""]
    if k.get("alt"):
        lines += [f"*▲ 그림 읽기: {card_text(k['alt'])}*", ""]
    for pt in k.get("pts") or []:
        lvl = (len(pt) - len(pt.lstrip(" "))) // 2
        lines.append("  " * lvl + "- " + card_text(re.sub(r"^·\s*", "", pt.strip())))
    if k.get("end"):
        end = card_text(k["end"])
        end = re.sub(r"^\*(?!\*)", r"\\*", end)
        lines += ["", end if "**" in end else f"**{end}**"]
    if k.get("photo"):
        date = k.get("date") or ""
        lines += ["", f"**내 필기{' · ' + date if date else ''}**", "", f"![내 필기: {k['title']}]({src("notes/" + k['photo'])})"]
    return "\n".join(lines)


def shoot_cards(ids: list[str]) -> dict[str, dict]:
    """카드 그림을 PNG로 찍고, 카드의 글자 데이터를 돌려준다."""
    B.shrink_photos()
    IMG.mkdir(parents=True, exist_ok=True)
    body = "\n".join(f'<div class="card" data-card="{i}"></div>' for i in ids)
    data = "".join(f'<script src="{(B.VN / "data" / f"ch{n:02d}.js").as_uri()}"></script>' for n in range(1, 21))
    page = (HERE / "template.html").read_text(encoding="utf-8")
    page = (page.replace("{{TITLE}}", B.TITLE).replace("{{TOC}}", "").replace("{{BODY}}", body)
            .replace("{{KIT}}", (B.VN / "kit.js").as_uri()).replace("{{DATA}}", data)
            .replace("{{PHOTOS}}", (B.CACHE / "my-notes").as_uri()).replace("{{CSS}}", (HERE / "style.css").read_text(encoding="utf-8")))
    src = B.CACHE / "blog.html"
    src.write_text(page, encoding="utf-8")

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 760, "height": 1000}, device_scale_factor=2)
        pg.goto(src.as_uri())
        pg.wait_for_function("window.__ready === true", timeout=120000)
        pg.evaluate("document.fonts.ready")
        cards = pg.evaluate("""() => { const o = {}; BOOK.chapters.forEach(c => c.cards.forEach(k => { o[k.id] = {
            id: k.id, sec: k.sec, title: k.title, pts: k.pts || [], end: k.end || "", alt: (k.fig && k.fig.alt) || "",
            photo: k.mine ? k.mine.img.split("/").pop().replace(/\\.\\w+$/, ".jpg") : "", date: (k.mine && k.mine.date) || "" }; })); return o; }""")
        for i in ids:
            if i in cards:
                pg.locator(f'.card[data-card="{i}"] .hl-box').screenshot(path=str(IMG / f"{i}.png"))
        b.close()
    notes = IMG / "notes"
    notes.mkdir(exist_ok=True)
    for k in cards.values():
        if k["photo"] and k["id"] in ids:
            shutil.copyfile(B.CACHE / "my-notes" / k["photo"], notes / k["photo"])
    return cards


def main():
    global IMG
    base, embed = "", not {"--base", "--files"} & set(sys.argv)
    if "--base" in sys.argv:
        base = sys.argv[sys.argv.index("--base") + 1].rstrip("/") + "/"
    if embed:
        IMG = B.CACHE / "blog-img"
    src = (lambda rel: data_uri(IMG / rel)) if embed else (lambda rel: f"{base}blog-img/{rel}")
    files = sorted((HERE / "src").glob("*.md"))
    texts = [f.read_text(encoding="utf-8").strip() for f in files]
    ids = [i for t in texts for i in CARD.findall(t)]
    cards = shoot_cards(ids)
    missing = [i for i in ids if i not in cards]

    toc, chapters, info = [], [], {}
    for f, t in zip(files, texts):
        one = re.search(r"^# .+\n+> (.+)$", t, re.M)
        info[int(f.stem[2:])] = {"title": re.search(r"^# (.+)$", t, re.M).group(1), "one": one.group(1) if one else "",
                                 "cards": len(CARD.findall(t)), "codes": len(re.findall(r"^```python", t, re.M)),
                                 "quiz": len(re.findall(r"^> \*\*점검 \d", t, re.M))}
        # 답은 접어 둔다: 먼저 스스로 답해 보고 펼치도록. <details> 를 모르는 블로그에서는 그냥 이어서 보인다.
        t = re.sub(r"^\*\*점검 답\*\*[ \t]*\n(.*)\Z",
                   lambda m: "<details>\n<summary><b>점검 답 펼치기</b> (먼저 소리 내어 답해 본 뒤에 연다)</summary>\n\n"
                             + m.group(1).strip() + "\n\n</details>", t, flags=re.M | re.S)
        t = CARD.sub(lambda m: card_md(cards[m.group(1)], src) if m.group(1) in cards else "", t)
        t = re.sub(r'^<p class="cap">(.*?)</p>\s*$', lambda m: re.sub(r"</?b>", "**", m.group(1)), t, flags=re.M)

        def heading(line: str) -> str:
            m = re.match(r"(#{1,5}) (.+)", line)
            if not m:
                return line
            lvl, name = len(m.group(1)), m.group(2)
            if lvl == 1:
                toc.append(f"- {tilde(name)}")
            elif lvl == 2 and not name.startswith(("스스로 점검", "점검 답")):
                toc.append(f"  - {tilde(name)}")
            return "#" + line  # 글 제목이 # 이므로 장은 ##, 절은 ###
        chapters.append(outside_code(t, heading, tilde))

    photos = sum(1 for i in ids if i in cards and cards[i]["photo"])

    def roadmap(nos) -> str:
        """장마다 한 줄 요약과 분량을 적은 길잡이 표."""
        rows = ["| 장 | 한 줄 요약 | 정리 그림 | 코드 | 점검 질문 |", "|---|---|---:|---:|---:|"]
        for i in nos:
            c = info[i]
            rows.append(f"| {tilde(c['title'])} | {tilde(c['one']).replace('|', '/')} | {c['cards']} | {c['codes']} | {c['quiz']} |")
        return "\n".join(rows)

    def span_titles(a, z) -> str:
        return " · ".join(tilde(info[i]["title"]) for i in range(a, z + 1) if i in info)
    HOWTO = ("**공부하는 순서** ① 장 첫머리의 한 줄 요약과 *이 장에서 얻어 갈 것*을 먼저 읽는다 → ② 정리 그림이 나오면 그림을 가리고 "
             "방금 읽은 내용을 떠올려 본다 → ③ 코드는 직접 실행하고 숫자를 바꿔 본다 → ④ 장 끝 *스스로 점검*에 답한 뒤에 답을 펼친다.")
    all_nos = [i for i in sorted(info) if i > 0]
    md = "\n\n".join([INTRO.format(cards=len(ids) - len(missing), photos=photos).strip(), "## 한눈에 보기\n\n" + roadmap(all_nos) + "\n\n" + HOWTO, "## 차례\n\n" + "\n".join(toc),
                      "\n\n---\n\n".join(chapters), OUTRO.strip()]) + "\n"
    out = DIST / "blog.md"
    out.write_text(md, encoding="utf-8", newline="\n")
    # 한 번에 올리기엔 큰 블로그를 위해 다섯 장씩 묶은 파일도 같이 낸다: dist/blog/ch01-05.md …
    # 첫 묶음에는 표지 글·차례·'읽는 법'(ch00)이 같이 들어간다.
    parts = DIST / "blog"
    if parts.exists():
        shutil.rmtree(parts)
    parts.mkdir()
    by_no = {int(f.stem[2:]): ch for f, ch in zip(files, chapters)}
    last = max(by_no)
    for n, a in enumerate(range(1, last + 1, 5), 1):
        z = min(a + 4, last)
        total = (last + 4) // 5
        nos = [i for i in range(a, z + 1) if i in info]
        guide_box = f"## 이번 글에서 배우는 것\n\n{roadmap(nos)}\n\n{HOWTO}"
        head = [f"# 케라스 딥러닝 완독 가이드 ({n}/{total}) · {a}\\~{z}장", guide_box]
        if a > 1:
            head.insert(1, f"> 전체 {total}편 가운데 {n}번째 글이다. 앞 글({a - 5}\\~{a - 1}장: {span_titles(a - 5, a - 1)})에서 이어진다.")
        if a == 1:
            head = [re.sub(r"^# .+", head[0], INTRO.format(cards=len(ids) - len(missing), photos=photos).strip(), count=1),
                    guide_box, "## 전체 차례\n\n" + "\n".join(toc)] + ([by_no[0]] if 0 in by_no else [])
        nxt = (f"**다음 글** {z + 1}\\~{min(z + 5, last)}장: {span_titles(z + 1, min(z + 5, last))}" if z < last
               else "**끝.** 20장까지 다 읽었다면 각 장의 *스스로 점검*만 다시 훑어 보자. 막히는 질문이 있는 장이 다시 읽을 장이다.")
        body = "\n\n---\n\n".join(head + [by_no[i] for i in range(a, z + 1) if i in by_no] + [nxt])
        p = parts / f"ch{a:02d}-{z:02d}.md"
        p.write_text(body + "\n\n" + OUTRO.strip() + "\n", encoding="utf-8", newline="\n")
        print(f"  blog/{p.name}  {p.stat().st_size / 1e6:.1f} MB")
    print(f"{out.relative_to(B.ROOT)}  {out.stat().st_size / 1e3:.0f} KB · 장 {len(files)}개 · 그림 {len(ids) - len(missing)}장 · "
          f"손필기 {photos}장 · 그림 {'글 안에 포함(base64)' if embed else '파일 링크'} · 없는 카드 {missing}")


if __name__ == "__main__":
    main()
