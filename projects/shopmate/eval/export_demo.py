"""웹 공책(아티팩트)의 프로젝트 소개 화면에 넣을 '실행 기록'을 만든다.

브라우저에서는 파이썬 파이프라인을 돌릴 수 없으므로, 실제로 실행한 결과(답, 근거, 단계별 시간)를
그대로 저장해 재생한다. 지어낸 예시가 아니라 이 스크립트를 돌린 날의 출력이다.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from shopmate.pipeline import Assistant  # noqa: E402

TURNS = ["스탠딩 데스크 1400 재고 있나요?", "그거 조립 어려워요?", "5만원 이하 조명 뭐 있어요?", "단순 변심 반품 배송비는요?",
         "MR-240917 어디쯤 왔어요?", "포인트는 얼마부터 쓸 수 있죠", "오늘 날씨 어때?", "아이폰 케이스도 파나요"]


def main():
    bot, state, out = Assistant(llm=None), {}, []
    for q in TURNS:
        r = bot.reply(q, state)
        out.append({"q": q, "answer": r["answer"], "intent": r["intent"], "confidence": r["confidence"], "mode": r["mode"],
                    "total_ms": r["total_ms"], "steps": r["steps"],
                    "sources": [{"n": s["n"], "id": s["id"], "kind": s["kind"], "title": s["title"], "cos": s["cos"], "cited": s["cited"]} for s in r["sources"]]})
    res = {n: json.loads((ROOT / "eval" / f"{n}.json").read_text(encoding="utf-8")) for n in ("results_v0", "results", "results_holdout")}

    def slim(r):
        e = r["end_to_end"]["추출형"]
        return {"n": r["n_questions"], "router": r["router"], "retrieval": {k: {m: v[m] for m in ("hit@1", "hit@3", "mrr")} for k, v in r["retrieval"].items()},
                "fact_rate": e["fact_rate"], "guard_pass": e["guard_pass"], "p50_ms": e["p50_ms"]}
    data = {"turns": out, "eval": {k: slim(v) for k, v in res.items()}}
    smoke = ROOT / "eval" / "llm_smoke_deepseek-r1_8b.json"
    if smoke.exists():
        data["llm_smoke"] = [{"q": r["q"], "sec": r["sec"], "mode": r["mode"], "answer": r["answer"]} for r in json.loads(smoke.read_text(encoding="utf-8"))]
    (ROOT / "docs" / "demo_traces.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    js = ROOT.parent.parent / "visual-notes" / "data" / "shopmate.js"
    js.write_text("/* projects/shopmate/eval/export_demo.py 가 만든 파일. 손으로 고치지 않는다. */\nBOOK.shopmate = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8", newline="\n")
    print(f"턴 {len(out)}개 → docs/demo_traces.json, {js.name}")


if __name__ == "__main__":
    main()
