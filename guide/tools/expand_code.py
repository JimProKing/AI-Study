"""초안의 {{code 7-1}} 자리표시자를 실제 코드로 바꿔 넣는다 (저자용 1회성 도구).

가이드 원고를 쓸 때 코드를 손으로 옮겨 적으면 오타가 생긴다. 그래서 원고에는 번호만 쓰고,
책 예제 코드를 추출해 둔 JSON(listings 폴더)에서 그대로 끼워 넣었다.
끼워 넣은 뒤의 src/*.md 가 저장소에 들어가는 최종 원고다(이 도구 없이도 빌드된다).

사용: python tools/expand_code.py <listings 폴더>
"""
import json
import re
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / "src"
MARK = re.compile(r"[➊➋➌➍➎➏➐➑➒➓]")
PAT = re.compile(r"^\{\{code (?P<id>x?[\d.\-]+)(?: \"(?P<cap>[^\"]*)\")?\}\}\s*$", re.M)


def main(listing_dir: str):
    cache = {}

    def get(ch: int):
        if ch not in cache:
            cache[ch] = {l["id"]: l for l in json.loads((Path(listing_dir) / f"ch{ch:02d}.json").read_text(encoding="utf-8"))}
        return cache[ch]

    for md in sorted(SRC.glob("ch*.md")):
        text = md.read_text(encoding="utf-8")
        n = 0

        def sub(m):
            nonlocal n
            lid = m["id"]
            ch = int(re.match(r"x?(\d+)", lid).group(1))
            item = get(ch).get(lid)
            if item is None:
                raise SystemExit(f"{md.name}: 코드 {lid} 없음")
            code = "\n".join(MARK.sub("", line).rstrip() for line in item["code"].split("\n")).strip("\n")
            cap = m["cap"] or re.sub(r"^코드\s*\d+-\d+\s*", "", item["cap"]).strip()
            cap = re.sub(r"\s+\d+$", "", cap)             # 각주 번호가 캡션 끝에 붙은 경우 제거
            n += 1
            lang = "text" if code.lstrip().startswith((">>>", "Model:")) else "python"
            return f"<p class=\"cap\"><b>코드 {lid.lstrip('x').replace('.', '-') if lid.startswith('x') else lid}</b> {cap}</p>\n\n```{lang}\n{code}\n```\n" if not lid.startswith("x") \
                else f"<p class=\"cap\">{cap or '코드'}</p>\n\n```{lang}\n{code}\n```\n"

        new = PAT.sub(sub, text)
        if n:
            md.write_text(new, encoding="utf-8", newline="\n")
        print(f"{md.name}: 코드 {n}개 삽입")


if __name__ == "__main__":
    main(sys.argv[1])
