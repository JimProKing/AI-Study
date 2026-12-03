"""웹 서버: 가상 쇼핑몰 화면 + 채팅 API.

실행:  python -m shopmate.server            → http://127.0.0.1:8000
옵션:  --llm gemma3:4b | --llm none | --port 8000
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

from .kb import load_products
from .pipeline import Assistant

WEB = Path(__file__).resolve().parent.parent / "web"
app = FastAPI(title="ShopMate")
bot: Assistant | None = None
sessions: dict[str, dict] = {}          # 세션별 대화 상태(직전에 본 상품, 최근 대화). 데모라 메모리에만 둔다.


class ChatIn(BaseModel):
    message: str
    session: str = "demo"
    use_llm: bool = True


@app.get("/")
def index():
    return FileResponse(WEB / "index.html")


@app.get("/api/products")
def products():
    return load_products()


@app.get("/api/status")
def status():
    return {"llm": bot.llm.name if bot.llm else None, "chunks": len(bot.chunks), "retriever": bot.retriever.mode}


@app.post("/api/chat")
def chat(body: ChatIn):
    s = sessions.setdefault(body.session, {"state": {}, "history": []})

    def events():
        final = None
        for ev in bot.reply_stream(body.message[:500], s["state"], s["history"], body.use_llm):
            if ev["type"] == "done":
                final = ev
            elif ev["type"] == "token" and not bot.llm:
                time.sleep(0.012)        # 추출형 답은 즉시 완성되지만, 읽기 편하게 타자 치듯 흘려보낸다
            yield f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"
        s["history"] += [{"role": "user", "content": body.message[:500]}, {"role": "assistant", "content": final["answer"]}]
        s["history"] = s["history"][-8:]

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


def main():
    global bot
    ap = argparse.ArgumentParser()
    ap.add_argument("--llm", default="auto")
    ap.add_argument("--port", type=int, default=8000)
    args = ap.parse_args()
    bot = Assistant(llm=None if args.llm == "none" else args.llm)
    print(f"ShopMate 준비 완료 · 근거 {len(bot.chunks)}개 · 생성기: {bot.llm.name if bot.llm else '추출형(LLM 없음)'}")
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="warning")


if __name__ == "__main__":
    main()
