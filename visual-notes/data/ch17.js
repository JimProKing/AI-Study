BOOK.add({
  no: 17,
  title: "이미지 생성",
  short: "이미지 생성",
  one: "잠재 공간에서 뽑기(VAE) · 잡음을 걷어내기(디퓨전)",
  cards: [
    {
      id: "17.1-vae", sec: "17.1", title: "잠재 공간과 변분 오토인코더 (VAE)",
      mine: { img: "my-notes/vae.jpg", date: "2026-12-01" },
      fig: { h: 236, alt: "인코더가 평균과 로그 분산을 내고, 샘플링한 z를 디코더가 이미지로 복원한다", f: k => [
        k.oval(60, 80, 48, 26, "이미지"), k.arrow(110, 80, 140, 80),
        k.box(144, 55, 100, 50, "인코더", { fill: "mint" }),
        k.arrow(246, 70, 276, 52), k.arrow(246, 90, 276, 108),
        k.box(280, 32, 110, 36, "z_mean", { mono: true, size: 13 }),
        k.box(280, 92, 110, 36, "z_log_var", { mono: true, size: 13 }),
        k.arrow(392, 50, 430, 74), k.arrow(392, 110, 430, 86),
        k.box(434, 56, 96, 48, "z", { fill: "yellow", bold: true, sub: "샘플링" }),
        k.arrow(532, 80, 562, 80), k.box(566, 55, 90, 50, "디코더", { fill: "mint" }),
        k.arrow(658, 80, 676, 80), k.oval(714, 80, 36, 26, "재구성"),
        k.text(280, 160, "z = z_mean + exp(0.5 · z_log_var) · ε", { mono: true, size: 13 }),
        k.red(280, 190, "손실 = 재구성 손실 + KL 규제 손실", { size: 17 }),
        k.red(20, 224, "잠재 공간이 연속적 → 아무 점이나 뽑아도 그럴듯한 이미지", { size: 16 }),
      ] },
      pts: [
        "· 이미지 생성 = 데이터의 통계를 담은 ==잠재 공간==을 배우고, 거기서 점을 뽑아 디코딩",
        "· ==VAE==는 이미지를 점이 아니라 ==분포==(평균, 분산)로 인코딩 → 매우 구조적이고 연속적인 공간",
        "· 그래서 이미지 편집에 좋음: 예) 찡그린 얼굴 → 웃는 얼굴 (==개념 벡터==)",
      ],
      end: "*결국, VAE = 잘 정돈된 잠재 공간 + 거기서 뽑아 그리기",
    },
    {
      id: "17.2-diffusion", sec: "17.2", title: "디퓨전 모델",
      mine: { img: "my-notes/diffusion.jpg", date: "2026-12-01" },
      fig: { h: 232, alt: "깨끗한 이미지에 잡음을 점점 더하고, 모델은 반대로 잡음을 조금씩 걷어내 이미지를 만든다", f: k => {
        const out = [];
        const n = [0, 0.3, 0.6, 1];
        n.forEach((v, i) => {
          const x = 60 + i * 170;
          out.push(k.box(x, 30, 90, 90, "", { fill: "paper" }));
          out.push(k.raw(`<circle class="mark m-orange" cx="${x + 45}" cy="75" r="${30}" style="opacity:${1 - v * 0.9}"/>`));
          for (let d = 0; d < Math.round(v * 40); d++) out.push(k.raw(`<circle class="dot d-ink" cx="${x + 6 + ((d * 37) % 78)}" cy="${36 + ((d * 53) % 78)}" r="1.6"/>`));
          if (i < 3) out.push(k.arrow(x + 96, 60, x + 164, 60, { dash: true, color: "muted" }), k.arrow(x + 164, 92, x + 96, 92, { color: "red" }));
        });
        out.push(k.ctext(105, 138, "이미지", { size: 12, color: "muted" }), k.ctext(615, 138, "순수한 잡음", { size: 12, color: "muted" }));
        out.push(k.text(160, 22, "잡음 추가 (디퓨전) →", { size: 12, color: "muted" }));
        out.push(k.box(230, 158, 300, 40, "U-Net 잡음 제거 오토인코더", { fill: "yellow", bold: true }));
        out.push(k.red(150, 222, "← 잡음 제거를 루프로 반복 = 순수 잡음에서 이미지 생성", { size: 17 }));
        return out;
      } },
      pts: [
        "· ==디퓨전 모델== = 루프 안에서 도는 ==잡음 제거 오토인코더==",
        "· 훈련: 이미지에 잡음을 섞고 → 섞인 잡음을 맞히도록 (U-Net)",
        "· 생성: 순수한 잡음에서 시작 → 조금씩 잡음 제거를 반복",
        "· ==디퓨전 시간==: 루프의 현재 단계, ==디퓨전 스케줄==: 단계마다 잡음 양 (예제: Oxford Flowers)",
      ],
      end: "*결국, 잡음 속에서 그림을 조금씩 '발굴'하기",
    },
    {
      id: "17.3-text-to-image", sec: "17.3", title: "텍스트-투-이미지 모델",
      mine: { img: "my-notes/text-to-image.jpg", date: "2026-12-02" },
      fig: { h: 226, alt: "프롬프트를 텍스트 임베딩으로 바꿔 디퓨전에 넣고, 두 임베딩 사이를 보간하면 이미지가 부드럽게 변한다", f: k => [
        k.box(20, 30, 170, 44, "\"빨간 모자 쓴 고양이\"", { size: 12 }),
        k.arrow(192, 52, 226, 52),
        k.box(230, 30, 130, 44, "텍스트 임베딩", { fill: "mint", size: 13 }),
        k.arrow(362, 52, 396, 52),
        k.box(400, 24, 170, 56, "디퓨전 모델", { fill: "yellow", bold: true, sub: "스테이블 디퓨전 3" }),
        k.arrow(572, 52, 606, 52), k.box(610, 18, 110, 70, "", { fill: "orange" }),
        k.text(20, 128, "임베딩 보간", { bold: true, size: 14 }),
        ...[0, 1, 2, 3, 4].map(i => k.box(130 + i * 100, 108, 70, 50, "", { fill: i < 2 ? "orange" : i > 2 ? "blue" : "mint" })),
        k.arrow(130, 176, 600, 176, { both: true, label: "임베딩 A ↔ 임베딩 B", ly: 16, lc: "ink" }),
        k.red(130, 216, "잠재 공간이 연속적이라 그림이 매끄럽게 바뀜", { size: 17 }),
      ] },
      pts: [
        "· 텍스트 캡션을 조건으로 넣은 디퓨전 → 프롬프트대로 이미지 생성",
        "· ==스테이블 디퓨전 3==: 최신 사전 훈련 텍스트-투-이미지 모델",
        "· 학습된 시각 잠재 공간은 ==보간== 성질: 두 텍스트 임베딩 사이를 이으면 이미지도 부드럽게 변함",
      ],
      end: "*결국, 글로 잠재 공간의 좌표를 찍는 것",
    },
  ],
});
