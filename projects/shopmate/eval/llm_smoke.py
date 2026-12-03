"""로컬 LLM 스모크 테스트: 같은 근거를 주고 LLM이 답하게 한 뒤 숫자 검증 결과와 시간을 기록한다.

실행: python -m eval.llm_smoke deepseek-r1:8b
"""
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from shopmate.pipeline import Assistant  # noqa: E402

QUESTIONS = ["스탠딩 데스크 1400 가격이랑 재고 알려주세요", "단순 변심으로 반품하면 배송비 얼마예요?", "무드등 한번 충전하면 몇 시간 가요?",
             "5만원 이하 조명 뭐 있어요?", "MR-240917 어디쯤 왔어요?", "화분도 반품 돼요?"]


def main():
    model = sys.argv[1] if len(sys.argv) > 1 else "auto"
    bot = Assistant(llm=model)
    if not bot.llm:
        print("Ollama 에서 모델을 찾지 못했습니다:", model)
        return
    rows = []
    for q in QUESTIONS:
        t0 = time.perf_counter()
        r = bot.reply(q, state={})
        rows.append({"q": q, "mode": r["mode"], "sec": round(time.perf_counter() - t0, 1), "guard": r["guard"], "answer": r["answer"],
                     "steps": [(s["name"], s["ms"]) for s in r["steps"]]})
        print(json.dumps(rows[-1], ensure_ascii=False), flush=True)
    (ROOT / "eval" / f"llm_smoke_{model.replace(':', '_')}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
