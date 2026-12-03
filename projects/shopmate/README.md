# ShopMate · 쇼핑몰 로컬 AI 상담원

> 사실은 데이터가 말하고, LLM은 말투만 맡는다.

가상의 쇼핑몰 **MORU**에서 고객의 질문(상품, 정책, 주문)에 답하는 채팅 상담원이다. 외부 API 없이 내 PC에서만 돈다. 답마다 근거를 표시하고, 답을 만든 과정을 단계별로 보여 준다.

![데모 화면](docs/img/demo.png)

## 무엇이 다른가

- **근거가 붙는다.** 모든 답에 어떤 상품 정보·정책 조항을 근거로 했는지 번호로 표시한다.
- **숫자를 지어내지 못한다.** 답 속의 가격·기간·치수를 근거와 대조하고, 근거에 없는 숫자가 있으면 그 답을 버린다.
- **계산은 모델에 시키지 않는다.** "5만원 이하", "제일 싼" 같은 조건은 DB 필터로 처리한다.
- **LLM이 없어도 돈다.** 로컬 LLM이 꺼져 있거나 느리면 추출형 답변으로 내려온다.
- **과정이 보인다.** 의도 분류 → 검색 → 생성 → 검증의 각 단계와 걸린 시간을 화면에서 펼쳐 볼 수 있다.

## 결과

손으로 쓴 질문으로 평가했다. 개발용 71개, 시스템을 고정한 뒤 새로 쓴 검증용 28개.

| | 개발 세트 | 검증 세트 |
|---|---|---|
| 답에 필요한 사실이 들어 있는 비율 | 97.1% | 96.4% |
| 답 속 숫자가 전부 근거에 있는 비율 | 100% | 100% |
| 검색 Hit@1 (기준점: 단어 BM25 59.6%) | 82.5% | 81.8% |
| 의도 분류 (기준점: 키워드 규칙 59.2%) | 89.2% | 90.5% |
| 응답 시간 p50 (추출형) | 3.3 ms | 4.1 ms |

잘 안 된 것도 있다. 두 검색기를 합쳐도 성능이 오르지 않았고, 동의어 사전은 새 질문에서 효과가 없었고, CPU에서 8B LLM은 답 하나에 1분이 넘게 걸렸다. 전부 [설계 기록](docs/DESIGN.md)에 숫자와 함께 적었다.

## 실행

```bash
cd projects/shopmate
pip install -r requirements.txt
python data/build_catalog.py        # 상품 30개 생성
python -m shopmate.server           # http://127.0.0.1:8000
```

처음 실행할 때 의도 분류기를 훈련한다(CPU 약 5초). 로컬 LLM을 쓰려면 [Ollama](https://ollama.com)에 모델을 받아 두고 `--llm 모델이름` 을 준다. 없으면 자동으로 추출형 모드로 뜬다.

```bash
python -m eval.run_eval                 # 평가 (개발 세트)
python -m eval.run_eval --set holdout   # 평가 (검증 세트)
python -m pytest -q tests               # 행동 테스트
```

## 구조

```
shopmate/
  kb.py          상품·정책을 검색 단위(청크)로 만든다
  retriever.py   BM25 · 문자 n-그램 TF-IDF · RRF 결합
  synonyms.py    도메인 동의어로 질의 확장
  router.py      의도 분류기 (케라스) + 키워드 규칙 기준점
  synth.py       분류기 훈련용 합성 문장
  tools.py       주문 조회, 가격 조건 필터 (결정적)
  generator.py   추출형 생성기 · Ollama 생성기
  guard.py       숫자 검증기
  pipeline.py    위의 것을 잇고 단계별 기록을 남긴다
  server.py      FastAPI + SSE 스트리밍
web/index.html   쇼핑몰 화면 + 상담 창
data/            상품(build_catalog.py), 정책(policies.md), 주문(orders.json)
eval/            평가 질문(golden.tsv, holdout.tsv), 평가 스크립트, 결과 JSON
docs/DESIGN.md   설계 기록: 9개의 결정과 그 근거
tests/           행동 테스트 13개
```

## 읽을 순서

1. [docs/DESIGN.md](docs/DESIGN.md): 왜 이렇게 만들었는지
2. `shopmate/pipeline.py`: 질문 하나가 답이 되는 길
3. `eval/run_eval.py` 와 `eval/results*.json`: 위 표의 숫자가 나온 곳
