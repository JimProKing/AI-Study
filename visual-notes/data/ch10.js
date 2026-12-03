BOOK.add({
  no: 10,
  title: "컨브넷이 학습한 것 해석하기",
  short: "컨브넷 해석",
  one: "컨브넷은 블랙박스가 아니다: 활성화 · 필터 · 히트맵 · 잠재 공간",
  cards: [
    {
      id: "10.1-activations-filters", sec: "10.1~10.2", title: "중간 활성화와 필터 시각화",
      fig: { h: 214, alt: "층별 특성 맵과 필터가 반응하는 패턴을 그림으로 본다", f: k => {
        const stripes = [];
        for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) stripes.push((i + j) % 3 === 0 ? 1 : 0.1);
        return [
          ...[0, 1, 2, 3].map(i => k.grid(30 + (i % 2) * 78, 30 + Math.floor(i / 2) * 78, 5, 5, null, { cw: 14, thin: true, heat: Array.from({ length: 25 }, (_, n) => ((n * (i + 3)) % 7) / 7) })),
          k.ctext(110, 196, "① 중간 활성화", { bold: true, size: 14, u: true }),
          k.grid(300, 40, 6, 6, null, { cw: 22, thin: true, heat: stripes, heatc: "orange" }),
          k.ctext(366, 196, "② 필터 시각화", { bold: true, size: 14, u: true }),
          k.red(480, 60, "아래층: 에지 · 질감\n위층: 점점 추상적", { size: 18 }),
          k.red(480, 140, "필터 = 입력에 경사 상승\n→ 가장 좋아하는 패턴", { size: 17 }),
        ];
      } },
      pts: [
        "· ① ==중간 활성화==: 층마다 특성 맵을 이미지로 그려 봄",
        "· ② ==필터 시각화==: 빈 이미지에서 시작, 필터 반응이 커지도록 ==경사 상승법== → 필터가 감지하는 패턴",
        "  · 책은 텐서플로 · 파이토치 · JAX 세 버전으로 경사 상승을 구현",
      ],
      end: "*결국, 아래층은 선과 색, 위층은 '귀', '눈' 같은 개념",
    },
    {
      id: "10.3-gradcam", sec: "10.3", title: "클래스 활성화 히트맵 (Grad-CAM)",
      mine: { img: "my-notes/gradcam.jpg", date: "2026-11-26" },
      fig: { h: 222, alt: "마지막 합성곱 층의 특성 맵에 클래스 그레이디언트로 가중치를 줘서 히트맵을 만든다", f: k => {
        const heat = [];
        for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) heat.push(Math.max(0, 1 - Math.hypot(i - 2.2, j - 3.4) / 3));
        return [
          k.box(20, 50, 110, 110, "", { fill: "orange" }), k.ctext(75, 178, "입력 이미지", { size: 12, color: "muted" }),
          k.arrow(132, 105, 168, 105),
          k.box(172, 70, 110, 70, "컨브넷", { fill: "blue", sub: "마지막 Conv 층" }),
          k.arrow(284, 105, 320, 105, { label: "특성 맵" }),
          k.cube(330, 104, 3, 3, 3, { cw: 16, fill: "mint", backfill: "mint" }),
          k.box(330, 150, 110, 36, "× 클래스 그레이디언트", { size: 11, fill: "yellow" }),
          k.arrow(446, 105, 500, 105, { label: "채널 가중 평균" }),
          k.grid(520, 40, 6, 6, null, { cw: 20, thin: true, heat, heatc: "red" }),
          k.ctext(580, 178, "히트맵", { size: 12, color: "muted" }),
          k.red(640, 70, "'고양이'라고\n본 근거가\n여기!", { size: 17 }),
        ];
      } },
      pts: [
        "· ==Grad-CAM==: 예측한 클래스에 대해 마지막 합성곱 층 출력의 그레이디언트를 구함",
        "· 그레이디언트로 각 채널의 중요도를 매기고 → 특성 맵을 가중 평균 → 히트맵",
        "· 히트맵을 원본 이미지에 겹치면 '어디를 보고 판단했는지' 보임",
      ],
      end: "*결국, 모델의 판단 근거를 이미지 위에 칠하기",
    },
    {
      id: "10.4-latent-space", sec: "10.4", title: "컨브넷의 잠재 공간 시각화",
      mine: { img: "my-notes/latent-space.jpg", date: "2026-11-26" },
      fig: { h: 226, alt: "분류 층 직전 층의 활성화를 2차원으로 줄여 그리면 비슷한 이미지끼리 모인다", f: k => [
        k.flow(30, [
          { t: "이미지들", shape: "oval", fill: "orange" },
          { t: "분류 직전 층", sub: "활성화 기록" },
          { t: "고차원 좌표", sub: "예: 수백 차원" },
          { t: "2D로 축소", fill: "yellow" },
        ], { x1: 470, gap: 30, h: 56 }),
        k.plot(500, 20, 230, 170, { pts: [
          [0.15, 0.75, "", "orange"], [0.22, 0.85, "", "orange"], [0.1, 0.65, "", "orange"], [0.25, 0.7, "", "orange"],
          [0.7, 0.3, "", "blue"], [0.8, 0.2, "", "blue"], [0.75, 0.38, "", "blue"], [0.62, 0.22, "", "blue"],
          [0.6, 0.8, "", "mint"], [0.7, 0.88, "", "mint"], [0.55, 0.7, "", "mint"]] }),
        k.red(20, 160, "비슷한 이미지 = 가까운 점\n→ 위층일수록 의미대로 정리됨", { size: 18 }),
      ] },
      pts: [
        "· ==잠재 공간==: 가까운 점 = 의미가 비슷한 입력이 되는 공간 (매니폴드)",
        "· 방법: 보통 분류 층 직전 층을 골라 입력마다 활성화를 기록 → 2D로 줄여서 그림",
        "· 위층으로 갈수록 잠재 공간이 의미적으로 정리됨 = 구겨진 종이 공이 펴짐 (2장)",
      ],
      end: "*결국, 모델이 이미지를 '어떻게 묶어 보는지' 지도로 보기",
    },
  ],
});
