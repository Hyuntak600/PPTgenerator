"use strict";

// 복사하기 창을 "진짜 창"처럼: 처음부터 더 크게 열리고, 제목줄을 잡고 옮기고, 가장자리·모서리를 잡고 끌어서 크기를 바꿔요.
//  - 슬라이드 만들기 모드와 성경 DB 모드의 복사 창에 똑같이 적용돼요(둘 다 #copyOverlay).
//  - 크기·위치는 이 브라우저에 기억해요(다음에 열면 그대로). 제목을 두 번 누르면 처음 크기·위치로 돌아가요.
//  - 끌다가 마우스를 놓은 자리가 바깥 어두운 곳이어도 창이 닫히지 않아요.
//  - app.js·PPTgenerator.html의 기존 코드는 고치지 않아요(CSS는 이 파일이 직접 넣어요).
(function initCopyWindow() {
  const overlay = document.getElementById("copyOverlay");
  const modal = overlay && overlay.querySelector(".copy-modal");
  if (!overlay || !modal) return;
  const KEY = "subtitleCopyWin", MIN_W = 420, MIN_H = 300, KEEP = 80; // KEEP: 화면 밖으로 나가도 이만큼은 보이게

  const css = document.createElement("style");
  css.textContent = [
    "#copyOverlay.cw-on .copy-modal{position:fixed !important; display:flex !important; flex-direction:column; overflow:hidden !important; max-width:none !important; max-height:none !important; margin:0; box-sizing:border-box;}",
    "#copyOverlay.cw-on .copy-modal > *{flex:none;}",
    "#copyOverlay.cw-on .copy-modal > .copy-text{flex:1 1 auto; height:auto !important; min-height:0 !important; resize:none !important; font-size:.95rem !important; line-height:1.55 !important;}",
    // 창 위쪽 전체를 제목줄로: 가로 끝까지 꽉 차는 띠, 어디를 잡아도 창이 옮겨져요
    // 좌우 여백은 변수(--cw-pl, --cw-pr)로: 성경 번호 칸이 있을 때 20-copy-gutter.js가 바꿔요
    "#copyOverlay.cw-on .copy-modal{padding:0 var(--cw-pr,24px) 20px var(--cw-pl,24px) !important;}",
    "#copyOverlay.cw-on .copy-modal > h2{display:flex; align-items:center; gap:6px; margin:0 calc(-1 * var(--cw-pr,24px)) 12px calc(-1 * var(--cw-pl,24px)) !important; padding:7px 18px 6px !important; font-size:.95rem !important; cursor:move; -webkit-user-select:none; user-select:none; background:color-mix(in srgb,var(--ink) 3.5%,transparent); border-bottom:.5px solid color-mix(in srgb,var(--ink) 14%,transparent);}",
    "#copyOverlay.cw-on .copy-modal > h2::after{content:'⠿'; color:var(--sub); font-weight:400; opacity:.55; font-size:.95em; line-height:1;}",
    "#copyOverlay.cw-on .copy-modal > h2:active{background:color-mix(in srgb,var(--ink) 6%,transparent);}",
    // 버튼 줄은 항상 창 오른쪽 아래에 고정. (크기 조절 손잡이가 창 맨 끝에 붙어서 :last-child 규칙이 안 먹으므로 :last-child에 기대지 않음)
    "#copyOverlay.cw-on .copy-modal > .patch-actions,#copyOverlay.cw-on .copy-modal > .copy-actions{position:static !important; justify-content:flex-end !important; gap:8px; margin:12px 0 0 !important; padding:0 !important; background:none !important; box-shadow:none !important; -webkit-backdrop-filter:none !important; backdrop-filter:none !important;}",
    "#copyOverlay.cw-on.cw-busy{-webkit-user-select:none; user-select:none;}",
    "#copyOverlay .cw-h{position:absolute; z-index:20; touch-action:none;}",
    "#copyOverlay .cw-h[data-d=n]{top:0; left:14px; right:14px; height:7px; cursor:ns-resize;}",
    "#copyOverlay .cw-h[data-d=s]{bottom:0; left:14px; right:14px; height:7px; cursor:ns-resize;}",
    "#copyOverlay .cw-h[data-d=e]{right:0; top:14px; bottom:14px; width:7px; cursor:ew-resize;}",
    "#copyOverlay .cw-h[data-d=w]{left:0; top:14px; bottom:14px; width:7px; cursor:ew-resize;}",
    "#copyOverlay .cw-h[data-d=nw]{top:0; left:0; width:14px; height:14px; cursor:nwse-resize;}",
    "#copyOverlay .cw-h[data-d=se]{bottom:0; right:0; width:14px; height:14px; cursor:nwse-resize;}",
    "#copyOverlay .cw-h[data-d=ne]{top:0; right:0; width:14px; height:14px; cursor:nesw-resize;}",
    "#copyOverlay .cw-h[data-d=sw]{bottom:0; left:0; width:14px; height:14px; cursor:nesw-resize;}",
  ].join("\n");
  document.head.appendChild(css);

  ["n", "s", "e", "w", "nw", "ne", "sw", "se"].forEach(d => { const h = document.createElement("div"); h.className = "cw-h"; h.dataset.d = d; modal.appendChild(h); });

  const vw = () => document.documentElement.clientWidth, vh = () => document.documentElement.clientHeight;
  let g = null; // { x, y, w, h } (px)
  const defaults = () => { const w = Math.min(940, Math.round(vw() * 0.92)), h = Math.min(780, Math.round(vh() * 0.84)); return { w, h, x: Math.round((vw() - w) / 2), y: Math.round((vh() - h) / 2) }; };
  function clamp(o) {
    const w = Math.max(Math.min(MIN_W, vw()), Math.min(o.w, vw())), h = Math.max(Math.min(MIN_H, vh()), Math.min(o.h, vh()));
    return { w, h, x: Math.min(vw() - KEEP, Math.max(KEEP - w, o.x)), y: Math.min(vh() - 40, Math.max(0, o.y)) };
  }
  function put() { modal.style.left = g.x + "px"; modal.style.top = g.y + "px"; modal.style.width = g.w + "px"; modal.style.height = g.h + "px"; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch (e) { /* 못 남겨도 이번 화면에서는 적용됨 */ } }
  function load() {
    try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && [o.x, o.y, o.w, o.h].every(Number.isFinite)) return clamp(o); } catch (e) { /* 저장값이 없으면 기본 */ }
    return null;
  }
  function onOpen() { overlay.classList.add("cw-on"); g = load() || clamp(defaults()); put(); }

  // 열릴 때마다 크기·위치를 적용(app.js가 .open 클래스를 붙이는 순간)
  let wasOpen = overlay.classList.contains("open");
  new MutationObserver(() => { const now = overlay.classList.contains("open"); if (now && !wasOpen) onOpen(); wasOpen = now; }).observe(overlay, { attributes: true, attributeFilter: ["class"] });
  if (wasOpen) onOpen();
  window.addEventListener("resize", () => { if (g && overlay.classList.contains("open")) { g = clamp(g); put(); } });

  // 끌기(이동·크기 조절)
  let drag = null, justDragged = false;
  function start(e, mode) {
    if (e.button !== undefined && e.button !== 0) return;
    drag = { mode, sx: e.clientX, sy: e.clientY, o: { ...g }, moved: false };
    overlay.classList.add("cw-busy");
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ }
    e.preventDefault();
  }
  modal.addEventListener("pointerdown", e => {
    const h = e.target.closest && e.target.closest(".cw-h");
    if (h) { start(e, h.dataset.d); return; }
    const t = e.target.closest && e.target.closest("h2, .patch-sub");
    if (t && t.parentElement === modal) start(e, "move");
  });
  modal.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, o = drag.o, m = drag.mode;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    if (m === "move") { g = clamp({ w: o.w, h: o.h, x: o.x + dx, y: o.y + dy }); put(); return; }
    let x = o.x, y = o.y, w = o.w, h = o.h;
    const minW = Math.min(MIN_W, vw()), minH = Math.min(MIN_H, vh());
    if (m.includes("e")) w = Math.min(Math.max(minW, o.w + dx), vw() - o.x);
    if (m.includes("s")) h = Math.min(Math.max(minH, o.h + dy), vh() - o.y);
    if (m.includes("w")) { const nw = Math.max(minW, o.w - dx); x = o.x + o.w - nw; w = nw; }
    if (m.includes("n")) { const nh = Math.max(minH, o.h - dy); y = Math.max(0, o.y + o.h - nh); h = o.y + o.h - y; }
    g = { x, y, w, h }; put();
  });
  const end = () => {
    if (!drag) return;
    if (drag.moved) { justDragged = true; setTimeout(() => { justDragged = false; }, 80); save(); }
    drag = null; overlay.classList.remove("cw-busy");
  };
  modal.addEventListener("pointerup", end);
  modal.addEventListener("pointercancel", end);
  modal.addEventListener("lostpointercapture", end);

  // 끌다가 놓은 자리가 바깥 어두운 곳이어도 창이 닫히지 않게(app.js는 어두운 곳을 누르면 닫음)
  overlay.addEventListener("click", e => { if (justDragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // 제목 더블클릭 → 처음 크기·위치로 (포인터를 붙잡고 있으면 dblclick 대상이 창 전체로 바뀌어서, 눌린 시각으로 직접 판단)
  let lastTitleDown = 0;
  function resetWin() { g = clamp(defaults()); put(); save(); }
  modal.addEventListener("pointerdown", e => {
    const t = e.target.closest && e.target.closest("h2");
    if (!t || t.parentElement !== modal) return;
    const now = Date.now();
    if (now - lastTitleDown < 400) { lastTitleDown = 0; drag = null; overlay.classList.remove("cw-busy"); resetWin(); } else lastTitleDown = now;
  });
})();
