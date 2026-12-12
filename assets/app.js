/* =========================================================
   수학·과학 코드x — app.js
   ========================================================= */
(function () {
  "use strict";

  const C = window.CODEX || {};
  const DATA = {
    math: C.math || [],
    solved: C.solved || [],
    unsolved: C.unsolved || [],
    science: C.science || [],
    law: C.law || []
  };

  const TABS = ["math", "solved", "unsolved", "science", "law"];
  const TAB_LABEL = { math: "수학 공식", solved: "풀린 난제", unsolved: "미해결 난제", science: "과학 공식", law: "법전" };
  const TAB_ICON = { math: "📐", solved: "🏆", unsolved: "❓", science: "🔬", law: "⚖️" };

  const MATH_ORDER = ["초1-2", "초3-4", "초5-6", "중1", "중2", "중3", "고1", "수학Ⅰ", "수학Ⅱ", "확률과통계", "미적분", "기하"];
  const SCI_ORDER = ["물리", "화학", "생명과학", "지구과학"];
  const LAW_ORDER = ["헌법", "민법", "형법", "소년·청소년·노동법", "소송·절차법"];
  const SOLVED_ORDER = ["정수론", "해석학", "위상수학", "기하학", "대수학", "논리·기초", "그래프"];
  const UNSOLVED_ORDER = ["정수론", "해석학", "위상수학", "기하학", "논리·계산", "조합·그래프"];

  const state = {
    tab: "math",
    chip: "all",
    q: "",
    memo: false,
    bmOnly: false,
    revealed: new Set()
  };

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- storage ---------- */
  const KEY_BM = "codex.bookmarks.v1";
  const KEY_THEME = "codex.theme";
  let bookmarks = new Set();
  try {
    const raw = localStorage.getItem(KEY_BM);
    if (raw) JSON.parse(raw).forEach((id) => bookmarks.add(id));
  } catch (e) { /* ignore */ }

  function saveBookmarks() {
    try { localStorage.setItem(KEY_BM, JSON.stringify(Array.from(bookmarks))); } catch (e) {}
  }

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function itemsOf(tab) { return DATA[tab] || []; }

  function chipOf(tab, it) {
    if (tab === "math") return it.grade;
    if (tab === "science") return it.subject;
    if (tab === "law") return it.field;
    return it.field;
  }

  function orderFor(tab) {
    return tab === "math" ? MATH_ORDER
      : tab === "science" ? SCI_ORDER
      : tab === "law" ? LAW_ORDER
      : tab === "solved" ? SOLVED_ORDER
      : UNSOLVED_ORDER;
  }

  function categoriesInOrder(tab) {
    const present = {};
    itemsOf(tab).forEach((it) => { const c = chipOf(tab, it); if (c) present[c] = (present[c] || 0) + 1; });
    const ordered = orderFor(tab).filter((c) => present[c]);
    Object.keys(present).forEach((c) => { if (!ordered.includes(c)) ordered.push(c); });
    return ordered.map((c) => ({ name: c, n: present[c] }));
  }

  function haystack(it) {
    return [
      it.title, it.area, it.grade, it.subject, it.field, it.law, it.article, it.tag,
      it.desc, it.ex, it.tip, it.tex, it.problem, it.why, it.solution,
      it.easy, it.progress, it.hard, it.note, it.apply, it.text, it.prize, it.by, it.year,
      (it.tags || []).join(" ")
    ].filter(Boolean).join(" ").toLowerCase();
  }

  function matchesQuery(it, q) {
    if (!q) return true;
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = haystack(it);
    return terms.every((t) => hay.includes(t));
  }

  function visibleItems() {
    let list;
    if (state.q) {
      list = [];
      TABS.forEach((t) => itemsOf(t).forEach((it) => { if (matchesQuery(it, state.q)) list.push({ it, tab: t }); }));
    } else {
      list = itemsOf(state.tab)
        .filter((it) => state.chip === "all" || chipOf(state.tab, it) === state.chip)
        .map((it) => ({ it, tab: state.tab }));
    }
    if (state.bmOnly) list = list.filter((x) => bookmarks.has(x.it.id));
    return list;
  }

  /* ---------- math rendering ---------- */
  function typeset(root) {
    if (typeof window.renderMathInElement !== "function") {
      console.warn("KaTeX auto-render unavailable");
      return;
    }
    try {
      window.renderMathInElement(root, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false }
        ],
        throwOnError: false,
        errorColor: "#ff6b6b",
        strict: false,
        trust: false
      });
    } catch (e) {
      console.warn("typeset failed", e);
    }
  }

  /* ---------- card renderers ---------- */
  function starBtn(it) {
    const on = bookmarks.has(it.id);
    return `<button class="star${on ? " on" : ""}" type="button" data-star="${esc(it.id)}" aria-pressed="${on}" aria-label="북마크">★</button>`;
  }

  function veil() {
    return state.memo ? '<div class="veil" role="button" tabindex="0" aria-label="공식 공개"></div>' : "";
  }

  function memoClass(it) {
    return state.memo && !state.revealed.has(it.id) ? "" : " revealed";
  }

  function formulaCard(it) {
    const catBadge = state.q ? `<span class="cat-badge">${TAB_ICON[it.cat] || ""} ${TAB_LABEL[it.cat] || ""}</span>` : "";
    return `<article class="card ${it.cat}${memoClass(it)}" data-id="${esc(it.id)}">
      <div class="card-top">
        <span class="badge">${esc(chipOf(it.cat, it) || "")}</span>
        ${it.area ? `<span class="badge plain">${esc(it.area)}</span>` : ""}
        ${catBadge}
        <span class="spacer"></span>${starBtn(it)}
      </div>
      <h4>${esc(it.title)}</h4>
      <div class="formula">$$${esc(it.tex)}$$${veil()}</div>
      <p class="desc">${esc(it.desc)}</p>
      ${it.ex ? `<div class="block"><b>예</b>${esc(it.ex)}</div>` : ""}
      ${it.tip ? `<div class="block warn"><b>포인트</b>${esc(it.tip)}</div>` : ""}
    </article>`;
  }

  function solvedCard(it) {
    const catBadge = state.q ? `<span class="cat-badge">🏆 풀린 난제</span>` : "";
    return `<article class="card solved${memoClass(it)}" data-id="${esc(it.id)}">
      <div class="card-top">
        <span class="badge">${esc(it.year)}년</span>
        <span class="badge plain">${esc(it.field || "")}</span>
        ${catBadge}
        <span class="spacer"></span>${starBtn(it)}
      </div>
      <h4>${esc(it.title)}</h4>
      <p class="desc"><b>${esc(it.by || "")}</b> — ${esc(it.problem)}</p>
      <div class="block warn"><b>왜 어려웠나</b>${esc(it.why)}</div>
      <div class="formula answer">${esc(it.solution)}${veil()}</div>
    </article>`;
  }

  function unsolvedCard(it) {
    const catBadge = state.q ? `<span class="cat-badge">❓ 미해결 난제</span>` : "";
    return `<article class="card unsolved" data-id="${esc(it.id)}">
      <div class="card-top">
        <span class="badge">${esc(it.prize || "미해결")}</span>
        <span class="badge plain">${esc(it.field || "")}</span>
        ${catBadge}
        <span class="spacer"></span>${starBtn(it)}
      </div>
      <h4>${esc(it.title)}</h4>
      <p class="desc">${esc(it.easy)}</p>
      <div class="block"><b>지금까지</b>${esc(it.progress)}</div>
      <div class="block warn"><b>왜 어려운가</b>${esc(it.hard)}</div>
    </article>`;
  }

  function lawCard(it) {
    const catBadge = state.q ? `<span class="cat-badge">⚖️ 법전</span>` : "";
    return `<article class="card law${memoClass(it)}" data-id="${esc(it.id)}">
      <div class="card-top">
        <span class="badge gold">${esc(it.field)}</span>
        <span class="badge plain">${esc(it.lawShort || it.law)}</span>
        ${catBadge}
        <span class="spacer"></span>${starBtn(it)}
      </div>
      <h4>${esc(it.law)} ${esc(it.article)}<span class="title-en">${esc(it.title)}</span></h4>
      <div class="formula law-text"><strong>${esc(it.article)}</strong> ${esc(it.text)}${veil()}</div>
      <p class="desc">${esc(it.note)}</p>
      ${it.apply ? `<div class="block warn"><b>적용·시험</b>${esc(it.apply)}</div>` : ""}
    </article>`;
  }

  /* ---------- render ---------- */
  const grid = $("#grid");
  const chipsEl = $("#chips");
  const statEl = $("#stat");
  const emptyEl = $("#empty");

  function updateCounts() {
    TABS.forEach((t) => {
      const el = document.querySelector(`[data-count="${t}"]`);
      if (el) el.textContent = itemsOf(t).length;
    });
    const hs = $("#heroStats");
    if (hs) {
      hs.innerHTML = TABS.map((t) =>
        `<div class="hstat"><b>${itemsOf(t).length}</b><span>${TAB_ICON[t]} ${TAB_LABEL[t]}</span></div>`
      ).join("");
    }
    $("#bmCount").textContent = bookmarks.size;
  }

  function renderChips() {
    if (state.q) { chipsEl.innerHTML = ""; chipsEl.hidden = true; return; }
    chipsEl.hidden = false;
    const cats = categoriesInOrder(state.tab);
    const total = itemsOf(state.tab).length;
    chipsEl.innerHTML =
      `<button class="chip" type="button" data-chip="all" aria-pressed="${state.chip === "all"}">전체<small>${total}</small></button>` +
      cats.map((c) =>
        `<button class="chip" type="button" data-chip="${esc(c.name)}" aria-pressed="${state.chip === c.name}">${esc(c.name)}<small>${c.n}</small></button>`
      ).join("");
  }

  function renderTabs() {
    $$(".tab").forEach((b) => {
      const sel = !state.q && b.dataset.tab === state.tab;
      b.setAttribute("aria-selected", sel ? "true" : "false");
    });
  }

  function render() {
    renderTabs();
    renderChips();
    updateCounts();

    const list = visibleItems();
    const showLab = !state.q && state.tab === "unsolved";
    $("#lab").hidden = !showLab;
    $("#hero").hidden = !!state.q;

    const parts = list.map(({ it, tab }) => {
      if (tab === "math" || tab === "science") return formulaCard(it);
      if (tab === "solved") return solvedCard(it);
      if (tab === "unsolved") return unsolvedCard(it);
      if (tab === "law") return lawCard(it);
      return "";
    });
    grid.innerHTML = parts.join("");
    emptyEl.hidden = list.length > 0;

    if (state.q) {
      statEl.textContent = `“${state.q}” 전체 검색 · ${list.length}개`;
    } else {
      const label = state.chip === "all" ? TAB_LABEL[state.tab] : state.chip;
      statEl.textContent = `${label} · ${list.length}개 항목` + (state.bmOnly ? " (북마크만)" : "");
    }

    typeset(grid);
    if (showLab && !$("#collatzChart").dataset.drawn) drawCollatz(27, true);
  }

  /* ---------- interactions ---------- */
  document.addEventListener("click", (e) => {
    const star = e.target.closest("[data-star]");
    if (star) {
      const id = star.dataset.star;
      if (bookmarks.has(id)) bookmarks.delete(id); else bookmarks.add(id);
      saveBookmarks();
      if (state.bmOnly) { render(); return; }
      star.classList.toggle("on", bookmarks.has(id));
      star.setAttribute("aria-pressed", bookmarks.has(id) ? "true" : "false");
      star.closest(".card").classList.toggle("is-bm", bookmarks.has(id));
      $("#bmCount").textContent = bookmarks.size;
      return;
    }

    const chip = e.target.closest("[data-chip]");
    if (chip) { state.chip = chip.dataset.chip; render(); return; }

    const tab = e.target.closest(".tab");
    if (tab) {
      state.tab = tab.dataset.tab;
      state.chip = "all";
      if (state.q) { state.q = ""; $("#q").value = ""; }
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const v = e.target.closest(".veil");
    if (v) {
      const card = v.closest(".card");
      if (card) {
        state.revealed.add(card.dataset.id);
        card.classList.add("revealed");
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.classList && e.target.classList.contains("veil")) {
      e.target.click();
    }
  });

  const qEl = $("#q");
  let t = null;
  qEl.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      state.q = qEl.value.trim();
      state.chip = "all";
      render();
    }, 110);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== qEl) { e.preventDefault(); qEl.focus(); }
    if (e.key === "Escape" && document.activeElement === qEl && qEl.value) {
      qEl.value = ""; state.q = ""; render();
    }
  });

  /* memorize mode */
  const memoBtn = $("#memoBtn");
  memoBtn.addEventListener("click", () => {
    state.memo = !state.memo;
    memoBtn.setAttribute("aria-pressed", state.memo ? "true" : "false");
    state.revealed.clear();
    render();
  });

  /* bookmark-only */
  const bmBtn = $("#bmBtn");
  bmBtn.addEventListener("click", () => {
    state.bmOnly = !state.bmOnly;
    bmBtn.setAttribute("aria-pressed", state.bmOnly ? "true" : "false");
    render();
  });

  /* theme */
  const rootEl = document.documentElement;
  const themeBtn = $("#themeBtn");
  const themeIco = $("#themeIco");
  function setTheme(name) {
    rootEl.dataset.theme = name;
    themeIco.textContent = name === "dark" ? "◐" : "☀";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", name === "dark" ? "#0a0b0e" : "#f7f8fa");
    try { localStorage.setItem(KEY_THEME, name); } catch (e) {}
  }
  let savedTheme = null;
  try { savedTheme = localStorage.getItem(KEY_THEME); } catch (e) {}
  if (!savedTheme) {
    savedTheme = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  setTheme(savedTheme);
  themeBtn.addEventListener("click", () => setTheme(rootEl.dataset.theme === "dark" ? "light" : "dark"));

  /* ---------- Collatz lab ---------- */
  const chart = $("#collatzChart");
  const statsEl = $("#collatzStats");
  const noteEl = $("#collatzNote");

  function collatz(n) {
    const seq = [n];
    let steps = 0;
    while (n !== 1 && steps < 4000) {
      n = (n % 2 === 0) ? n / 2 : 3 * n + 1;
      seq.push(n);
      steps++;
    }
    return { seq, steps };
  }

  function fmt(n) { return n.toLocaleString("ko-KR"); }

  function drawCollatz(start, silent) {
    const n = Math.max(1, Math.min(9999999, Math.floor(Number(start) || 1)));
    const { seq, steps } = collatz(n);
    const max = Math.max.apply(null, seq);
    const W = 800, H = 240, L = 52, R = 14, T = 16, B = 28;
    const iw = W - L - R, ih = H - T - B;

    const xAt = (i) => L + (seq.length === 1 ? iw / 2 : (i / (seq.length - 1)) * iw);
    const yAt = (v) => T + ih - ((v - 1) / Math.max(1, max - 1)) * ih;

    // subsample for very long sequences
    let pts = seq.map((v, i) => [xAt(i), yAt(v)]);
    if (pts.length > 900) {
      const k = Math.ceil(pts.length / 900);
      pts = pts.filter((p, i) => i % k === 0 || i === seq.length - 1);
    }

    const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const area = `${L},${T + ih} ${line} ${(L + iw).toFixed(1)},${T + ih}`;
    const gridLines = [0, 0.5, 1].map((f) => {
      const v = 1 + f * (max - 1);
      const y = yAt(v);
      return `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" class="grid-line"/>
              <text x="${L - 8}" y="${(y + 4).toFixed(1)}" class="axis-text" text-anchor="end">${fmt(Math.round(v))}</text>`;
    }).join("");

    chart.innerHTML = `
      <defs>
        <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4f8cff" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#4f8cff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${gridLines}
      <polygon points="${area}" fill="url(#cg)"/>
      <polyline points="${line}" fill="none" stroke="#4f8cff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${xAt(0).toFixed(1)}" cy="${yAt(seq[0]).toFixed(1)}" r="4" fill="#ffb84d"/>
      <circle cx="${xAt(seq.length - 1).toFixed(1)}" cy="${yAt(1).toFixed(1)}" r="4" fill="#3ddc97"/>
      <text x="${L}" y="${H - 8}" class="axis-text">0걸음</text>
      <text x="${W - R}" y="${H - 8}" class="axis-text" text-anchor="end">${steps}걸음</text>
    `;
    chart.dataset.drawn = "1";

    statsEl.innerHTML = `
      <div class="ls"><b>${fmt(n)}</b><span>시작값</span></div>
      <div class="ls"><b>${fmt(steps)}</b><span>걸음 수</span></div>
      <div class="ls"><b>${fmt(max)}</b><span>최고 도달값</span></div>
      <div class="ls"><b>${seq[seq.length - 1] === 1 ? "1 ✓" : "미도달"}</b><span>도착</span></div>
    `;
    noteEl.textContent = `n=${fmt(n)}은(는) ${fmt(steps)}걸음 만에 1에 도달했습니다. 가장 높이 올라간 값은 ${fmt(max)}.`;
    if (!silent) noteEl.scrollIntoView({ block: "nearest" });
  }

  $("#collatzForm").addEventListener("submit", (e) => {
    e.preventDefault();
    drawCollatz($("#collatzInput").value);
  });
  $("#collatzRandom").addEventListener("click", () => {
    const r = 2 + Math.floor(Math.random() * 9999);
    $("#collatzInput").value = r;
    drawCollatz(r);
  });

  /* ---------- boot ---------- */
  function boot() {
    if (window.__katexFailed) {
      console.warn("KaTeX failed to load from CDN");
    }
    render();
    if (!window.__autoRenderReady) {
      // auto-render is deferred; retry shortly so formulas never stay raw
      setTimeout(render, 400);
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
