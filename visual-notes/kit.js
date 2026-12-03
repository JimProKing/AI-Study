/* 케라스 딥러닝 공책 — 그림 도구 (kit)
 * 화면(app.js)과 PDF 가이드(guide/build.py)가 같이 쓴다.
 * 데이터: data/chNN.js 가 BOOK.add({...}) 로 장을 등록한다.
 * 카드 형식(내 필기 문법):
 *   title  : 주황 형광펜 제목
 *   fig    : { h, f: k => [ ...k.프리미티브() ] }  → 연두 형광펜 박스 안 그림
 *   pts    : ["· 줄", "  · 들여쓴 줄"]  ==민트 밑줄==  !!빨간 펜!!  `코드`  **굵게**
 *   end    : 빨간 펜 결론 한 줄
 *   mine   : { img, date }  → 내가 공책에 쓴 필기 사진
 *   widget : "bce"  → BOOK.widgets[이름](el) 로 그리는 인터랙티브 블록 (widgets.js)
 */
(function () {
  const BOOK = (window.BOOK = { chapters: [], labs: {}, add(ch) { this.chapters.push(ch); }, addLab(l) { this.labs[l.ch] = l; } });
  const W = 760;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- SVG 프리미티브 ---------- */
  const textW = (s, size) => {
    let w = 0;
    for (const ch of String(s)) w += /[ㄱ-힝]/.test(ch) ? size * 0.98 : size * 0.58;
    return w;
  };
  function T(x, y, s, o = {}) {
    const size = o.size || 15, lines = String(s).split("\n"), lh = size * 1.28;
    const anchor = o.anchor || "middle";
    const cls = ["t", o.color ? "t-" + o.color : "", o.hand ? "t-hand" : "", o.mono ? "t-mono" : "", o.bold ? "t-bold" : ""].join(" ");
    const y0 = y - ((lines.length - 1) * lh) / 2 + size * 0.36;
    let out = "";
    if (o.u) {
      lines.forEach((l, i) => {
        const w = textW(l, size), ly = y0 + i * lh + 4;
        const x0 = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
        out += `<line class="uline" x1="${x0 - 2}" y1="${ly}" x2="${x0 + w + 2}" y2="${ly}"/>`;
      });
    }
    out += `<text class="${cls}" x="${x}" y="${y0}" font-size="${size}" text-anchor="${anchor}">` +
      lines.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(l)}</tspan>`).join("") + `</text>`;
    return out;
  }
  const sc = o => `sh f-${o.fill || "paper"}${o.dash ? " dash" : ""}${o.color ? " s-" + o.color : ""}${o.thick ? " thick" : ""}`;

  const K = {
    text: (x, y, s, o = {}) => T(x, y, s, Object.assign({ anchor: "start" }, o)),
    ctext: (x, y, s, o = {}) => T(x, y, s, o),
    red: (x, y, s, o = {}) => T(x, y, s, Object.assign({ anchor: "start", color: "red", hand: true, size: 19 }, o)),
    box(x, y, w, h, label, o = {}) {
      let s = `<rect class="${sc(o)}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 4}"/>`;
      if (label != null && label !== "") {
        const cy = o.sub ? y + h / 2 - 8 : y + h / 2;
        s += T(x + w / 2, cy, label, { size: o.size || 15, bold: o.bold, color: o.tc, mono: o.mono, u: o.u });
      }
      if (o.sub) s += T(x + w / 2, y + h / 2 + 13, o.sub, { size: o.ss || 12, color: o.subc || "muted", mono: o.submono });
      return s;
    },
    oval(cx, cy, rx, ry, label, o = {}) {
      let s = `<ellipse class="${sc(o)}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
      if (label != null) s += T(cx, o.sub ? cy - 7 : cy, label, { size: o.size || 15, bold: o.bold, color: o.tc });
      if (o.sub) s += T(cx, cy + 12, o.sub, { size: 12, color: o.subc || "muted" });
      return s;
    },
    circle(cx, cy, r, label, o = {}) {
      let s = `<circle class="${sc(o)}" cx="${cx}" cy="${cy}" r="${r}"/>`;
      if (label != null) s += T(cx, cy, label, { size: o.size || 14, bold: o.bold, color: o.tc });
      return s;
    },
    dot: (x, y, o = {}) => `<circle class="dot d-${o.color || "ink"}" cx="${x}" cy="${y}" r="${o.r || 4}"/>`,
    line: (x1, y1, x2, y2, o = {}) =>
      `<line class="ln s-${o.color || "ink"}${o.dash ? " dash" : ""}${o.thin ? " thin" : ""}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`,
    arrow(x1, y1, x2, y2, o = {}) {
      const c = o.color || "ink";
      let s = `<line class="ln s-${c}${o.dash ? " dash" : ""}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#ah-${c})"${o.both ? ` marker-start="url(#ah-${c})"` : ""}/>`;
      if (o.label) s += T((x1 + x2) / 2 + (o.lx || 0), (y1 + y2) / 2 + (o.ly ?? -11), o.label, { size: o.ls || 12, color: o.lc || "muted", hand: o.hand });
      return s;
    },
    path(d, o = {}) {
      const c = o.color || "ink";
      let s = `<path class="ln s-${c}${o.dash ? " dash" : ""}${o.thick ? " thick" : ""}" d="${d}"${o.arrow === false ? "" : ` marker-end="url(#ah-${c})"`}${o.both ? ` marker-start="url(#ah-${c})"` : ""}${o.fill ? ` style="fill:var(--${o.fill})"` : ""}/>`;
      if (o.label) s += T(o.at[0], o.at[1], o.label, { size: o.ls || 12, color: o.lc || "muted", anchor: o.anchor, hand: o.hand });
      return s;
    },
    /* 형광펜·루프 묶음 박스 */
    frame(x, y, w, h, o = {}) {
      let s = `<rect class="frame fr-${o.color || "mint"}${o.dash ? " dash" : ""}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 8}"/>`;
      if (o.label) s += T(x + 10, y + 14, o.label, { anchor: "start", size: 13, color: o.lc || "teal", bold: true });
      return s;
    },
    hl: (x, y, w, h, c = "yellow") => `<rect class="mark m-${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`,
    /* 벡터 칸 */
    cells(x, y, vals, o = {}) {
      const cw = o.cw || 34, ch = o.ch || cw;
      return vals.map((v, i) => {
        const f = o.hi && o.hi.includes(i) ? o.hic || "yellow" : o.fill || "paper";
        return `<rect class="sh f-${f}" x="${x + i * cw}" y="${y}" width="${cw}" height="${ch}"/>` +
          (v === "" || v == null ? "" : T(x + i * cw + cw / 2, y + ch / 2, v, { size: o.size || 14, mono: o.mono, color: o.tc }));
      }).join("");
    },
    /* 행렬 */
    grid(x, y, r, c, vals, o = {}) {
      const cw = o.cw || 30, ch = o.ch || cw;
      let s = "";
      for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
        const k = i * c + j, v = vals ? vals[k] : null;
        let f = o.fill || "paper", st = "";
        if (o.hi && o.hi.includes(k)) f = o.hic || "yellow";
        if (o.heat) { f = o.heatc || "mint"; st = ` style="fill-opacity:${0.08 + 0.92 * o.heat[k]}"`; }
        s += `<rect class="sh f-${f}${o.thin ? " thin" : ""}" x="${x + j * cw}" y="${y + i * ch}" width="${cw}" height="${ch}"${st}/>`;
        if (v != null && v !== "") s += T(x + j * cw + cw / 2, y + i * ch + ch / 2, v, { size: o.size || 13, mono: o.mono, color: o.tc });
      }
      if (o.box) s += `<rect class="sh f-none thick s-${o.box}" x="${x + o.box_[1] * cw}" y="${y + o.box_[0] * ch}" width="${o.box_[3] * cw}" height="${o.box_[2] * ch}"/>`;
      return s;
    },
    /* 겹친 행렬 = 랭크-3 텐서 */
    cube(x, y, r, c, d, o = {}) {
      const dx = o.dx ?? 13, dy = o.dy ?? -13;
      let s = "";
      for (let k = d - 1; k >= 0; k--) s += K.grid(x + k * dx, y + k * dy, r, c, k === 0 ? o.vals : null, Object.assign({}, o, { fill: k === 0 ? o.fill : o.backfill || o.fill }));
      return s;
    },
    /* 작은 신경망 */
    nn(x, y, w, h, layers, o = {}) {
      const xs = layers.map((_, i) => x + (layers.length === 1 ? w / 2 : (i * w) / (layers.length - 1)));
      const pos = layers.map((n, i) => Array.from({ length: n }, (_, j) => [xs[i], y + (n === 1 ? h / 2 : (j * h) / (n - 1))]));
      const drop = new Set(o.drop || []);
      let s = "";
      for (let i = 0; i < pos.length - 1; i++)
        for (let a = 0; a < pos[i].length; a++) for (let b = 0; b < pos[i + 1].length; b++) {
          const dead = drop.has(`${i}-${a}`) || drop.has(`${i + 1}-${b}`);
          s += `<line class="ln thin s-${dead ? "faint" : "muted"}" x1="${pos[i][a][0]}" y1="${pos[i][a][1]}" x2="${pos[i + 1][b][0]}" y2="${pos[i + 1][b][1]}"/>`;
        }
      const r = o.r || 8;
      pos.forEach((col, i) => col.forEach((p, j) => {
        const dead = drop.has(`${i}-${j}`);
        s += `<circle class="sh f-${dead ? "paper" : (o.fills && o.fills[i]) || "paper"}${dead ? " dash" : ""}" cx="${p[0]}" cy="${p[1]}" r="${r}"/>`;
        if (dead) s += `<path class="ln s-red" d="M${p[0] - r} ${p[1] - r}L${p[0] + r} ${p[1] + r}M${p[0] + r} ${p[1] - r}L${p[0] - r} ${p[1] + r}"/>`;
      }));
      if (o.labels) o.labels.forEach((l, i) => l && (s += T(xs[i], y + h + 22, l, { size: 12, color: "muted" })));
      return s;
    },
    /* 그래프: 곡선 f(t) t∈[0,1] → [0,1] */
    plot(x, y, w, h, o = {}) {
      const X = t => x + t * w, Y = v => y + h - v * h;
      let s = `<path class="ln s-ink" d="M${x} ${y - 6}V${y + h}H${x + w + 6}" marker-end="url(#ah-ink)"/>`;
      s += `<line class="ln s-ink" x1="${x}" y1="${y - 4}" x2="${x}" y2="${y - 6}" marker-end="url(#ah-ink)"/>`;
      if (o.xl) s += T(x + w + 4, y + h + 18, o.xl, { size: 12, color: "muted", anchor: "end" });
      if (o.yl) s += T(x + 6, y - 2, o.yl, { size: 12, color: "muted", anchor: "start" });
      (o.bands || []).forEach(b => {
        s += `<rect class="mark m-${b.c || "yellow"}" x="${X(b.from)}" y="${y}" width="${X(b.to) - X(b.from)}" height="${h}"/>`;
        if (b.label) s += T((X(b.from) + X(b.to)) / 2, y + 12, b.label, { size: 12, color: b.lc || "muted" });
      });
      (o.curves || []).forEach(c => {
        const n = 80, d = Array.from({ length: n + 1 }, (_, i) => { const t = (c.from ?? 0) + ((c.to ?? 1) - (c.from ?? 0)) * (i / n); return `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(c.f(t)).toFixed(1)}`; }).join("");
        s += `<path class="ln s-${c.color || "ink"}${c.dash ? " dash" : ""}${c.thick ? " thick" : ""}" d="${d}"/>`;
        if (c.label) { const t = c.lt ?? (c.to ?? 1); s += T(X(t) + (c.lx || 6), Y(c.f(t)) + (c.ly || 0), c.label, { size: 12, anchor: c.anchor || "start", color: c.lc || c.color || "ink", hand: c.hand }); }
      });
      (o.vlines || []).forEach(v => {
        s += `<line class="ln dash s-${v.color || "red"}" x1="${X(v.t)}" y1="${y}" x2="${X(v.t)}" y2="${y + h}"/>`;
        if (v.label) s += T(X(v.t), y + h + 18, v.label, { size: 12, color: v.color || "red" });
      });
      (o.pts || []).forEach(p => {
        s += `<circle class="sh f-${p[3] || "ink"}" cx="${X(p[0])}" cy="${Y(p[1])}" r="${p[4] || 5}"/>`;
        if (p[2]) s += T(X(p[0]) + 8, Y(p[1]) - 10, p[2], { size: 12, anchor: "start", color: p[5] || "ink" });
      });
      return s;
    },
    bars(x, y, w, h, vals, o = {}) {
      const n = vals.length, g = o.gap ?? 4, bw = (w - g * (n - 1)) / n;
      let s = `<line class="ln s-ink" x1="${x - 2}" y1="${y + h}" x2="${x + w + 2}" y2="${y + h}"/>`;
      vals.forEach((v, i) => {
        const bh = v * h, bx = x + i * (bw + g);
        s += `<rect class="sh f-${o.hi && o.hi.includes(i) ? o.hic || "red" : o.fill || "mint"}" x="${bx}" y="${y + h - bh}" width="${bw}" height="${bh}"/>`;
        if (o.labels) s += T(bx + bw / 2, y + h + 13, o.labels[i], { size: o.ls || 11, color: "muted" });
      });
      return s;
    },
    /* 왼→오 흐름: 항목 = "글자" 또는 {t, sub, fill, shape:'oval', a:'다음 화살표 라벨'} */
    flow(y, items, o = {}) {
      const x0 = o.x0 ?? 20, x1 = o.x1 ?? 740, g = o.gap ?? 40, h = o.h ?? 50, n = items.length;
      const w = (x1 - x0 - (n - 1) * g) / n;
      let s = "";
      items.forEach((it, i) => {
        const t = typeof it === "string" ? { t: it } : it, x = x0 + i * (w + g);
        const op = Object.assign({ size: o.size, ss: o.ss }, t);
        s += (t.shape || o.shape) === "oval" ? K.oval(x + w / 2, y + h / 2, w / 2, h / 2, t.t, op) : K.box(x, y, w, h, t.t, op);
        if (i < n - 1) s += K.arrow(x + w + 3, y + h / 2, x + w + g - 3, y + h / 2, { label: t.a, color: o.ac });
      });
      return s;
    },
    raw: s => s,
  };

  /* ---------- 마크업 ---------- */
  function fmt(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/==([^=]+)==/g, '<span class="u">$1</span>')
      .replace(/!!([^!]+)!!/g, '<span class="pen">$1</span>')
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  }
  function figSVG(fig) {
    const body = [].concat(fig.f(K)).join("");
    return `<svg class="fig" viewBox="0 0 ${fig.w || W} ${fig.h}" role="img" aria-label="${esc(fig.alt || "")}">${body}</svg>`;
  }
  /* ---------- 파이썬 코드 주석 색칠 ---------- */
  function hlPy(src) {
    return src.split("\n").map(line => {
      let q = null, cut = -1;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) { if (ch === "\\") i++; else if (ch === q) q = null; }
        else if (ch === '"' || ch === "'") q = ch;
        else if (ch === "#") { cut = i; break; }
      }
      return cut < 0 ? esc(line) : esc(line.slice(0, cut)) + `<span class="cm">${esc(line.slice(cut))}</span>`;
    }).join("\n");
  }
  BOOK.kit = { K, T, W, esc, fmt, figSVG, hlPy };
})();
