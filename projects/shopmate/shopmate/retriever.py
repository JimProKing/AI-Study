"""검색기 세 종류 + 결합(RRF).

한국어는 조사가 붙어서 "책상이", "책상은", "책상을"이 전부 다른 단어가 된다.
형태소 분석기(KoNLPy 등)를 쓰면 풀리지만 JVM 설치가 필요해 '로컬에서 바로 실행'이라는
제약과 부딪힌다. 그래서 단어를 2~3글자 조각(문자 n-그램)으로 쪼개 조사 문제를 우회한다.
→ 정말 효과가 있는지는 eval/run_eval.py 가 세 검색기를 같은 질문으로 비교해 숫자로 보여준다.
"""
from __future__ import annotations

import math
import re
from collections import Counter

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel

from .kb import Chunk
from .synonyms import expand

_WORD = re.compile(r"[0-9a-z가-힣]+")


def word_tokens(text: str) -> list[str]:
    return _WORD.findall(text.lower())


def char_tokens(text: str, ns=(2, 3)) -> list[str]:
    out = []
    for w in word_tokens(text):
        if len(w) < 2:
            out.append(w)
        for n in ns:
            out.extend(w[i:i + n] for i in range(len(w) - n + 1))
    return out


class BM25:
    """Okapi BM25. 문서 47개짜리라 역색인 없이 그대로 계산한다."""

    def __init__(self, chunks: list[Chunk], tokenizer=word_tokens, k1=1.5, b=0.75):
        self.chunks, self.tok, self.k1, self.b = chunks, tokenizer, k1, b
        self.docs = [Counter(tokenizer(c.search_text)) for c in chunks]
        self.len = [sum(d.values()) for d in self.docs]
        self.avg = sum(self.len) / len(self.len)
        df = Counter(t for d in self.docs for t in d)
        n = len(chunks)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}

    def scores(self, query: str) -> list[float]:
        q = self.tok(query)
        out = []
        for d, dl in zip(self.docs, self.len):
            s = 0.0
            for t in q:
                f = d.get(t, 0)
                if f:
                    s += self.idf[t] * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * dl / self.avg))
            out.append(s)
        return out


class TfidfChar:
    """문자 2~3그램 TF-IDF + 코사인 유사도. 점수가 0~1이라 '모른다' 임계값으로 쓰기 좋다."""

    def __init__(self, chunks: list[Chunk]):
        self.chunks = chunks
        self.vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 3), sublinear_tf=True)
        self.mat = self.vec.fit_transform(c.search_text.lower() for c in chunks)

    def scores(self, query: str) -> list[float]:
        return linear_kernel(self.vec.transform([query.lower()]), self.mat)[0].tolist()


def rank(scores: list[float]) -> list[int]:
    return sorted(range(len(scores)), key=lambda i: -scores[i])


class Retriever:
    """mode: "bm25-word" | "bm25-char" | "tfidf-char" | "hybrid"(bm25-char + tfidf-char 를 RRF 로 결합)
    | "hybrid+syn"(hybrid 에 동의어 질의 확장을 더한 것, 기본값)"""

    MODES = ("bm25-word", "bm25-char", "tfidf-char", "hybrid", "hybrid+syn")

    def __init__(self, chunks: list[Chunk], mode: str = "hybrid+syn"):
        self.chunks, self.mode = chunks, mode
        self.tfidf = TfidfChar(chunks)
        self.bm25w = BM25(chunks, word_tokens)
        self.bm25c = BM25(chunks, char_tokens)

    def search(self, query: str, k: int = 4, prior: dict[str, float] | None = None) -> list[tuple[Chunk, float, float]]:
        """(청크, 순위 점수, 코사인) 목록. prior = {"product": 1.2} 처럼 종류별 가산 배수(라우터의 약한 힌트)."""
        if self.mode.endswith("+syn"):
            query = expand(query)
        cos = self.tfidf.scores(query)
        if self.mode == "tfidf-char":
            final = cos
        elif self.mode == "bm25-word":
            final = self.bm25w.scores(query)
        elif self.mode == "bm25-char":
            final = self.bm25c.scores(query)
        else:  # Reciprocal Rank Fusion: 점수 척도가 다른 두 검색기를 '순위'로만 합친다.
            final = [0.0] * len(self.chunks)
            for sc in (cos, self.bm25c.scores(query)):
                for r, i in enumerate(rank(sc)):
                    final[i] += 1.0 / (60 + r)
        if prior:
            final = [s * prior.get(c.kind, 1.0) for s, c in zip(final, self.chunks)]
        return [(self.chunks[i], final[i], cos[i]) for i in rank(final)[:k]]
