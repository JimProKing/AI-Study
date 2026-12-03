/* 케라스 딥러닝 공책 — 화면
 * 그림은 kit.js 가 그리고, 여기서는 화면(처음 · 장 · 복습 · 내 필기 · 가이드 · 프로젝트)을 만든다.
 * 주소: #home  #ch07  #ch07-lab  #review  #notes  #guide  #shopmate
 * 저장: 브라우저 localStorage 에만 둔다 (copied:카드 = 옮겨 적음, rate:카드 = ok | hm, hide = 가리기 모드).
 */
(function () {
  const BOOK = window.BOOK, { esc, fmt, figSVG, hlPy } = BOOK.kit;
  const REPO = "https://github.com/JimProKing/AI-Study";
  const PDF = REPO + "/blob/main/guide/dist/keras-deep-learning-study-guide.pdf";
  const PARTS = [
    ["기초", "딥러닝이 무엇이고 어떻게 배우는가", [1, 2, 3, 4]],
    ["방법론", "잘 배우게 하는 법, 일하는 순서", [5, 6, 7]],
    ["이미지", "컨브넷으로 보고, 해석하고, 나누고, 찾는다", [8, 9, 10, 11, 12]],
    ["시퀀스와 언어", "순서가 있는 데이터, 트랜스포머, LLM", [13, 14, 15, 16]],
    ["생성 · 실전 · 미래", "이미지 생성, 성능과 속도, 한계", [17, 18, 19, 20]],
  ];
  const $ = s => document.querySelector(s);
  const nn = no => String(no).padStart(2, "0");
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} },
  };
  const allCards = () => BOOK.chapters.flatMap(c => c.cards.map(k => Object.assign({ ch: c.no }, k)));
  const rate = id => store.get("rate:" + id);
  const check = id => (BOOK.checks || {})[id];
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 카드 ---------- */
  function ptsHTML(card) {
    return (card.pts || []).map(line => {
      const lvl = Math.floor(line.match(/^ */)[0].length / 2);
      return `<div class="pt l${lvl}">${fmt(line.trim().replace(/^·\s*/, ""))}</div>`;
    }).join("");
  }
  function rateHTML(id) {
    const r = rate(id);
    return `<span class="rate" role="group" aria-label="이 그림을 설명할 수 있나요"><button type="button" data-rate="ok" data-id="${esc(id)}" aria-pressed="${r === "ok"}">설명할 수 있다</button><button type="button" data-rate="hm" data-id="${esc(id)}" aria-pressed="${r === "hm"}">헷갈린다</button></span>`;
  }
  function photoHTML(card) {
    if (!card.mine) return "";
    const c = check(card.id);
    return `<figure class="photo mine-photo" id="m-${esc(card.id)}">
      <button type="button" class="zoom" data-zoom="${esc(card.id)}" aria-label="${esc(card.title)} 손필기 크게 보기"><img src="${esc(card.mine.img)}" alt="${esc(card.title)} 손필기 사진" loading="lazy"></button>
      <figcaption>내 공책 · ${esc(card.mine.date || "")}</figcaption>
      ${c ? `<div class="check"><b>필기 점검</b>${fmt(c)}</div>` : ""}
    </figure>`;
  }
  function cardHTML(card) {
    const done = store.get("copied:" + card.id) === "1";
    return `<article class="page" id="c-${esc(card.id)}">
      <header class="page-head"><span class="sec" title="책 위치">§${esc(card.sec)}</span><h3 class="title"><span>${esc(card.title)}</span></h3>${card.mine ? `<span class="mine-badge">내 필기 ✓</span>` : ""}</header>
      <div class="hl-box">${figSVG(card.fig)}</div>
      <div class="spread${card.mine ? " has-mine" : ""}">
        <div class="recall"><div class="pts">${ptsHTML(card)}</div>${card.end ? `<p class="end">${fmt(card.end)}</p>` : ""}
          <button type="button" class="reveal" data-reveal>먼저 그림만 보고 떠올린 뒤, 눌러서 확인</button></div>
        ${photoHTML(card)}
      </div>
      ${card.code ? `<div class="lab-cell code-cell"><div class="lab-in"><span class="lab-tag">python</span><pre><code>${hlPy(card.code)}</code></pre></div></div>` : ""}
      ${card.widget ? `<div class="widget" data-widget="${esc(card.widget)}"></div>` : ""}
      <footer class="page-foot"><label class="copy"><input type="checkbox" id="cp-${esc(card.id)}" data-id="${esc(card.id)}"${done ? " checked" : ""}> 공책에 옮겨 적음</label>${rateHTML(card.id)}</footer>
    </article>`;
  }

  /* ---------- 옆 목록 ---------- */
  function nav(active) {
    const top = [["home", "★", "처음"], ["review", "↻", "복습"], ["notes", "✎", "내 필기"], ["guide", "¶", "완독 가이드"], ["shopmate", "◆", "프로젝트"]];
    $("#nav").innerHTML = `<div class="nav-top">${top.map(([h, i, t]) => `<a href="#${h}" class="${active === h ? "on" : ""}"><span class="n">${i}</span><span class="nt">${t}</span></a>`).join("")}</div>
      <label class="search"><span class="vh">그림 찾기</span><input id="q" type="search" placeholder="그림 찾기 (예: 드롭아웃)" autocomplete="off"></label>
      <div class="nav-ch">${BOOK.chapters.map(c => {
        const mine = c.cards.filter(k => k.mine).length;
        return `<a href="#ch${nn(c.no)}" class="${active === c.no ? "on" : ""}"><span class="n">${c.no}</span><span class="nt">${esc(c.short || c.title)}</span><span class="cnt" title="내 필기 ${mine} / 그림 ${c.cards.length}"><i style="--p:${mine / c.cards.length}"></i></span></a>`;
      }).join("")}</div>`;
  }

  /* ---------- 처음 ---------- */
  function homeView() {
    nav("home");
    const cards = allCards(), mine = cards.filter(k => k.mine), g = BOOK.guide || {};
    const ok = cards.filter(k => rate(k.id) === "ok").length, hm = cards.filter(k => rate(k.id) === "hm");
    const day = Math.floor(Date.now() / 864e5), pool = hm.length ? hm : cards.filter(k => !rate(k.id));
    const today = pool.length ? [0, 1, 2].map(i => pool[(day * 7 + i * 13) % pool.length]).filter((k, i, a) => a.indexOf(k) === i) : [];
    const byNo = Object.fromEntries(BOOK.chapters.map(c => [c.no, c]));
    $("#main").innerHTML = `<section class="hero">
        <p class="eyebrow">『케라스 창시자에게 배우는 딥러닝』 개정 3판 · 공부 일지</p>
        <h1><span>케라스 딥러닝 공책</span></h1>
        <p class="lede">책 20개 장을 <span class="u">그림 ${cards.length}장</span>으로 줄이고, 공책에 <span class="u">손으로 ${mine.length}장</span>을 옮겨 그렸다. 그림만으로는 이유가 남지 않아서, 그 사이를 문장과 코드로 메운 <span class="u">완독 가이드 ${g.pages || ""}쪽</span>을 쓰고 배운 것으로 프로젝트를 하나 만들었다.</p>
        <div class="stats">
          <div><b>${cards.length}</b><span>정리 그림</span></div><div><b>${mine.length}</b><span>손필기</span></div>
          <div><b>${g.pages || "–"}</b><span>가이드 쪽수</span></div><div><b>${g.codes || "–"}</b><span>예제 코드</span></div><div><b>${ok}</b><span>설명할 수 있는 그림</span></div>
        </div>
      </section>

      <section class="doors">
        <a class="door" href="#guide"><span class="dk">읽기</span><b>완독 가이드</b><span>그림과 그림 사이의 "왜"를 문장으로 이었다. 코드 ${g.codes || ""}개, 스스로 점검 ${g.quiz || ""}문항.</span></a>
        <a class="door" href="#review"><span class="dk">떠올리기</span><b>복습</b><span>그림만 보고 결론을 말해 본 뒤 확인한다. 헷갈린 그림부터 다시 나온다.</span></a>
        <a class="door" href="#notes"><span class="dk">쓰기</span><b>내 필기 ${mine.length}장</b><span>공책 사진과, 책과 대조해 찾은 틀린 곳 ${Object.keys(BOOK.checks || {}).length}군데.</span></a>
        <a class="door" href="#shopmate"><span class="dk">만들기</span><b>ShopMate</b><span>쇼핑몰 로컬 AI 상담원. 설계 결정 9개와 실패한 실험까지 기록했다.</span></a>
      </section>

      ${today.length ? `<section class="block"><h2 class="bh"><span>오늘 다시 볼 그림</span></h2>
        <p class="bp">${hm.length ? "헷갈린다고 표시한 그림" : "아직 표시하지 않은 그림"} 중에서 골랐다. 제목만 보고 그림을 떠올려 본다.</p>
        <div class="today">${today.map(k => `<a href="#ch${nn(k.ch)}" data-goto="c-${esc(k.id)}"><span class="cn">${k.ch}장 · §${esc(k.sec)}</span><b>${esc(k.title)}</b></a>`).join("")}</div></section>` : ""}

      <section class="block"><h2 class="bh"><span>20개 장</span></h2>
        <p class="bp">막대는 그 장의 그림 중 손으로 옮겨 그린 비율이다.</p>
        ${PARTS.map(([name, desc, nos]) => `<div class="part"><div class="part-h"><b>${name}</b><span>${desc}</span></div>
          <div class="chgrid">${nos.map(no => {
            const c = byNo[no], m = c.cards.filter(k => k.mine).length;
            return `<a href="#ch${nn(no)}" class="chcard"><span class="cn">${no}장${BOOK.labs[no] ? ' <i class="tag">실습</i>' : ""}</span><b>${esc(c.title)}</b><span class="co">${fmt(c.one)}</span>
              <span class="bar" title="내 필기 ${m} / 그림 ${c.cards.length}"><i style="width:${m / c.cards.length * 100}%"></i></span><span class="cm">그림 ${c.cards.length} · 내 필기 ${m}</span></a>`;
          }).join("")}</div></div>`).join("")}
      </section>

      <section class="block"><h2 class="bh"><span>공부 방법</span></h2>
        <ol class="loop">
          <li><b>그림을 본다</b><span>장을 열고 그림 한 장을 고른다. 책의 한 절이 그림 한 장이다.</span></li>
          <li><b>공책에 옮겨 그린다</b><span>그림 먼저, 불릿은 내 말로 줄여 쓴다. 사진을 찍어 올린다.</span></li>
          <li><b>책과 대조한다</b><span>틀린 곳과 빠진 곳을 찾아 "필기 점검"으로 남긴다.</span></li>
          <li><b>가리고 설명한다</b><span>가이드를 읽은 뒤, 그림만 보고 이유까지 말해 본다.</span></li>
        </ol>
      </section>`;
  }

  /* ---------- 장 ---------- */
  function chapterView(no) {
    const i = BOOK.chapters.findIndex(c => c.no === no), c = BOOK.chapters[i];
    if (!c) return homeView();
    nav(no);
    const prev = BOOK.chapters[i - 1], next = BOOK.chapters[i + 1], mine = c.cards.filter(k => k.mine).length;
    const hide = store.get("hide") === "1";
    $("#main").innerHTML = `<section class="ch-head">
        <div class="ch-no">${c.no}장</div>
        <h2>${esc(c.title)}</h2>
        <p class="ch-one">${fmt(c.one)}</p>
        <div class="ch-meta">그림 ${c.cards.length}장 · 내 필기 ${mine}장 · <span id="copied-count"></span></div>
        <div class="ch-tools">
          <button type="button" class="toggle" id="hide-toggle" aria-pressed="${hide}">가리고 떠올리기</button>
          ${BOOK.labs[c.no] ? `<a class="tool" href="#ch${nn(c.no)}-lab">실습 노트북 →</a>` : ""}
          <a class="tool" href="${REPO}/blob/main/guide/src/ch${nn(c.no)}.md">가이드 ${c.no}장 읽기 ↗</a>
        </div>
        <div class="toc">${c.cards.map(k => `<a href="#ch${nn(c.no)}" data-jump="c-${esc(k.id)}">${esc(k.sec)} ${esc(k.title)}${k.mine ? " ✓" : ""}</a>`).join("")}</div>
      </section>
      ${c.terms ? `<section class="terms" aria-label="${esc(c.terms.title)}"><h3 class="terms-title"><span>${esc(c.terms.title)}</span></h3><dl>${c.terms.items.map(([t, d]) => `<div class="term${/^\s/.test(t) ? " sub" : ""}"><dt>${esc(t.trim().replace(/^·\s*/, ""))}</dt><dd>${fmt(d)}</dd></div>`).join("")}</dl></section>` : ""}
      <div class="pages${hide ? " hiding" : ""}" id="pages">${c.cards.map(cardHTML).join("")}</div>
      <nav class="pager">${prev ? `<a href="#ch${nn(prev.no)}">← ${prev.no}장 ${esc(prev.short || prev.title)}</a>` : "<span></span>"}${next ? `<a href="#ch${nn(next.no)}">${next.no}장 ${esc(next.short || next.title)} →</a>` : "<span></span>"}</nav>`;
    updateCopied(c);
  }
  function updateCopied(c) {
    const el = $("#copied-count");
    if (el) el.textContent = `옮겨 적음 ${c.cards.filter(k => store.get("copied:" + k.id) === "1").length}/${c.cards.length} · 설명할 수 있다 ${c.cards.filter(k => rate(k.id) === "ok").length}/${c.cards.length}`;
  }

  /* ---------- 실습 (노트북 실행 기록) ---------- */
  function labView(no) {
    const c = BOOK.chapters.find(x => x.no === no), lab = BOOK.labs[no];
    if (!c || !lab) return chapterView(no);
    nav(no);
    let n = 0;
    const body = lab.cells.map(k => {
      if (k.t === "md") return `<div class="lab-md">${k.html}</div>`;
      n++;
      const out = k.out || k.imgs.length ? `<div class="lab-out"><span class="lab-tag">결과</span>${k.out ? `<pre>${esc(k.out)}</pre>` : ""}${k.imgs.map(u => `<img src="${esc(u)}" alt="셀 ${n} 실행 결과 그래프" loading="lazy">`).join("")}</div>` : "";
      return `<div class="lab-cell"><div class="lab-in"><span class="lab-tag">[${n}]</span><pre><code>${hlPy(k.src)}</code></pre></div>${out}</div>`;
    }).join("");
    $("#main").innerHTML = `<section class="ch-head"><a class="lab-back" href="#ch${nn(no)}">← ${c.no}장 그림으로</a>
        <div class="ch-no">${c.no}장 · 실습</div><h2>${esc(lab.title)}</h2>
        <div class="ch-meta">실행 기록: ${esc(lab.run)} · 원본 <code>${esc(lab.file)}</code></div></section>
      <article class="lab">${body}</article>
      <nav class="pager"><a href="#ch${nn(no)}">← ${c.no}장 그림으로</a><span></span></nav>`;
  }

  /* ---------- 복습 ---------- */
  const rv = { scope: "all", i: 0, shown: false, deck: [] };
  function buildDeck() {
    const rank = k => ({ hm: 0, ok: 2 }[rate(k.id)] ?? 1);
    let d = allCards();
    if (rv.scope === "hm") d = d.filter(k => rate(k.id) === "hm");
    else if (rv.scope === "mine") d = d.filter(k => k.mine);
    else if (rv.scope !== "all") d = d.filter(k => k.ch === +rv.scope);
    rv.deck = d.map((k, i) => [rank(k), i, k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    rv.i = 0; rv.shown = false;
  }
  function reviewView(keep) {
    nav("review");
    if (!keep) buildDeck();
    const cards = allCards(), ok = cards.filter(k => rate(k.id) === "ok").length, hm = cards.filter(k => rate(k.id) === "hm").length;
    const k = rv.deck[rv.i];
    const opts = [["all", "전체 " + cards.length + "장"], ["hm", "헷갈린 것만 " + hm + "장"], ["mine", "손필기 있는 것만"]].concat(BOOK.chapters.map(c => [String(c.no), c.no + "장 " + (c.short || c.title)]));
    $("#main").innerHTML = `<section class="ch-head"><div class="ch-no">복습</div><h2>그림만 보고 설명하기</h2>
        <p class="ch-one">결론과 이유를 소리 내어 말한 뒤 확인한다</p>
        <div class="rv-bar"><label for="rv-scope" class="vh">범위</label><select id="rv-scope">${opts.map(([v, t]) => `<option value="${v}"${v === rv.scope ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>
          <span class="meter" title="설명할 수 있다 ${ok} · 헷갈린다 ${hm} · 미표시 ${cards.length - ok - hm}"><i class="m-ok" style="width:${ok / cards.length * 100}%"></i><i class="m-hm" style="width:${hm / cards.length * 100}%"></i></span>
          <span class="ch-meta">설명할 수 있다 ${ok} · 헷갈린다 ${hm} · 남은 것 ${cards.length - ok - hm}</span></div></section>
      ${!k ? `<div class="page"><p class="end">이 범위에는 그림이 없어요. 범위를 바꿔 보세요.</p></div>` : `<article class="page rv${rv.shown ? " shown" : ""}">
        <header class="page-head"><span class="sec">${k.ch}장 · §${esc(k.sec)}</span><h3 class="title"><span>${esc(k.title)}</span></h3><span class="rv-pos">${rv.i + 1} / ${rv.deck.length}</span></header>
        <div class="hl-box">${figSVG(k.fig)}</div>
        ${rv.shown ? `<div class="pts">${ptsHTML(k)}</div>${k.end ? `<p class="end">${fmt(k.end)}</p>` : ""}${check(k.id) ? `<div class="check"><b>필기 점검</b>${fmt(check(k.id))}</div>` : ""}
          <div class="rv-act"><button type="button" class="big ok" data-rv="ok">설명할 수 있다 <kbd>1</kbd></button><button type="button" class="big hm" data-rv="hm">헷갈린다 <kbd>2</kbd></button><a class="tool" href="#ch${nn(k.ch)}" data-goto="c-${esc(k.id)}">${k.ch}장에서 보기</a></div>`
          : `<p class="rv-q">이 그림이 말하려는 것은 무엇인가요? 왜 그런가요?</p><div class="rv-act"><button type="button" class="big" data-rv="show">확인하기 <kbd>Space</kbd></button><button type="button" class="tool" data-rv="skip">건너뛰기</button></div>`}
      </article>`}`;
  }
  function reviewAct(a) {
    const k = rv.deck[rv.i];
    if (!k) return;
    if (a === "show") rv.shown = true;
    else { if (a !== "skip") store.set("rate:" + k.id, a); rv.i = (rv.i + 1) % rv.deck.length; rv.shown = false; }
    reviewView(true);
    window.scrollTo(0, 0);
  }

  /* ---------- 내 필기 ---------- */
  function notesView() {
    nav("notes");
    const withMine = BOOK.chapters.map(c => [c, c.cards.filter(k => k.mine)]).filter(x => x[1].length);
    const total = withMine.reduce((a, x) => a + x[1].length, 0), nCheck = Object.keys(BOOK.checks || {}).length;
    $("#main").innerHTML = `<section class="ch-head"><div class="ch-no">내 필기</div><h2>공책 사진 ${total}장</h2>
        <p class="ch-one">그림을 보고 옮겨 그린 것. 틀린 곳은 지우지 않고 점검으로 남겼다</p>
        <div class="ch-meta">1~17장 · 필기 점검 ${nCheck}건 · <span class="dot-check"></span> 표시는 책과 대조한 점검 기록이 있는 필기</div></section>
      ${withMine.map(([c, ks]) => `<section class="block nb"><h2 class="bh"><span>${c.no}장 ${esc(c.short || c.title)}</span></h2>
        <div class="gallery">${ks.map(k => `<button type="button" class="thumb" data-zoom="${esc(k.id)}"><img src="${esc(k.mine.img)}" alt="${esc(k.title)} 손필기" loading="lazy"><span class="tc">${check(k.id) ? '<span class="dot-check"></span>' : ""}${esc(k.title)}</span><span class="td">${esc(k.mine.date || "")}</span></button>`).join("")}</div></section>`).join("")}`;
  }
  function openZoom(id) {
    const k = allCards().find(x => x.id === id);
    if (!k || !k.mine) return;
    const d = $("#zoom");
    d.innerHTML = `<form method="dialog"><button class="close" aria-label="닫기">닫기 ✕</button></form>
      <div class="zoom-body"><img src="${esc(k.mine.img)}" alt="${esc(k.title)} 손필기 사진">
        <div class="zoom-side"><span class="sec">${k.ch}장 · §${esc(k.sec)}</span><h3 class="title"><span>${esc(k.title)}</span></h3><p class="ch-meta">${esc(k.mine.date || "")}</p>
          ${check(k.id) ? `<div class="check"><b>필기 점검</b>${fmt(check(k.id))}</div>` : `<p class="ch-meta">이 필기에는 아직 점검 기록이 없습니다.</p>`}
          <div class="pts">${ptsHTML(k)}</div>${k.end ? `<p class="end">${fmt(k.end)}</p>` : ""}
          <a class="tool" href="#ch${nn(k.ch)}" data-goto="c-${esc(k.id)}" data-close>정리 그림과 나란히 보기 →</a></div></div>`;
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }

  /* ---------- 완독 가이드 ---------- */
  function guideView() {
    nav("guide");
    const g = BOOK.guide || { chapters: [] };
    $("#main").innerHTML = `<section class="ch-head"><div class="ch-no">완독 가이드</div><h2>따라 읽으면 이어지는 ${g.pages || ""}쪽</h2>
        <p class="ch-one">그림은 결론이다. 결론만 모아서는 이해가 되지 않았다</p>
        <p class="lede">17장까지 필기를 마치고 보니 그림은 떠오르는데 "왜 그렇게 하는가"에는 답하지 못했다. 그래서 그림과 그림 사이를 문장으로 다시 썼다. 개념이 왜 필요한지, 앞 장과 어떻게 이어지는지, 코드는 어떻게 읽는지. 책의 예제 코드 ${g.codes || ""}개와 내 필기, 필기 점검, 장마다 스스로 점검 질문을 한 줄기로 엮었다.</p>
        <div class="ch-tools"><a class="tool primary" href="${PDF}">PDF 열기 (GitHub) ↗</a><a class="tool" href="${REPO}/tree/main/guide/src">원고(마크다운) 보기 ↗</a><a class="tool" href="${REPO}/blob/main/guide/build.py">빌드 스크립트 ↗</a></div>
      </section>
      <section class="block"><h2 class="bh"><span>한 장의 구성</span></h2>
        <ol class="loop"><li><b>한 줄 요약과 목표</b><span>이 장을 읽고 나면 할 수 있어야 하는 것 세 가지.</span></li><li><b>본문 + 정리 그림</b><span>문장으로 이유를 설명하고, 같은 내용을 그림 한 장으로 다시 본다.</span></li><li><b>코드</b><span>책의 번호 그대로. 읽는 법을 앞뒤 문장에 적었다.</span></li><li><b>내 필기와 점검</b><span>공책 사진과, 책과 대조해 찾은 틀린 곳.</span></li></ol></section>
      <section class="block"><h2 class="bh"><span>차례</span></h2>
        <div class="gtoc">${g.chapters.filter(c => c.no > 0).map(c => `<a href="${REPO}/blob/main/guide/src/${c.file}"><b>${esc(c.title)}</b><span>${c.secs.map(esc).join(" · ")}</span><span class="cm">코드 ${c.codes} · 점검 ${c.quiz}문항</span></a>`).join("")}</div></section>`;
  }

  /* ---------- 프로젝트: ShopMate ---------- */
  const pct = v => (v * 100).toFixed(1) + "%";
  function barRows(rows, max = 1) {
    return `<div class="bars">${rows.map(([label, v, hi, note]) => `<div class="brow${hi ? " hi" : ""}"><span class="bl">${esc(label)}</span><span class="bt"><i style="width:${v / max * 100}%"></i></span><span class="bv">${pct(v)}${note ? ` <em>${esc(note)}</em>` : ""}</span></div>`).join("")}</div>`;
  }
  function turnHTML(t, upto) {
    const max = Math.max(...t.steps.map(s => s.ms), 1);
    const steps = t.steps.map(s => {
      const { name, ms, ...rest } = s;
      const kv = Object.entries(rest).map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`).join("  ");
      return `<div class="step"><span class="snm">${esc(name)}</span><span class="sms">${ms} ms</span><span class="sbar"><i style="width:${Math.max(4, Math.log10(1 + ms) / Math.log10(1 + max) * 100)}%"></i></span>${kv ? `<span class="skv">${esc(kv)}</span>` : ""}</div>`;
    }).join("");
    const text = upto == null ? t.answer : t.answer.split(/(?<=\s)/).slice(0, upto).join("");
    return `<div class="turn"><div class="bub me">${esc(t.q)}</div>
      <div class="bub bot">${esc(text).replace(/\[(\d+)\]/g, "<sup>$1</sup>")}</div>
      ${upto == null ? `${t.sources.length ? `<div class="srcs">${t.sources.map(s => `<span class="src${s.cited ? " cited" : ""}"><i>${s.n}</i>${esc(s.title)}</span>`).join("")}</div>` : ""}
      <details class="trace"><summary>처리 과정 · 의도 ${esc(t.intent)} (${Math.round(t.confidence * 100)}%) · ${t.total_ms} ms</summary><div class="steps">${steps}</div></details>` : ""}</div>`;
  }
  const sm = { shown: 3, timer: null };
  function shopmateView() {
    nav("shopmate");
    const d = BOOK.shopmate;
    if (!d) { $("#main").innerHTML = `<p class="end">프로젝트 데이터를 불러오지 못했습니다.</p>`; return; }
    const v0 = d.eval.results_v0, v1 = d.eval.results, ho = d.eval.results_holdout;
    const decisions = [
      ["D1", "지식은 모델 밖에 둔다", "미세 튜닝 대신 RAG. 정책이 바뀌면 문서만 고친다.", "채택"],
      ["D2", "조항 하나가 청크 하나", "고정 길이로 자르면 14일과 30일이 한 청크에 섞인다.", "채택"],
      ["D3", "형태소 분석기 없이 문자 n-그램", `조사 문제를 글자 조각으로 우회. Hit@1 ${pct(v1.retrieval["bm25-word"]["hit@1"])} → ${pct(v1.retrieval["bm25-char"]["hit@1"])}.`, "효과 있음"],
      ["D4", "검색기 둘을 합치기", "둘 다 글자 겹침만 봐서 같은 곳에서 틀린다. 합쳐도 그대로였다.", "효과 없음"],
      ["D5", "라우터는 문지기가 아니다", "라우터가 틀린 10%가 그대로 오답이 됐다. 권한을 줄이고 검색 점수가 결정하게 했다.", "고쳐 씀"],
      ["D6", "숫자 조건은 검색이 아니라 조회", "\"5만원 이하\" 5문항에서 검색은 0개, DB 필터는 5개를 맞혔다.", "효과 있음"],
      ["D7", "내려올 계단 먼저", "LLM 없이 도는 추출형을 먼저 만들고 LLM을 얹었다. 숫자 검증에 걸리면 내려온다.", "채택"],
      ["D8", "모른다고 말하기", "근거 점수 0.10 미만이면 거절. \"우리가 안 파는 물건\"은 글자 겹침으로 구분하지 못한다.", "한계 있음"],
      ["D9", "동의어 사전", `개발 세트 +8.8%p. 새로 쓴 질문에서는 ${pct(ho.retrieval["hybrid"]["hit@1"])} 그대로였다.`, "효과 없음"],
    ];
    const tagc = { "채택": "t-ok", "효과 있음": "t-ok", "고쳐 씀": "t-mid", "한계 있음": "t-mid", "효과 없음": "t-no" };
    $("#main").innerHTML = `<section class="ch-head"><div class="ch-no">프로젝트</div><h2>ShopMate · 쇼핑몰 로컬 AI 상담원</h2>
        <p class="ch-one">사실은 데이터가 말하고, LLM은 말투만 맡는다</p>
        <p class="lede">가상의 쇼핑몰 MORU(상품 30개, 정책 17조항, 주문 4건)에서 고객 질문에 답한다. 외부 API 없이 내 PC에서만 돌고, 답마다 근거를 붙이고, 가격과 기간 같은 숫자는 근거와 대조해 지어내지 못하게 막았다. 책 4 · 5 · 6 · 14 · 16 · 18장에서 배운 것을 썼다.</p>
        <div class="ch-tools"><a class="tool primary" href="${REPO}/tree/main/projects/shopmate">코드 보기 (GitHub) ↗</a><a class="tool" href="${REPO}/blob/main/projects/shopmate/docs/DESIGN.md">설계 기록 전문 ↗</a></div>
        <div class="stats"><div><b>${pct(ho.fact_rate)}</b><span>필요한 사실을 답에 담은 비율 (새 질문 ${ho.n}개)</span></div><div><b>${pct(ho.guard_pass)}</b><span>답 속 숫자가 근거에 있는 비율</span></div><div><b>${ho.p50_ms} ms</b><span>응답 시간 중앙값 (LLM 없이)</span></div></div>
      </section>

      <section class="block"><h2 class="bh"><span>질문 하나가 답이 되기까지</span></h2>
        <ol class="pipe"><li><b>① 의도 라우터</b><span>케라스 MLP. 5개 의도 중 하나. 1 ms</span></li><li><b>② 조회 또는 검색</b><span>주문·가격 조건은 DB, 나머지는 문자 n-그램 검색</span></li><li><b>③ 생성</b><span>로컬 LLM, 없으면 추출형</span></li><li><b>④ 숫자 검증</b><span>근거에 없는 숫자가 있으면 답을 버린다</span></li></ol>
      </section>

      <section class="block"><h2 class="bh"><span>실행 기록 재생</span></h2>
        <p class="bp">브라우저에서는 파이썬을 돌릴 수 없어서, 실제 파이프라인을 실행한 결과(답 · 근거 · 단계별 시간)를 그대로 저장해 보여 준다. LLM 없이 추출형으로 돈 기록이다.</p>
        <div class="chat" id="sm-chat">${d.turns.slice(0, sm.shown).map(t => turnHTML(t)).join("")}</div>
        <div class="ch-tools" id="sm-ctl">${sm.shown < d.turns.length ? `<button type="button" class="tool primary" id="sm-next">다음 질문 재생 (${sm.shown}/${d.turns.length})</button>` : `<span class="ch-meta">기록 ${d.turns.length}개를 모두 봤습니다. 마지막 질문은 일부러 남겨 둔 실패 사례입니다.</span>`}</div>
      </section>

      <section class="block"><h2 class="bh"><span>재 본 것</span></h2>
        <p class="bp">질문은 손으로 썼다. 개발용 ${v1.n}개로 고치고, 시스템을 고정한 뒤 새로 쓴 ${ho.n}개로 확인했다.</p>
        <div class="mgrid">
          <div class="mcard"><h3>고치기 전과 후</h3><p>필요한 사실을 답에 담은 비율</p>${barRows([["v0 · 개발 세트", v0.fact_rate], ["v1 · 개발 세트", v1.fact_rate, 1], ["v1 · 새 질문", ho.fact_rate, 1]])}</div>
          <div class="mcard"><h3>검색기 비교</h3><p>정답 근거가 1위에 온 비율 (개발 세트)</p>${barRows([["단어 BM25 (기준점)", v1.retrieval["bm25-word"]["hit@1"]], ["문자 n-그램 BM25", v1.retrieval["bm25-char"]["hit@1"], 1], ["두 검색기 결합", v1.retrieval["hybrid"]["hit@1"], 0, "변화 없음"], ["+ 동의어 사전", v1.retrieval["hybrid+syn"]["hit@1"], 0, "새 질문에선 효과 0"]])}</div>
          <div class="mcard"><h3>의도 분류</h3><p>새 질문 ${ho.n}개 기준</p>${barRows(Object.entries(ho.router).map(([k, v]) => [k.replace(/ \(.*/, ""), v, /케라스/.test(k)]))}<p class="mnote">로지스틱 회귀와 같은 수준이다. 병목은 모델이 아니라 합성 훈련 데이터였다.</p></div>
        </div>
      </section>

      <section class="block"><h2 class="bh"><span>결정 9개</span></h2>
        <p class="bp">안 된 것도 지우지 않았다.</p>
        <ol class="decs">${decisions.map(([id, t, s, tag]) => `<li><span class="did">${id}</span><div><b>${esc(t)}</b><span>${esc(s)}</span></div><span class="dtag ${tagc[tag]}">${tag}</span></li>`).join("")}</ol>
      </section>

      ${d.llm_smoke ? `<section class="block"><h2 class="bh"><span>로컬 LLM을 붙여 보니</span></h2>
        <p class="bp">내 PC(CPU)에 있던 deepseek-r1:8b 로 같은 근거를 주고 답하게 했다. 답 하나에 ${Math.min(...d.llm_smoke.map(r => r.sec))}~${Math.max(...d.llm_smoke.map(r => r.sec))}초. 그래서 기본값은 추출형이고 LLM은 선택 사항으로 두었다.</p>
        <div class="tw"><table class="smk"><thead><tr><th>질문</th><th>걸린 시간</th><th>결과</th></tr></thead><tbody>${d.llm_smoke.map(r => `<tr><td>${esc(r.q)}</td><td class="num">${r.sec}초</td><td>${r.mode === "llm" ? (/확인되지 않습니다/.test(r.answer) ? '<span class="dtag t-no">근거가 있는데 모른다고 함</span>' : '<span class="dtag t-ok">정답 · 숫자 검증 통과</span>') : '<span class="dtag t-mid">빈 응답 → 추출형으로 교체</span>'}</td></tr>`).join("")}</tbody></table></div></section>` : ""}`;
  }
  function playNext() {
    const d = BOOK.shopmate, t = d.turns[sm.shown];
    if (!t || sm.timer) return;
    const chat = $("#sm-chat"), holder = document.createElement("div");
    chat.appendChild(holder);
    const words = t.answer.split(/(?<=\s)/).length;
    let n = reduced() ? words : 0;
    const finish = () => { clearInterval(sm.timer); sm.timer = null; holder.outerHTML = turnHTML(t); sm.shown++; const c = $("#sm-ctl"); if (c) c.innerHTML = sm.shown < d.turns.length ? `<button type="button" class="tool primary" id="sm-next">다음 질문 재생 (${sm.shown}/${d.turns.length})</button>` : `<span class="ch-meta">기록 ${d.turns.length}개를 모두 봤습니다. 마지막 질문은 일부러 남겨 둔 실패 사례입니다.</span>`; };
    if (n >= words) return finish();
    sm.timer = setInterval(() => { n++; holder.innerHTML = turnHTML(t, n); if (n >= words) finish(); }, 45);
  }

  /* ---------- 찾기 ---------- */
  function searchView(q) {
    const s = q.trim().toLowerCase();
    if (!s) return route();
    const hits = allCards().filter(k => (k.title + " " + (k.pts || []).join(" ") + " " + (k.end || "")).toLowerCase().includes(s));
    const terms = BOOK.chapters.flatMap(c => (c.terms ? c.terms.items : []).filter(([t, d]) => (t + d).toLowerCase().includes(s)).map(([t, d]) => [c.no, t.trim().replace(/^·\s*/, ""), d]));
    $("#main").innerHTML = `<section class="ch-head"><div class="ch-no">찾기</div><h2>"${esc(q)}"</h2><div class="ch-meta">그림 ${hits.length}장 · 용어 ${terms.length}개</div></section>
      <div class="today wide">${hits.map(k => `<a href="#ch${nn(k.ch)}" data-goto="c-${esc(k.id)}"><span class="cn">${k.ch}장 · §${esc(k.sec)}${k.mine ? " · 내 필기 ✓" : ""}</span><b>${esc(k.title)}</b><span class="co">${fmt(k.end || "")}</span></a>`).join("") || `<p class="bp">찾는 말이 들어간 그림이 없어요. 다른 낱말로 찾아보세요.</p>`}</div>
      ${terms.length ? `<section class="terms" style="margin-top:28px"><h3 class="terms-title"><span>용어</span></h3><dl>${terms.map(([no, t, dd]) => `<div class="term"><dt>${esc(t)} <small>${no}장</small></dt><dd>${fmt(dd)}</dd></div>`).join("")}</dl></section>` : ""}`;
  }

  /* ---------- 길 찾기 ---------- */
  let pendingGoto = null;
  function route() {
    const h = location.hash.replace("#", ""), m = h.match(/^ch(\d\d)(-lab)?$/);
    if (m) (m[2] ? labView : chapterView)(+m[1]);
    else ({ review: reviewView, notes: notesView, guide: guideView, shopmate: shopmateView }[h] || homeView)();
    document.querySelectorAll("#main .widget[data-widget]").forEach(el => {
      const w = (BOOK.widgets || {})[el.dataset.widget];
      if (w) try { w(el); } catch (e) { console.error(e); }
    });
    const t = pendingGoto && document.getElementById(pendingGoto);
    pendingGoto = null;
    if (t) t.scrollIntoView({ block: "start" }); else window.scrollTo(0, 0);
  }

  document.addEventListener("change", e => {
    const t = e.target;
    if (t.matches('.copy input[type="checkbox"]')) {
      store.set("copied:" + t.dataset.id, t.checked ? "1" : null);
      const m = location.hash.match(/^#ch(\d\d)$/);
      if (m) updateCopied(BOOK.chapters.find(c => c.no === +m[1]));
    } else if (t.id === "rv-scope") { rv.scope = t.value; reviewView(); }
  });
  document.addEventListener("input", e => { if (e.target.id === "q") { const v = e.target.value; searchView(v); if (!v.trim()) { const q = $("#q"); if (q) q.focus(); } } });
  document.addEventListener("click", e => {
    const c = s => e.target.closest(s);
    let a;
    if ((a = c("[data-jump]"))) { e.preventDefault(); const el = document.getElementById(a.dataset.jump); if (el) el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" }); }
    else if ((a = c("[data-goto]"))) {
      if (a.hasAttribute("data-close")) $("#zoom").close();
      if (a.getAttribute("href") === location.hash) { e.preventDefault(); const el = document.getElementById(a.dataset.goto); if (el) el.scrollIntoView({ block: "start" }); }
      else pendingGoto = a.dataset.goto;
    }
    else if ((a = c("[data-zoom]"))) openZoom(a.dataset.zoom);
    else if ((a = c("[data-reveal]"))) a.closest(".recall").classList.add("open");
    else if ((a = c("[data-rate]"))) {
      const cur = rate(a.dataset.id), v = cur === a.dataset.rate ? null : a.dataset.rate;
      store.set("rate:" + a.dataset.id, v);
      a.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rate === v)));
      const m = location.hash.match(/^#ch(\d\d)$/);
      if (m) updateCopied(BOOK.chapters.find(x => x.no === +m[1]));
    }
    else if ((a = c("[data-rv]"))) reviewAct(a.dataset.rv);
    else if (c("#hide-toggle")) {
      const on = store.get("hide") !== "1";
      store.set("hide", on ? "1" : null);
      $("#hide-toggle").setAttribute("aria-pressed", String(on));
      $("#pages").classList.toggle("hiding", on);
      document.querySelectorAll(".recall.open").forEach(r => r.classList.remove("open"));
    }
    else if (c("#sm-next")) playNext();
    else if (e.target.id === "zoom") e.target.close();
  });
  document.addEventListener("keydown", e => {
    if (location.hash !== "#review" || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === " " && !rv.shown) { e.preventDefault(); reviewAct("show"); }
    else if (rv.shown && e.key === "1") reviewAct("ok");
    else if (rv.shown && e.key === "2") reviewAct("hm");
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("DOMContentLoaded", () => { BOOK.chapters.sort((a, b) => a.no - b.no); route(); });
})();
