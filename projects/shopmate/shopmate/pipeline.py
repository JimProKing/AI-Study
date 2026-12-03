"""파이프라인: 질문 하나가 답이 되기까지.

    질문 ─▶ ① 의도 라우터 ─▶ ② 도구/검색 ─▶ ③ 생성 ─▶ ④ 숫자 검증 ─▶ 답 + 근거 + 추적 기록
              (케라스)        (DB 조회·RRF)   (LLM/추출)    (통과 못 하면 추출형으로 교체)

모든 단계가 trace 에 소요 시간과 중간 결과를 남긴다. 답이 틀렸을 때 '어느 단계가 틀렸는지'를
볼 수 없으면 고칠 수가 없기 때문이다. 웹 UI의 '생각 과정' 패널이 이 trace 를 그대로 보여준다.
"""
from __future__ import annotations

import re
import time

from . import guard, tools
from .generator import ExtractiveGenerator, OllamaGenerator
from .kb import load_chunks
from .retriever import Retriever
from .router import IntentRouter

LOW_COS = 0.10          # 근거의 최대 코사인이 이보다 낮으면 "모른다"고 답한다 (eval/run_eval.py 의 임계값 표로 정함)
ROUTER_MIN = 0.55       # 주문 조회로 보낼 최소 확신
GATE = 0.90             # 검색 없이 바로 인사/거절로 끝내려면 이만큼은 확신해야 한다
PRONOUN = re.compile(r"(그거|이거|그건|이건|그 ?제품|그 ?상품|그것|이것|아까 ?그)")


