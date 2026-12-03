"""행동 테스트: '이 챗봇이 절대 하면 안 되는 일'과 '반드시 해야 하는 일'을 고정한다."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from shopmate import guard, tools                      # noqa: E402
from shopmate.kb import load_chunks, load_products     # noqa: E402
from shopmate.pipeline import Assistant                # noqa: E402
from shopmate.retriever import Retriever               # noqa: E402


@pytest.fixture(scope="session")
def bot():
    return Assistant(llm=None)


def test_chunks_are_one_per_product_and_clause():
    chunks = load_chunks()
    assert sum(c.kind == "product" for c in chunks) == len(load_products()) == 30
    assert sum(c.kind == "policy" for c in chunks) == 17


@pytest.mark.parametrize("text,expected", [
    ("5만원 이하 조명", (None, 50000)), ("10만원대 의자", (100000, 199999)),
    ("20만원 이상 책상", (200000, None)), ("3만원 안쪽으로", (None, 30000)), ("예쁜 조명", (None, None)),
])
def test_price_limit_parsing(text, expected):
    assert tools.parse_price_limit(text) == expected


def test_structured_query_filters_by_price_and_category():
    res = tools.structured_product_query("5만원 이하 조명 뭐 있어요?")
    assert [p["id"] for p in res["items"]] == ["L-304"]
    assert all(p["price"] <= 50000 and p["category"] == "조명" for p in res["items"])


def test_guard_rejects_invented_number():
    ctx = "가격 289,000원. 재고 14개."
    assert guard.check("가격은 289,000원이고 재고는 14개입니다.", ctx)["ok"]
    assert guard.check("가격은 28만 9천원입니다.", ctx)["ok"]               # 표기가 달라도 같은 값
    bad = guard.check("가격은 279,000원입니다.", ctx)
    assert not bad["ok"] and bad["unsupported"] == ["279000"]


def test_retriever_finds_clause_with_synonym():
    top = Retriever(load_chunks()).search("포인트는 얼마부터 쓸 수 있죠", k=1)[0][0]
    assert top.id == "POL-PNT-1"


def test_order_lookup_goes_to_db_not_search(bot):
    r = bot.reply("MR-240917 어디쯤 왔어요?", state={})
    assert r["intent"] == "order" and "배송 중" in r["answer"] and "5512-0098-3321" in r["answer"]
    assert bot.reply("MR-999999 조회", state={})["answer"].startswith("MR-999999 주문을 찾지 못했습니다")


def test_followup_pronoun_uses_previous_product(bot):
    state = {}
    bot.reply("스탠딩 데스크 1400 재고 있나요?", state)
    r = bot.reply("그거 조립 어려워요?", state)
    assert r["sources"][0]["id"] == "D-102" and "2인" in r["answer"]


def test_out_of_scope_is_refused_without_sources(bot):
    r = bot.reply("오늘 날씨 어때", state={})
    assert r["intent"] == "oos" and r["sources"] == [] and "범위" in r["answer"]


def test_every_answer_number_is_grounded(bot):
    """추출형 답은 근거 밖의 숫자를 말할 수 없어야 한다."""
    for q in ["에어 프로 가격", "무이자 몇 개월까지 돼요", "제일 싼 의자 뭐예요", "엘리베이터 없는 4층 배송비"]:
        r = bot.reply(q, state={})
        ctx = " ".join(s["text"] for s in r["sources"])
        assert guard.check(r["answer"], ctx, q)["ok"], (q, r["answer"])
