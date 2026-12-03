BOOK.add({
  no: 15,
  title: "언어 모델과 트랜스포머",
  short: "언어 모델 · 트랜스포머",
  one: "다음 토큰 맞히기 + 어텐션만으로 만든 블록 = 트랜스포머",
  terms: {
    title: "이 장의 용어",
    items: [
      ["아인슈타인 표기법", "`np.einsum(\"ij,jk->ik\", a, b)` 처럼 축을 문자로 쓰는 배열 연산. 트랜스포머 코드에 자주 나옴"],
      ["  · 규칙", "입력끼리 ==반복되는 문자== → 그 축을 곱함 / 출력에 ==없는 문자== → 그 축을 합산 (위 예 = 행렬 곱)"],
    ],
  },
  cards: [
    {
      id: "15.1-language-model", sec: "15.1", title: "언어 모델",
      mine: { img: "my-notes/language-model.jpg", date: "2026-12-01" },
      fig: { h: 222, alt: "앞 문자들을 보고 다음 문자의 확률을 예측하고, 뽑은 문자를 다시 넣어 텍스트를 생성한다", f: k => [
        k.cells(20, 40, ["T", "o", " ", "b", "e", " ", "o", "r", " ", "n", "o", "t", " ", "t", "o", " ", "b"], { cw: 22, size: 12, mono: true }),
        k.arrow(400, 57, 440, 57),
        k.box(444, 30, 130, 54, "언어 모델", { fill: "yellow", bold: true }),
        k.arrow(576, 57, 606, 57),
        k.bars(612, 20, 128, 64, [.05, .82, .06, .04, .03], { hi: [1], labels: ["a", "e", "i", "o", "u"] }),
        k.path("M676 104V140H200V78", { color: "red" }),
        k.red(240, 160, "뽑은 'e'를 덧붙여 다시 → 반복하면 텍스트 생성", { size: 17 }),
        k.box(20, 186, 360, 30, "p(token | past tokens)", { mono: true, fill: "mint", size: 14 }),
        k.text(400, 201, "셰익스피어 문자 단위 모델", { size: 13, color: "muted" }),
      ] },
      pts: [
        "· ==언어 모델==: 이전 토큰들을 보고 다음 토큰의 확률 분포 `p(token|past tokens)` 학습",
        "· 루프 안에서 호출 → 한 스텝의 출력이 다음 스텝의 입력 = ==텍스트 생성==",
        "· 15.1 예제: 셰익스피어 텍스트로 문자 단위 언어 모델 훈련",
      ],
      end: "*결국, 언어 모델 = '다음에 뭐가 올까' 맞히기 선수",
    },
    {
      id: "15.2-seq2seq", sec: "15.2", title: "시퀀스-투-시퀀스 (영어 → 스페인어)",
      mine: { img: "my-notes/seq2seq.jpg", date: "2026-12-01" },
      fig: { h: 216, alt: "인코더가 영어 문장을 읽고 디코더가 스페인어 문장을 한 토큰씩 만든다", f: k => [
        k.oval(70, 70, 56, 24, "영어 문장"), k.arrow(128, 70, 146, 70),
        k.box(150, 40, 200, 60, "인코더", { fill: "mint", sub: "소스 시퀀스 표현" }),
        k.arrow(352, 70, 410, 70, { label: "문맥" }),
        k.box(414, 40, 200, 60, "디코더", { fill: "yellow", sub: "다음 토큰 예측" }),
        k.arrow(616, 70, 646, 70), k.oval(696, 70, 46, 24, "스페인어"),
        k.cells(414, 140, ["[start]", "hola", "amigo", "[end]"], { cw: 50, size: 11, mono: true }),
        k.arrow(514, 138, 514, 102, { label: "지금까지 만든 토큰", lx: 64, ly: 0, lc: "red" }),
        k.red(20, 198, "훈련: 정답 앞부분을 넣고 다음 토큰 맞히기 / 추론: 만든 토큰을 다시 넣기", { size: 15 }),
      ] },
      pts: [
        "· ==시퀀스-투-시퀀스==: 소스 시퀀스 + 타깃의 이전 토큰 → 다음 토큰 (번역, 질문 응답)",
        "· ==인코더==는 소스 시퀀스의 표현을 만들고, ==디코더==는 그걸 보며 다음 토큰을 예측",
        "· 15.2.2: 먼저 RNN으로 구현 → RNN은 먼 거리 의존성에 약함 → 어텐션으로",
      ],
      end: "*결국, 읽는 쪽(인코더)과 쓰는 쪽(디코더)의 협업",
    },
    {
      id: "15.3-attention", sec: "15.3.1", title: "점곱 어텐션",
      mine: { img: "my-notes/attention.jpg", date: "2026-12-01" },
      fig: { h: 236, alt: "station이 문장의 다른 단어들을 얼마나 참고하는지 선 굵기로 보여준다", f: k => {
        const words = ["the", "train", "left", "the", "station", "on", "time"], w = [0.05, 0.9, 0.2, 0.05, 1, 0.1, 0.15];
        const out = [];
        words.forEach((t, i) => {
          const x = 20 + i * 102;
          out.push(k.raw(`<line class="ln s-red" x1="${x + 46}" y1="74" x2="474" y2="150" style="stroke-width:${0.6 + 6 * w[i]};stroke-opacity:${0.25 + 0.75 * w[i]}"/>`));
        });
        words.forEach((t, i) => out.push(k.box(20 + i * 102, 40, 92, 32, t, { mono: true, fill: i === 4 ? "yellow" : "paper" })));
        out.push(k.box(374, 150, 200, 40, "새 'station' 벡터", { fill: "mint" }));
        out.push(k.text(20, 20, "선 굵기 = 어텐션 점수", { size: 12, color: "muted" }));
        out.push(k.red(20, 130, "train과 관련 깊음\n→ '기차역'으로 이해", { size: 17 }));
        out.push(k.red(20, 222, "점수 = 쿼리 · 키 점곱 → softmax → 값(value)의 가중 합", { size: 17 }));
        return out;
      } },
      pts: [
        "· 비유: 사진 검색. ==쿼리== = 검색어, ==키== = 사진 태그, ==값== = 사진",
        "· 쿼리와 키의 ==점곱==으로 점수 → softmax → 값을 가중 합",
        "· 어디에 있든 문맥에 맞는 정보를 골라 가져옴 → RNN의 ==장거리 의존성== 문제 해결",
        "· ==멀티 헤드==: 여러 헤드로 나눠 서로 다른 관계를 동시에",
      ],
      end: "*결국, 어텐션 = 단어마다 '누구를 얼마나 볼지' 정하는 것",
    },
    {
      id: "15.3-transformer-blocks", sec: "15.3.2~15.3.5", title: "트랜스포머 인코더 · 디코더 블록",
      mine: { img: "my-notes/transformer-blocks.jpg", date: "2026-12-01" },
      fig: { h: 262, alt: "어텐션, Add와 층 정규화, 피드포워드, Add와 층 정규화로 이뤄진 블록", f: k => [
        k.box(200, 214, 280, 34, "입력 (토큰 + 위치 임베딩)", { size: 13 }),
        k.box(200, 160, 280, 32, "멀티 헤드 어텐션", { fill: "yellow", bold: true }),
        k.box(200, 116, 280, 28, "Add & LayerNorm", { fill: "mint", mono: true, size: 13 }),
        k.box(200, 68, 280, 32, "피드포워드 (Dense 2층)"),
        k.box(200, 24, 280, 28, "Add & LayerNorm", { fill: "mint", mono: true, size: 13 }),
        k.arrow(340, 212, 340, 194), k.arrow(340, 158, 340, 146), k.arrow(340, 114, 340, 102), k.arrow(340, 66, 340, 54),
        k.path("M200 231H170V130H198", { color: "red" }),
        k.path("M480 130H510V38H482", { color: "red" }),
        k.red(70, 176, "잔차\n연결", { size: 16 }),
        k.red(530, 176, "인코더: 양방향 어텐션\n디코더: 인과적 어텐션", { size: 17 }),
        k.red(530, 84, "블록을 쌓아서 크게", { size: 17 }),
      ] },
      pts: [
        "· 트랜스포머 = ==어텐션 + 2층 피드포워드== 블록을 쌓은 것 (+ 잔차 연결, 층 정규화)",
        "· ==인코더==: 양방향 어텐션 → 시퀀스의 풍부한 표현",
        "· ==디코더==: ==인과적 어텐션 마스크== → 미래 토큰은 못 보고 다음 단어 예측",
        "· 어텐션은 순서를 모름 → ==위치 임베딩==으로 위치 정보 추가",
        "· RNN과 달리 시퀀스 길이만큼 도는 루프가 없음 → 병렬 훈련 쉬움, 크게 키우기 좋음",
      ],
      end: "*결국, 어텐션 + 잔차 + 정규화 + Dense를 블록으로 쌓은 것",
    },
    {
      id: "15.4-pretrained", sec: "15.4", title: "사전 훈련된 트랜스포머로 분류",
      mine: { img: "my-notes/pretrained-transformer.jpg", date: "2026-12-01" },
      fig: { h: 222, alt: "마스크드 언어 모델로 인코더를 사전 훈련하고 IMDB 분류에 미세 튜닝한다", f: k => [
        k.text(20, 22, "① 사전 훈련: 마스크드 언어 모델", { bold: true, size: 14 }),
        k.cells(20, 40, ["the", "[MASK]", "sat", "on", "[MASK]", "mat"], { cw: 62, size: 11, mono: true, hi: [1, 4] }),
        k.arrow(396, 57, 436, 57),
        k.box(440, 34, 130, 46, "인코더", { fill: "mint", bold: true }),
        k.arrow(572, 57, 606, 57), k.text(612, 57, "cat, the", { mono: true, size: 13, color: "red" }),
        k.text(20, 126, "② 미세 튜닝: IMDB 감성 분류", { bold: true, size: 14 }),
        k.box(20, 144, 140, 40, "리뷰 텍스트"), k.arrow(162, 164, 196, 164),
        k.box(200, 140, 130, 48, "사전 훈련 인코더", { fill: "mint", size: 13 }), k.arrow(332, 164, 366, 164),
        k.box(370, 144, 120, 40, "분류 헤드", { fill: "yellow" }),
        k.red(510, 150, "1 에포크만에 93%\n(바이그램 90%보다 ↑)", { size: 17 }),
      ] },
      pts: [
        "· ==BERT==: 초기 사전 훈련 트랜스포머 중 하나 (파라미터 1억~3억 개)",
        "· ==마스크드 언어 모델==: 토큰 약 15%를 `[MASK]` 로 가리고 맞히기 → `p(token|surrounding tokens)`",
        "· 레이블 없는 대량 텍스트로 사전 훈련 → 작은 레이블 데이터로 ==미세 튜닝==",
      ],
      end: "*결국, 많이 읽어 둔 모델을 데려와서 시험 범위만 짧게 공부시키기",
    },
  ],
});
