"""평가: 세 가지를 숫자로 본다.

1) 의도 분류  — 다수 클래스 / 키워드 규칙 / 로지스틱 회귀 / 케라스 MLP 비교 (기준점을 넘는가?)
2) 검색       — bm25-word / bm25-char / tfidf-char / hybrid 의 Hit@1, Hit@3, MRR
3) 끝에서 끝  — 추출형 답변에 '꼭 있어야 하는 사실'이 들어 있는 비율 + 숫자 검증 통과율

질문은 eval/golden.tsv (손으로 쓴 71개, 개발용)와 eval/holdout.tsv (시스템을 고정한 뒤 쓴 28개, 검증용).
훈련용 합성 문장과 겹치지 않게 다른 말투로 썼다.
실행: python -m eval.run_eval            (LLM 없이)
      python -m eval.run_eval --llm auto  (Ollama 모델이 있으면 생성 단계까지)
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from shopmate import guard                                # noqa: E402
from shopmate.kb import load_chunks                       # noqa: E402
from shopmate.pipeline import Assistant                   # noqa: E402
from shopmate.retriever import Retriever                  # noqa: E402
from shopmate.router import INTENTS, IntentRouter, rule_baseline  # noqa: E402
from shopmate.synth import make                           # noqa: E402


def load_golden(name: str = "golden"):
    rows = []
    for line in (ROOT / "eval" / f"{name}.tsv").read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        q, intent, gold, must = (line.split("\t") + ["", ""])[:4]
        rows.append({"q": q, "intent": intent, "gold": [g for g in gold.split("|") if g], "must": [m for m in must.split("|") if m]})
    return rows


def eval_router(rows):
    texts, labels = make()
    y = [r["intent"] for r in rows]
    out = {}
    major = Counter(y).most_common(1)[0][0]
    out["다수 클래스(항상 product)"] = sum(t == major for t in y) / len(y)
    out["키워드 규칙"] = sum(rule_baseline(r["q"]) == r["intent"] for r in rows) / len(y)
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(1, 3), sublinear_tf=True, min_df=2)
    lr = LogisticRegression(max_iter=2000).fit(vec.fit_transform(texts), labels)
    out["로지스틱 회귀 (문자 1~3그램)"] = float((lr.predict(vec.transform([r["q"] for r in rows])) == y).mean())
    accs, router = [], None
    for seed in range(3):                                  # 시드 3개 평균: 한 번의 운을 결과로 착각하지 않기
        router = IntentRouter()
        hist = router.fit(texts, labels, seed=seed)
        pred = [router.predict(r["q"])[0] for r in rows]
        accs.append(sum(p == t for p, t in zip(pred, y)) / len(y))
    out["케라스 MLP (시드 3개 평균)"] = statistics.mean(accs)
    conf = Counter((t, p) for t, p in zip(y, pred) if t != p)
    wrong = [(r["q"], r["intent"], p) for r, p in zip(rows, pred) if p != r["intent"]]
    return out, {"seeds": accs, "val_acc_last": hist["val_accuracy"][-1], "confusions": {f"{a}→{b}": n for (a, b), n in conf.items()}, "wrong": wrong}, router


def eval_retrieval(rows):
    chunks = load_chunks()
    rows = [r for r in rows if r["gold"]]
    res = {}
    for mode in Retriever.MODES:
        r = Retriever(chunks, mode)
        h1 = h3 = mrr = 0
        miss = []
        t0 = time.perf_counter()
        for row in rows:
            ids = [c.id for c, _, _ in r.search(row["q"], k=5)]
            rank = next((i + 1 for i, x in enumerate(ids) if x in row["gold"]), None)
            h1 += rank == 1
            h3 += rank is not None and rank <= 3
            mrr += 1 / rank if rank else 0
            if rank != 1:
                miss.append((row["q"], row["gold"], ids[:3]))
        n = len(rows)
        res[mode] = {"hit@1": h1 / n, "hit@3": h3 / n, "mrr": mrr / n, "ms_per_query": (time.perf_counter() - t0) / n * 1000, "miss": miss}
    return res, len(rows)


def eval_end_to_end(rows, bot: Assistant, use_llm: bool):
    ok = n_must = guard_ok = guard_n = 0
    fails, lat, modes = [], [], Counter()
    for row in rows:
        r = bot.reply(row["q"], state={}, use_llm=use_llm)
        lat.append(r["total_ms"])
        modes[r["mode"]] += 1
        ctx = " ".join(s["text"] for s in r["sources"])
        if r["sources"]:
            g = guard.check(r["answer"], ctx, row["q"])
            guard_n += 1
            guard_ok += g["ok"]
        if row["must"]:
            n_must += 1
            hit = any(m in r["answer"] for m in row["must"])
            ok += hit
            if not hit:
                fails.append((row["q"], row["must"], r["intent"], r["answer"][:90]))
    return {"fact_rate": ok / n_must, "n": n_must, "guard_pass": guard_ok / max(guard_n, 1), "guard_n": guard_n,
            "p50_ms": statistics.median(lat), "p95_ms": sorted(lat)[int(len(lat) * 0.95) - 1], "modes": dict(modes), "fails": fails}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--llm", default=None, help="auto 또는 Ollama 모델 이름. 생략하면 추출형만 평가")
    ap.add_argument("--set", default="golden", choices=["golden", "holdout"], help="golden=개발용, holdout=고정 후 새로 쓴 검증용")
    ap.add_argument("--limit", type=int, default=None, help="LLM 평가는 느리므로 앞에서 N개만")
    args = ap.parse_args()
    rows = load_golden(args.set)
    print(f"[{args.set}] 질문 {len(rows)}개 · 의도 분포 {dict(Counter(r['intent'] for r in rows))}")

    acc, detail, router = eval_router(rows)
    print("\n[1] 의도 분류 정확도")
    for k, v in acc.items():
        print(f"  {k:<28} {v:.3f}")
    print("  틀린 것:", detail["wrong"])

    ret, n = eval_retrieval(rows)
    print(f"\n[2] 검색 ({n}개 질문, 문서 {len(load_chunks())}개)")
    for k, v in ret.items():
        print(f"  {k:<11} Hit@1 {v['hit@1']:.3f}  Hit@3 {v['hit@3']:.3f}  MRR {v['mrr']:.3f}  {v['ms_per_query']:.2f} ms/q")
    print("  hybrid+syn 이 1위를 놓친 질문:")
    for q, gold, got in ret["hybrid+syn"]["miss"]:
        print(f"    - {q}  정답 {gold}  →  {got}")

    bot = Assistant(llm=None, router=router)
    e2e = {"추출형": eval_end_to_end(rows, bot, use_llm=False)}
    if args.llm:
        bot_llm = Assistant(llm=args.llm, router=router)
        if bot_llm.llm:
            sub = rows[:args.limit] if args.limit else rows
            e2e[bot_llm.llm.name] = eval_end_to_end(sub, bot_llm, use_llm=True)
        else:
            print("  (Ollama 모델을 찾지 못해 LLM 평가는 건너뜀)")
    print("\n[3] 끝에서 끝")
    for k, v in e2e.items():
        print(f"  {k}: 사실 포함률 {v['fact_rate']:.3f} ({v['n']}개)  숫자 검증 통과 {v['guard_pass']:.3f}  p50 {v['p50_ms']:.1f}ms  p95 {v['p95_ms']:.1f}ms  {v['modes']}")
        for f in v["fails"]:
            print("    ✗", f)

    name = "results.json" if args.set == "golden" else "results_holdout.json"
    (ROOT / "eval" / name).write_text(json.dumps({"n_questions": len(rows), "router": acc, "router_detail": detail,
        "retrieval": ret, "end_to_end": e2e}, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print("\n→ eval/results.json 저장")


if __name__ == "__main__":
    main()
