"""가이드 원고에서 웹 공책이 쓸 데이터를 뽑는다 → visual-notes/data/guide.js

- BOOK.checks : {카드 id: 필기 점검 문장}   (원고의 "> **필기 점검** …" 인용문)
- BOOK.guide  : 장별 제목·절 목록·코드 개수, PDF 쪽수

필기 점검을 원고 한 곳에만 쓰고 PDF와 웹이 같이 읽게 하려는 것이다.
사용: python guide/tools/export_for_web.py
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
OUT = HERE.parent / "visual-notes" / "data" / "guide.js"


def main():
    checks, chapters = {}, []
    for md in sorted((HERE / "src").glob("ch*.md")):
        text = md.read_text(encoding="utf-8")
        no = int(md.stem[2:])
        for m in re.finditer(r"\{\{card ([\w.\-]+)\}\}\s*\n\s*\n> \*\*필기 점검\*\* (.+?)(?=\n\s*\n)", text, re.S):
            checks[m.group(1)] = " ".join(m.group(2).replace("\n> ", " ").split())
        title = re.search(r"^# (.+)$", text, re.M).group(1)
        secs = [s for s in re.findall(r"^## (.+)$", text, re.M) if not s.startswith(("스스로 점검", "점검 답"))]
        chapters.append({"no": no, "file": md.name, "title": title, "secs": secs, "codes": len(re.findall(r"^```python", text, re.M)),
                         "quiz": len(re.findall(r"^> \*\*점검 \d", text, re.M))})
    pages = None
    pdf = HERE / "dist" / "keras-deep-learning-study-guide.pdf"
    if pdf.exists():
        try:
            import fitz
            pages = fitz.open(pdf).page_count
        except Exception:
            pass
    guide = {"pages": pages, "chapters": chapters, "codes": sum(c["codes"] for c in chapters), "quiz": sum(c["quiz"] for c in chapters)}
    OUT.write_text("/* guide/tools/export_for_web.py 가 만든 파일. 손으로 고치지 않는다. */\n"
                   f"BOOK.checks = {json.dumps(checks, ensure_ascii=False)};\nBOOK.guide = {json.dumps(guide, ensure_ascii=False)};\n",
                   encoding="utf-8", newline="\n")
    print(f"필기 점검 {len(checks)}개 · 장 {len(chapters)}개 · 코드 {guide['codes']}개 · 점검 질문 {guide['quiz']}개 · PDF {pages}쪽")


if __name__ == "__main__":
    main()
