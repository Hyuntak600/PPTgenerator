"use strict";

// 앱의 모든 작은 창(안내·성경 불러오기·구절 모음·DB 코드·백업·자동 나눔·삭제 미리 보기·패치노트 등)을
// 가장자리·모서리를 잡고 끌어서 크기를 바꾸고, 제목(⠿)을 잡고 끌어서 옮길 수 있게 해요.
//  - 나누기·취소·닫기 버튼 줄은 항상 창 맨 아래 오른쪽(PPTgenerator.html의 창 공통 레이아웃 규칙).
//  - 창마다 따로 바꾼 크기를 이 브라우저에 기억해요(다음에 열면 그 창만 그 크기로). 처음 크기는 창마다 내용에 맞는 기본 크기, 제목을 두 번 누르면 기본 크기로 돌아가요.
//  - 복사하기 창(#copyOverlay)은 19-copy-window.js가 따로 다뤄서(이동·크기·위치 기억) 여기서는 건너뛰어요.
//  - 나중에 코드로 만들어지는 창(자동 나눔·삭제 미리 보기 등)도 자동으로 붙어요.
//  - 끌다가 마우스를 놓은 자리가 바깥 어두운 곳이어도 창이 닫히지 않아요.
//  - 기존 파일은 고치지 않아요. PPTgenerator.html에서 20-copy-gutter.js 뒤에 <script> 한 줄.
(function initWindowResize() {
  const SKIP = new Set(["copyOverlay"]);
  const KEY = "subtitleWinSize_v1", MIN_W = 300, MIN_H = 180, EDGE = 8, CORNER = 16;

  const css = document.createElement("style");
  css.textContent = [
    ".patch-modal.rw-sized{max-width:none !important; max-height:none !important; box-sizing:border-box; overflow:auto;}",
    ".patch-modal.rw-fixed{position:fixed !important; margin:0 !important; animation:none !important;}",
    ".rw-frame{position:fixed; z-index:5; pointer-events:none;}",
    ".rw-h{position:absolute; pointer-events:auto; touch-action:none;}",
    ".rw-h[data-d=n]{top:-" + EDGE / 2 + "px; left:" + CORNER + "px; right:" + CORNER + "px; height:" + EDGE + "px; cursor:ns-resize;}",
    ".rw-h[data-d=s]{bottom:-" + EDGE / 2 + "px; left:" + CORNER + "px; right:" + CORNER + "px; height:" + EDGE + "px; cursor:ns-resize;}",
    ".rw-h[data-d=e]{right:-" + EDGE / 2 + "px; top:" + CORNER + "px; bottom:" + CORNER + "px; width:" + EDGE + "px; cursor:ew-resize;}",
    ".rw-h[data-d=w]{left:-" + EDGE / 2 + "px; top:" + CORNER + "px; bottom:" + CORNER + "px; width:" + EDGE + "px; cursor:ew-resize;}",
    ".rw-h[data-d=nw]{top:-" + EDGE / 2 + "px; left:-" + EDGE / 2 + "px; width:" + CORNER + "px; height:" + CORNER + "px; cursor:nwse-resize;}",
    ".rw-h[data-d=se]{bottom:-" + EDGE / 2 + "px; right:-" + EDGE / 2 + "px; width:" + CORNER + "px; height:" + CORNER + "px; cursor:nwse-resize;}",
    ".rw-h[data-d=ne]{top:-" + EDGE / 2 + "px; right:-" + EDGE / 2 + "px; width:" + CORNER + "px; height:" + CORNER + "px; cursor:nesw-resize;}",
    ".rw-h[data-d=sw]{bottom:-" + EDGE / 2 + "px; left:-" + EDGE / 2 + "px; width:" + CORNER + "px; height:" + CORNER + "px; cursor:nesw-resize;}",
    "html.rw-busy, html.rw-busy *{-webkit-user-select:none !important; user-select:none !important;}",
    // 제목을 잡고 옮기기(복사하기 창과 같은 잡기 표시 ⠿)
    ".patch-overlay:not(#copyOverlay) > .patch-modal > h2{cursor:move; -webkit-user-select:none; user-select:none;}",
    ".patch-overlay:not(#copyOverlay) > .patch-modal > h2::after{content:'⠿'; margin-left:.4em; color:var(--sub); font-weight:400; opacity:.55; font-size:.95em;}",
    // 버튼 줄·여백·글자 간격은 PPTgenerator.html의 "창(모달) 공통 레이아웃" 규칙이 맡아요
    // 스크롤바: 평소엔 안 보이고, 스크롤할 때만 얇게 나타났다가 서서히 사라져요(모든 창 공통). 사라지는 속도는 --sb-fade, 머무는 시간은 아래 SB_MS로 조절.
    ".patch-overlay *{scrollbar-width:thin; scrollbar-color:transparent transparent;}",
    ".patch-overlay *.sb-on{scrollbar-color:color-mix(in srgb,var(--ink) 38%,transparent) transparent;}",
    "@supports selector(::-webkit-scrollbar){.patch-overlay *{scrollbar-width:auto; scrollbar-color:auto;}}",
    ".patch-overlay *::-webkit-scrollbar{width:11px; height:11px; background:transparent;}",
    ".patch-overlay *::-webkit-scrollbar-button{display:none; width:0; height:0;}",
    ".patch-overlay *::-webkit-scrollbar-track,.patch-overlay *::-webkit-scrollbar-corner{background:transparent;}",
    ".patch-overlay *::-webkit-scrollbar-thumb{background-color:transparent; border:3px solid transparent; background-clip:padding-box; border-radius:99px; transition:background-color var(--sb-fade,.45s) ease;}",
    ".patch-overlay *.sb-on::-webkit-scrollbar-thumb{background-color:color-mix(in srgb,var(--ink) 38%,transparent); transition-duration:.12s;}",
    ".patch-overlay *.sb-on::-webkit-scrollbar-thumb:hover{background-color:color-mix(in srgb,var(--ink) 55%,transparent);}",
  ].join("\n");
  document.head.appendChild(css);

  let sizes = {};
  try { sizes = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { sizes = {}; }
  const saveSizes = () => { try { localStorage.setItem(KEY, JSON.stringify(sizes)); } catch (e) { /* 못 남겨도 이번 화면에서는 적용됨 */ } };
  const vw = () => document.documentElement.clientWidth, vh = () => document.documentElement.clientHeight;
  // 창마다 따로 기억: 고정 창은 id, 코드로 만드는 창(섞인 언어 삭제·자동 나눔 등은 클래스가 같음)은 클래스 + 제목 글자로 구분해요.
  const keyOf = ov => {
    if (ov.id) return ov.id;
    const base = [...ov.classList].filter(c => c !== "patch-overlay" && c !== "open").join(".");
    const h = ov.querySelector(":scope > .patch-modal > h2");
    const title = h ? h.textContent.replace(/[\d\s]+/g, " ").trim().slice(0, 40) : "";
    return title ? base + "|" + title : "";
  };
  const modalOf = ov => ov.querySelector(":scope > .patch-modal");

  function attach(ov) {
    if (ov.__rw || SKIP.has(ov.id)) return;
    ov.__rw = true;
    const frame = document.createElement("div"); frame.className = "rw-frame";
    ["n", "s", "e", "w", "nw", "ne", "sw", "se"].forEach(d => { const h = document.createElement("div"); h.className = "rw-h"; h.dataset.d = d; frame.appendChild(h); });
    ov.appendChild(frame);
    let ro = null, md = null, wasOpen = false;

    function place() {
      if (!md || !ov.classList.contains("open")) return;
      const r = md.getBoundingClientRect();
      frame.style.left = r.left + "px"; frame.style.top = r.top + "px"; frame.style.width = r.width + "px"; frame.style.height = r.height + "px";
    }
    function settle() { // 여는 애니메이션(살짝 커지며 나타남) 동안 테두리 손잡이를 따라 맞춤
      const t0 = performance.now();
      const tick = () => { place(); if (performance.now() - t0 < 450) requestAnimationFrame(tick); };
      tick();
    }
    function onOpen() {
      md = modalOf(ov); if (!md) return;
      try { const cs = getComputedStyle(md); md.style.setProperty("--rw-pl", cs.paddingLeft); md.style.setProperty("--rw-pr", cs.paddingRight); md.style.setProperty("--rw-pb", cs.paddingBottom); } catch (e) { /* 기본값 */ }
      md.classList.remove("rw-fixed"); md.style.left = md.style.top = md.style.position = "";
      const s = sizes[keyOf(ov)];
      if (s && s.w > 0 && s.h > 0) {
        md.classList.add("rw-sized");
        md.style.width = Math.min(s.w, vw() - 16) + "px"; md.style.height = Math.min(s.h, vh() - 16) + "px";
      }
      if (ro) ro.disconnect();
      if (window.ResizeObserver) { ro = new ResizeObserver(place); ro.observe(md); }
      md.addEventListener("animationend", place);
      md.addEventListener("scroll", place, { passive: true });
      settle();
    }
    function onClose() {
      if (ro) { ro.disconnect(); ro = null; }
      if (md) { md.classList.remove("rw-fixed"); md.style.left = md.style.top = md.style.position = ""; }
    }
    const check = () => { const now = ov.classList.contains("open"); if (now && !wasOpen) onOpen(); else if (!now && wasOpen) onClose(); wasOpen = now; };
    new MutationObserver(check).observe(ov, { attributes: true, attributeFilter: ["class"] });
    check();
    window.addEventListener("resize", () => {
      if (!md || !ov.classList.contains("open")) return;
      if (md.classList.contains("rw-fixed")) {
        const r = md.getBoundingClientRect(), w = Math.min(r.width, vw() - 8), h = Math.min(r.height, vh() - 8);
        md.style.width = w + "px"; md.style.height = h + "px";
        md.style.left = Math.max(4, Math.min(r.left, vw() - w - 4)) + "px"; md.style.top = Math.max(4, Math.min(r.top, vh() - h - 4)) + "px";
      }
      place();
    });

    // 끌어서 크기 바꾸기
    let drag = null;
    frame.addEventListener("pointerdown", e => {
      const h = e.target.closest(".rw-h"); if (!h || e.button !== 0 || !md) return;
      e.preventDefault(); e.stopPropagation();
      const r = md.getBoundingClientRect();
      md.classList.add("rw-sized", "rw-fixed"); // 끄는 동안은 화면에 고정(가운데 정렬에 끌려가지 않게)
      md.style.left = r.left + "px"; md.style.top = r.top + "px"; md.style.width = r.width + "px"; md.style.height = r.height + "px";
      drag = { d: h.dataset.d, sx: e.clientX, sy: e.clientY, x: r.left, y: r.top, w: r.width, h: r.height, moved: false };
      document.documentElement.classList.add("rw-busy");
      try { h.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ }
    });
    frame.addEventListener("pointermove", e => {
      if (!drag) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, d = drag.d;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      const minW = Math.min(MIN_W, vw() - 8), minH = Math.min(MIN_H, vh() - 8);
      let { x, y, w, h } = drag;
      if (d.includes("e")) w = Math.min(Math.max(minW, drag.w + dx), vw() - drag.x - 4);
      if (d.includes("s")) h = Math.min(Math.max(minH, drag.h + dy), vh() - drag.y - 4);
      if (d.includes("w")) { const nx = Math.max(4, Math.min(drag.x + dx, drag.x + drag.w - minW)); w = drag.x + drag.w - nx; x = nx; }
      if (d.includes("n")) { const ny = Math.max(4, Math.min(drag.y + dy, drag.y + drag.h - minH)); h = drag.y + drag.h - ny; y = ny; }
      md.style.left = x + "px"; md.style.top = y + "px"; md.style.width = w + "px"; md.style.height = h + "px";
      place();
    });
    // 제목(h2)을 잡고 끌면 창을 옮김
    let mv = null, lastTitleDown = 0;
    ov.addEventListener("pointerdown", e => {
      if (e.button !== 0 || !md) return;
      const t = e.target.closest && e.target.closest("h2");
      if (!t || t.parentElement !== md || e.target.closest("button,a,input,select,textarea")) return;
      e.preventDefault();
      const now = Date.now();
      if (now - lastTitleDown < 400) { // 제목 두 번 누르면 이 창의 처음 크기·위치로
        lastTitleDown = 0; mv = null; document.documentElement.classList.remove("rw-busy");
        md.classList.remove("rw-sized", "rw-fixed"); md.style.left = md.style.top = md.style.position = md.style.width = md.style.height = "";
        const k = keyOf(ov); if (k && sizes[k]) { delete sizes[k]; saveSizes(); }
        settle(); return;
      }
      lastTitleDown = now;
      const r = md.getBoundingClientRect();
      md.classList.add("rw-sized", "rw-fixed");
      md.style.left = r.left + "px"; md.style.top = r.top + "px"; md.style.width = r.width + "px"; md.style.height = r.height + "px";
      mv = { sx: e.clientX, sy: e.clientY, x: r.left, y: r.top, w: r.width, moved: false, el: t };
      document.documentElement.classList.add("rw-busy");
      try { t.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ }
    });
    ov.addEventListener("pointermove", e => {
      if (!mv) return;
      const dx = e.clientX - mv.sx, dy = e.clientY - mv.sy;
      if (Math.abs(dx) + Math.abs(dy) > 2) mv.moved = true;
      md.style.left = Math.max(60 - mv.w, Math.min(vw() - 60, mv.x + dx)) + "px"; // 화면 밖으로 나가도 60px은 보이게
      md.style.top = Math.max(0, Math.min(vh() - 40, mv.y + dy)) + "px";
      place();
    });
    const mvEnd = () => { if (!mv) return; if (mv.moved) justDragged = Date.now(); mv = null; document.documentElement.classList.remove("rw-busy"); };
    ov.addEventListener("pointerup", mvEnd);
    ov.addEventListener("pointercancel", mvEnd);
    ov.addEventListener("lostpointercapture", mvEnd, true);

    const end = () => {
      if (!drag) return;
      if (drag.moved) {
        const r = md.getBoundingClientRect(), k = keyOf(ov);
        if (k) { sizes[k] = { w: Math.round(r.width), h: Math.round(r.height) }; saveSizes(); }
        justDragged = Date.now();
      }
      drag = null; document.documentElement.classList.remove("rw-busy");
    };
    frame.addEventListener("pointerup", end);
    frame.addEventListener("pointercancel", end);
    frame.addEventListener("lostpointercapture", end);
  }

  // 끈 직후의 클릭은 무시(바깥 어두운 곳에서 놓아도 창이 닫히지 않게)
  let justDragged = 0;
  document.addEventListener("click", e => { if (Date.now() - justDragged < 120) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);


  // 스크롤하는 동안만 .sb-on을 붙였다가 멈추면 뗌 → 스크롤바가 나타났다 서서히 사라짐(안쪽 목록·글상자 포함, 복사하기 창도 해당)
  const SB_MS = 900;
  document.addEventListener("scroll", e => {
    const t = e.target;
    if (!t || t.nodeType !== 1 || !t.closest || !t.closest(".patch-overlay")) return;
    t.classList.add("sb-on"); clearTimeout(t.__sbT);
    t.__sbT = setTimeout(() => t.classList.remove("sb-on"), SB_MS);
  }, true);

  document.querySelectorAll(".patch-overlay").forEach(attach);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType === 1 && n.classList.contains("patch-overlay")) attach(n);
  }))).observe(document.body, { childList: true });
})();
