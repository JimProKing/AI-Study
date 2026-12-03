"""의도 라우터: 질문을 5가지 의도로 나눈다 (케라스 소형 분류기).

왜 LLM에게 "의도를 골라줘"라고 시키지 않나?
- 내 PC의 8B 모델은 한 번 호출에 수 초~수십 초가 걸린다. 라우팅에 LLM을 쓰면 답 하나에 호출이 2번.
- 5개 중 하나 고르기는 4장(로이터 다중 분류)과 같은 문제다. 문자 n-그램 TF-IDF → Dense 로 1ms 안에 끝난다.
- 확률이 나오므로 '자신 없으면 되묻기' 같은 임계값 정책을 세울 수 있다.
"""
from __future__ import annotations

import os
import pickle
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

INTENTS = ["product", "policy", "order", "chitchat", "oos"]
CACHE = Path(__file__).resolve().parent.parent / "artifacts"


def rule_baseline(text: str) -> str:
    """상식 수준 기준점(5장·6장): 키워드 규칙. 학습 모델은 최소한 이걸 넘어야 쓸 이유가 있다."""
    t = text.lower()
    if any(k in t for k in ("mr-", "주문", "택배", "운송장", "송장", "배송 조회")):
        return "order"
    if any(k in t for k in ("배송", "반품", "환불", "교환", "결제", "할부", "적립", "등급", "수리", "as", "고객센터", "포장", "취소")):
        return "policy"
    if any(k in t for k in ("안녕", "감사", "고마", "누구", "하이")):
        return "chitchat"
    if any(k in t for k in ("책상", "의자", "조명", "선반", "가격", "재고", "추천", "얼마", "색", "크기", "데스크", "램프", "베개", "이불", "머그")):
        return "product"
    return "oos"


class IntentRouter:
    def __init__(self):
        self.vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(1, 3), sublinear_tf=True, min_df=2)
        self.model = None

    # ---- 훈련 ----
    def fit(self, texts, labels, epochs: int = 25, seed: int = 0, verbose: int = 0):
        os.environ.setdefault("KERAS_BACKEND", "torch")
        import keras
        from keras import layers

        keras.utils.set_random_seed(seed)
        x = self.vec.fit_transform(texts).toarray().astype("float32")
        y = np.array([INTENTS.index(l) for l in labels])
        self.model = keras.Sequential([
            keras.Input(shape=(x.shape[1],)),
            layers.Dense(64, activation="relu"),
            layers.Dropout(0.5),            # 합성 데이터는 금방 외운다 → 강한 드롭아웃
            layers.Dense(len(INTENTS), activation="softmax"),
        ])
        self.model.compile(optimizer="adam", loss="sparse_categorical_crossentropy", metrics=["accuracy"])
        hist = self.model.fit(x, y, epochs=epochs, batch_size=32, validation_split=0.15, shuffle=True, verbose=verbose)
        return hist.history

    # ---- 추론 ----
    def proba(self, text: str) -> np.ndarray:
        x = self.vec.transform([text]).toarray().astype("float32")
        return np.asarray(self.model.predict_on_batch(x))[0]

    def predict(self, text: str) -> tuple[str, float, dict]:
        p = self.proba(text)
        i = int(p.argmax())
        return INTENTS[i], float(p[i]), {k: round(float(v), 3) for k, v in zip(INTENTS, p)}

    # ---- 저장/불러오기 (가중치는 저장소에 올리지 않고 처음 실행할 때 만든다: 약 5초) ----
    def save(self, d: Path = CACHE):
        d.mkdir(exist_ok=True)
        self.model.save(d / "router.keras")
        (d / "router_vec.pkl").write_bytes(pickle.dumps(self.vec))

    @classmethod
    def load_or_train(cls, d: Path = CACHE) -> "IntentRouter":
        os.environ.setdefault("KERAS_BACKEND", "torch")
        r = cls()
        if (d / "router.keras").exists() and (d / "router_vec.pkl").exists():
            import keras
            r.model = keras.saving.load_model(d / "router.keras")
            r.vec = pickle.loads((d / "router_vec.pkl").read_bytes())
            return r
        from .synth import make
        r.fit(*make())
        r.save(d)
        return r
