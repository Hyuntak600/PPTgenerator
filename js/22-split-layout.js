"use strict";

// 편집 화면 배치 손질. 기존 js는 고치지 않고, PPTgenerator.html에서 21-window-resize.js 뒤에 <script> 한 줄.
//  1) 슬라이드 카드를 '슬라이드 구성' 칸 너비에 꽉 채움(양옆 회색 여백 제거)
//  2) 원고 조각 칸·슬라이드 칸의 스크롤바: 작은 창들과 똑같이 스크롤할 때만 얇게 나타났다가 사라짐
//  3) 두 칸 사이의 선을 끌어서 화면 비율 바꾸기(이 브라우저에 기억, 선을 두 번 누르면 처음 비율)
(function initSplitLayout() {
  const wrap = document.querySelector(".wrap"), leftEl = document.getElementById("left");
  const rightWrap = document.querySelector(".right-wrap");
  if (!wrap || !leftEl || !rightWrap) return;
  const root = document.documentElement, KEY = "subtitleSplitRatio", MIN_PX = 320, SB_MS = 900;
  const areas = [".left", ".right"];
  const sel = suffix => areas.map(a => a + suffix + "," + a + " *" + suffix).join(",");

  const css = document.createElement("style");
  css.textContent = [
    // 1) 꽉 채우기
    "#right .slide-block,#right .slide-block .row,#right .slide-check{max-width:none;}",
    "html:not([data-view=slides]) #right{padding-left:6px; padding-right:6px;}",
    // 2) 스크롤바
    sel("") + "{scrollbar-width:thin; scrollbar-color:transparent transparent;}",
    sel(".sb-on") + "{scrollbar-color:color-mix(in srgb,var(--ink) 38%,transparent) transparent;}",
    "@supports selector(::-webkit-scrollbar){" + sel("") + "," + sel(".sb-on") + "{scrollbar-width:auto; scrollbar-color:auto;}}",
    sel("::-webkit-scrollbar") + "{width:11px; height:11px; background:transparent;}",
    sel("::-webkit-scrollbar-button") + "{display:none; width:0; height:0;}",
    sel("::-webkit-scrollbar-track") + "," + sel("::-webkit-scrollbar-corner") + "{background:transparent;}",
    sel("::-webkit-scrollbar-thumb") + "{background-color:transparent; border:3px solid transparent; background-clip:padding-box; border-radius:99px;}",
    sel(".sb-on::-webkit-scrollbar-thumb") + "{background-color:color-mix(in srgb,var(--ink) 38%,transparent);}",
    // 3) 분할선
    ".sp-bar{flex:none; position:relative; z-index:6; width:9px; margin:0 -4px; cursor:col-resize; touch-action:none;}",
    ".sp-bar::after{content:''; position:absolute; top:0; bottom:0; left:3px; width:3px; background:var(--accent); opacity:0; transition:opacity .15s;}",
    ".sp-bar:hover::after,.sp-bar:focus-visible::after,.sp-bar.drag::after{opacity:.7;}",
    "html.sp-busy,html.sp-busy *{cursor:col-resize !important; -webkit-user-select:none !important; user-select:none !important;}",
    "@media (min-width:861px){",
    "  html.sp-set:not([data-view=slides]) .right-wrap{width:clamp(" + MIN_PX + "px, var(--sp-w), calc(100% - " + MIN_PX + "px));}",
    "  html:not([data-view=slides]) .left{overflow-x:auto;}", // 왼쪽을 좁히면 언어 칸은 옆으로 스크롤
    "}",
    "@media (max-width:860px){.sp-bar{display:none;}}",
    "html[data-view=slides] .sp-bar{display:none;}",
  ].join("\n");
  document.head.appendChild(css);

  // 스크롤하는 동안만 .sb-on
  document.addEventListener("scroll", e => {
    const t = e.target;
    if (!t || t.nodeType !== 1 || !t.closest(areas.join(","))) return;
    t.classList.add("sb-on"); clearTimeout(t.__spT);
    t.__spT = setTimeout(() => t.classList.remove("sb-on"), SB_MS);
  }, true);

  const bar = document.createElement("div");
  bar.className = "sp-bar"; bar.tabIndex = 0;
  bar.setAttribute("role", "separator"); bar.setAttribute("aria-orientation", "vertical");
  bar.title = "끌어서 화면 비율 바꾸기 (두 번 누르면 처음 비율)";
  wrap.insertBefore(bar, rightWrap);

  let ratio = 0; // 오른쪽 칸이 차지하는 비율. 0 = 처음 비율
  function apply(r) {
    ratio = r;
    root.classList.toggle("sp-set", r > 0);
    if (r > 0) root.style.setProperty("--sp-w", (r * 100).toFixed(2) + "%"); else root.style.removeProperty("--sp-w");
  }
  function fromRightWidth(px) {
    const W = wrap.clientWidth;
    apply(Math.max(MIN_PX, Math.min(px, W - MIN_PX)) / W);
  }
  function commit() {
    try { if (ratio > 0) localStorage.setItem(KEY, String(ratio)); else localStorage.removeItem(KEY); } catch (e) { /* 이번 화면에는 적용됨 */ }
    window.dispatchEvent(new Event("resize")); // 조각 높이·번호 다시 맞춤
    if (typeof recomputeAllFits === "function") recomputeAllFits();
  }
  try { const v = parseFloat(localStorage.getItem(KEY)); if (v > 0 && v < 1) apply(v); } catch (e) { /* 처음 비율 */ }

  let drag = null;
  bar.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    drag = { sx: e.clientX, w: rightWrap.getBoundingClientRect().width, moved: false };
    bar.classList.add("drag"); root.classList.add("sp-busy");
    try { bar.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ }
  });
  bar.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    if (Math.abs(dx) > 2) drag.moved = true;
    if (drag.moved) fromRightWidth(drag.w - dx);
  });
  const end = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null; bar.classList.remove("drag"); root.classList.remove("sp-busy");
    if (moved) commit();
  };
  bar.addEventListener("pointerup", end);
  bar.addEventListener("pointercancel", end);
  bar.addEventListener("lostpointercapture", end);
  bar.addEventListener("dblclick", () => { apply(0); commit(); });
  bar.addEventListener("keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    fromRightWidth(rightWrap.getBoundingClientRect().width + (e.key === "ArrowLeft" ? 40 : -40));
    commit();
  });
})();
