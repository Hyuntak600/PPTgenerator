"use strict";

// 말풍선 통일: 버튼·토글·구절 알약 등에 마우스를 올리면 브라우저 기본 설명창(title) 대신 앱 디자인의 말풍선을 보여 준다.
//  - 올리는 순간 title 글자를 잠깐 data-tipsrc로 옮겨 기본 설명창이 뜨지 않게 하고, 벗어나면 title을 되돌려 놓는다
//    (그래서 화면 언어 전환·스크린리더 같은 title을 읽는 기능은 그대로 동작함)
//  - 마우스는 0.35초 머물면, 키보드 포커스(Tab)는 바로 보임. 스크롤·클릭·키 입력·창 이탈 시 사라짐
//  - 글자는 줄바꿈(\n)을 그대로 살려 보여 줌. 화면 아래가 모자라면 위쪽에 뜸
(function initTooltip() {
  const DELAY = 350;
  let tip = null, cur = null, timer = 0;

  function ensure() {
    if (tip) return tip;
    tip = document.createElement("div"); tip.className = "tip-pop"; tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);
    return tip;
  }
  function stash(el) { // title → data-tipsrc (기본 설명창 막기). 이미 옮겨 둔 값이 있으면 그 값
    const t = el.getAttribute("title");
    if (t === null) return el.dataset.tipsrc || "";
    el.dataset.tipsrc = t; el.removeAttribute("title");
    return t;
  }
  function restore(el) {
    if (!el || el.dataset.tipsrc === undefined) return;
    if (!el.hasAttribute("title")) el.setAttribute("title", el.dataset.tipsrc); // 그 사이 스크립트가 새 title을 넣었으면 그것을 살림
    delete el.dataset.tipsrc;
  }
  function hide() { clearTimeout(timer); if (tip) tip.classList.remove("on"); }
  function leave() { hide(); restore(cur); cur = null; }

  function show(el, text) {
    if (!el.isConnected || !text) return;
    const t = ensure();
    t.textContent = text; t.style.left = "0px"; t.style.top = "0px"; t.classList.remove("on");
    const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, pad = 8;
    let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
    x = Math.max(pad, Math.min(x, window.innerWidth - w - pad));
    if (y + h > window.innerHeight - pad) y = r.top - h - 8;      // 아래가 모자라면 위쪽에
    y = Math.max(pad, y);
    t.style.left = Math.round(x) + "px"; t.style.top = Math.round(y) + "px";
    requestAnimationFrame(() => { if (cur === el) t.classList.add("on"); });
  }
  function enter(el, now) {
    if (el === cur) return;
    leave();
    if (!el) return;
    const text = stash(el);
    if (!text) { restore(el); return; }
    cur = el;
    if (now) show(el, text); else timer = setTimeout(() => show(el, text), DELAY);
  }

  document.addEventListener("mouseover", e => {
    const el = e.target.closest && e.target.closest("[title],[data-tipsrc]");
    enter(el, false);
  }, true);
  document.addEventListener("mouseout", e => { if (cur && !(e.relatedTarget && cur.contains(e.relatedTarget))) leave(); }, true);
  document.addEventListener("focusin", e => {
    const el = e.target.closest && e.target.closest("[title],[data-tipsrc]");
    if (el && el.matches && el.matches(":focus-visible")) enter(el, true);
  });
  document.addEventListener("focusout", () => leave());
  ["mousedown", "wheel", "keydown", "scroll", "touchstart"].forEach(n => document.addEventListener(n, () => { if (cur) leave(); }, true));
  window.addEventListener("blur", leave);
  window.addEventListener("resize", leave);
})();
