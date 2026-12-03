"""지식 베이스: 상품·정책을 '검색 단위(청크)'로 만든다.

청크를 어떻게 자를지가 검색 품질의 절반이다.
- 상품: 상품 1개 = 청크 1개. 질문이 거의 항상 '어떤 상품의 무엇'이라서 상품 단위가 자연스럽다.
- 정책: 조항 1개 = 청크 1개. 고정 길이(예: 300자)로 자르면 "14일"과 "30일"이 한 청크에 섞여
  어느 조건의 숫자인지 흐려진다. 그래서 policies.md 를 처음부터 조항 단위(##)로 썼다.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


@dataclass
class Chunk:
    id: str
    kind: str            # "product" | "policy"
    title: str
    text: str            # 검색과 근거 제시에 쓰는 본문
    meta: dict = field(default_factory=dict)

    @property
    def search_text(self) -> str:
        # 제목을 두 번 넣는다 = 값싼 제목 가중치. "에어 프로"처럼 이름으로 찾는 질문이 많다.
        return f"{self.title} {self.title} {self.text}"


def won(n: int) -> str:
    return f"{n:,}원"


def product_text(p: dict) -> str:
    stock = "품절" if p["stock"] == 0 else f"재고 {p['stock']}개"
    return (f"{p['name']} ({p['category']}) 가격 {won(p['price'])}. {stock}. "
            f"색상: {', '.join(p['colors'])}. 사양: {p['spec']}. {p['desc']} "
            f"배송: {p['shipping']}. 조립: {p['assembly']}. 보증: {p['warranty']}.")


def load_products() -> list[dict]:
    return json.loads((DATA / "products.json").read_text(encoding="utf-8"))


def load_orders() -> list[dict]:
    return json.loads((DATA / "orders.json").read_text(encoding="utf-8"))


def load_chunks() -> list[Chunk]:
    chunks = [Chunk(p["id"], "product", p["name"], product_text(p), p) for p in load_products()]
    md = (DATA / "policies.md").read_text(encoding="utf-8")
    for m in re.finditer(r"^## \[(?P<id>[A-Z0-9-]+)\] (?P<title>[^\n]+)\n(?P<body>.+?)(?=\n## |\Z)", md, re.S | re.M):
        chunks.append(Chunk(m["id"], "policy", m["title"].strip(), " ".join(m["body"].split())))
    return chunks
