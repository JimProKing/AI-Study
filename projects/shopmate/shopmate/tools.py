"""결정적 도구: 숫자 조건과 주문 조회는 검색이 아니라 '조회'로 푼다.

검색기는 "5만원 이하"를 계산하지 못한다. 문자열 '5만원'과 비슷한 문서를 찾을 뿐이다.
LLM에게 30개 상품을 다 주고 고르게 하면 조용히 틀린다(가격 비교를 자주 틀림).
그래서 숫자·정렬·주문번호가 보이면 파이썬으로 필터링한 '확정된 사실'을 만들어 넘긴다.
"""
from __future__ import annotations

import re

from .kb import load_orders, load_products, won

CATEGORY_WORDS = {
    "책상": ["책상", "데스크", "테이블"], "의자": ["의자", "체어", "스툴", "소파"], "조명": ["조명", "스탠드", "램프", "무드등", "라이트"],
    "수납": ["수납", "선반", "정리", "오거나이저", "트레이", "박스"], "액세서리": ["매트", "거치대", "모니터 암", "모니터암", "받침대", "머그", "컵"],
    "침구": ["침구", "베개", "이불"], "주방": ["주방", "주전자", "커피", "도마"], "식물": ["식물", "화분", "몬스테라"],
}
_ORDER_ID = re.compile(r"MR-?\s?(\d{6})", re.I)
_PRICE = re.compile(r"(\d+(?:\.\d+)?)\s*(만\s*원|만원|만|천\s*원|천원|원)")


def parse_price_limit(text: str) -> tuple[int | None, int | None]:
    """'5만원 이하' → (None, 50000) / '10만원대' → (100000, 199999) / '20만원 이상' → (200000, None)"""
    m = _PRICE.search(text)
    if not m:
        return None, None
    unit = m.group(2).replace(" ", "")
    v = float(m.group(1)) * (10000 if unit.startswith("만") else 1000 if unit.startswith("천") else 1)
    v = int(v)
    tail = text[m.end():m.end() + 8]
    if "대" in tail[:2]:
        step = 10 ** (len(str(v)) - 1)
        return v, v + step - 1
    if any(k in tail for k in ("이상", "넘는", "부터")):
        return v, None
    if any(k in tail for k in ("이하", "미만", "안쪽", "밑", "아래", "까지", "이내", "안에", "안으로")):
        return None, v
    return None, None


def detect_category(text: str) -> str | None:
    for cat, words in CATEGORY_WORDS.items():
        if any(w in text for w in words):
            return cat
    return None


def structured_product_query(text: str) -> dict | None:
    """가격 범위·최저가/최고가·재고 조건이 있으면 필터 결과를 돌려준다. 없으면 None(→ 일반 검색)."""
    lo, hi = parse_price_limit(text)
    cheapest = any(k in text for k in ("제일 싼", "가장 싼", "가장 저렴", "제일 저렴", "최저가", "젤 싼"))
    priciest = any(k in text for k in ("제일 비싼", "가장 비싼", "최고가"))
    if lo is None and hi is None and not cheapest and not priciest:
        return None
    cat = detect_category(text)
    items = [p for p in load_products() if (cat is None or p["category"] == cat)
             and (lo is None or p["price"] >= lo) and (hi is None or p["price"] <= hi)]
    if any(k in text for k in ("재고 있는", "바로 살", "품절 아닌")):
        items = [p for p in items if p["stock"] > 0]
    items.sort(key=lambda p: -p["price"] if priciest else p["price"])
    if cheapest or priciest:
        items = items[:1]
    cond = " · ".join(x for x in [cat and f"카테고리={cat}", lo and f"{won(lo)} 이상", hi and f"{won(hi)} 이하",
                                  cheapest and "최저가", priciest and "최고가"] if x)
    return {"condition": cond, "items": items[:5], "total": len(items)}


def order_lookup(text: str) -> dict:
    """주문번호가 있으면 그 주문, 없으면 (데모 고객의) 최근 주문 목록."""
    orders = load_orders()
    names = {p["id"]: p["name"] for p in load_products()}
    for o in orders:
        o["item_names"] = [f"{names[i['id']]} {i['qty']}개" for i in o["items"]]
    m = _ORDER_ID.search(text)
    if m:
        oid = f"MR-{m.group(1)}"
        hit = [o for o in orders if o["order_id"] == oid]
        return {"query_id": oid, "orders": hit}
    want = None
    for st in ("배송 중", "상품 준비 중", "배송 완료", "반품 접수"):
        if st.replace(" ", "") in text.replace(" ", ""):
            want = st
    if "반품" in text:
        want = "반품 접수"
    hit = [o for o in orders if want is None or o["status"] == want]
    hit.sort(key=lambda o: o["ordered_at"], reverse=True)
    return {"query_id": None, "orders": hit[:3]}


def order_fact(o: dict) -> str:
    s = f"주문 {o['order_id']} ({o['ordered_at']} 주문): {', '.join(o['item_names'])}. 상태: {o['status']}."
    if o.get("tracking"):
        s += f" {o['carrier']} 운송장 {o['tracking']}."
    if o.get("delivered_at"):
        s += f" {o['delivered_at']} 배송 완료."
    elif o.get("eta"):
        s += f" 도착 예정 {o['eta']}."
    return s