class Assistant:
    def __init__(self, llm: str | None = "auto", retriever_mode: str = "hybrid+syn", router: IntentRouter | None = None):
        self.chunks = load_chunks()
        self.retriever = Retriever(self.chunks, retriever_mode)
        self.router = router or IntentRouter.load_or_train()
        self.extractive = ExtractiveGenerator()
        self.llm = None
        if llm:
            cands = ["gemma3:4b", "exaone3.5:2.4b", "qwen2.5:3b", "deepseek-r1:8b"] if llm == "auto" else [llm]
            for m in cands:
                g = OllamaGenerator(m)
                if g.available():
                    self.llm = g
                    break

    # ------------------------------------------------------------------ 계획(①②)
    def plan(self, query: str, state: dict | None = None) -> dict:
        state = state if state is not None else {}
        steps = []

        def step(name, t0, **info):
            steps.append({"name": name, "ms": round((time.perf_counter() - t0) * 1000, 1), **info})

        t0 = time.perf_counter()
        intent, conf, probs = self.router.predict(query)
        if tools._ORDER_ID.search(query):            # 주문번호가 보이면 규칙이 모델보다 우선한다
            intent, conf = "order", 1.0
        step("의도 분류", t0, intent=intent, confidence=round(conf, 3), probs=probs)

        plan = {"intent": intent, "confidence": conf, "evidence": [], "tool": None, "low_confidence": False, "steps": steps}
        # v0 교훈: 라우터를 '문지기'로 쓰면 라우터가 틀린 순간 답도 틀린다.
        # → 검색을 건너뛰는 지름길(인사·거절)은 확신이 GATE 이상일 때만 탄다. 나머지는 검색 점수가 결정한다.
        if intent == "chitchat" and conf >= GATE:
            return plan
        if intent == "order" and conf >= ROUTER_MIN:
            t0 = time.perf_counter()
            res = tools.order_lookup(query)
            plan["tool"] = res
            plan["evidence"] = [{"n": i + 1, "id": o["order_id"], "kind": "order", "title": f"주문 {o['order_id']}",
                                 "text": tools.order_fact(o), "cos": 1.0, "meta": o} for i, o in enumerate(res["orders"])]
            step("주문 조회 (DB)", t0, found=len(res["orders"]), order_id=res["query_id"])
            return plan

        # 숫자 조건(가격 범위·최저가)이 있으면 검색 대신 필터 조회
        t0 = time.perf_counter()
        sq = tools.structured_product_query(query) if tools.detect_category(query) or intent == "product" else None
        if sq is not None:
            plan["intent"], plan["tool"] = "product", sq
            by_id = {c.id: c for c in self.chunks}
            plan["evidence"] = [{"n": i + 1, "id": p["id"], "kind": "product", "title": p["name"], "text": by_id[p["id"]].text,
                                 "cos": 1.0, "meta": p} for i, p in enumerate(sq["items"])]
            step("조건 조회 (DB 필터)", t0, condition=sq["condition"], matched=sq["total"])
            state["focus"] = [p["name"] for p in sq["items"][:1]]
            return plan

        # 일반 검색. 대명사("그거 재고 있어요?")면 직전 상품 이름을 질문 앞에 붙인다.
        t0 = time.perf_counter()
        rq = query
        if PRONOUN.search(query) and state.get("focus"):
            rq = f"{state['focus'][0]} {query}"
        hits = self.retriever.search(rq, k=4)
        plan["evidence"] = [{"n": i + 1, "id": c.id, "kind": c.kind, "title": c.title, "text": c.text, "cos": round(cos, 3),
                             "meta": c.meta} for i, (c, _s, cos) in enumerate(hits)]
        top = max((e["cos"] for e in plan["evidence"]), default=0.0)
        plan["top_cos"] = top
        plan["low_confidence"] = top < LOW_COS
        step("근거 검색 (하이브리드)", t0, query=rq, top=[(e["id"], e["cos"]) for e in plan["evidence"]], low_confidence=plan["low_confidence"])

        if plan["low_confidence"] or (intent == "oos" and conf >= GATE and top < 2 * LOW_COS):
            # 근거가 없다 → 지어내지 않는다. 라우터가 인사라고 봤으면 인사, 아니면 범위 밖/모름.
            plan["intent"] = "chitchat" if intent == "chitchat" else ("oos" if intent == "oos" else plan["intent"])
            plan["low_confidence"] = True
            if plan["intent"] in ("oos", "chitchat"):
                plan["evidence"] = []
        elif intent in ("oos", "chitchat", "order"):   # 라우터는 틀렸지만 근거는 충분 → 근거가 가리키는 쪽으로
            plan["intent"] = plan["evidence"][0]["kind"]
        prods = [e for e in plan["evidence"] if e["kind"] == "product"]
        if prods and prods[0]["cos"] >= 0.18:
            state["focus"] = [prods[0]["title"]]
        return plan

    # ------------------------------------------------------------------ 답변(③④)
    def reply(self, query: str, state: dict | None = None, history=None, use_llm: bool = True) -> dict:
        t_all = time.perf_counter()
        plan = self.plan(query, state)
        steps = plan["steps"]
        mode, guard_res = "extractive", None
        answer = None
        llm_ok = use_llm and self.llm and plan["intent"] not in ("chitchat", "oos") and plan["evidence"] and not plan["low_confidence"]
        if llm_ok:
            t0 = time.perf_counter()
            try:
                answer = self.llm.generate(query, plan, history)
                steps.append({"name": f"생성 ({self.llm.name})", "ms": round((time.perf_counter() - t0) * 1000, 1), "chars": len(answer)})
                t0 = time.perf_counter()
                guard_res = guard.check(answer, " ".join(e["text"] for e in plan["evidence"]), query)
                steps.append({"name": "숫자 검증", "ms": round((time.perf_counter() - t0) * 1000, 2), **guard_res})
                mode = "llm" if guard_res["ok"] and answer else ("extractive(LLM 빈 응답)" if not answer else "extractive(검증 실패로 교체)")
                if mode != "llm":
                    answer = None
            except Exception as e:      # LLM 서버가 죽어도 답은 나가야 한다
                steps.append({"name": "생성 실패 → 추출형으로", "ms": round((time.perf_counter() - t0) * 1000, 1), "error": str(e)[:120]})
        if answer is None:
            t0 = time.perf_counter()
            answer = self.extractive.generate(query, plan)
            steps.append({"name": "생성 (추출형)", "ms": round((time.perf_counter() - t0) * 1000, 2), "chars": len(answer)})
        cited = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
        return {
            "answer": answer, "intent": plan["intent"], "confidence": round(plan["confidence"], 3), "mode": mode,
            "sources": [{k: e[k] for k in ("n", "id", "kind", "title", "text", "cos")} | {"cited": e["n"] in cited} for e in plan["evidence"]],
            "steps": steps, "total_ms": round((time.perf_counter() - t_all) * 1000, 1), "guard": guard_res,
        }

    # ------------------------------------------------------------------ 스트리밍(웹 UI용)
    def reply_stream(self, query: str, state: dict | None = None, history=None, use_llm: bool = True):
        """reply() 와 같은 일을 하되 사건(event)을 차례로 내보낸다: plan → token… → done."""
        t_all = time.perf_counter()
        plan = self.plan(query, state)
        steps = plan["steps"]
        src = [{k: e[k] for k in ("n", "id", "kind", "title", "text", "cos")} for e in plan["evidence"]]
        yield {"type": "plan", "intent": plan["intent"], "confidence": round(plan["confidence"], 3), "steps": list(steps), "sources": src}
        mode, guard_res, answer = "extractive", None, None
        llm_ok = use_llm and self.llm and plan["intent"] not in ("chitchat", "oos") and plan["evidence"] and not plan["low_confidence"]
        if llm_ok:
            t0, buf = time.perf_counter(), []
            try:
                for tok in self.llm.stream(query, plan, history):
                    buf.append(tok)
                    yield {"type": "token", "t": tok}
                answer = "".join(buf).strip()
                steps.append({"name": f"생성 ({self.llm.name})", "ms": round((time.perf_counter() - t0) * 1000, 1), "chars": len(answer)})
                guard_res = guard.check(answer, " ".join(e["text"] for e in plan["evidence"]), query)
                steps.append({"name": "숫자 검증", "ms": 0.1, **guard_res})
                if guard_res["ok"] and answer:
                    mode = "llm"
                else:
                    mode, answer = ("extractive(검증 실패로 교체)" if answer else "extractive(LLM 빈 응답)"), None
            except Exception as e:
                steps.append({"name": "생성 실패 → 추출형으로", "ms": round((time.perf_counter() - t0) * 1000, 1), "error": str(e)[:120]})
        if answer is None:
            t0 = time.perf_counter()
            answer = self.extractive.generate(query, plan)
            steps.append({"name": "생성 (추출형)", "ms": round((time.perf_counter() - t0) * 1000, 2), "chars": len(answer)})
            if llm_ok:
                yield {"type": "replace", "answer": answer}
            else:
                for tok in re.findall(r"\S+\s*", answer):
                    yield {"type": "token", "t": tok}
        cited = sorted({int(n) for n in re.findall(r"\[(\d+)\]", answer)})
        yield {"type": "done", "answer": answer, "mode": mode, "steps": steps, "cited": cited, "guard": guard_res,
               "total_ms": round((time.perf_counter() - t_all) * 1000, 1)}
