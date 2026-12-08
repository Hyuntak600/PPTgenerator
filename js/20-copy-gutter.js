"use strict";

// 성경 DB 복사하기 창: 텍스트 창 "바깥" 왼쪽에 절 번호 배지(16 · 16a · 16b · 16-17)를 문단마다 붙여요.
//  - 텍스트 창(흰 바탕) 안에는 글만 있어요. 번호 배지는 창 왼쪽 바깥 칸에 놓이고, 글을 스크롤하면 같이 움직여요.
//  - 배지는 모두 같은 크기이고, 각 문단(=한 페이지)의 첫 줄 높이에 맞춰 붙어요. 문단 길이에 따라 늘어나지 않아요.
//  - 배지를 누르면 그 절의 글만 한 번에 전체 선택되고 클립보드로 복사돼요(Ctrl/⌘+C를 또 누를 필요 없음).
//  - 중국어 성경이 절을 합쳐 놓은 구간(29-30 등)은 주황색 배지 + 아래에 작은 "中 합본" 꼬리표.
//  - 중국어 글이 비어 있는 절은 파란 배지 + 아래에 빨간 "中 없음" 꼬리표(중국어를 슬라이드에서 제외했으면 표시 안 함).
//  - 번호는 화면 장식이라 복사되는 글에는 들어가지 않아요.
//  - 텍스트 창 스크롤바는 얇은 맥 스타일로 바꿔서, 스크롤할 때만 나타났다가 서서히 사라져요(두 모드 모두). 막대를 잡고 끌 수 있어요.
//  - 글을 고쳐서 문단 수가 달라지면 어긋나 보이지 않도록 번호 칸을 감춰요. 슬라이드 만들기 모드에서는 나타나지 않아요.
(function initCopyGutter() {
  const overlay = document.getElementById("copyOverlay"), ta = document.getElementById("copyText");
  const modal = overlay && overlay.querySelector(".copy-modal");
  if (!overlay || !ta || !modal) return;
  const GUT_W = 40, GAP = 6, OUT = GUT_W + GAP, SIDE = 10; // 번호 칸 너비, 번호 칸~글 창 간격, 창 가장자리~번호 칸 여백
  const TAG_H = 15, TAG_GAP = 3;                 // "中 합본/없음" 꼬리표 높이와 배지와의 간격

  const css = document.createElement("style");
  css.textContent = [
    "#copyOverlay.cc-db .copy-text{background:var(--panel) !important;}",
    // 텍스트 창을 눌러도 파란 테두리·빛 번짐 없이, 회색 테두리만 살짝 진해지게
    "#copyOverlay .copy-text:focus,#copyOverlay .copy-text:focus-visible{outline:none !important; box-shadow:inset 0 0 0 .5px color-mix(in srgb,var(--ink) 30%,transparent) !important;}",
    // 텍스트 창을 오른쪽으로 밀어 왼쪽 바깥에 번호 칸 자리를 만듦(창 안 여백은 원래대로)
    "#copyOverlay.cc-gut .copy-text{margin-left:" + OUT + "px !important; width:calc(100% - " + OUT + "px) !important; box-sizing:border-box !important;}",
    // 번호 칸이 있을 때: 왼쪽 = 가장자리 10 + 번호 40 + 간격 6, 오른쪽도 똑같이 56px → 글 창이 창 가운데에 좌우 대칭
    "#copyOverlay.cc-gut .copy-modal{--cw-pl:" + SIDE + "px; --cw-pr:" + (SIDE + OUT) + "px;}",
    // 번호 칸이 있을 때는 위의 성경 이름 줄·성경/장/절 고르기 줄도 글과 같은 왼쪽 선에 맞춤(번호는 그 바깥 여백에)
    "#copyOverlay.cc-gut .copy-modal > .copy-ref,#copyOverlay.cc-gut .copy-modal > .copy-pick,#copyOverlay.cc-gut .copy-modal > .patch-sub{margin-left:" + OUT + "px !important;}",
    "#copyOverlay .cc-gutter{position:absolute; z-index:2; width:" + GUT_W + "px; overflow:hidden; overflow:clip; pointer-events:none; -webkit-user-select:none; user-select:none; display:none; box-sizing:border-box;}",
    "#copyOverlay .cc-gutter .cc-in{position:absolute; left:0; right:0; top:0; will-change:transform;}",
    // 배지: 모두 같은 크기
    "#copyOverlay .cc-cell{position:absolute; left:0; right:0; box-sizing:border-box; display:flex; align-items:center; justify-content:center; border-radius:6px; cursor:pointer; pointer-events:auto; font-size:.72rem; font-weight:700; color:var(--accent); font-variant-numeric:tabular-nums; white-space:nowrap; letter-spacing:-.01em; background:color-mix(in srgb,var(--accent) 12%,transparent); box-shadow:inset 0 0 0 .5px color-mix(in srgb,var(--accent) 30%,transparent); transition:background .12s,color .12s;}",
    "#copyOverlay .cc-cell:hover{background:color-mix(in srgb,var(--accent) 22%,transparent);}",
    "#copyOverlay .cc-cell:active,#copyOverlay .cc-cell.on{background:var(--accent); color:#fff;}",
    "#copyOverlay .cc-cell.cc-merge{color:color-mix(in srgb,var(--cm-warn,#d98e04) 75%,var(--ink)); background:color-mix(in srgb,var(--cm-warn,#d98e04) 15%,transparent); box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--cm-warn,#d98e04) 65%,transparent);}",
    "#copyOverlay .cc-cell.cc-merge:hover{background:color-mix(in srgb,var(--cm-warn,#d98e04) 26%,transparent);}",
    "#copyOverlay .cc-cell.cc-merge:active,#copyOverlay .cc-cell.cc-merge.on{background:var(--cm-warn,#d98e04); color:#fff;}",
    // 꼬리표: 배지 바로 아래 작은 글씨
    "#copyOverlay .cc-tag{position:absolute; left:0; right:0; height:" + TAG_H + "px; display:flex; align-items:center; justify-content:center; font-size:.56rem; font-weight:600; white-space:nowrap; border-radius:4px; cursor:pointer; pointer-events:auto;}",
    "#copyOverlay .cc-tag.cc-merge{color:color-mix(in srgb,var(--cm-warn,#d98e04) 80%,var(--ink));}",
    "#copyOverlay .cc-tag.cc-miss{color:var(--cm-bad,#d0463b);}",
    // 텍스트 창 스크롤바: 기본 막대는 숨기고, 얇은 맥 스타일 막대를 글 위에 띄움(스크롤할 때만 나타났다가 서서히 사라짐)
    "#copyOverlay .copy-text{scrollbar-width:none;}",
    "#copyOverlay .copy-text::-webkit-scrollbar{display:none; width:0; height:0;}",
    "#copyOverlay .cs-bar{position:absolute; z-index:3; width:12px; box-sizing:border-box; opacity:0; transition:opacity .45s ease; pointer-events:auto; display:none;}",
    "#copyOverlay .cs-bar.on,#copyOverlay .cs-bar:hover,#copyOverlay .cs-bar.drag{opacity:1; transition:opacity .12s ease;}",
    "#copyOverlay .cs-thumb{position:absolute; right:3px; width:6px; border-radius:6px; background:color-mix(in srgb,var(--ink) 34%,transparent); box-shadow:0 0 0 .5px color-mix(in srgb,var(--panel) 60%,transparent); transition:width .15s ease,background .15s ease; cursor:default; touch-action:none;}",
    "#copyOverlay .cs-bar:hover .cs-thumb,#copyOverlay .cs-bar.drag .cs-thumb{width:8px; background:color-mix(in srgb,var(--ink) 50%,transparent);}",
    ".cc-mirror{position:fixed; left:-99999px; top:0; visibility:hidden; pointer-events:none; margin:0; border:0; box-sizing:border-box; white-space:pre-wrap; overflow-wrap:break-word; word-break:normal; overflow:hidden;}",
    ".cc-mirror i{display:inline-block; width:0; height:0; vertical-align:top;}",
  ].join("\n");
  document.head.appendChild(css);

  const gut = document.createElement("div"); gut.className = "cc-gutter"; gut.setAttribute("aria-hidden", "true");
  const inner = document.createElement("div"); inner.className = "cc-in"; gut.appendChild(inner);
  ta.insertAdjacentElement("afterend", gut);
  const mir = document.createElement("div"); mir.className = "cc-mirror"; mir.setAttribute("aria-hidden", "true"); document.body.appendChild(mir);

  // 지금 고른 절 범위의 번호들(16 (a) → 16a). 성경 DB 모드가 아니거나 아직 불러오는 중이면 null
  function pickLabels() {
    try {
      if (appMode !== "db" || !ccLoaded || !ccItems.length || ccFrom.value === "" || ccTo.value === "") return null;
      const a = Math.min(+ccFrom.value, +ccTo.value), b = Math.max(+ccFrom.value, +ccTo.value);
      if (!(a >= 0)) return null;
      const its = ccItems.slice(a, b + 1), zhOff = hiddenSet.has("zh"), cache = new Map();
      const noChn = x => { // 이 페이지에 중국어 글이 비어 있나(중국어를 슬라이드에서 제외해 둔 경우는 표시하지 않음)
        if (zhOff) return false;
        try {
          const k = x.en + "|" + x.ch; if (!cache.has(k)) cache.set(k, new Map(dbChapterEntries(x.en, x.ch)));
          const pages = cache.get(k).get(x.v), p = pages && pages[x.i];
          return !!p && !String(p.Chn || "").trim();
        } catch (e) { return false; }
      };
      return { labs: its.map(x => String(x.label).replace(/\s*\(([^)]*)\)\s*$/, "$1")), miss: its.map(noChn) };
    } catch (e) { return null; } // app.js의 변수를 아직 못 읽는 때
  }
  function paraRanges(text) { // 문단(빈 줄로 나뉨)마다 {start, end}: 글 안의 시작·끝 위치(끝의 줄바꿈 제외)
    const out = []; let off = 0, cur = null;
    text.split("\n").forEach(l => {
      if (l.trim()) { if (!cur) { cur = { start: off, end: off + l.length }; out.push(cur); } else cur.end = off + l.length; } else cur = null;
      off += l.length + 1;
    });
    return out;
  }

  let sig = "", ranges = [], labsNow = [];
  function hide() { gut.style.display = "none"; overlay.classList.remove("cc-gut"); }
  function render() {
    sig = signature();
    const open = overlay.classList.contains("open"), db = open && typeof appMode !== "undefined" && appMode === "db";
    overlay.classList.toggle("cc-db", db);
    const pk = open ? pickLabels() : null, labs = pk && pk.labs;
    const text = ta.value, rs = labs ? paraRanges(text) : [];
    if (!labs || !labs.length || rs.length !== labs.length || ta.offsetParent !== modal) { hide(); return; }
    ranges = rs; labsNow = labs;
    overlay.classList.add("cc-gut"); // 텍스트 창을 오른쪽으로 밀어 번호 칸 자리를 만듦(창 너비가 바뀌므로 그 다음에 잼)

    // 각 문단 첫 줄의 위치를 재기(텍스트 창과 똑같은 글꼴·너비의 숨은 복제본으로)
    const cs = getComputedStyle(ta), st = mir.style;
    st.fontFamily = cs.fontFamily; st.fontSize = cs.fontSize; st.fontWeight = cs.fontWeight; st.lineHeight = cs.lineHeight;
    st.letterSpacing = cs.letterSpacing; st.tabSize = cs.tabSize; st.textAlign = cs.textAlign;
    st.padding = cs.paddingTop + " " + cs.paddingRight + " " + cs.paddingBottom + " " + cs.paddingLeft;
    st.width = ta.clientWidth + "px";
    mir.textContent = "";
    const marks = []; let p = 0;
    rs.forEach(r => {
      if (r.start > p) mir.appendChild(document.createTextNode(text.slice(p, r.start)));
      const m = document.createElement("i"); mir.appendChild(m); marks.push(m); p = r.start;
    });
    mir.appendChild(document.createTextNode(text.slice(p) + "\u200b"));
    const lh = Math.round(parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) || 15) * 1.5);
    const H = Math.max(18, Math.min(24, lh - 2)); // 배지 높이(모두 같음)

    inner.textContent = "";
    labs.forEach((lab, i) => {
      const y = marks[i].offsetTop + Math.round((lh - H) / 2); // 첫 줄 가운데에 맞춤
      const merged = /^\d+\s*-\s*\d+/.test(lab); // 예: 29-30 = 중국어 성경이 두 절 이상을 한 절로 합쳐 놓은 구간
      const miss = !merged && pk.miss[i];         // 중국어 성경에는 이 절이 따로 없음(앞 절에 합쳐졌거나 비어 있음)
      const title = merged ? lab + "절 — 중국어 성경이 이 절들을 한 절로 합쳐 놓은 구간이에요(성경 버전마다 절 나누기가 달라요). 눌러서 이 덩어리만 전체 선택하고 복사"
                  : miss ? lab + "절 — 중국어 성경에는 이 절이 따로 없어요(앞 절에 합쳐져 있거나 비어 있어요). 눌러서 이 절만 전체 선택하고 복사"
                  : lab + "절 — 눌러서 이 절만 전체 선택하고 복사";
      const d = document.createElement("div"); d.className = "cc-cell" + (merged ? " cc-merge" : ""); d.dataset.i = String(i); d.title = title;
      d.style.top = y + "px"; d.style.height = H + "px"; d.textContent = lab;
      inner.appendChild(d);
      if (merged || miss) {
        const t = document.createElement("div"); t.className = "cc-tag " + (merged ? "cc-merge" : "cc-miss"); t.dataset.i = String(i); t.title = title;
        t.style.top = (y + H + TAG_GAP) + "px"; t.textContent = merged ? "中 합본" : "中 없음";
        inner.appendChild(t);
      }
    });
    // 번호 칸은 텍스트 창 왼쪽 바깥, 창과 같은 높이(창 밖으로 스크롤된 배지는 잘려서 안 보임)
    gut.style.left = (ta.offsetLeft - OUT) + "px"; gut.style.top = (ta.offsetTop + ta.clientTop) + "px";
    gut.style.height = ta.clientHeight + "px"; gut.style.display = "block";
    scroll();
  }
  function scroll() { gut.scrollTop = 0; gut.scrollLeft = 0; inner.style.transform = "translateY(" + (-ta.scrollTop) + "px)"; }
  function signature() {
    let k = "";
    try { k = appMode + "|" + ccLoaded + "|" + ccFrom.value + "|" + ccTo.value + "|" + ccItems.length; } catch (e) { /* 아직 준비 안 됨 */ }
    return k + "|" + ta.clientWidth + "|" + ta.clientHeight + "|" + ta.offsetLeft + "|" + ta.offsetTop + "|" + ta.value;
  }

  // 배지 누르기: 그 절의 글만 전체 선택 + 클립보드로 복사
  const hit = e => e.target.closest && e.target.closest(".cc-cell, .cc-tag");
  inner.addEventListener("mousedown", e => { if (hit(e)) e.preventDefault(); }); // 글 창의 커서·선택이 풀리지 않게
  gut.addEventListener("scroll", () => { gut.scrollTop = 0; gut.scrollLeft = 0; }); // 숨긴 칸이 따로 밀려 올라가지 않게
  inner.addEventListener("click", e => {
    const c = hit(e); if (!c) return;
    const i = +c.dataset.i, r = ranges[i]; if (!r) return;
    unmark();
    const cell = inner.querySelector('.cc-cell[data-i="' + i + '"]'); if (cell) cell.classList.add("on");
    ta.focus({ preventScroll: true });
    try { ta.setSelectionRange(r.start, r.end); } catch (x) { /* 무시 */ }
    const t = ta.value.slice(r.start, r.end), msg = labsNow[i] + "절을 복사했어요.";
    if (typeof copyToClipboard === "function") copyToClipboard(t, msg);
    else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { if (typeof showToast === "function") showToast(msg); }, () => {});
  });
  inner.addEventListener("wheel", e => { ta.scrollTop += e.deltaY; e.preventDefault(); }, { passive: false }); // 번호 칸 위에서도 글이 스크롤되게
  function unmark() { inner.querySelectorAll(".cc-cell.on").forEach(x => x.classList.remove("on")); }
  ta.addEventListener("mousedown", unmark); ta.addEventListener("keydown", unmark);
  ta.addEventListener("scroll", scroll, { passive: true });
  ta.addEventListener("input", render);
  if (window.ResizeObserver) new ResizeObserver(() => { if (overlay.classList.contains("open")) render(); }).observe(ta);
  window.addEventListener("resize", () => { if (overlay.classList.contains("open")) render(); });

  // ---- 얇은 스크롤바(슬라이드 만들기·성경 DB 두 모드 모두) ----
  const bar = document.createElement("div"); bar.className = "cs-bar"; bar.setAttribute("aria-hidden", "true");
  const thumb = document.createElement("div"); thumb.className = "cs-thumb"; bar.appendChild(thumb);
  gut.insertAdjacentElement("afterend", bar);
  const PAD = 4; // 막대 위아래 여백
  let fadeT = 0, sbDrag = null, sbSig = "";
  function sbGeom() {
    const ch = ta.clientHeight, sh = ta.scrollHeight, trackH = Math.max(0, ch - PAD * 2);
    const th = Math.max(28, Math.round(trackH * ch / Math.max(sh, 1))), room = Math.max(1, trackH - th), max = Math.max(1, sh - ch);
    return { ch, sh, trackH, th, room, max };
  }
  function sbUpdate() {
    const open = overlay.classList.contains("open");
    if (!open || ta.offsetParent !== modal || ta.scrollHeight <= ta.clientHeight + 1) { bar.style.display = "none"; return; }
    const g = sbGeom();
    bar.style.display = "block";
    bar.style.left = (ta.offsetLeft + ta.clientLeft + ta.clientWidth - 12) + "px";
    bar.style.top = (ta.offsetTop + ta.clientTop + PAD) + "px";
    bar.style.height = g.trackH + "px";
    thumb.style.height = g.th + "px";
    thumb.style.top = Math.round(ta.scrollTop / g.max * g.room) + "px";
  }
  function sbShow() { // 잠깐 나타났다가, 가만히 있으면 서서히 사라짐
    sbUpdate(); bar.classList.add("on");
    clearTimeout(fadeT); fadeT = setTimeout(() => { if (!sbDrag) bar.classList.remove("on"); }, 900);
  }
  ta.addEventListener("scroll", sbShow, { passive: true });
  ta.addEventListener("input", sbUpdate);
  if (window.ResizeObserver) new ResizeObserver(sbUpdate).observe(ta);
  window.addEventListener("resize", sbUpdate);
  thumb.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    sbDrag = { y: e.clientY, top: ta.scrollTop }; bar.classList.add("drag", "on");
    try { thumb.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ }
  });
  thumb.addEventListener("pointermove", e => {
    if (!sbDrag) return;
    const g = sbGeom(); ta.scrollTop = sbDrag.top + (e.clientY - sbDrag.y) * g.max / g.room;
  });
  const sbEnd = () => { if (!sbDrag) return; sbDrag = null; bar.classList.remove("drag"); sbShow(); };
  thumb.addEventListener("pointerup", sbEnd); thumb.addEventListener("pointercancel", sbEnd); thumb.addEventListener("lostpointercapture", sbEnd);
  bar.addEventListener("pointerdown", e => { // 막대 빈 곳을 누르면 한 화면씩 이동
    if (e.target !== bar || e.button !== 0) return;
    e.preventDefault();
    const r = thumb.getBoundingClientRect();
    ta.scrollBy({ top: (e.clientY < r.top ? -1 : 1) * ta.clientHeight * 0.9, behavior: "smooth" });
  });
  bar.addEventListener("wheel", e => { ta.scrollTop += e.deltaY; e.preventDefault(); }, { passive: false });

  // 창이 열려 있는 동안만 가볍게 확인: 글이 코드로 바뀌었을 때(절 범위 변경 등)나 창을 옮기고 키웠을 때 번호를 다시 맞춤
  let timer = 0;
  function watch() {
    const open = overlay.classList.contains("open");
    if (open && !timer) { timer = setInterval(() => { if (signature() !== sig) render(); const k = ta.scrollHeight + "|" + ta.clientHeight + "|" + ta.offsetLeft + "|" + ta.clientWidth; if (k !== sbSig) { sbSig = k; sbUpdate(); } }, 250); render(); sbUpdate(); }
    else if (!open && timer) { clearInterval(timer); timer = 0; hide(); overlay.classList.remove("cc-db"); bar.style.display = "none"; bar.classList.remove("on"); sbSig = ""; }
  }
  new MutationObserver(watch).observe(overlay, { attributes: true, attributeFilter: ["class"] });
  watch();
})();
