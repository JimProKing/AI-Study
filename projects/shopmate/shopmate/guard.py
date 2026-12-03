"""숫자 검증기: 답변에 나온 숫자가 근거에 실제로 있는지 확인한다.

쇼핑몰 챗봇에서 가장 비싼 실수는 '틀린 가격·기간을 자신 있게 말하는 것'이다.
LLM의 말솜씨는 믿되 숫자는 믿지 않는다. 답변 속 모든 숫자(가격, 일수, cm, kg, %)를 뽑아
근거 텍스트에 같은 값이 있는지 대조하고, 하나라도 없으면 그 답은 버리고 추출형 답으로 대체한다.

한계(알고 쓰는 것): 숫자가 '있긴 한데 엉뚱한 상품의 숫자'인 경우는 못 잡는다.
"""
from __future__ import annotations

import re

_NUM = re.compile(r"\d[\d,]*(?:\.\d+)?")
_MAN = re.compile(r"(\d+(?:\.\d+)?)\s*만\s*(?:(\d)\s*천)?\s*원?")
# 검사에서 빼는 것: 주문번호, 근거 번호 [1], 목록 번호 "1.", 시스템이 만든 조건 요약 "조건(…)"
_IGNORE = re.compile(r"MR-\d{6}|\[\d+\]|^\s*\d+[.)]\s|조건\([^)]*\)", re.M)


def numbers(text: str) -> set[str]:
    text = _IGNORE.sub(" ", text)
    out = set()
    for m in _MAN.finditer(text):                      # "28만 9천원" → 289000
        out.add(str(int(float(m.group(1)) * 10000 + (int(m.group(2)) * 1000 if m.group(2) else 0))))
    text = _MAN.sub(" ", text)
    for m in _NUM.finditer(text):
        v = m.group().replace(",", "").rstrip(".")
        if v:
            out.add(str(int(float(v))) if float(v) == int(float(v)) else v)
    return out


ALWAYS = "1600-0000 평일 10~18시"       # 시스템이 직접 붙이는 고정 안내 문구


def check(answer: str, context: str, query: str = "") -> dict:
    """context 외에, 고객이 질문에 직접 쓴 숫자("5만원 이하")와 고정 안내 문구의 숫자는 근거가 있는 것으로 본다."""
    context = f"{context} {query} {ALWAYS}"
    ans, ctx = numbers(answer), numbers(context)
    ctx_digits = re.sub(r"[^\d]", " ", context.replace(",", ""))
    missing = sorted(n for n in ans if n not in ctx and n not in ctx_digits.split() and len(n) > 1)
    return {"ok": not missing, "checked": len(ans), "unsupported": missing}
