"use strict";
// 자동 생성 파일 — 직접 고치지 말고 src/ 의 파일을 고친 뒤 python3 build.py 를 실행하세요.

/* ===== src/00-config.js ===== */

// 앱 공통 설정. 다른 js보다 먼저 불러와요(PPTgenerator.html에서 맨 앞).
// 관리자 이메일은 여기 한 곳만 고치면 안내 창(<admin-email>)과 영어 안내 문구에 함께 반영돼요.
window.APP_CONFIG = Object.freeze({
  adminEmail: "sht0230@naver.com",
});

// 안내 글 안의 <admin-email></admin-email> 자리에 관리자 이메일을 글자로 채워 넣는다.
if (window.customElements && !customElements.get("admin-email")) {
  customElements.define("admin-email", class extends HTMLElement {
    connectedCallback() { this.textContent = window.APP_CONFIG.adminEmail; }
  });
}

// 어떤 컴퓨터·브라우저로 열었는지 한 번 알아 둔다(이 화면 안에서만 쓰고 어디로도 보내지 않아요).
// APP_ENV.mac / .safari 는 안내 문구를 가려 보여 줄 때 쓰고, <html data-os data-browser> 로도 남겨 CSS에서 쓸 수 있어요.
window.APP_ENV = (function () {
  const ua = navigator.userAgent || "", plat = navigator.platform || "";
  const touch = (navigator.maxTouchPoints || 0) > 1; // 아이패드는 "Macintosh"라고 알려 오므로 터치로 걸러 냄
  const mac = /Mac/i.test(plat) && !touch && !/iPhone|iPad|iPod/.test(ua);
  const win = /Win/i.test(plat);
  const safari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|CriOS|FxiOS|EdgiOS|Edg\/|OPR\/|Android/.test(ua);
  const firefox = /Firefox\//.test(ua);
  const env = Object.freeze({ mac, win, safari, firefox, chromium: !safari && !firefox && /Chrome\/|Chromium\/|Edg\//.test(ua) });
  try {
    document.documentElement.setAttribute("data-os", mac ? "mac" : win ? "win" : "other");
    document.documentElement.setAttribute("data-browser", safari ? "safari" : firefox ? "firefox" : env.chromium ? "chromium" : "other");
  } catch (e) { /* 표시만 못 남길 뿐 동작에는 영향 없음 */ }
  return env;
})();

// 사파리는 한동안 안 열면 이 사이트의 저장 데이터(원고·수정한 성경 구절)를 지울 수 있어서, 처음 한 번만 알려 준다.
(function safariStorageNote() {
  if (!window.APP_ENV.safari) return;
  const KEY = "subtitleTool_safariNoteSeen";
  try { if (localStorage.getItem(KEY)) return; } catch (e) { return; }
  setTimeout(() => {
    if (typeof showToast !== "function") return;
    showToast("사파리는 일주일 넘게 안 열면 저장 데이터가 지워질 수 있어요. 수정한 구절은 그때그때 DB 코드로 보내 주세요.", false, 9000);
    try { localStorage.setItem(KEY, "1"); } catch (e) { /* 못 남겨도 다음에 한 번 더 보일 뿐 */ }
  }, 3500);
})();
;

/* ===== src/01-core.js ===== */

// ---------------------------------------------------------------------
// 아이콘(PPTgenerator.html 맨 위의 SVG 스프라이트) · 확인 시트
// icon("info") → 글자 색을 따라가는 단색 선 아이콘 마크업. 버튼 글자를 JS로 바꿀 때 innerHTML에 넣어 씀
// macConfirm(메시지, {title, ok, cancel, danger}) → Promise<boolean>: 브라우저 기본 confirm() 대신 맥 시트 창
//   danger:true 면 확인 버튼이 빨갛고, 처음 포커스는 취소에 놓임(Enter로 실수로 지우는 일을 막음). Esc·바깥 클릭 = 취소
// ---------------------------------------------------------------------
// 한글 등 조합(IME) 입력 중인 키인지: 크롬은 isComposing, 사파리는 조합을 확정하는 Enter가 isComposing=false 로 오고 keyCode 229 로만 알 수 있음
const imeBusy = e => !!e.isComposing || e.keyCode === 229;
const icon = name => '<svg class="ic ic-' + name + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
function macConfirm(message, o) {
  o = o || {};
  return new Promise(resolve => {
    const prev = document.activeElement;
    const ov = document.createElement("div"); ov.className = "patch-overlay mc-overlay";
    const md = document.createElement("div"); md.className = "patch-modal mc-sheet";
    md.setAttribute("role", "alertdialog"); md.setAttribute("aria-modal", "true"); md.tabIndex = -1;
    const id = "mc" + (++macConfirm._n);
    if (o.title) { const h = document.createElement("h2"); h.className = "mc-title"; h.id = id + "t"; h.textContent = o.title; md.appendChild(h); md.setAttribute("aria-labelledby", id + "t"); }
    const msg = document.createElement("div"); msg.className = "mc-msg"; msg.id = id + "m"; msg.textContent = message; md.appendChild(msg);
    md.setAttribute("aria-describedby", id + "m");
    const act = document.createElement("div"); act.className = "copy-actions";
    const no = document.createElement("button"); no.type = "button"; no.className = "btn"; no.textContent = o.cancel || "취소";
    const yes = document.createElement("button"); yes.type = "button"; yes.className = "btn " + (o.danger ? "mc-danger" : "primary"); yes.textContent = o.ok || "확인";
    act.append(no, yes); md.appendChild(act); ov.appendChild(md); document.body.appendChild(ov);
    let done = false;
    function finish(v) {
      if (done) return; done = true;
      ov.removeEventListener("keydown", onKey, true);
      ov.remove();
      try { if (prev && prev.focus) prev.focus(); } catch (e) { /* 포커스를 돌려줄 수 없어도 무시 */ }
      resolve(v);
    }
    function onKey(e) {
      e.stopPropagation(); // 창이 떠 있는 동안 Ctrl+Z·Delete 같은 단축키가 뒤쪽 화면에 닿지 않게
      if (e.key === "Escape") { e.preventDefault(); finish(false); }
      else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === no ? yes : no).focus(); } // 두 버튼 사이에서만 포커스가 돎
    }
    ov.addEventListener("keydown", onKey, true);
    no.addEventListener("click", () => finish(false));
    yes.addEventListener("click", () => finish(true));
    ov.addEventListener("click", e => { if (e.target === ov) finish(false); }); // 11-modal-guard가 "바깥에서 눌러 안에서 뗀" 경우를 걸러 줌
    requestAnimationFrame(() => { ov.classList.add("open"); (o.danger ? no : yes).focus(); });
  });
}
macConfirm._n = 0;

// ---------------------------------------------------------------------
// 패치 노트 모달: 처음 열 때(또는 "다시 보지 않기"를 체크하지 않은 경우) 자동으로 표시
// ---------------------------------------------------------------------
(function initPatchNotes() {
  const overlay = document.getElementById("patchOverlay");
  const closeBtn = document.getElementById("patchCloseBtn");
  const reopenBtn = document.getElementById("patchReopenBtn");

  // 시작 안내 창: 이 브라우저에서 "진짜 처음" 연 사람에게만 한 번 저절로 뜬다(위쪽 [시작 안내] 버튼으로는 언제든 다시 볼 수 있음).
  //  - 처음인지는 아래 VISIT_KEY로 판단하고, 창이 뜨는 순간 바로 기억해서 닫기·Esc·새로고침을 해도 다시 뜨지 않음
  //  - 예전에 이 앱을 쓴 흔적(저장된 슬라이드 · 예전 안내 창 기록)이 있으면 처음이 아닌 것으로 봄
  //  - 이 판단 결과를 window.__firstVisit 으로 내보내서, 패치노트 창(21-patch-notes.js)도 같은 사람에게만 뜸
  //  - 저장소를 못 쓰는 환경(시크릿 창 등)에서는 처음인지 알 수 없으므로 저절로 뜨지 않음. 키는 "로컬 데이터 지우기"(subtitleTool_ 계열)가 지우지 않음
  const SEEN_KEY = "subtitleStartGuideSeen", NEVER = "never";
  function isHidden() { try { return localStorage.getItem(SEEN_KEY) === NEVER; } catch (e) { return false; } }
  function hideForever() { try { localStorage.setItem(SEEN_KEY, NEVER); } catch (e) { /* 못 남기면 다음에도 뜰 뿐 */ } }
  function openModal() {
    overlay.classList.add("open");
  }
  function closeModal() {
    overlay.classList.remove("open");
  }

  closeBtn.addEventListener("click", closeModal);
  // 성경 DB 모드에서는 이 버튼이 "사용 안내"(성경 DB용)로 바뀌어 DB 안내 창을 연다. 슬라이드 만들기 모드는 그대로 시작 안내
  reopenBtn.addEventListener("click", () => { if (appMode === "db") dbGuideOverlay.classList.add("open"); else openModal(); });
  overlay.addEventListener("click", e => { if (e.target === overlay) closeModal(); });
  const hideBtn = document.getElementById("patchHideBtn");
  if (hideBtn) hideBtn.addEventListener("click", () => {
    hideForever(); closeModal();
    if (typeof showToast === "function") showToast("이 안내 창은 이제 저절로 뜨지 않아요. 위쪽 [시작 안내]로 언제든 다시 볼 수 있어요.");
  });
  const VISIT_KEY = "subtitleFirstVisit";
  function checkFirstVisit() {
    try {
      if (localStorage.getItem(VISIT_KEY)) return false;
      // 예전부터 쓰던 흔적(저장된 원고 · 안내 창 기록)이 있으면 처음이 아님. 이때도 "다녀감"을 기록해 둬서,
      // 나중에 [모든 데이터 삭제]로 원고가 사라져도 처음 온 사람으로 바뀌지 않게 함
      const old = localStorage.getItem(SEEN_KEY) || localStorage.getItem("subtitlePatchNotesSeen") || localStorage.getItem("subtitleTool_state_v1");
      localStorage.setItem(VISIT_KEY, "1"); // 먼저 기억해 두면 이번에 어떻게 닫든 다음부터는 안 뜸
      return !old;
    } catch (e) { return false; }
  }
  window.__firstVisit = checkFirstVisit();
  if (window.__firstVisit) openModal(); // 진짜 처음 온 사람에게만
})();

// ---------------------------------------------------------------------
// 번역 서버(LibreTranslate) 설치 안내 모달: 헤더 버튼이나 연결 실패 배너의
// "설치 안내 보기" 버튼을 눌렀을 때만 열림(패치 노트처럼 자동으로 뜨지는 않음)
// ---------------------------------------------------------------------
(function initHowtoModal() {
  const overlay = document.getElementById("howtoOverlay");
  const closeBtn = document.getElementById("howtoCloseBtn");
  const reopenBtn = document.getElementById("howtoReopenBtn");
  const bannerLinkBtn = document.getElementById("ltStatusHowto");

  function openModal() { overlay.classList.add("open"); }
  function closeModal() { overlay.classList.remove("open"); }

  // 내 컴퓨터(OS)에 맞는 안내만 보이게: 맥이면 Mac, 그 밖에는 Windows가 처음 선택됨(위쪽 선택기로 바꿀 수 있음)
  const osSeg = document.getElementById("howtoOsSeg");
  function setOs(os) { overlay.dataset.hos = os; osSeg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.os === os)); }
  setOs(window.APP_ENV && window.APP_ENV.mac ? "mac" : "win");
  osSeg.addEventListener("click", e => { const b = e.target.closest("button"); if (b) setOs(b.dataset.os); });
  overlay.querySelectorAll(".howto-cmdcopy").forEach(btn => btn.addEventListener("click", () => {
    copyToClipboard(btn.previousElementSibling.textContent.trim(), "복사했어요.");
  }));

  closeBtn.addEventListener("click", closeModal);
  reopenBtn.addEventListener("click", openModal);
  bannerLinkBtn.addEventListener("click", openModal);
  overlay.addEventListener("click", e => { if (e.target === overlay) closeModal(); });
})();

// ---------------------------------------------------------------------
// 언어 설정: code(내부/CSS용) · label(표시명) · ltcode(LibreTranslate API 언어 코드)
// · color(PPT 강조색) · font(PPT용 폰트) — 원본 PPT_생성기.html의 배색 유지
// (최신 LibreTranslate는 중국어(간체)를 "zh-CN"이나 "zh"가 아니라 "zh-Hans"로 받음.
//  서버의 /languages 응답에 나오는 code 값과 반드시 일치해야 함)
// ---------------------------------------------------------------------
const LANG_META = {
  ko: { label: "한국어",    ltcode: "ko", color: "B23A5B", font: "맑은 고딕" },
  zh: { label: "中文",      ltcode: "zh-Hans", color: "1F8A70", font: "Microsoft YaHei" },
  en: { label: "English",   ltcode: "en", color: "2F5F8F", font: "Arial" },
  id: { label: "Indonesia", ltcode: "id", color: "A3781F", font: "Arial" },
};
const LANGS = Object.keys(LANG_META).map(code => ({ code, ...LANG_META[code] }));


const left = document.getElementById("left");
const right = document.getElementById("right");
const settingsMore = document.getElementById("settingsMore");
const tipsBar = document.getElementById("tipsBar");
let uid = 0;
const NON_BLANK = /\S/; // 공백뿐인 칸 판별: trim()처럼 새 문자열을 만들지 않고 첫 글자에서 멈춤
let refSelBox = null;   // 슬라이드 만들기 모드: 선택된 성경 줄(그 줄의 조각 하나)
let appMode = "slide";   // "slide"(슬라이드 만들기) | "db"(성경 DB)
let localWiped = false;   // 로컬 데이터 삭제를 시작하면 true: 이후 어떤 자동 저장도 다시 쓰지 않음
let dbCur = null;         // DB 모드에서 지금 화면에 올라와 있는 구절 {en,ch,v,vEnd(=지금 고른 범위), segs(범위 목록), active, units(절 이름표 번호→{en,ch,v}), starts} (불러오는 동안은 null → 저장 안 함)
let dbRefStr = "";        // DB 모드 슬라이드 왼쪽 위에 넣는 글자: "John (요한복음) 约翰福音 Yohanes 3:16" 

function labelOf(code) { return LANG_META[code].label; }
function ltcodeOf(code) { return LANG_META[code].ltcode; }

// ---------------------------------------------------------------------
// 참고 번역(gloss) — LibreTranslate(오픈소스, 자체 호스팅 번역기) API를 브라우저에서 직접 호출
// (아래 LIBRETRANSLATE_URL에 떠 있는 자체 서버의 POST /translate 엔드포인트를 호출함.
//  키 없이 열어둔 인스턴스라면 LIBRETRANSLATE_API_KEY는 빈 문자열로 두면 됨.
//  브라우저에서 다른 오리진으로 바로 fetch하는 구조이므로, 요청이 막히면 먼저
//  그 서버 쪽에서 CORS를 허용하고 있는지부터 확인할 것)
//
// 예전엔 매번 새로 번역을 호출했고, 특히 새로고침/복원 시 이미 번역해 둔
// 문장까지 전부 한꺼번에 다시 요청해서 느려졌다. 아래 세 가지로 체감 속도를 개선:
//  1) 캐시(localStorage에 저장) — 같은 문장은 다시 요청하지 않고 즉시 표시
//  2) 동시 요청 수 제한 — 한꺼번에 수십 건씩 쏘지 않고 몇 건씩만 순차 처리
//  3) 요청당 타임아웃 + 1회 재시도 — 응답이 없으면 무한정 기다리지 않고
//     일정 시간 후 포기, 실패 시 한 번만 더 시도
// ---------------------------------------------------------------------
function debounce(fn, delay) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}

// 1) 번역 결과 캐시(세션을 넘어 localStorage에 유지)
// 번역 엔진을 MyMemory → LibreTranslate로 바꾸면서 캐시 버전을 v2로 올림
// (v1에는 MyMemory가 만든 번역이 들어 있어, 그대로 재사용하면 서로 다른 엔진의
//  결과가 뒤섞이므로 새 키를 써서 자연스럽게 다시 번역하도록 함)
const GLOSS_CACHE_KEY = "subtitleTool_glossCache_v2";
const GLOSS_CACHE_MAX_ENTRIES = 1500; // 너무 커지지 않도록 상한
let glossCache = new Map();
try {
  const rawCache = localStorage.getItem(GLOSS_CACHE_KEY);
  if (rawCache) glossCache = new Map(Object.entries(JSON.parse(rawCache)));
} catch (e) {
  /* 캐시가 없거나 손상된 경우는 빈 캐시로 시작 */
}
function saveGlossCacheNow() {
  if (localWiped) return;
  try {
    // 오래된 항목부터 버려서 상한을 넘지 않게 함
    while (glossCache.size > GLOSS_CACHE_MAX_ENTRIES) {
      glossCache.delete(glossCache.keys().next().value);
    }
    localStorage.setItem(GLOSS_CACHE_KEY, JSON.stringify(Object.fromEntries(glossCache)));
  } catch (e) {
    /* 저장 공간이 없는 환경은 조용히 무시(캐시는 메모리에서만 동작) */
  }
}
const saveGlossCacheDebounced = debounce(saveGlossCacheNow, 3000); // 번역이 이어지는 동안 큰 캐시를 매번 다시 쓰지 않게

// 2) 동시 요청 수 제한 큐 (최대 N건 동시 진행)
function createLimiter(maxConcurrent) {
  let active = 0;
  const queue = [];
  function runNext() {
    if (active >= maxConcurrent || queue.length === 0) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    fn().then(resolve, reject).finally(() => {
      active--;
      runNext();
    });
  }
  return fn => new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject });
    runNext();
  });
}
const runLimitedTranslate = createLimiter(3);

// 3) 타임아웃 있는 fetch (지정 시간 내 응답 없으면 중단). options는 그대로 fetch에 전달됨
//    (LibreTranslate 호출에 필요한 method/headers/body를 얹을 수 있도록 GET 전용이던
//    이전 버전에서 확장함)
function fetchWithTimeout(url, ms, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}
;

/* ===== src/02-translate.js ===== */

// ---- LibreTranslate 서버 설정 ----
// 자체 호스팅한 서버 주소(끝에 "/"는 붙이지 않음).
// 로컬에서 `docker run -d -p 5000:5000 -e LT_LOAD_ONLY=en,ko,zh,id libretranslate/libretranslate` 로 띄웠다면 포트는 5000.
const LT_URL_KEY = "subtitleTool_ltUrl";
const LT_URL_DEFAULT = "http://localhost:5000";
let LIBRETRANSLATE_URL = LT_URL_DEFAULT; // 번역 서버 안내 창의 "서버 주소"에서 바꿀 수 있음(브라우저에 저장됨)
try {
  const savedUrl = localStorage.getItem(LT_URL_KEY);
  if (savedUrl && /^https?:\/\//i.test(savedUrl)) LIBRETRANSLATE_URL = savedUrl.replace(/\/+$/, "");
} catch (e) { /* 저장값을 못 읽으면 기본 주소 사용 */ }
// 서버를 --api-keys 옵션으로 띄워 키를 요구하는 경우에만 채우고, 그 외엔 빈 문자열로 둘 것.
const LIBRETRANSLATE_API_KEY = "";

// ---- 브라우저 내장 번역(Chrome Translator API) ----
// 크롬 138 이상·엣지 148 이상에는 번역기가 브라우저 안에 들어 있어서, Docker·서버 없이 이 화면에서 바로 번역할 수 있어요.
// 처음 한 번만 언어 모델을 받고(위쪽 번역 칩을 누르면 시작), 이후엔 인터넷 없이도 돼요.
// 이 방법이 안 되는 브라우저(사파리·파이어폭스 등)나 언어 쌍은 아래의 LibreTranslate 서버로 자동으로 넘어가요.
// 번역 결과 캐시(glossCache)는 예전과 똑같이 이 브라우저의 localStorage에 저장돼요(어느 엔진으로 번역하든 같은 곳).
const CH_OK = typeof window.Translator !== "undefined" && typeof Translator.availability === "function";
const chLang = c => (c === "zh-Hans" ? "zh" : c);
const chTr = new Map(), chMake = new Map();
const CH_NEED = [["zh-Hans", "en"], ["id", "en"], ["en", "ko"], ["ko", "en"]]; // 영어를 거치면 모든 쌍이 되므로 이 네 쌍이면 충분
const chUnav = new Map(); // "from>to" → 못 한다고 답을 받은 시각(잠깐만 기억: 번역 요청마다 availability()를 다시 부르지 않게)
async function chAvail(from, to) {
  const k = from + ">" + to, at = chUnav.get(k);
  if (at && Date.now() - at < 20000) return "unavailable";
  try {
    const s = await Translator.availability({ sourceLanguage: chLang(from), targetLanguage: chLang(to) });
    if (s === "unavailable") chUnav.set(k, Date.now()); else chUnav.delete(k);
    return s;
  } catch (e) { return "unavailable"; } // 오류는 기억하지 않음(잠깐의 오류가 계속 남지 않게)
}
const chProg = new Map(); // 모델 받는 중인 언어 쌍 "from>to" → 0~1 (다 받으면 1)
const chName = c => { const l = LANGS.find(x => x.ltcode === c); return l ? l.label : c; };
function chProgressActive() { return [...chProg.values()].some(v => v < 1); }
let chJob = null; // 번역 칩을 눌러 모델을 받는 동안의 작업 {keys:[받을 쌍들]} — 끝날 때까지 칩에 진행 상황을 계속 보여 줌
function chJobShow() {
  if (!chJob) return;
  const n = chJob.keys.length || 1, d = chJob.keys.filter(k => chTr.has(k)).length;
  const pct = Math.round(chJob.keys.reduce((a, k) => a + (chTr.has(k) ? 1 : Math.min(1, chProg.get(k) || 0)), 0) / n * 100);
  const detail = chJob.keys.map(k => { const [f, t] = k.split(">"); return chName(f) + "→" + chName(t) + " " + (chTr.has(k) ? "받음" : Math.round(Math.min(1, chProg.get(k) || 0) * 100) + "%"); }).join(" · ");
  ltInfo.chrome = "warn"; ltInfo.chromeText = "모델 받는 중 " + pct + "% (" + d + "/" + n + "개 끝) · " + detail; ltInfo.chromePct = pct;
  setLtChip("check", "번역 모델 받는 중 " + pct + "% (" + d + "/" + n + ")", detail);
}
function chProgressUpdate() { // 위쪽 칩 · 안내 창에 "얼마나 받았는지" 표시
  if (chJob) { chJobShow(); renderEngineInfo(); return; } // 받는 동안엔 한 모델이 끝나도 칩이 이전 글자로 돌아가지 않음
  const vals = [...chProg.values()]; if (!vals.length) return;
  const done = vals.every(v => v >= 1), pct = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 100);
  const detail = [...chProg.entries()].map(([k, v]) => { const [f, t] = k.split(">"); return chName(f) + "→" + chName(t) + " " + Math.round(v * 100) + "%"; }).join(" · ");
  ltInfo.chrome = done ? "check" : "warn";
  ltInfo.chromeText = done ? "받기 끝 · 확인 중..." : "모델 받는 중 " + pct + "% (" + detail + ")";
  ltInfo.chromePct = done ? -1 : pct;
  if (!done) setLtChip("check", "번역 모델 받는 중 " + pct + "%", detail);
  renderEngineInfo();
  if (done) setTimeout(() => { for (const [k, v] of [...chProg]) if (v >= 1) chProg.delete(k); ltInfo.chromePct = -1; renderEngineInfo(); checkLibreTranslateConnection(true); }, 1500);
}
const chWhy = new Map(); // 쌍별로 마지막에 본 availability 상태(번역이 안 될 때 원인 표시용)
const chErr = new Map(); // 모델 받기에 실패한 쌍 → 이유(안내 창에 그대로 보여 줌)
async function chGet(from, to, allowDownload) { // 쓸 수 있는 번역기를 돌려줌(없으면 null). 모델 받기는 allowDownload=true(번역 칩 → chPrepare)일 때만 시작하거나 기다림
  const k = from + ">" + to;
  if (chTr.has(k)) return chTr.get(k);
  const st = await chAvail(from, to);
  chWhy.set(k, "availability=" + st);
  if (st === "unavailable") return null;
  if (st !== "available") { // 아직 모델을 받아야 하는 쌍
    // 번역 요청(chTranslate)은 모델 받기를 새로 시작하지도, 끝나길 기다리지도 않고 바로 서버로 넘김:
    // 기다리면 받는 몇 분 동안 번역 대기열(동시 3건)이 모두 막히고, 칩과 상관없이 모델이 따로 받아지기도 했음
    if (!allowDownload) return null;
    if (!chMake.has(k) && !(navigator.userActivation && navigator.userActivation.isActive)) return null; // 새로 받기 시작은 사용자가 누른 직후에만 가능(이미 받는 중이면 그 작업을 그대로 기다림)
  }
  if (!chMake.has(k)) {
    if (st !== "available") { chProg.set(k, 0); chProgressUpdate(); }
    chMake.set(k, Translator.create({
      sourceLanguage: chLang(from), targetLanguage: chLang(to),
      monitor(m) { m.addEventListener("downloadprogress", e => { const f = e.total ? e.loaded / e.total : e.loaded; chProg.set(k, Math.min(1, Math.max(0, f || 0))); chProgressUpdate(); }); },
    }).then(t => { chTr.set(k, t); if (chProg.has(k)) { chProg.set(k, 1); chProgressUpdate(); } return t; })
      .catch(e => { chProg.delete(k); chErr.set(k, (e && e.name ? e.name + ": " : "") + (e && e.message ? e.message : "")); try { console.warn("[브라우저 번역] 모델 받기 실패 " + k, e); } catch (x) { /* 무시 */ } throw e; }).finally(() => chMake.delete(k)));
  }
  try { return await chMake.get(k); } catch (e) { return null; }
}
async function chRun(t, k, text) { // 번역기 하나로 번역. 실패하면 이유를 남기고, 망가졌을 수 있는 번역기는 버림(다음에 새로 만듦)
  try { return await t.translate(text); }
  catch (e) {
    chErr.set(k, "번역 오류: " + (e && e.name ? e.name + ": " : "") + (e && e.message ? e.message : ""));
    chTr.delete(k);
    try { console.warn("[브라우저 번역] 번역 오류 " + k, e); } catch (x) { /* 무시 */ }
    throw e;
  }
}
async function chTranslateOnce(text, from, to) {
  const t = await chGet(from, to);
  if (t) return chRun(t, from + ">" + to, text);
  if (from !== "en" && to !== "en") { // 바로 가는 쌍이 없으면 영어를 거쳐서(예: 중국어 → 영어 → 한국어)
    const a = await chGet(from, "en"), b = a && await chGet("en", to);
    if (a && b) return chRun(b, "en>" + to, await chRun(a, from + ">en", text));
  }
  return null;
}
async function chTranslate(text, from, to) { // 못 하면 null → 호출한 쪽이 서버로 넘어감. 번역기가 던진 오류는 한 번 더(새 번역기로) 시도
  if (!CH_OK) return null;
  try { return await chTranslateOnce(text, from, to); }
  catch (e) { return await chTranslateOnce(text, from, to); }
}
function chDiag(from, to) { // 안 될 때 어느 쌍이 왜 안 됐는지 한 줄로
  const ks = [from + ">" + to]; if (from !== "en" && to !== "en") ks.push(from + ">en", "en>" + to);
  return ks.map(k => k + " " + (chTr.has(k) ? "준비됨" : chWhy.get(k) || "확인 안 됨") + (chErr.get(k) ? " · " + chErr.get(k) : "")).join(" / ");
}
let chPairsLast = []; // 마지막으로 확인한 네 쌍의 상태 [{f,t,s}]
async function chStatus() { // "ready" 모두 준비됨 · "download" 받을 모델이 남음 · "partial" 일부 쌍은 이 브라우저가 못 함 · "none" 아예 안 됨
  if (!CH_OK) { chPairsLast = []; return "none"; }
  chPairsLast = await Promise.all(CH_NEED.map(async ([f, t]) => ({ f, t, s: chTr.has(f + ">" + t) ? "available" : await chAvail(f, t) })));
  const todo = chPairsLast.filter(p => p.s === "downloadable" || p.s === "downloading"), bad = chPairsLast.filter(p => p.s === "unavailable");
  if (todo.length) return "download";
  if (!bad.length) return "ready";
  return bad.length === chPairsLast.length ? "none" : "partial";
}
const chPairText = ps => ps.map(p => chName(p.f) + "→" + chName(p.t)).join(", ");
function chStatusText(st) { // 안내 창의 ① 줄 글자
  if (st === "ready") return "사용 가능(모델 받음)";
  if (st === "download") {
    const todo = chPairsLast.filter(p => p.s === "downloadable" || p.s === "downloading"), err = [...chErr.values()][0];
    return "받을 모델 " + todo.length + "개 남음: " + chPairText(todo) + " · 위쪽 번역 칩을 눌러 주세요(하나가 끝나면 화면 아무 곳이나 한 번 누를 때 다음 모델을 이어서 받아요)" + (err ? " · 마지막 오류: " + err : "");
  }
  const bad = chPairsLast.filter(p => p.s === "unavailable");
  if (st === "partial") return "일부 언어 쌍은 이 브라우저가 지원하지 않아요: " + chPairText(bad) + " (그 쌍은 서버가 맡아요)";
  return CH_OK ? "이 브라우저에서 지원하지 않아요: " + chPairText(bad) : "쓸 수 없음(데스크톱 Chrome 138 이상 · Edge 148 이상만 지원)";
}
let chPrepRun = null; // 모델 받기를 돌리는 중이면 그 Promise
function chPrepare(auto) { // 돌려주는 값: false = 이미 받는 중이라 새로 시작하지 않음(부른 쪽은 후속 작업을 건너뜀), 그 밖에는 true. auto = 자동 이어받기(안내 토스트를 줄임)
  if (chPrepRun) { if (!auto) showToast("번역 모델을 이미 받고 있어요. 끝나면 남은 모델은 아무 곳이나 한 번 누르면 이어서 받아요.", true); return Promise.resolve(false); }
  chPrepRun = chPrepareRun(auto).then(() => true, () => true).finally(() => { chPrepRun = null; chJob = null; for (const [k, v] of [...chProg]) if (v >= 1) chProg.delete(k); ltInfo.chromePct = -1; });
  return chPrepRun;
}
// 자동 이어받기: 브라우저는 모델 받기를 "사용자가 방금 누른 직후"에만 시작하게 허락해서(보안 규칙), 코드만으로는 다음 모델을 몰래 시작할 수 없어요.
// 그래서 한 모델이 끝나고 남은 게 있으면 "다음에 사용자가 화면 아무 곳이나 누르거나 키를 누르는 순간"에 자동으로 다음 모델을 이어서 받아요(번역 칩을 찾아 다시 누를 필요 없음).
// 오류로 멈춘 경우에는 자동으로 다시 시도하지 않아요(계속 실패하는 일을 막으려고).
let chAutoArmed = false, chAutoSaid = false;
function chAutoGo(e) {
  if (!chAutoArmed || chPrepRun || !(navigator.userActivation && navigator.userActivation.isActive)) return;
  chAutoOff();
  chPrepare(true).then(ok => { if (ok === false) return; checkLibreTranslateConnection(); retryAllGloss(); });
}
function chAutoOff() { chAutoArmed = false; ["pointerdown", "keydown", "touchend"].forEach(n => document.removeEventListener(n, chAutoGo, true)); }
function chArmAuto() { if (chAutoArmed) return; chAutoArmed = true; ["pointerdown", "keydown", "touchend"].forEach(n => document.addEventListener(n, chAutoGo, true)); }
async function chPrepareRun(auto) { // 번역 칩을 눌렀을 때: 모델을 하나씩 차례로 받음(여러 개를 한꺼번에 시작하면 브라우저가 클릭 한 번으로는 하나만 허락해서 나머지가 조용히 실패함)
  if (!CH_OK) return;
  chErr.clear(); chUnav.clear(); // 눌렀을 때는 "못 한다"는 기억을 버리고 새로 확인
  if (await chStatus() !== "download") { chAutoOff(); chAutoSaid = false; return; }
  if (!auto) showToast("번역 모델을 받기 시작해요. 처음 한 번만 걸려요.");
  chJob = { keys: chPairsLast.filter(p => p.s === "downloadable" || p.s === "downloading").map(p => p.f + ">" + p.t) };
  chJobShow(); renderEngineInfo(); // 첫 진행률이 오기 전에도 바로 "받는 중 0%"로 바뀌게
  let got = 0, errored = false;
  for (const p of chPairsLast) {
    if (p.s !== "downloadable" && p.s !== "downloading") continue;
    const t = await chGet(p.f, p.t, true);
    if (!t) { errored = chErr.has(p.f + ">" + p.t); break; } // 실패했거나 클릭 효력이 끝남: 남은 건 아래에서 이어받기를 걸어 둠
    got++;
  }
  if (await chStatus() === "download") {
    const n = chPairsLast.filter(p => p.s === "downloadable" || p.s === "downloading").length;
    if (!errored && got > 0) { // 하나라도 받았고 오류가 아니면: 다음 클릭·키 입력 때 자동으로 이어서 받음
      chArmAuto();
      if (!chAutoSaid) { chAutoSaid = true; showToast("번역 모델 " + n + "개가 남았어요. 아무 곳이나 한 번 누르거나 키를 누르면 이어서 받아요."); }
    } else {
      chAutoOff();
      showToast("받을 번역 모델이 " + n + "개 남았어요. 위쪽 번역 칩을 한 번 더 눌러 주세요.", true);
    }
  } else { chAutoOff(); chAutoSaid = false; showToast("번역 모델을 모두 받았어요."); }
}

// ---- 지금 어떤 번역 방식이 켜져 있는지: 번역 안내 창과 위쪽 칩에 같이 보여 줌 ----
const ltInfo = { chrome: "check", chromeText: "확인 중...", chromePct: -1, server: "check", serverText: "확인 중..." };
function renderEngineInfo() {
  const set = (id, st, text) => { const e = document.getElementById(id); if (e) { e.dataset.s = st; e.textContent = text; } };
  const chOk = ltInfo.chrome === "ok", svOk = ltInfo.server === "ok";
  set("ltEngChrome", ltInfo.chrome, ltInfo.chromeText);
  chromePackFill();
  const pb = document.getElementById("ltEngProg");
  if (pb) { const on = chProgressActive(); pb.hidden = !on; if (on) pb.value = ltInfo.chromePct >= 0 ? ltInfo.chromePct : 0; }
  set("ltEngServer", ltInfo.server, ltInfo.serverText);
  if (chOk) set("ltEngNow", "ok", "브라우저 내장 번역" + (svOk ? " (서버도 켜져 있어 못 하는 언어 쌍은 서버가 맡아요)" : ""));
  else if (svOk) set("ltEngNow", "ok", "번역 서버(LibreTranslate) · " + LIBRETRANSLATE_URL);
  else if (ltInfo.chrome === "check" || ltInfo.server === "check") set("ltEngNow", "check", "확인 중...");
  else set("ltEngNow", "down", "없음 — 번역만 빼고 모두 쓸 수 있어요");
  const tip = "내장 번역: " + ltInfo.chromeText + " · 서버: " + ltInfo.serverText;
  if (typeof ltChip !== "undefined" && ltChip) ltChip.title = tip + " · 눌러서 다시 확인";
}
// 안내 창 ① 브라우저 내장 번역 줄: "사용 가능" 같은 말 대신, 언어 팩(쌍)마다 받았는지/안 받았는지를 보여 줌
function chromePackFill() {
  const el = document.getElementById("ltEngChrome");
  if (!el || !CH_OK || !chPairsLast.length) return; // 아직 확인 전이거나 이 브라우저에 내장 번역기가 없으면 기본 글자 그대로
  const frag = document.createDocumentFragment();
  const sp = (t, cls) => { const n = document.createElement("span"); if (cls) n.className = cls; n.textContent = t; return n; };
  let todo = false;
  CH_NEED.forEach(([f, t], n) => {
    const k = f + ">" + t, p = chPairsLast.find(x => x.f === f && x.t === t), prog = chProg.get(k), err = chErr.get(k);
    let cls = "warn", text = "", tip = "";
    if (chTr.has(k) || (p && p.s === "available")) { cls = err ? "warn" : "ok"; text = err ? "받음 · 최근 번역 오류" : "받음"; tip = err || ""; }
    else if (prog !== undefined && prog < 1) { text = "받는 중 " + Math.round(prog * 100) + "%"; }
    else if (!p) { text = "확인 중..."; }
    else if (p.s === "downloading") { text = "받는 중"; }
    else if (p.s === "downloadable") { todo = true; text = err ? "받기 실패" : "안 받음"; tip = err || ""; }
    else { cls = "down"; text = "지원 안 함 (서버가 맡아요)"; }
    if (n) frag.appendChild(document.createTextNode(" · "));
    const pk = sp("", "pk");
    pk.append(sp(chName(f)), document.createTextNode(" → "), sp(chName(t)), document.createTextNode(" "));
    const st = sp(text, "pk-" + cls); if (tip) st.title = tip;
    pk.appendChild(st); frag.appendChild(pk);
  });
  if (todo) frag.appendChild(sp("안 받은 팩은 위쪽 번역 칩을 눌러 받아요 (한 번에 하나씩 받아져서 여러 번 눌러야 할 수 있어요)", "pk-hint"));
  el.textContent = ""; el.appendChild(frag);
}
// 안내 창을 열 때마다 최신 상태로 한 번 더 확인
["howtoReopenBtn", "ltStatusHowto"].forEach(id => {
  const b = document.getElementById(id);
  if (b) b.addEventListener("click", () => { chStatus().then(renderEngineInfo); if (!chProgressActive()) probeServer().then(renderEngineInfo); });
});
async function probeServer() { // 서버 상태만 조용히 알아봄(배너·칩은 건드리지 않음)
  try {
    const res = await fetchWithTimeout(`${LIBRETRANSLATE_URL}/languages`, 3000);
    if (!res.ok) { ltInfo.server = "down"; ltInfo.serverText = "오류 HTTP " + res.status + " · " + LIBRETRANSLATE_URL; return; }
    const langs = await res.json(), codes = new Set((Array.isArray(langs) ? langs : []).map(l => l && l.code));
    const miss = LANGS.filter(l => !codes.has(l.ltcode)).map(l => l.label);
    if (miss.length) { ltInfo.server = "warn"; ltInfo.serverText = "연결됨 · 없는 언어 모델: " + miss.join(", ") + " · " + LIBRETRANSLATE_URL; }
    else { ltInfo.server = "ok"; ltInfo.serverText = "연결됨 · " + LIBRETRANSLATE_URL; }
  } catch (e) { ltInfo.server = "down"; ltInfo.serverText = "꺼져 있음 · " + LIBRETRANSLATE_URL; }
}

// 개발자 도구를 열지 않아도 한눈에 알 수 있도록, 페이지를 열 때 서버 연결과
// 필요한 언어 모델(ko/zh/en/id) 설치 여부를 미리 확인해서 화면 상단에 띄워줌.
const ltBanner = document.getElementById("ltStatusBanner");
const ltBannerText = document.getElementById("ltStatusText");
let ltBannerTimer = null, ltFadeTimer = null;
// 안내 배너는 읽을 시간만 보여 주고, 그 뒤 1.6초에 걸쳐 서서히 사라진다(정상 3초 · 문제 안내 8초). 마우스를 올려 두면 사라지지 않음.
// 연결 상태는 위쪽 칩에 계속 남아 있어서, 배너가 사라져도 놓치지 않는다.
const LT_FADE_MS = 1600;
function armLtBannerTimer(ms) { clearTimeout(ltBannerTimer); ltBannerTimer = setTimeout(fadeLtBanner, ms); }
function showLtBanner(text, ok, detail) {
  clearTimeout(ltFadeTimer);
  ltBannerText.textContent = text;
  ltBanner.title = detail || "";
  ltBanner.classList.toggle("ok", !!ok);
  ltBanner.classList.remove("fade");
  ltBanner.classList.add("show");
  armLtBannerTimer(ok ? 3000 : 8000);
}
function fadeLtBanner() { // 서서히 투명해진 뒤 자리까지 접는다
  clearTimeout(ltBannerTimer); clearTimeout(ltFadeTimer);
  ltBanner.classList.add("fade");
  ltFadeTimer = setTimeout(hideLtBanner, LT_FADE_MS);
}
function hideLtBanner() { // 닫기 버튼은 바로 접음
  clearTimeout(ltBannerTimer); clearTimeout(ltFadeTimer);
  ltBanner.classList.remove("show", "fade");
}
function keepLtBanner() { // 사라지는 중이라도 마우스를 올리면 다시 또렷하게
  clearTimeout(ltBannerTimer); clearTimeout(ltFadeTimer);
  ltBanner.classList.remove("fade");
}
ltBanner.addEventListener("mouseenter", keepLtBanner);
ltBanner.addEventListener("mouseleave", () => { if (ltBanner.classList.contains("show")) armLtBannerTimer(3000); });
const ltChip = document.getElementById("ltChip");
function setLtChip(state, text, title) {
  ltChip.dataset.state = state;
  ltChip.lastElementChild.textContent = text;
  ltChip.title = (title ? title + " · " : "") + "눌러서 번역 서버 연결을 다시 확인";
}
// 맥이고 서버 주소가 5000번 포트인 경우(AirPlay 수신 모드와 충돌할 수 있음)
const macPort5000 = () => !!(window.APP_ENV && window.APP_ENV.mac) && /:5000(\/|$)/.test(LIBRETRANSLATE_URL);
let ltBusy = false;
// silent === true 이면 배너 없이 상단 칩만 갱신(주기 확인용). 클릭 이벤트가 넘어와도 silent로 취급하지 않음.
async function checkLibreTranslateConnection(silent) {
  silent = silent === true;
  if (ltBusy) return;
  ltBusy = true;
  const banner = (...a) => { if (!silent) showLtBanner(...a); };
  try {
    if (chJob || chProgressActive()) { chJobShow(); renderEngineInfo(); return; } // 모델을 받는 동안에는 진행률 표시를 덮어쓰지 않음
    const chs = await chStatus();
    ltInfo.chrome = chs === "ready" ? "ok" : chs === "none" ? "down" : "warn";
    ltInfo.chromeText = chStatusText(chs);
    if (chs === "ready" || chs === "download") {
      await probeServer(); renderEngineInfo();
      if (chs === "ready") {
        setLtChip("ok", "브라우저 번역 사용 중", "브라우저 내장 번역(서버 필요 없음)");
      } else {
        const n = chPairsLast.filter(p => p.s === "downloadable" || p.s === "downloading").length;
        setLtChip("warn", chAutoArmed ? "모델 " + n + "개 남음 · 아무 곳이나 누르면 이어받기" : "번역 모델 받기 · " + n + "개 남음 (눌러 주세요)", chStatusText(chs));
        banner("브라우저 내장 번역을 쓰려면 위쪽 번역 칩을 눌러 모델을 받아 주세요. 한 번에 하나씩 받아질 수 있어서, 남은 모델이 있으면 칩을 다시 눌러 주세요.");
      }
      renderEngineInfo();
      return;
    }
    ltInfo.server = "check"; renderEngineInfo();
    if (!silent) setLtChip("check", "번역 서버 확인 중");
    let res;
    try {
      res = await fetchWithTimeout(`${LIBRETRANSLATE_URL}/languages`, 5000);
    } catch (e) {
      ltInfo.server = "down"; ltInfo.serverText = "꺼져 있음 · " + LIBRETRANSLATE_URL; renderEngineInfo();
      setLtChip("down", "번역 서버 연결 안 됨", LIBRETRANSLATE_URL);
      const failDetail =
        `LibreTranslate 서버(${LIBRETRANSLATE_URL})에 연결할 수 없습니다. 서버가 켜져 있는지, ` +
        `주소가 맞는지, 서버 쪽 CORS 설정을 확인하세요. (${e && e.message ? e.message : e})`;
      // 사파리는 https로 연 페이지에서 http 주소(번역 서버)로의 요청을 막을 수 있어서, 이 경우만 따로 안내
      if (window.APP_ENV && window.APP_ENV.safari && location.protocol === "https:" && /^http:\/\//i.test(LIBRETRANSLATE_URL)) {
        banner(
          `사파리에서는 https 페이지가 http 번역 서버(${LIBRETRANSLATE_URL})에 연결하지 못할 수 있어요. 크롬으로 열어 보세요.`,
          false, failDetail
        );
      } else if (macPort5000()) {
        banner(`맥에서 번역 서버(${LIBRETRANSLATE_URL})에 연결되지 않았어요. 서버가 켜져 있는데도 안 되면 AirPlay 수신 모드를 꺼 보세요.`, false, failDetail);
      } else {
        banner(`번역 서버(${LIBRETRANSLATE_URL})에 연결되지 않았어요. 번역만 빼고 모두 쓸 수 있어요.`, false, failDetail);
      }
      return;
    }
    if (!res.ok) {
      ltInfo.server = "down"; ltInfo.serverText = "오류 HTTP " + res.status + " · " + LIBRETRANSLATE_URL; renderEngineInfo();
      setLtChip("down", "번역 서버 오류 " + res.status, LIBRETRANSLATE_URL);
      if (res.status === 403 && macPort5000()) { // 맥에서 5000번을 AirPlay 수신 모드가 쓰면 번역 서버 대신 403으로 답함
        banner("맥의 5000번 포트를 AirPlay 수신 모드가 쓰고 있는 것 같아요(HTTP 403). 시스템 설정 → 일반 → AirDrop 및 Handoff에서 AirPlay 수신 모드를 끄고 다시 확인해 주세요.");
      } else {
        banner(`LibreTranslate 서버(${LIBRETRANSLATE_URL})가 오류를 반환했습니다: HTTP ${res.status}`);
      }
      return;
    }
    let langs;
    try {
      langs = await res.json();
    } catch (e) {
      setLtChip("down", "번역 서버 응답 이상", LIBRETRANSLATE_URL);
      banner(`LibreTranslate 서버(${LIBRETRANSLATE_URL}) 응답을 해석할 수 없습니다(JSON 형식이 아님).`);
      return;
    }
    const codes = new Set((Array.isArray(langs) ? langs : []).map(l => l && l.code));
    const missingLabels = LANGS.filter(l => !codes.has(l.ltcode)).map(l => `${l.label}(${l.ltcode})`);
    if (missingLabels.length) {
      ltInfo.server = "warn"; ltInfo.serverText = "연결됨 · 없는 언어 모델: " + missingLabels.join(", ") + " · " + LIBRETRANSLATE_URL; renderEngineInfo();
      setLtChip("warn", "번역 서버 연결됨 · 언어 모델 부족", "없는 언어: " + missingLabels.join(", "));
      banner(
        `LibreTranslate 서버에는 연결됐지만 다음 언어 모델이 설치돼 있지 않습니다: ${missingLabels.join(", ")}. ` +
        `해당 언어의 참고번역/미리보기 번역은 계속 실패로 뜹니다(서버에 그 언어 모델을 설치해야 함).`
      );
      return;
    }
    ltInfo.server = "ok"; ltInfo.serverText = "연결됨 · " + LIBRETRANSLATE_URL; renderEngineInfo();
    setLtChip("ok", "번역 서버 연결됨", LIBRETRANSLATE_URL);
    hideLtBanner(); // 정상일 때는 배너를 띄우지 않고, 혹시 떠 있으면 바로 접음
    // 연결이 정상일 때는 배너를 띄우지 않아요(위쪽 칩의 초록 점으로만 보여 줌). 문제가 있을 때만 배너가 떠요.
  } finally {
    ltBusy = false;
  }
}
// 연결 상태가 항상 맞게 보이도록 30초마다 조용히 다시 확인(탭이 숨겨져 있을 땐 건너뜀)
setInterval(() => { if (!document.hidden) checkLibreTranslateConnection(true); }, 60000);
ltChip.addEventListener("click", async () => { if (await chPrepare() === false) return; checkLibreTranslateConnection(); retryAllGloss(); });
document.getElementById("ltStatusRecheck").addEventListener("click", async () => { if (await chPrepare() === false) return; checkLibreTranslateConnection(); });
const ltUrlInput = document.getElementById("ltUrlInput");
ltUrlInput.value = LIBRETRANSLATE_URL;
document.getElementById("ltUrlSave").addEventListener("click", () => {
  const v = ltUrlInput.value.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/i.test(v)) {
    showToast("주소는 http:// 로 시작해야 해요. 예: http://localhost:5000", true);
    return;
  }
  LIBRETRANSLATE_URL = v;
  ltUrlInput.value = v;
  try { localStorage.setItem(LT_URL_KEY, v); } catch (e) { /* 저장 못 해도 이번 접속에는 적용됨 */ }
  showToast("서버 주소를 저장했어요. 다시 확인합니다.");
  checkLibreTranslateConnection();
});
document.getElementById("ltStatusClose").addEventListener("click", hideLtBanner);

// 번역 엔진은 "합니다.그리고"처럼 마침표 뒤에 띄어쓰기가 없으면 한 문장으로 보고 앞부분만 번역하는 일이 있어서,
// 엔진에 보내는 글에만 문장 끝(. ! ?) 뒤에 공백을 넣어 준다(화면의 원문·저장되는 글은 그대로).
// 글자 + 마침표 + (한글 또는 영문 대문자)일 때만 고쳐서 3.5 · a.m. · Node.js · e.g. 같은 점은 건드리지 않음.
function spaceAfterStops(text) {
  return String(text).replace(/(\p{L})([.!?]+)(?=[\uAC00-\uD7AF\p{Lu}])/gu, (m, ch, stops, at, str) =>
    /\p{Lu}/u.test(ch) && !/\p{L}/u.test(str.charAt(at - 1)) ? m : ch + stops + " "); // U.S.A · J.Smith 같은 한 글자 약어·이니셜은 그대로
}
async function requestTranslateOnce(clean, fromCode, toCode, attempt = 1, timeoutMs = 7000) {
  clean = spaceAfterStops(clean);
  if (attempt === 1 && CH_OK) { // 브라우저 내장 번역을 먼저 시도하고, 안 되면 아래 서버로
    try { const r = await chTranslate(clean, fromCode, toCode); if (typeof r === "string" && r) return r; } catch (e) { /* 서버로 넘어감 */ }
  }
  try {
    const body = { q: clean, source: fromCode, target: toCode, format: "text" };
    if (LIBRETRANSLATE_API_KEY) body.api_key = LIBRETRANSLATE_API_KEY;

    const res = await fetchWithTimeout(`${LIBRETRANSLATE_URL}/translate`, timeoutMs, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      let msg = "번역 서비스 오류: " + res.status;
      try {
        const errData = await res.json();
        if (errData && errData.error) msg = errData.error;
      } catch (e) { /* 오류 응답이 JSON이 아니면 위 기본 메시지를 그대로 씀 */ }
      throw new Error(msg);
    }
    const data = await res.json();
    if (!data || typeof data.translatedText !== "string") {
      throw new Error("번역 실패: 응답 형식이 올바르지 않습니다");
    }
    return data.translatedText;
  } catch (e) {
    if (attempt < 2) {
      await new Promise(r => setTimeout(r, 400));
      return requestTranslateOnce(clean, fromCode, toCode, attempt + 1, timeoutMs);
    }
    if (CH_OK && (e instanceof TypeError || /fetch/i.test((e && e.message) || ""))) { // 서버가 꺼져 있어서 난 "fetch 실패"를 알아보기 쉬운 말로
      const err = new Error("번역하지 못했어요(" + chName(fromCode) + "→" + chName(toCode) + "): 브라우저 번역 모델이 아직 없고 번역 서버도 꺼져 있어요. 위쪽 번역 칩을 눌러 모델을 받아 주세요. [" + chDiag(fromCode, toCode) + "]");
      err.cause = e; throw err;
    }
    throw e;
  }
}

const glossInflight = new Map(); // 지금 요청 중인 문장: 같은 문장이 동시에 여러 곳에서 요청돼도 서버에는 한 번만 보냄
// 대조 카드 번역: 글이 여러 문장이면 문장마다 따로 번역해서 이어 붙인다. 번역 엔진이 한꺼번에 받은 글의 일부 문장을
// 빠뜨리거나("합니다.그리고"처럼 띄어쓰기 없는 문장 경계) 앞 문장만 번역하는 일이 있어서, 모든 문장이 빠짐없이 나오게 한다.
async function glossTranslate(text, fromCode, toCode, timeoutMs) {
  const clean = text.trim();
  if (!clean) return "";
  if (fromCode === toCode) return clean;
  const parts = splitSentences(spaceAfterStops(clean)).map(p => p.trim()).filter(p => /[\p{L}\p{N}]/u.test(p));
  if (parts.length > 1) {
    const outs = await Promise.all(parts.map(p => glossTranslateOne(p, fromCode, toCode, timeoutMs)));
    return outs.join(/^zh/i.test(toCode) ? "" : " ");
  }
  return glossTranslateOne(clean, fromCode, toCode, timeoutMs);
}
async function glossTranslateOne(text, fromCode, toCode, timeoutMs) {
  const clean = text.trim();
  if (!clean) return "";
  if (fromCode === toCode) return clean;

  const cacheKey = `${fromCode}>${toCode}:${clean}`;
  if (glossCache.has(cacheKey)) { // 이미 번역해 둔 문장은 네트워크 없이 즉시 반환
    const hit = glossCache.get(cacheKey);
    glossCache.delete(cacheKey); glossCache.set(cacheKey, hit); // 최근에 쓴 항목은 상한에 걸려도 늦게 버려지도록 맨 뒤로
    return hit;
  }
  let pending = glossInflight.get(cacheKey);
  if (!pending) {
    pending = runLimitedTranslate(() => requestTranslateOnce(clean, fromCode, toCode, 1, timeoutMs))
      .then(result => { glossCache.set(cacheKey, result); saveGlossCacheDebounced(); return result; })
      .finally(() => glossInflight.delete(cacheKey));
    glossInflight.set(cacheKey, pending);
  }
  return pending;
}

// ---------------------------------------------------------------------
// 선택 영역 번역 미리보기: 박스 안 글자를 마우스로 드래그해 "원하는 만큼만" 선택하면,
// 그 박스 바로 위의 칸에 선택한 부분만 번역되어 실시간으로 뜬다(박스 전체 번역 아님).
// ---------------------------------------------------------------------
let dragPreviewLang = "en"; // 미리보기 번역 대상 언어: "ko" 또는 "en" (처음 기본값은 English)

const previewLangSeg = document.getElementById("previewLangSeg");
previewLangSeg.querySelectorAll("button").forEach(btn => {
  btn.addEventListener("click", () => {
    dragPreviewLang = btn.dataset.lang;
    previewLangSeg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === btn));
    // 이미 선택되어 있는 영역이 있다면 새 언어로 즉시 다시 번역
    document.querySelectorAll(".box").forEach(w => {
      const ta = w.querySelector("textarea");
      if (ta.selectionStart !== ta.selectionEnd) updateSelectionPreview(w);
    });
    right.querySelectorAll(".slide-check").forEach(queueCheckGloss);
    saveStateDebounced();
  });
});

// 미리보기 칸은 높이가 고정이라 글이 길어지면 맨 위에 머무른다 → 내용을 바꿀 때마다 맨 아래(가장 마지막 줄)가 보이게 내림
function scrollSelToEnd(el) {
  if (!el) return;
  el.scrollTop = el.scrollHeight;
  requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; }); // 글자가 배치된 뒤 높이가 확정되면 한 번 더
}

function updateSelectionPreview(wrap) {
  const ta = wrap.querySelector("textarea");
  const col = wrap.closest(".col");
  const selEl = colSelPreviewEl(col);
  if (!ta || !selEl) return;
  const lang = col.dataset.lang;
  const start = ta.selectionStart, end = ta.selectionEnd;

  if (start === end) { resetColSelPreview(col); return; } // 선택된 부분이 없으면 안내 문구로 되돌림
  const selected = ta.value.slice(start, end).trim();
  if (!selected) { resetColSelPreview(col); return; }

  if (lang === dragPreviewLang) {
    selEl._seq = (selEl._seq || 0) + 1; // 진행 중이던 번역 결과는 버림
    selEl._want = null;
    selEl.textContent = selected; // 이미 목표 언어이므로 번역 불필요
    selEl.classList.remove("pending");
    selEl.classList.add("has-text");
    scrollSelToEnd(selEl);
    return;
  }
  // 끌고 있는 동안 선택이 계속 바뀌므로, 요청을 쌓지 않고 "가장 최근 선택"만 기억해 두었다가
  // 지금 진행 중인 번역이 끝나면 바로 이어서 번역한다(서버에 불필요한 요청이 몰리지 않음).
  selEl._want = { selected, from: ltcodeOf(lang), to: ltcodeOf(dragPreviewLang), toLabel: dragPreviewLang === "ko" ? "한국어" : "English" };
  if (!selEl.classList.contains("has-text")) {
    selEl.textContent = selEl._want.toLabel + ": 번역 중...";
    selEl.classList.add("has-text");
  } else {
    selEl.classList.add("pending"); // 이전 번역을 살짝 흐리게 보여 주며 새 번역을 기다림(깜빡임 방지)
  }
  if (!selEl._busy) runSelectionTranslate(selEl);
}
async function runSelectionTranslate(selEl) {
  selEl._busy = true;
  try {
    while (selEl._want) {
      const w = selEl._want;
      selEl._want = null;
      const seq = selEl._seq = (selEl._seq || 0) + 1;
      let text;
      try {
        text = await glossTranslate(w.selected, w.from, w.to);
      } catch (e) {
        text = `[번역 실패: ${e && e.message ? e.message : "알 수 없는 오류"}]`;
      }
      if (selEl._seq !== seq || selEl._want) continue; // 그 사이 선택이 바뀌었거나 지워졌으면 이 결과는 버림
      selEl.textContent = text;
      selEl.classList.remove("pending");
      selEl.classList.add("has-text");
      scrollSelToEnd(selEl);
    }
  } finally {
    selEl._busy = false;
  }
}
const debouncedSelectionPreview = debounce(wrap => updateSelectionPreview(wrap), 350);
// 마우스로 끌고 있는 동안에는 기다리지 않고 거의 바로(0.12초 간격, 마지막 값 포함) 번역한다
function throttleTrailing(fn, ms) {
  let timer = null, last = 0, lastArg;
  return arg => {
    lastArg = arg;
    const wait = ms - (Date.now() - last);
    if (wait <= 0) { last = Date.now(); fn(arg); return; }
    if (!timer) timer = setTimeout(() => { timer = null; last = Date.now(); fn(lastArg); }, wait);
  };
}
const livePreview = throttleTrailing(wrap => updateSelectionPreview(wrap), 120);

// ---------------------------------------------------------------------
// 왼쪽: 언어별 칸 + 조각(box)
// ---------------------------------------------------------------------
// 선택 영역 번역 미리보기 칸이 아무것도 선택 안 됐을 때 보여줄 안내 문구
const SEL_PREVIEW_PLACEHOLDER = "드래그하면 번역이 여기 보여요";
function colSelPreviewEl(col) { return col ? col.querySelector(".col-selpreview") : null; }
function resetColSelPreview(col) {
  const el = colSelPreviewEl(col);
  if (!el) return;
  el._seq = (el._seq || 0) + 1; // 진행 중이던 번역 결과는 버림
  el._want = null;
  el.textContent = SEL_PREVIEW_PLACEHOLDER;
  el.classList.remove("has-text", "pending");
  el.scrollTop = 0;
}

LANGS.forEach(({ code, label }) => {
  const col = document.createElement("div");
  col.className = "col";
  col.dataset.lang = code;

  const head = document.createElement("div");
  head.className = "col-head";

  const title = document.createElement("div");
  title.className = "col-title";
  const titleName = document.createElement("span");
  titleName.className = "ct-name";
  titleName.textContent = label;
  const titleCount = document.createElement("span");
  titleCount.className = "ct-count";
  title.appendChild(titleName);
  title.appendChild(titleCount);
  col._count = titleCount; // 조각 수 표시 칸(매번 찾지 않도록 기억)
  head.appendChild(title);

  const selPrev = document.createElement("div");
  selPrev.className = "col-selpreview";
  selPrev.textContent = SEL_PREVIEW_PLACEHOLDER;
  head.appendChild(selPrev);

  col.appendChild(head);
  left.appendChild(col);
  // 조각(box) 채우기는 스크립트 맨 끝에서 저장된 데이터 복원 여부를 본 뒤에 처리합니다.
});

function autoGrow(ta) {
  ta.style.height = "auto";
  ta.style.height = ta.scrollHeight + "px";
}
;

/* ===== src/03-slides.js ===== */

// ── 줄(슬라이드) 모델 ──
// 성경에서 불러온 조각(data-ref)은 "기준점"이다. 기준점 사이의 일반 조각은 언어마다 개수가 달라도 되고(원래대로),
// 기준점(성경 조각)은 모든 언어 칸에서 항상 같은 줄에 온다. 한 언어 칸이 조각을 늘려도 다른 칸에 조각이 생기지 않고,
// 다른 칸은 그 만큼 화면에서만 비워 두고(보이지 않는 여백) 성경 줄을 같은 높이에 맞춘다.
function buildRowMap() {
  // 성경 DB 모드(여러 절 보기): 조각마다 절 이름표(data-v)가 붙어 있다. 절이 줄 묶음의 경계가 되고(성경 줄 같은 "기준점"은 따로 만들지 않음),
  // 같은 절 안에서는 언어마다 위에서부터 N번째 조각이 N번째 페이지(슬라이드)가 된다. 다른 절의 조각은 절대 같은 줄에 오지 않는다.
  if (appMode === "db" && left.querySelector(".box[data-v]")) {
    const per = [...left.querySelectorAll(":scope > .col")].map(col => {
      const g = new Map();
      col.querySelectorAll(":scope > .box").forEach(b => { const v = +b.dataset.v || 0; if (!g.has(v)) g.set(v, []); g.get(v).push(b); });
      return { code: col.dataset.lang, g };
    });
    const vs = [...new Set(per.flatMap(p => [...p.g.keys()]))].sort((a, b) => a - b), rows = [];
    vs.forEach(v => {
      const n = Math.max(0, ...per.map(p => (p.g.get(v) || []).length));
      for (let j = 0; j < n; j++) { const by = {}; per.forEach(p => { by[p.code] = (p.g.get(v) || [])[j] || null; }); rows.push({ by, anchor: false, v }); }
    });
    return rows;
  }
  const per = [...left.querySelectorAll(":scope > .col")].map(col => {
    const segs = [[]], refs = [];
    col.querySelectorAll(":scope > .box").forEach(b => { if (b.dataset.ref) { refs.push(b); segs.push([]); } else segs[segs.length - 1].push(b); });
    return { code: col.dataset.lang, segs, refs };
  });
  const K = Math.max(0, ...per.map(p => p.refs.length)), rows = [];
  for (let s = 0; s <= K; s++) {
    const n = Math.max(0, ...per.map(p => (p.segs[s] || []).length));
    for (let j = 0; j < n; j++) { const by = {}; per.forEach(p => { by[p.code] = (p.segs[s] || [])[j] || null; }); rows.push({ by, anchor: false }); }
    if (s < K) { const by = {}; per.forEach(p => { by[p.code] = p.refs[s] || null; }); rows.push({ by, anchor: true }); }
  }
  return rows;
}
const rowHas = (r, box) => Object.values(r.by).includes(box);
function rowIndexOf(box, rows) { return (rows || buildRowMap()).findIndex(r => rowHas(r, box)); }
// 칸(column) 안 조각들의 왼쪽 위 번호를 "줄 번호(=슬라이드 번호)"로 다시 매김. 조각은 항상 1개 이상 있다.
function renumberColumn(col) {
  buildRowMap().forEach((r, i) => Object.values(r.by).forEach(b => {
    if (!b) return;
    const t = String(i + 1);
    if (b._num.textContent !== t) b._num.textContent = t;
  }));
  alignRowsSoon();
  refreshInfoSoon();
}
function shiftOpts(idx, d) { // 성경 줄이 밀리거나 당겨질 때 슬라이드별 글자 크기·정렬도 같이 따라가게
  while (slideOpts.length < idx) slideOpts.push({ size: 0, align: "" });
  if (d > 0) slideOpts.splice(idx, 0, { size: 0, align: "" });
  else if (idx < slideOpts.length) slideOpts.splice(idx, 1);
}
// 이 칸에서 조각 개수가 바뀐 뒤: 줄 수가 바뀌었고 뒤에 성경 줄이 있으면 그 줄의 설정이 같이 밀리도록 옮김
function followRefOpts(rowsBefore, rowsAfter, refBox, sign) {
  if (rowsBefore.length === rowsAfter.length) return;
  const rs = sign > 0 ? rowsAfter : rowsBefore, at = rowIndexOf(refBox, rs);
  const nextAnchor = rs.findIndex((r, i) => i > at && r.anchor);
  if (nextAnchor < 0) return;
  shiftOpts(nextAnchor - 1, sign);
}

// 여러 조각의 높이를 한꺼번에 맞춘다: 전부 auto로 푼 뒤 → 높이를 한 번에 읽고 → 한 번에 적용
const growQueue = new Set();
let growRaf = 0;
function autoGrowSoon(ta) {
  growQueue.add(ta);
  if (growRaf) return;
  growRaf = requestAnimationFrame(() => {
    growRaf = 0;
    const list = [...growQueue];
    growQueue.clear();
    list.forEach(t => { t.style.height = "auto"; });
    const heights = list.map(t => t.scrollHeight);
    list.forEach((t, i) => { t.style.height = heights[i] + "px"; });
    alignRows(); // 높이가 바뀐 직후 같은 프레임에서 한 번만 정렬
  });
}

// 같은 번호(1번, 2번, ...)의 조각은 모든 언어 칸에서 같은 높이에 오도록 맞춘다.
// 한 칸의 조각이 길어지면 나머지 칸의 같은 번호 조각도 그만큼 늘어나서, 번호가 한 줄로 쭉 정렬된다.
// 조각 자신의 글자 높이(textarea)로 원래 높이를 계산하므로, 늘려 놓은 min-height가 다시 계산에 섞이지 않는다.
let alignRaf = 0;
function alignRowsSoon() {
  if (alignRaf || growRaf) return; // 높이 계산이 예약돼 있으면 그 끝에서 정렬하므로 따로 예약하지 않음
  alignRaf = requestAnimationFrame(() => { alignRaf = 0; alignRows(); });
}
function alignRows() {
  const rows = buildRowMap(), cols = [...left.querySelectorAll(":scope > .col")];
  const want = rows.map(r => {
    let h = 0;
    Object.values(r.by).forEach(b => { if (b && b._ta) h = Math.max(h, b._ta.offsetHeight + (b.offsetHeight - b.clientHeight)); });
    return h;
  });
  // 조각 사이 실제 간격 = 칸의 row-gap + 둘째 조각부터 붙는 margin-top(CSS의 ".box + .box"). 줄 맞춤용 인라인 margin이 읽는 값에 섞이지 않게 잠깐 걷어 내고 읽는다.
  const probe = left.querySelector(":scope > .col > .box + .box");
  let boxMargin = 0;
  if (probe) { const keep = probe.style.marginTop; probe.style.marginTop = ""; boxMargin = parseFloat(getComputedStyle(probe).marginTop) || 0; probe.style.marginTop = keep; }
  cols.forEach(col => {
    const flexGap = parseFloat(getComputedStyle(col).rowGap) || 0, gap = flexGap + boxMargin;
    let skip = 0, placed = false; // skip: 이 칸에 조각이 없는 줄(다른 언어만 있는 줄)의 높이만큼 다음 조각 위를 비움
    rows.forEach((r, i) => {
      const b = r.by[col.dataset.lang];
      if (!b) { skip += want[i] + gap; return; }
      const v = want[i] ? want[i] + "px" : "";
      // 인라인 margin-top은 CSS의 기본 간격(boxMargin)을 대신하므로, 앞 조각이 있으면 그 간격을 다시 더해 줘야 다른 칸과 정확히 같은 높이에 선다
      const m = skip ? (skip + (placed ? boxMargin : 0)) + "px" : "";
      if (b.style.minHeight !== v) b.style.minHeight = v;
      if (b.style.marginTop !== m) b.style.marginTop = m;
      skip = 0; placed = true;
    });
  });
}
// 늘어나서 생긴 빈 부분을 눌러도 글상자에 커서가 들어가게 함
left.addEventListener("click", e => {
  const bx = e.target.closest ? e.target.closest(".box") : null;
  if (bx && bx.dataset.ref && appMode === "slide" && left.contains(bx)) { if (!isMulti(e)) selectRefRow(bx, true); return; } // 성경 조각은 글상자에 커서를 넣지 않고 줄 전체를 선택
  if (e.target.classList && e.target.classList.contains("box") && e.target._ta) e.target._ta.focus();
});
// 창 너비가 바뀌면 칸 너비가 바뀌어 줄바꿈이 달라지므로 높이를 다시 계산
let alignResizeTimer = 0;
window.addEventListener("resize", () => {
  clearTimeout(alignResizeTimer);
  alignResizeTimer = setTimeout(() => left.querySelectorAll("textarea").forEach(autoGrowSoon), 150);
});

// 칸 너비가 바뀌면 줄바꿈이 달라져 글 높이도 달라진다. 창 크기 이벤트만 보면 놓치는 경우(스크롤바 등장·사라짐,
// 화면 확대, 오른쪽 영역 변화, 글꼴 늦게 로드)가 있어서, 칸(.col) 너비 자체를 감시해 그 칸의 상자 높이를 다시 맞춘다.
// 높이만 바꾸고 너비는 건드리지 않으므로 서로를 계속 다시 부르지 않는다.
const colWidths = new WeakMap();
const colResizeObserver = new ResizeObserver(entries => {
  for (const en of entries) {
    const w = Math.round(en.contentRect.width);
    if (colWidths.get(en.target) === w) continue;
    colWidths.set(en.target, w);
    en.target.querySelectorAll(":scope > .box > textarea").forEach(autoGrowSoon);
  }
});
left.querySelectorAll(":scope > .col").forEach(c => colResizeObserver.observe(c));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => left.querySelectorAll("textarea").forEach(autoGrowSoon));

function addBox(col, lang, text, afterWrap, placeholder) {
  const wrap = document.createElement("div");
  wrap.className = "box";
  wrap.id = "b" + uid++;
  if (appMode === "db" && afterWrap && afterWrap.dataset && afterWrap.dataset.v) wrap.dataset.v = afterWrap.dataset.v; // 성경 DB 모드: Enter로 나눈 조각은 같은 절에 남음

  const numBadge = document.createElement("div");
  numBadge.className = "box-num";

  const ta = document.createElement("textarea");
  ta.value = text;
  ta.rows = 1;
  if (placeholder) ta.placeholder = placeholder + " 텍스트 붙여넣기";

  const linkBtn = document.createElement("button");
  linkBtn.type = "button";
  linkBtn.className = "box-link";
  linkBtn.hidden = true;
  linkBtn.title = "이 조각이 들어간 슬라이드로 이동";

  wrap.appendChild(numBadge);
  wrap.appendChild(linkBtn);
  wrap.appendChild(ta);
  wrap._num = numBadge; wrap._link = linkBtn; wrap._ta = ta; // 자주 쓰는 요소는 기억해 두고 다시 찾지 않음

  if (afterWrap && afterWrap.nextSibling) col.insertBefore(wrap, afterWrap.nextSibling);
  else col.appendChild(wrap);
  autoGrowSoon(ta);
  if (!isRestoring) renumberColumn(col); // 원고를 한꺼번에 불러올 때는 끝난 뒤 한 번만 번호를 매김

  return ta;
}

// 조각(textarea)에서 일어나는 이벤트는 조각마다 리스너를 달지 않고 왼쪽 영역 전체에서 한 번만 받는다.
function boxOfEvent(e) {
  const ta = e.target;
  const wrap = ta && ta.tagName === "TEXTAREA" ? ta.parentElement : null;
  return wrap && wrap._ta === ta ? wrap : null;
}
// 마우스로 박스 안 글자를 드래그해 "원하는 만큼만" 선택하면, 바로 위 칸에 그 부분만 번역되어 뜬다
// 마우스를 누르고 끄는 "그 순간"에도 선택 범위가 바뀔 때마다 바로 번역(놓을 때까지 기다리지 않음)
left.addEventListener("mousedown", e => {
  const wrap = boxOfEvent(e);
  if (!wrap) return;
  const ta = wrap._ta;
  let last = "";
  const onMove = () => {
    const key = ta.selectionStart + "," + ta.selectionEnd;
    if (key === last) return;
    last = key;
    livePreview(wrap);
  };
  const onUp = () => {
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
    onMove(); // 놓은 자리의 최종 선택까지 반영
  };
  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseup", onUp);
});
left.addEventListener("select", e => { const w = boxOfEvent(e); if (w) livePreview(w); });
left.addEventListener("keyup", e => { const w = boxOfEvent(e); if (w) debouncedSelectionPreview(w); }); // Shift+방향키 선택
left.addEventListener("focusout", e => { const w = boxOfEvent(e); if (w) resetColSelPreview(w.parentElement); });
left.addEventListener("input", e => {
  const w = boxOfEvent(e);
  if (!w) return;
  autoGrow(w._ta);
  alignRowsSoon();
  refreshInfoSoon();
  saveStateDebounced();
  syncSlidesSoon(); // 오른쪽 슬라이드는 왼쪽 조각을 그대로 비춰 주기만 한다
});
// 이 조각이 놓인 "성경 구절 사이 칸"(기준점과 기준점 사이)에서, 다른 언어 칸이 이 칸보다 조각을 더 많이 가져서
// 이 칸에 비어 있는 자리(화면의 빈 여백)가 있는지 확인. 있으면 거기에 새 조각을 넣어도 줄 수가 늘지 않는다.
function hasBlankSlotBelow(wrap) {
  const info = [...left.querySelectorAll(":scope > .col")].map(c => {
    const segs = [0]; let mine = -1;
    c.querySelectorAll(":scope > .box").forEach(b => {
      if (b.dataset.ref) segs.push(0); else segs[segs.length - 1]++;
      if (b === wrap) mine = segs.length - 1;
    });
    return { segs, mine, col: c };
  });
  const me = info.find(x => x.col === wrap.parentElement);
  if (!me || me.mine < 0) return false;
  return info.some(x => x !== me && (x.segs[me.mine] || 0) > me.segs[me.mine]);
}
// Enter로 조각을 나눌 때 새(아래쪽) 조각을 어느 조각 뒤에 붙일지 정한다.
// 기본은 "나눈 조각 바로 아래". 예전에는 뒤따르는 성경 구절을 무조건 전부 건너뛰어 맨 아래로 보냈는데,
// 구절 사이에 자리가 있어도 그렇게 되는 문제가 있었다. 이제는 아래 세 조건이 모두 맞을 때만 구절 밑으로 보낸다:
//  ① 글이 아니라 빈 새 조각을 만드는 경우(커서가 맨 끝) — 글 중간을 나눈 뒷부분은 이어지는 글이라 바로 아래에 있어야 함
//  ② 뒤따르는 구절이 칸 끝까지 이어져 그 밑에 글 쓸 조각이 하나도 없음(구절 조각은 슬라이드 모드에서 잠겨 있어 밑에 글을 쓸 수 없기 때문)
//  ③ 이 조각이 구절과 구절 사이에 낀 조각이 아니고, 다른 언어 때문에 생긴 빈 자리도 없음
function splitTargetAfter(wrap, tail) {
  let last = wrap;
  for (let n = nextBoxSibling(last); n && n.dataset.ref; n = nextBoxSibling(last)) last = n;
  if (last === wrap) return wrap;                       // 바로 뒤가 성경 구절이 아니면 그냥 바로 아래
  if (tail.trim()) return wrap;                         // ① 글 중간에서 나눔
  if (nextBoxSibling(last)) return wrap;                // ② 구절 밑에 이미 쓸 수 있는 조각이 있음
  const prev = prevBoxSibling(wrap);
  if (prev && prev.dataset.ref) return wrap;            // ③ 구절 사이에 낀 조각
  if (hasBlankSlotBelow(wrap)) return wrap;             // ③ 다른 언어 때문에 비어 있는 자리가 있음
  return last;                                          // 구절 밑에 글 쓸 곳이 없을 때만: 구절 밑에 새 조각
}
// 왼쪽·오른쪽 스크롤 위치를 기억해 두었다가 되돌려 주는 함수를 돌려준다. 바로 한 번, 그리고 높이 재계산·슬라이드 다시 그리기가 끝난 뒤(두 프레임 뒤)에 한 번 더 되돌림.
// 그 사이에는 브라우저의 스크롤 앵커링도 꺼서 내용 높이가 바뀌어도 화면이 밀리지 않게 함
function holdScroll() {
  const L = { t: left.scrollTop, l: left.scrollLeft }, R = { t: right.scrollTop, l: right.scrollLeft };
  left.style.overflowAnchor = "none"; right.style.overflowAnchor = "none";
  const put = () => { left.scrollTop = L.t; left.scrollLeft = L.l; right.scrollTop = R.t; right.scrollLeft = R.l; };
  return () => {
    put();
    requestAnimationFrame(() => { put(); requestAnimationFrame(() => { put(); setTimeout(() => { put(); left.style.overflowAnchor = ""; right.style.overflowAnchor = ""; }, 300); }); });
  };
}
left.addEventListener("keydown", e => {
  const wrap = boxOfEvent(e);
  if (!wrap) return;
  const ta = wrap._ta, col = wrap.parentElement;
  // 맨 앞에서 Backspace: 앞 조각과 합치기
  if (e.key === "Backspace" && !imeBusy(e) && ta.selectionStart === 0 && ta.selectionEnd === 0) {
    let prev = prevBoxSibling(wrap);
    if (appMode === "db" && prev && prev.dataset.v !== wrap.dataset.v) { // 성경 DB 모드: 절의 첫 조각은 앞 절 조각과 합칠 수 없음
      e.preventDefault(); showToast("다른 절과는 합칠 수 없어요. 절마다 따로 저장돼요.", true);
      return;
    }
    if (prev && wrap.dataset.ref) { // 성경 조각 자체는 다른 조각과 합치지 않음
      e.preventDefault(); showToast("성경 구절은 한 슬라이드로 고정돼 있어서 합칠 수 없어요.", true);
      return;
    }
    // 성경 구절 바로 밑 조각: 성경 구절을 건너뛰어, 그 바로 위의 일반 조각으로 합침(성경 구절은 제자리)
    while (prev && prev.dataset.ref) prev = prevBoxSibling(prev);
    e.preventDefault();
    if (prev) mergeIntoPrevious(wrap, prev);
    else if (prevBoxSibling(wrap)) showToast("성경 구절 위에 합칠 조각이 없어요.", true);
    return;
  }
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { // 한글 확정 Enter도 그 자리에서 바로 조각을 나눔(의도한 동작이라 keyCode 229는 일부러 보지 않음)
    e.preventDefault();
    if (wrap.dataset.ref) { showToast("성경 구절은 한 슬라이드로 고정돼 있어서 나눌 수 없어요.", true); return; } // 성경 조각은 나누지 않음
    pushUndo("문장 나누기");
    const keep = holdScroll(); // 나누는 동안 왼쪽·오른쪽 화면 위치를 그대로 붙잡아 둠
    const pos = ta.selectionStart;
    const head = ta.value.slice(0, pos), tail = ta.value.slice(pos);
    ta.value = head;
    autoGrow(ta);
    const rowsBefore = buildRowMap();
    // 새 조각은 기본적으로 나눈 조각 바로 아래에 붙음(성경 구절 사이의 자리에 그대로 남음).
    // 구절 밑으로 건너뛰는 건 splitTargetAfter()가 "그 밖에는 갈 곳이 없을 때"만 허용함
    const after = splitTargetAfter(wrap, tail);
    const nb = addBox(col, col.dataset.lang, tail, after);
    followRefOpts(rowsBefore, buildRowMap(), nb.closest(".box"), 1);
    // 높이·줄 정렬을 지금 바로 확정하고, 포커스는 스크롤 없이 준다. 화면 위치는 사용자가 직접 움직일 때만 바뀐다.
    autoGrow(nb);
    alignRows();
    nb.focus({ preventScroll: true });
    nb.setSelectionRange(0, 0);
    nb.scrollTop = 0;
    keep();
    saveStateDebounced();
    syncSlidesSoon();
  }
});
// ---- 붙여넣은 글에서 "이 칸의 언어가 아닌 줄" 걸러 내기 ----
// 원문과 번역이 문단마다 번갈아 나오는 글을 한 칸에 통으로 붙여도, 그 칸 언어(한·중·영·인니)가 아닌 줄은 빼고 넣는다.
// 번역 서버를 쓰지 않고 글자 종류로 판별한다(서버가 꺼져 있어도 되고, 수천 줄도 바로 끝남).
// 칸이 언어별로 따로 있으니 "그 칸 언어인 줄만 남긴다"가 원칙이다. 다만 판단할 근거가 없는 줄(숫자·기호뿐인 줄, 아주 짧은 줄)은 남긴다.
//  - 인용·괄호 안은 줄의 언어를 가릴 때 세지 않는다(영어 줄 끝의 "(요한복음 3:16)"이나 한국어 줄 속의 영어 인용에 속지 않게). 빼고 나면 글이 거의 안 남는 줄은 통째로 본다
//  - 글자 종류별로 센다: 한글·한자·가나(일본어)·그 밖의 문자(그리스·히브리·키릴·아랍·태국 등)·알파벳. 한글·한자는 글자 하나가 알파벳 2.5자만큼 정보가 많다고 보고, 그 칸의 글자가 절반 이상일 때만 남김
//  - 한국어 칸: 한글이 2자 이상이고 절반 이상. 중국어 칸: 한자가 3자 이상이고 절반 이상(한글보다 많고 일본어가 아님). 영어·인니 칸: 알파벳이 절반 이상
//  - 그리스어·히브리어 같은 "그 밖의 문자" 원문은 어느 칸에서도 뺀다
//  - 영어·인니 칸의 알파벳 줄은 대표 낱말(영어: the/and/of… · 인니: yang/dan/di…)로 한 번 더 가림: 반대 언어 낱말이 더 많으면 빼고, 낱말이 7개 이상인데 이 칸 언어 낱말이 하나도 없으면(스페인어·프랑스어 등 다른 언어) 뺌
//  - 한국어·중국어 칸의 알파벳 낱말뿐인 줄(4자 이상), 영어·인니 칸의 한글·한자뿐인 짧은 줄은 짧아도 뺌
//  - 숫자·기호뿐인 줄, 그 밖의 짧은 줄(글자 3자 미만이고 알파벳 12자 미만)은 판단하지 않고 남김
const EN_STOP = new Set("the and of to in that is was for with as his her he she they you it not be are have but by on at from this which who will shall unto thee thou thy him them their there these those were been had has would could should what when where how why all our we your its if or than then an my so did does said say says up out into over upon about after before because also any some such only own one two am us let man men god lord".split(" "));
const ID_STOP = new Set("yang dan di ke dari untuk dengan itu ini tidak akan pada adalah dalam juga atau saya kamu kita mereka dia ia telah oleh karena sebagai supaya itulah barangsiapa tetapi bahwa sudah ada bagi kepada seperti lebih semua setiap kami anda dapat harus hanya jika agar sehingga maka serta lalu masih sedang belum bukan pun lagi ketika kemudian sebab namun yaitu ialah kata berkata antara sampai setelah sebelum kalau apa siapa mana bisa boleh sangat para tiap sesudah segala suatu seorang kini nya aku engkau".split(" "));
const QUOTED = /“[^”]*”|"[^"]*"|「[^」]*」|『[^』]*』|\([^)]*\)|（[^）]*）/g; // 인용·괄호 안은 그 줄의 언어를 가릴 때 세지 않음
const DENSE = 2.5; // 한글·한자 한 글자 ≈ 알파벳 2.5자
function scriptCounts(str) {
  let hg = 0, han = 0, kana = 0, lat = 0, oth = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if ((c >= 0xAC00 && c <= 0xD7A3) || (c >= 0x1100 && c <= 0x11FF) || (c >= 0x3130 && c <= 0x318F)) hg++;
    else if ((c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3400 && c <= 0x4DBF)) han++;
    else if (c >= 0x3040 && c <= 0x30FF) kana++;
    else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 0xC0 && c <= 0x24F) || (c >= 0x1E00 && c <= 0x1EFF)) lat++;
    else if ((c >= 0x370 && c < 0x1100) || (c >= 0x1200 && c < 0x1E00) || (c >= 0x1F00 && c < 0x2000)) oth++; // 그리스·키릴·히브리·아랍·태국 등
  }
  return { hg, han, kana, lat, oth };
}
// 짧은 줄(낱말 1~2개)까지 영어·인니를 가리기 위한 대표 낱말 보강(자주 나오는 교회 낱말). 영어에도 인니에도 쓰이는 낱말(amen 등)은 넣지 않음
const EN_HINT = new Set("lord god jesus christ spirit holy praise thank thanks grace love faith hope peace prayer pray father heaven gospel church brother sister pastor blessed bless glory hallelujah worship savior salvation sin forgive mercy truth life word people world king cross blood".split(" "));
const ID_HINT = new Set("tuhan allah yesus kristus roh kudus puji terima kasih anugerah iman harapan damai doa bapa surga injil gereja saudara saudari gembala diberkati berkat kemuliaan haleluya amin sembah juruselamat keselamatan dosa ampun kasihilah kebenaran hidup firman umat dunia raja salib darah segala bagi syukur muliakan pujilah selamat".split(" "));
function wordHits(ws) { // 낱말 목록에서 영어·인니 대표 낱말이 각각 몇 개인지
  let en = 0, id = 0;
  ws.forEach(w => { if (EN_STOP.has(w) || EN_HINT.has(w)) en++; if (ID_STOP.has(w) || ID_HINT.has(w)) id++; });
  return { en, id };
}
// 알파벳 줄이 이 칸(en/id) 언어인지: 대표 낱말로 가림. true = 남김
//  - 영어·인니 칸에서는 "따옴표 안의 영어 글"도 그 줄의 일부로 본다(따옴표로 통째 감싼 영어 문장이 지워지지 않게). 괄호 안만 뺀다.
//  - 짧은 줄(낱말 1~2개)도 가림: 반대 언어 낱말만 있고 이 칸 언어 낱말이 하나도 없으면 뺌(영어 칸의 "Terima kasih", 인니 칸의 "Thank you" 등)
function latinFits(code, str) {
  const ws = str.toLowerCase().match(/[a-zà-ÿ]+/g) || [];
  const h = wordHits(ws), own = code === "en" ? h.en : h.id, other = code === "en" ? h.id : h.en;
  if (ws.length >= 3 && other > own) return false;     // 반대쪽 언어 낱말이 더 많음
  if (ws.length < 3 && other > 0 && own === 0) return false; // 짧은 줄: 반대 언어 낱말만 있음
  if (ws.length >= 7 && own === 0) return false;       // 긴 줄인데 이 칸 언어 낱말이 하나도 없음(다른 언어)
  return true;
}
// 영어·인니 칸에서 줄의 언어를 가릴 글: 괄호 안은 빼고, 따옴표 안은 알파벳이 있으면 그대로 둔다(알파벳이 없는 따옴표 안 한글·한자는 뺌)
function latinBody(str) {
  return str.replace(/\([^)]*\)|（[^）]*）/g, " ").replace(QUOTED, q => /[A-Za-z]/.test(q) ? q : " ");
}
// 이 줄을 code 칸에 남길까? (true = 남김, false = 다른 언어 줄로 보고 뺌)
function lineFits(code, str) {
  const latinCol = code === "en" || code === "id";
  const body = latinCol ? latinBody(str) : str.replace(QUOTED, " ");
  let c = scriptCounts(body);
  if (c.hg + c.han + c.kana + c.oth < 3 && c.lat < 12) c = scriptCounts(str); // 인용·괄호를 빼니 글이 안 남으면 통째로 봄
  const nonLat = c.hg + c.han + c.kana + c.oth;
  if ((code === "ko" || code === "zh") && !nonLat && c.lat >= 4) return false; // 한국어·중국어 칸에 알파벳 낱말뿐인 줄(Amen, John 3:16 등)
  if (code === "zh" && c.hg && !c.han) return false;                             // 중국어 칸에 한글뿐인 줄(아멘 등)
  if (latinCol && nonLat && c.lat < 3) return false;                             // 영어·인니 칸에 한글·한자 글자뿐인 짧은 줄(아멘 등)
  if (latinCol && nonLat && c.lat < 12 && nonLat * DENSE >= c.lat * 0.5) return false; // 짧은 줄에 한글·한자가 섞여 남은 것("Amen 아멘" 같은 몇 단어짜리)
  if (nonLat < 3 && c.lat < 12) return latinCol && c.lat >= 3 ? latinFits(code, body.trim() ? body : str) : true; // 너무 짧은 줄: 한글·한자는 판단하지 않고, 알파벳 낱말은 대표 낱말로만 가림
  const total = nonLat * DENSE + c.lat;
  if (code === "ko") return c.hg >= 2 && c.hg * DENSE >= total * 0.5;
  if (code === "zh") return c.han >= 3 && c.han > c.hg && c.kana <= c.han * 0.3 && c.han * DENSE >= total * 0.5;
  if (c.lat * 1 < total * 0.5) return false;           // 영어·인니 칸: 알파벳이 절반도 안 되는 줄(한글·한자·가나·그 밖의 문자 위주)
  return latinFits(code, body.trim() && /[A-Za-z]{2}/.test(body) ? body : str);
}
// ---- [섞인 언어 자동 삭제] 1단계: 한 조각 안의 "언어 구역" 나누기 ----
// 한 조각에는 1~4개 언어가 들어 있고, 언어끼리 줄 단위로 덩어리져 있다(한국어 줄들 → 영어 줄들 → 중국어 줄들…, 서로 번갈아 섞이지 않음).
// 그래서 줄을 하나씩 따로 판단하지 않고, 먼저 줄마다 글자 종류로 언어를 매긴 뒤 같은 언어끼리 이어진 줄을 하나의 구역으로 묶고, 구역 단위로 그 칸 언어인지 가린다.
//  - 글자 종류가 뚜렷한 줄(한글·한자·알파벳)로 구역 뼈대를 만들고, 판단할 근거가 없는 줄(숫자·기호·아주 짧은 줄)은 앞 구역에 붙인다(앞이 없으면 뒤 구역)
//  - 알파벳 줄은 영어/인니를 대표 낱말로 줄마다 매기되, 근거가 약한 줄이 같은 언어 줄들 사이에 끼어 있으면 그 이웃을 따라간다(구역 안에 한 줄만 다른 언어로 튀지 않게)
//  - 근거가 없는 알파벳 줄(Amen, 이름 등)은 앞뒤 구역을 따라가고, 구역이 하나도 안 정해지면 영어·인니 칸에서는 남긴다
//  2단계(한 줄 안에서 문장마다 언어가 다른 경우)는 아직 하지 않는다.
function lineScript(str) { // 한 줄의 글자 종류: ko · zh · lat · oth(일본어·그 밖의 문자) · null(근거 없음)
  let c = scriptCounts(str.replace(QUOTED, " "));
  if (c.hg + c.han + c.kana + c.oth < 3 && c.lat < 12) c = scriptCounts(str); // 인용·괄호를 빼니 글이 안 남으면 통째로 봄
  const D = DENSE, sc = { ko: c.hg >= 2 ? c.hg * D : 0, zh: c.han >= 3 && c.han > c.hg ? c.han * D : 0, ja: c.kana >= 3 ? c.kana * D : 0, oth: c.oth >= 3 ? c.oth * D : 0, lat: c.lat >= 4 ? c.lat : 0 };
  let best = null, bv = 0; Object.keys(sc).forEach(k => { if (sc[k] > bv) { bv = sc[k]; best = k; } });
  if (!best) return null;
  if (best === "zh" && c.kana > c.han * 0.3) return "oth"; // 가나가 많으면 일본어
  return best === "ja" ? "oth" : best;
}
function zoneKeep(code, lines) { // lines = 한 조각의 줄들 → 줄마다 남길까(true)/뺄까(false). 빈 줄은 항상 true
  const n = lines.length, lab = new Array(n).fill(null), margin = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = lines[i].trim(); if (!t) continue;
    const s = lineScript(t); if (!s) continue;
    if (s === "lat") {
      const ws = latinBody(t).toLowerCase().match(/[a-zà-ÿ]+/g) || [], h = wordHits(ws);
      lab[i] = h.en > h.id ? "en" : h.id > h.en ? "id" : "lat"; margin[i] = Math.abs(h.en - h.id);
    } else lab[i] = s;
  }
  const idx = []; for (let i = 0; i < n; i++) if (lab[i]) idx.push(i); // 근거 있는 줄만(빈 줄·근거 없는 줄 제외)
  idx.forEach((i, k) => { // 근거가 약한 영어/인니 줄이 같은 언어 줄들 사이에 끼어 있으면 이웃을 따름
    const p = lab[idx[k - 1]], q = lab[idx[k + 1]];
    if ((lab[i] === "en" || lab[i] === "id") && margin[i] <= 1 && p && p === q && (p === "en" || p === "id") && p !== lab[i]) lab[i] = p;
  });
  const known = l => l === "en" || l === "id";
  for (let k = 0; k < idx.length; k++) { // 근거가 없는 알파벳 줄(lat)은 바로 앞 줄이 영어/인니면 그 줄을 따름(앞으로 훑기)
    const i = idx[k]; if (lab[i] === "lat" && k > 0 && known(lab[idx[k - 1]])) lab[i] = lab[idx[k - 1]];
  }
  for (let k = idx.length - 1; k >= 0; k--) { // 맨 앞쪽에 남은 것은 바로 뒤 줄을 따름(뒤로 훑기)
    const i = idx[k]; if (lab[i] === "lat" && k + 1 < idx.length && known(lab[idx[k + 1]])) lab[i] = lab[idx[k + 1]];
  }
  const keep = new Array(n).fill(true), first = idx.length ? lab[idx[0]] : null; let last = null;
  for (let i = 0; i < n; i++) { // 근거 없는 줄·빈 줄은 앞 구역을 따라감(앞이 없으면 첫 구역)
    const t = lines[i].trim(); if (!t) { keep[i] = true; continue; }
    const l = lab[i] || last || first; if (lab[i]) last = lab[i];
    if (!l) { keep[i] = true; continue; }                       // 조각 전체가 근거 없는 줄(숫자 등)뿐이면 판단하지 않음
    if (l === "oth") keep[i] = false;                           // 일본어·그 밖의 문자 구역은 어느 칸에서도 뺌
    else if (l === "lat") keep[i] = code === "en" || code === "id"; // 영어/인니 구분이 안 되는 알파벳 구역: 영어·인니 칸에는 남김
    else keep[i] = l === code;
  }
  return keep;
}
// [섞인 언어 자동 삭제] 버튼 (js/20-menus.js가 부름): 지금 원고의 각 언어 칸에서 그 칸 언어가 아닌 줄(원문 등)을 뺀다.
//  - 붙여넣을 때 자동으로 하지 않고, 이 기능을 눌렀을 때만 한다. 줄 단위로 가려서, 조각 안에 섞여 있던 줄만 빼고 나머지는 그대로 둔다
//  - 빼고 나서 글이 하나도 안 남는 조각은 지운다(칸에는 조각이 항상 1개 이상 남음). 성경에서 불러온 조각은 건드리지 않음
//  - 칸에서 남는 줄이 10% 미만이면(칸을 잘못 고른 듯, 예: 영어 글만 있는 한국어 칸) 그 칸은 그대로 둠
//  - 세 단계로 나뉨: ① planFilterOtherLanguages = 무엇을 지울지 계획만 세움(원고는 안 건드림) → ② 미리 보기 창(js/20-menus.js의 openFilterPreview)에서 확인 → ③ applyFilterPlan = [삭제하기]를 눌렀을 때만 실제로 지움
//  - 되돌리기: Ctrl/⌘+Z 한 번(지우기 직전 내용은 자동 백업에도 남음)
function planFilterOtherLanguages() {
  const cols = [], skipped = [];
  let dropTotal = 0;
  left.querySelectorAll(":scope > .col").forEach(col => {
    const code = col.dataset.lang;
    if (!LANGS.some(l => l.code === code)) return;
    let total = 0, kept = 0, dropped = 0;
    const pieces = [];
    col.querySelectorAll(":scope > .box").forEach((box, idx) => {
      const p = { box, num: idx + 1, ref: !!box.dataset.ref, blank: false, lines: [], text: null, fate: "" };
      pieces.push(p);
      const raw = box._ta.value.replace(/\r\n?/g, "\n");
      if (p.ref) { p.lines = raw.split("\n").map(t => ({ text: t, drop: false })); return; } // 성경 조각은 건드리지 않음(보여 주기만)
      if (!NON_BLANK.test(raw)) { p.blank = true; return; }
      const out = []; let bd = 0;
      const rawLines = raw.split("\n"), keepLine = zoneKeep(code, rawLines); // 1단계: 조각 안을 언어 구역으로 나눠 구역 단위로 판단
      rawLines.forEach((line, li) => {
        const t = line.trim();
        if (!t) { out.push(""); p.lines.push({ text: "", drop: false }); return; }
        total++;
        if (keepLine[li]) { kept++; out.push(line); p.lines.push({ text: line, drop: false }); }
        else { bd++; dropped++; p.lines.push({ text: line, drop: true }); }
      });
      if (bd) p.text = out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
    });
    const skip = dropped > 0 && kept < total * 0.1; // 남는 줄이 10% 미만이면 이 칸은 통째로 건너뜀
    if (skip) { skipped.push(labelOf(code)); pieces.forEach(p => { p.text = null; p.lines.forEach(l => { l.drop = false; }); }); }
    else {
      dropTotal += dropped;
      let count = pieces.length; // 글이 하나도 안 남는 조각: 칸에 조각이 2개 이상이면 조각째 삭제, 마지막 하나면 빈 조각으로 남김
      pieces.forEach(p => { if (p.text === "") { if (count > 1) { p.fate = "remove"; count--; } else p.fate = "clear"; } });
    }
    cols.push({ col, code, label: labelOf(code), total, kept, dropped: skip ? 0 : dropped, skip, pieces });
  });
  return { cols, dropTotal, skipped };
}
// 삭제 기록: [삭제하기]를 누르는 순간, "무엇을 어느 조각에서 지웠는지"를 그대로(지운 글자 포함) 이 브라우저에 남겨 둔다.
//  나중에 지운 글자가 맞았는지 크로스체크하려는 용도라 원고를 되돌려도 기록은 남음. 최근 5번까지 보관하고 오래된 것부터 버림
//  (데이터 ▾ → [섞인 언어 삭제 기록]에서 봄). 키가 "subtitleTool_"로 시작해서 [모든 데이터 삭제]가 지우는 대상에 들어감
const FILTER_LOG_KEY = "subtitleTool_filterLog_v1", FILTER_LOG_MAX = 5, FILTER_LOG_CHARS = 1200000;
function readFilterLog() {
  try { const a = JSON.parse(localStorage.getItem(FILTER_LOG_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function clearFilterLog() { try { localStorage.removeItem(FILTER_LOG_KEY); } catch (e) { /* 무시 */ } }
function saveFilterLog(plan) { // 성공하면 true
  if (localWiped) return false;
  const rec = {
    t: Date.now(), dropTotal: plan.dropTotal, skipped: plan.skipped.slice(),
    cols: plan.cols.map(c => ({ code: c.code, label: c.label, total: c.total, dropped: c.dropped, skip: c.skip,
      pieces: c.pieces.map(p => ({ num: p.num, ref: p.ref, blank: p.blank, fate: p.fate, lines: p.lines.map(l => ({ text: l.text, drop: l.drop })) })) })),
  };
  const list = [rec, ...readFilterLog()].slice(0, FILTER_LOG_MAX);
  while (list.length) {
    const json = JSON.stringify(list);
    if (json.length <= FILTER_LOG_CHARS || list.length === 1) { try { localStorage.setItem(FILTER_LOG_KEY, json); return true; } catch (e) { /* 공간 부족 → 오래된 기록부터 줄여 다시 */ } }
    list.pop();
  }
  return false;
}
window.readFilterLog = readFilterLog; window.clearFilterLog = clearFilterLog;
function applyFilterPlan(plan) {
  if (appMode !== "slide") return;
  const act = plan.cols.filter(c => !c.skip && c.dropped);
  if (!act.length) return;
  const skipTip = plan.skipped.join("·") + " 칸은 거의 다른 언어라 그대로 뒀어요.";
  const before = serializeState(); if (textCount(before) > 0) pushBackup(before, "언어 거르기 직전", true);
  const logged = saveFilterLog(plan); // 지우기 직전, 지울 글자를 기록으로 남김(지운 뒤에도 크로스체크할 수 있게)
  pushUndo("언어 거르기");
  clearPicked();
  isRestoring = true;
  try {
    act.forEach(({ col, pieces }) => pieces.forEach(({ box, text }) => {
      if (text === null || !box.isConnected) return;
      if (text) box._ta.value = text;
      else if (col.querySelectorAll(":scope > .box").length > 1) { box.remove(); return; }
      else box._ta.value = "";
      autoGrowSoon(box._ta);
    }));
  } finally { isRestoring = false; }
  act.forEach(({ col }) => { renumberColumn(col); resetColSelPreview(col); });
  syncSlides(); refreshInfo(); saveStateDebounced();
  showToast("다른 언어로 보이는 " + plan.dropTotal + "줄을 뺐어요." + (plan.skipped.length ? " " + skipTip : "") + " (되돌리기: Ctrl/⌘+Z)" + (logged ? " 지운 글자는 데이터 ▾ → 섞인 언어 삭제 기록에서 다시 볼 수 있어요." : " ⚠ 저장 공간이 모자라 삭제 기록은 남기지 못했어요. 백업·복구의 자동 백업을 확인하세요."), !logged, 8000);
}
function filterOtherLanguages() {
  if (appMode !== "slide") return;
  const plan = planFilterOtherLanguages();
  if (typeof window.openFilterPreview === "function") window.openFilterPreview(plan, () => applyFilterPlan(plan)); // 미리 보기 창에서 [삭제하기]를 눌러야 지움(지울 글자가 없어도 창은 열고, 없다고 알려 줌)
  else if (!plan.dropTotal) showToast(plan.skipped.length ? plan.skipped.join("·") + " 칸은 거의 다른 언어라 그대로 뒀어요." : "다른 언어로 보이는 줄이 없어요.");
  else applyFilterPlan(plan);
}

// [슬라이드 자동 나눔] 버튼 (js/20-menus.js가 부름): 글자가 줄어든(자동 축소가 걸린) 슬라이드를 문장 단위로 나눈다.
//  1) 그 슬라이드의 언어별 조각에서 문장 수를 센다(. ! ? 。！？ … 기준). 글이 있는 언어끼리 문장 수가 전부 같을 때만 나눈다(다르면 건너뛰고 알려 줌).
//  2) 나누는 규칙(n = 문장 수): 1~2문장 = 안 나눔 · 3 = 2+1 · 4 = 2+2 · 5 이상 = 위에서 2문장을 자르고 남은 n-2로 같은 규칙을 반복(5 → 2+2+1, 6 → 2+2+2, 7 → 2+2+2+1)
//  3) 모든 언어 칸에 같은 개수의 조각을 만들어 줄(슬라이드) 맞춤이 어긋나지 않게 한다. 글이 없는 언어 칸에는 빈 조각을 끼워 넣는다.
//  - 성경 줄(기준점)은 건드리지 않는다. 슬라이드별 글자 크기·정렬 설정은 나뉜 슬라이드에 그대로 복사되고, 뒤 슬라이드의 설정은 그 내용을 따라 밀린다.
//  - 되돌리기: Ctrl/⌘+Z 한 번(나누기 직전 내용은 자동 백업에도 남음)
const SENT_ABBR = /(?:^|[\s("'“‘])(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|vs|Bpk|Sdr)\.$/i;
function splitSentences(text) { // 이어 붙이면 원래 글이 되는 조각 배열(앞뒤 공백은 각 조각에 그대로 남음)
  const s = String(text).replace(/\r\n?/g, "\n"), segs = [];
  const re = /([.!?…‥。！？]+)(["'”’」』)）\]】]*)/g;
  let start = 0, m;
  while ((m = re.exec(s))) {
    const end = m.index + m[0].length, cjk = /[。！？]/.test(m[1]), next = s.charAt(end);
    if (!cjk && next && !/\s/.test(next)) continue;       // 3.5 · a.m. · 주소처럼 뒤에 바로 글자가 붙은 점은 문장 끝이 아님
    if (!cjk && /^\p{Ll}/u.test(s.slice(end).trimStart())) continue; // 점 다음 글자가 영문 소문자면 문장 끝이 아님(p.m. today · etc. and)
    const seg = s.slice(start, end);
    if (!cjk && m[1] === "." && (SENT_ABBR.test(seg) || /^\s*\d+\.$/.test(seg) || /(?:^|\s)[A-Z]\.$/.test(seg))) continue; // Mr. · 1. 같은 번호 · 이니셜
    segs.push(seg); start = end;
  }
  const tail = s.slice(start);
  if (NON_BLANK.test(tail)) segs.push(tail);
  const out = []; // 글자·숫자가 하나도 없는 조각(예: 따로 떨어진 "...")은 앞 문장에 붙임
  segs.forEach(g => { if (out.length && !/[\p{L}\p{N}]/u.test(g)) out[out.length - 1] += g; else out.push(g); });
  if (out.length > 1 && !/[\p{L}\p{N}]/u.test(out[0])) { out[1] = out[0] + out[1]; out.shift(); }
  return out;
}
function sentenceChunkPlan(n, per) { // 문장 n개를 몇 문장씩 묶을지: 3 → [2,1], 4 → [2,2], 5 이상 → 2를 떼고 남은 것에 같은 규칙. per === 1 이면 문장 하나씩(2문장도 [1,1]로 나눔)
  if (per === 1) return n >= 2 ? new Array(n).fill(1) : [];
  const plan = [];
  while (n >= 5) { plan.push(2); n -= 2; }
  if (n === 4) plan.push(2, 2); else if (n === 3) plan.push(2, 1); else if (n > 0) plan.push(n);
  return plan;
}
// 버튼을 누르면 먼저 창이 뜬다(ui.js의 openAutoSplitDialog): 나눌 언어를 고르고, 슬라이드별 문장 수·결과를 미리 본 뒤 [나누기]를 눌러야 실제로 나뉜다.
//  - 문장 수 대조는 "고른 언어끼리"만 한다. 고르지 않은 언어는 글을 그대로 두고, 줄(슬라이드) 맞춤용 빈 조각만 뒤에 끼워 넣는다.
function autoSplitLongSlides() {
  const ctx = prepareAutoSplit();
  if (!ctx) return;
  if (typeof window.openAutoSplitDialog === "function") window.openAutoSplitDialog(ctx);
  else ctx.run(new Set(ctx.langs.map(l => l.code)), 2); // 창을 못 쓰면 예전처럼 글이 있는 모든 언어로 바로 나눔
}
// [직접 맞춰 둔 슬라이드 건너뛰기] 언어 구조상 문장 수가 어쩔 수 없이 다른 슬라이드를 사용자가 직접 맞춘 뒤 "건너뛰고 계속"으로 표시해 두면,
//  다음부터는 거기서 멈추지 않고 그 슬라이드는 그대로 둔 채 뒤 슬라이드를 계속 나눈다. 번호는 나누면 밀리므로 슬라이드의 글(언어별 조각)을 열쇠로 기억한다.
//  - 그 슬라이드의 글을 고치면 열쇠가 달라져 표시가 풀린다(다시 멈춤). 이 페이지를 열어 둔 동안만 기억한다(원고·저장 데이터에는 영향 없음).
const autoSplitSkipSigs = new Set();
function autoSplitSig(per) { return Object.keys(per).sort().map(c => c + "\u0001" + per[c].join("")).join("\u0002"); }
function prepareAutoSplit() { // 창에 넘길 정보 { rows(글자가 넘치는 슬라이드), langs(그 슬라이드들에 글이 있는 언어), analyze(sel), run(sel) } — 지금 나눌 수 없으면 알림만 띄우고 null
  if (appMode !== "slide") return null;
  syncSlides(); recomputeAllFits(true); // 왼쪽 글과 글자 크기 계산을 먼저 최신으로(끝까지)
  const blocks = [...right.children];
  if (!blocks.length || !right.clientHeight || !blocks[0]._row.clientHeight) { showToast("오른쪽 슬라이드가 보이는 상태에서 눌러 주세요.", true); return null; }
  const rows0 = buildRowMap(), rows = [];
  blocks.forEach((b, i) => {
    const r = rows0[i]; if (!r || r.anchor) return;
    const sc = b._row._fitScale || parseFloat(b._row.style.getPropertyValue("--fit-scale")), shrunk = sc < 0.995; // 자동 축소가 걸렸으면 "글자가 줄어든" 슬라이드, 아니면 "널널한" 슬라이드(창에는 둘 다 보이고, 나누는 건 줄어든 것만)
    const per = {};
    LANGS.forEach(({ code }) => {
      const box = r.by[code];
      if (!box || box.dataset.ref || !NON_BLANK.test(box._ta.value)) return; // 비어 있는 언어는 세지 않음
      per[code] = splitSentences(box._ta.value);
    });
    const customPt = parseInt(b._row.dataset.tpt, 10), basePt = customPt > 0 ? customPt : getFontSizeInputValue(); // 이 슬라이드의 기준 글자 크기(개별 크기가 있으면 그것)
    const fitPt = shrunk ? Math.max(14, Math.round(basePt * sc)) : basePt; // 안 넘치게 줄이면 되는 크기(안 넘치면 그대로)
    if (Object.keys(per).length) rows.push({ num: i + 1, by: r.by, per, sig: autoSplitSig(per), shrunk, scale: shrunk ? sc : 1, basePt, fitPt });
  });
  const shrunkRows = rows.filter(t => t.shrunk);
  if (!shrunkRows.length) { showToast("글자가 넘치는 슬라이드가 없어요."); return null; }
  const langs = LANGS.filter(({ code }) => shrunkRows.some(t => t.per[code])).map(({ code, label }) => ({ code, label, mode: langMode(code) })); // mode: on(슬라이드에 올림) · paren(( ) 복사) · hid(제외)
  return { rows, langs, shrunkCount: shrunkRows.length, roomyCount: rows.length - shrunkRows.length, skipSigs: autoSplitSkipSigs, analyze: (sel, per, stop) => analyzeAutoSplit(rows, sel, per, stop), run: (sel, per, stop) => runAutoSplit(rows, sel, per, stop) };
}
function analyzeAutoSplit(rows, sel, per, stop) { // stop = true 이면 문장 수가 다른 슬라이드(mismatch)를 처음 만난 곳에서 멈추고, 그 뒤 슬라이드는 state: wait(대기)로 둔다 — 고친 뒤 다시 누르면 이어서 나뉨
  let halted = false;
  return analyzeOne(rows, sel, per).map(r => {
    if (r.state === "mismatch" && autoSplitSkipSigs.has(r.row.sig)) return { ...r, state: "skipped" }; // 직접 맞춰 두고 건너뛰기로 표시한 슬라이드: 안 멈추고 그대로 둠
    if (halted && r.state === "split") return { ...r, state: "wait" };
    if (stop && r.state === "mismatch") halted = true;
    return r;
  });
}
function analyzeOne(rows, sel, per) { // // per = 한 슬라이드에 넣을 문장 수(2 = 기본, 1 = 문장 하나씩) // 계획만 세운다(원고는 안 건드림). 슬라이드마다 state: roomy(널널해서 그대로) · split(나눔) · mismatch(고른 언어끼리 문장 수가 달라 건너뜀) · short(2문장 이하) · none(고른 언어에 글이 없음)
  return rows.map(t => {
    if (!t.shrunk) return { row: t, state: "roomy" }; // 널널한 슬라이드는 문장 수와 상관없이 건드리지 않음
    const have = Object.keys(t.per).filter(c => sel.has(c));
    if (!have.length) return { row: t, state: "none" };
    const counts = new Set(have.map(c => t.per[c].length));
    if (counts.size > 1) return { row: t, state: "mismatch" };
    const n = [...counts][0], plan = sentenceChunkPlan(n, per);
    return plan.length < 2 ? { row: t, state: "short", n } : { row: t, state: "split", plan, have };
  });
}
function runAutoSplit(rows, sel, per, stop) { // sel = 나눌 언어 코드 Set, per = 한 슬라이드에 넣을 문장 수(1이면 문장 하나씩)
  // ① 계획
  const jobs = [], mismatch = [], short = [], skipped = [];
  let haltedAt = 0, waiting = 0;
  analyzeAutoSplit(rows, sel, per, stop).forEach(r => {
    if (r.state === "wait") { waiting++; return; }
    if (r.state === "skipped") { skipped.push(r.row.num); return; }
    if (r.state === "mismatch" && stop && !haltedAt) haltedAt = r.row.num;
    if (r.state === "mismatch") { mismatch.push(r.row.num); try { console.info("[슬라이드 자동 나눔] " + r.row.num + "번: 고른 언어끼리 문장 수가 달라 건너뜀", Object.fromEntries(Object.keys(r.row.per).map(c => [c, r.row.per[c].length]))); } catch (e) { /* 무시 */ } }
    else if (r.state === "short") short.push(r.row.num);
    else if (r.state === "split") { const per = {}; r.have.forEach(c => { per[c] = r.row.per[c]; }); jobs.push({ num: r.row.num, by: r.row.by, per, plan: r.plan }); } // 고르지 않은 언어는 per에 없음 → 글은 그대로, 빈 조각만 끼움
  });
  const list = a => a.slice(0, 8).join(", ") + (a.length > 8 ? "…" : "");
  const manTxt = skipped.length ? " 직접 맞춰 둔 슬라이드는 건너뛰었어요: " + list(skipped) + "." : "";
  const skipTxt = manTxt + (haltedAt ? " " + haltedAt + "번 슬라이드에서 언어마다 문장 수가 달라 멈췄어요(뒤 " + waiting + "장 대기). 그 슬라이드를 고친 뒤 다시 누르거나, 창에서 \"건너뛰고 계속\"을 누르면 이어서 나눠요." : (mismatch.length ? " 언어마다 문장 수가 달라 건너뛴 슬라이드: " + list(mismatch) + "." : ""));
  if (!jobs.length) { showToast((haltedAt ? "" : "나눌 수 있는 슬라이드가 없어요.") + skipTxt, true, 6500); return; }

  // ②-0 안전 점검: 나누기는 줄(조각)만 바꾸고 글자는 절대 지우지 않는다. 계획대로 이어 붙인 글이 원래 글과 공백 빼고 똑같지 않으면 아무것도 바꾸지 않고 멈춘다.
  const bare = t => String(t).replace(/\s+/g, "");
  const textSnap = () => { const o = {}; LANGS.forEach(({ code }) => { const col = left.querySelector(':scope > .col[data-lang="' + code + '"]'); o[code] = col ? bare([...col.querySelectorAll(":scope > .box")].map(b => (b._ta ? b._ta.value : "")).join("")) : ""; }); return o; };
  const planLoses = jobs.some(job => Object.keys(job.per).some(c => { let at = 0; const joined = job.plan.map(n => { const t = job.per[c].slice(at, at + n).join(""); at += n; return t; }).join(""); return at < job.per[c].length || bare(joined) !== bare(job.per[c].join("")); }));
  if (planLoses) { showToast("글자가 빠질 수 있어서 나누지 않았어요. 아무것도 바뀌지 않았어요.", true, 6500); return; }
  const textBefore = textSnap();

  // ② 실제로 나눈다
  const before = serializeState(); if (textCount(before) > 0) pushBackup(before, "슬라이드 자동 나눔 직전", true);
  pushUndo("슬라이드 자동 나눔");
  clearPicked();
  const keep = holdScroll();
  let made = 0;
  isRestoring = true; // 한꺼번에 만드는 동안은 번호·정렬을 조각마다 다시 하지 않고 끝난 뒤 한 번만
  try {
    jobs.forEach(job => {
      const rows = buildRowMap(), any = Object.values(job.by).find(Boolean), idx = rows.findIndex(r => rowHas(r, any)), k = job.plan.length;
      // 줄 맞춤용 빈 조각 재활용: 이 조각 바로 아래에 있는 "비어 있는데 같은 줄의 다른 언어에는 글이 있는" 조각은 예전에 다른 언어를 나눌 때 맞춤용으로 끼워 둔 것이므로,
      // 새 조각을 또 끼우지 않고 그 빈 조각을 먼저 채운다(언어를 하나씩 따로 나눠도 빈 슬라이드가 쌓이지 않음).
      const isPad = (r, c) => {
        const b = r && !r.anchor && r.by[c];
        return !!b && !b.dataset.ref && !NON_BLANK.test(b._ta.value) && Object.keys(r.by).some(o => o !== c && r.by[o] && !r.by[o].dataset.ref && NON_BLANK.test(r.by[o]._ta.value));
      };
      const padsOf = {}; let m = 0; // 언어별로 이 조각 아래 이어진 맞춤용 빈 조각 수, m = 그중 가장 긴 것(= 이 슬라이드 묶음이 이미 차지한 줄 수 - 1)
      LANGS.forEach(({ code }) => { let n = 0; while (idx + 1 + n < rows.length && isPad(rows[idx + 1 + n], code)) n++; padsOf[code] = n; m = Math.max(m, n); });
      let g = 0; // 이 슬라이드를 나눠서 실제로 늘어나는 줄 수 = 고른 언어 중 빈 조각만으로 모자란 조각 수의 최댓값
      LANGS.forEach(({ code }) => { if (job.by[code] && job.per[code]) g = Math.max(g, Math.max(0, k - 1 - padsOf[code])); });
      const lastOf = code => { let el = null; for (let i = idx; i <= idx + m && i < rows.length; i++) if (rows[i].by[code]) el = rows[i].by[code]; return el; }; // 이 묶음 안에서 그 언어의 마지막 조각
      LANGS.forEach(({ code }) => {
        const box = job.by[code]; if (!box || !box.isConnected) return; // 이 줄에 조각이 없는 언어는 그대로(맞출 것이 없음)
        const segs = job.per[code]; let texts = null, prev = box, added = 0;
        const last = lastOf(code) || box;
        if (segs) {
          let at = 0; texts = job.plan.map(c => { const t = segs.slice(at, at + c).join("").trim(); at += c; return t; }); box._ta.value = texts[0]; autoGrowSoon(box._ta);
          for (let j = 1; j < k; j++) {
            const pad = j - 1 < padsOf[code] ? rows[idx + j].by[code] : null;
            if (pad) { pad._ta.value = texts[j]; autoGrowSoon(pad._ta); prev = pad; }                                   // 있던 빈 조각을 채움
            else { prev = addBox(box.parentElement, code, texts[j], prev).closest(".box"); added++; }                    // 모자라는 만큼만 새 조각
          }
        }
        // 이 언어 칸도 다른 언어와 같은 줄 수가 되도록, 모자라는 만큼 빈 조각을 묶음 맨 끝에 끼움(고르지 않은 언어는 g개 전부)
        let tail = last; if (prev !== last && (prev.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_PRECEDING)) tail = prev;
        for (let e = (segs ? g - added : g); e > 0; e--) tail = addBox(box.parentElement, code, "", tail).closest(".box");
      });
      while (slideOpts.length <= idx) slideOpts.push({ size: 0, align: "" });
      if (g > 0) slideOpts.splice(idx + 1, 0, ...Array.from({ length: g }, () => ({ ...slideOpts[idx] }))); // 늘어난 줄만큼 같은 설정, 뒤 슬라이드 설정은 내용을 따라 밀림
      made += k;
    });
  } finally { isRestoring = false; }
  left.querySelectorAll(":scope > .col").forEach(col => resetColSelPreview(col));
  renumberColumn(left.querySelector(":scope > .col"));
  const textAfter = textSnap(); // 끝난 뒤에도 언어마다 글자(공백 제외)가 나누기 전과 똑같아야 한다. 다르면 바로 되돌림
  if (LANGS.some(({ code }) => textAfter[code] !== textBefore[code])) {
    const snap = undoStack.pop(); if (snap) applySnap(snap); updateUndoBtn(); syncSlides(); refreshInfo(); keep();
    showToast("나누는 중 글자가 달라져서 원래대로 되돌렸어요. 아무것도 바뀌지 않았어요.", true, 6500);
    return;
  }
  syncSlides(); refreshInfo(); saveStateDebounced();
  keep();
  showToast("슬라이드 " + jobs.length + "장을 " + made + "장으로 나눴어요." + skipTxt + " (되돌리기: Ctrl/⌘+Z)", false, skipTxt ? 6500 : 4000);
}

// [언어별 전체 조각 삭제] 버튼 (자동 나눔 버튼 옆): 고른 언어 칸의 글을 전부 지운다. 다른 언어 칸은 건드리지 않는다.
//  - 성경에서 불러온 구절 조각(data-ref)은 줄(슬라이드)의 기준점이라 그대로 둔다.
//  - 구절 사이(구간)마다 글 쓸 빈 조각 하나는 남겨 둔다(그 자리에 다시 붙여넣을 수 있게). 조각이 없던 구간은 그대로.
//  - 지우기 전에 확인 창 → 자동 백업 → Ctrl/⌘+Z 로 되돌리기
async function clearLanguageAll(code) {
  if (appMode !== "slide") return;
  const meta = LANGS.find(l => l.code === code), col = left.querySelector(':scope > .col[data-lang="' + code + '"]');
  if (!meta || !col) return;
  const boxes = [...col.querySelectorAll(":scope > .box")].filter(b => !b.dataset.ref);
  const filled = boxes.filter(b => NON_BLANK.test(b._ta.value));
  if (!filled.length) { showToast(meta.label + " 칸에 지울 글이 없어요."); return; }
  const refCount = col.querySelectorAll(":scope > .box[data-ref]").length;
  if (!(await macConfirm(meta.label + " 칸의 글 " + filled.length + "조각을 전부 지울까요?" + (refCount ? " (성경 구절 줄은 그대로 남아요)" : "") + "\n다른 언어 칸은 그대로예요. 되돌리기: Ctrl/⌘+Z 또는 백업·복구", { title: meta.label + " 전체 조각 삭제", ok: "전체 조각 삭제", danger: true }))) return;
  if (appMode !== "slide") return;
  syncSlides(); // 확인 창이 떠 있는 동안 바뀐 글까지 반영
  const before = serializeState(); if (textCount(before) > 0) pushBackup(before, meta.label + " 전체 조각 삭제 직전", true);
  pushUndo(meta.label + " 전체 조각 삭제");
  clearPicked();
  const keep = holdScroll();
  isRestoring = true;
  try {
    const kids = [...col.querySelectorAll(":scope > .box")];
    let segHasKeeper = false; // 구간(구절 사이)마다 빈 조각 하나만 남김
    kids.forEach(b => {
      if (b.dataset.ref) { segHasKeeper = false; return; }
      if (!segHasKeeper) { b._ta.value = ""; autoGrowSoon(b._ta); segHasKeeper = true; }
      else b.remove();
    });
  } finally { isRestoring = false; }
  renumberColumn(col); resetColSelPreview(col);
  syncSlides(); refreshInfo(); saveStateDebounced();
  keep();
  showToast(meta.label + " 칸의 글을 모두 지웠어요. (되돌리기: Ctrl/⌘+Z)");
}

// 긴 글 붙여넣기(비어 있는 조각에 처음 붙일 때만):
//  - 붙여넣은 글에 빈 줄(줄바꿈 2번 이상)로 나뉜 단락이 2개 이상 있으면, 단락마다 조각을 하나씩 자동으로 만든다
//  - 다른 언어 줄 거르기는 붙여넣을 때 자동으로 하지 않는다: 위쪽 [섞인 언어 자동 삭제] 버튼을 눌렀을 때만(filterOtherLanguages)
//  - 단락 안의 한 번짜리 줄바꿈은 그대로 두고(그 조각 안의 줄바꿈), 단락 앞뒤 공백·빈 단락은 뺀다
//  - 첫 단락은 지금(빈) 조각에, 나머지 단락은 바로 아래 새 조각으로 들어감. 글이 이미 있는 조각·직접 타이핑은 건드리지 않음
//  - 나눌 것이 없으면 평소 붙여넣기 그대로. 화면 위치는 움직이지 않고, Ctrl/⌘+Z 한 번으로 붙이기 전으로 돌아감
const PASTE_SPLIT = /\n(?:[ \t\u00a0\u3000]*\n)+/;
left.addEventListener("paste", e => {
  if (appMode !== "slide") return;
  const wrap = boxOfEvent(e);
  if (!wrap || wrap.dataset.ref || !e.clipboardData) return;
  const ta = wrap._ta;
  if (ta.readOnly || ta.disabled) return;
  if (NON_BLANK.test(ta.value)) return; // 이미 글이 있는 조각에는 평소 붙여넣기 그대로: 빈 조각에 처음 붙여넣을 때만 나눔
  const raw = e.clipboardData.getData("text/plain");
  if (!raw) return;
  const col = wrap.parentElement;
  const paras = raw.replace(/\r\n?/g, "\n").split(PASTE_SPLIT);
  const parts = paras.map(t => t.trim()).filter(Boolean);
  if (parts.length < 2) return; // 나눌 것이 없으면 평소 붙여넣기
  e.preventDefault();
  pushUndo("붙여넣기(단락 나누기)");
  const keep = holdScroll();
  const before = ta.value.slice(0, ta.selectionStart), after = ta.value.slice(ta.selectionEnd);
  const rowsBefore = buildRowMap();
  ta.value = before + parts[0];
  const caret = ta.value.length;
  autoGrow(ta);
  let prev = wrap;
  isRestoring = true; // 한꺼번에 만드는 동안은 번호·정렬을 조각마다 다시 하지 않고 끝난 뒤 한 번만
  try {
    for (let i = 1; i < parts.length; i++) prev = addBox(col, col.dataset.lang, i === parts.length - 1 ? parts[i] + after : parts[i], prev).closest(".box");
  } finally { isRestoring = false; }
  // 뒤따르는 성경 줄이 있으면 그 줄의 슬라이드별 글자 크기·정렬 설정도 늘어난 줄 수만큼 같이 밀어 줌
  const rowsAfter = buildRowMap(), delta = rowsAfter.length - rowsBefore.length;
  if (delta > 0) {
    const at = rowIndexOf(prev, rowsAfter), na = rowsAfter.findIndex((r, i) => i > at && r.anchor);
    if (na >= 0) for (let k = 0; k < delta; k++) shiftOpts(na - delta, 1);
  }
  renumberColumn(col);
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(caret, caret);
  keep();
  saveStateDebounced();
  syncSlidesSoon();
  showToast(parts.length + "개 단락을 조각으로 나눠 넣었어요. (되돌리기: Ctrl/⌘+Z)");
});

// ---------------------------------------------------------------------
// 오른쪽: 슬라이드 자리(row/slot)
// ---------------------------------------------------------------------
let slideSeq = 0;

// ---- 슬라이드별 개별 설정(글자 크기 · 좌우 정렬): 슬라이드 번호(위에서 N번째) 기준으로 저장 ----
let slideOpts = [];        // [{ size: 0(=기본 사용) | pt, align: ""(=기본 정렬 사용) | "left"|"center"|"right" }]
let defaultAlign = "left"; // 툴바의 기본 정렬
const ALIGN_LABEL = { left: "왼쪽", center: "가운데", right: "오른쪽" };
function blockIndex(block) { return [...right.children].indexOf(block); } // #right 안에는 슬라이드 블록만 있음
function buildSlideControls(block) {
  const wrap = document.createElement("span");
  wrap.className = "sg-ctl";

  const size = document.createElement("span");
  size.className = "sg-size";
  size.title = "이 슬라이드만 글자 크기를 따로 정해요. 비워 두면 위쪽 기준 글자 크기를 따라가요";
  const input = document.createElement("input");
  input.type = "number"; input.min = "10"; input.max = "300"; input.className = "sg-size-input"; input.placeholder = String(getFontSizeInputValue());
  input.setAttribute("aria-label", "이 슬라이드 글자 크기(pt)");
  input.addEventListener("input", () => {
    const v = parseInt(input.value, 10);
    setSlideOpt(block, { size: Number.isFinite(v) && v >= 10 ? Math.min(300, v) : 0 });
  });
  input.addEventListener("change", () => { block._sig = null; applySlideOpts(block, blockIndex(block)); }); // 입력을 마치면 칸 표시를 정리
  const pt = document.createElement("span"); pt.textContent = "pt";
  size.appendChild(input); size.appendChild(pt);

  const seg = document.createElement("span");
  seg.className = "seg sg-align";
  block._alignBtns = ["left", "center", "right"].map(a => {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.align = a; b.textContent = ALIGN_LABEL[a];
    b.title = "이 슬라이드만 " + ALIGN_LABEL[a] + " 정렬 (한 번 더 누르면 기본 정렬로)";
    b.addEventListener("click", () => {
      const o = slideOpts[blockIndex(block)] || {};
      setSlideOpt(block, { align: o.align === a ? "" : a });
    });
    seg.appendChild(b);
    return b;
  });

  const reset = document.createElement("button");
  reset.type = "button"; reset.className = "sg-reset"; reset.textContent = "↺";
  reset.title = "이 슬라이드의 개별 설정을 지우고 기본값으로";
  reset.addEventListener("click", () => setSlideOpt(block, { size: 0, align: "", shrink: 0 }));

  block._sizeInput = input;
  block._reset = reset;
  wrap.appendChild(size); wrap.appendChild(seg); wrap.appendChild(reset);
  return wrap;
}
// 바뀐 게 있을 때만 화면을 고치고, 바뀌었는지를 돌려준다
function applySlideOpts(block, i) {
  const o = slideOpts[i] || { size: 0, align: "" };
  const align = o.align || defaultAlign;
  const sig = (o.size || 0) + "|" + align + "|" + (o.align || "") + "|" + (o.shrink ? 1 : 0);
  if (block._sig === sig) return false;
  block._sig = sig;
  block._row.dataset.tpt = o.size ? String(o.size) : "";
  block._row.dataset.align = align;
  block._row.dataset.shrink = o.shrink ? "1" : "";
  if (document.activeElement !== block._sizeInput) block._sizeInput.value = o.size ? String(o.size) : "";
  block._alignBtns.forEach(b => b.classList.toggle("active", b.dataset.align === o.align));
  block._reset.style.visibility = (o.size || o.align || o.shrink) ? "visible" : "hidden";
  return true;
}
function setSlideOpt(block, patch) {
  const i = blockIndex(block);
  if (i < 0) return;
  slideOpts[i] = Object.assign({ size: 0, align: "" }, slideOpts[i] || {}, patch);
  applySlideOpts(block, i);
  computeFitScale(block._row);
  saveStateDebounced();
}

function newRow() {
  const block = document.createElement("div");
  block.className = "slide-block";
  block.id = "slide" + slideSeq++;

  const grip = document.createElement("div");
  grip.className = "slide-grip";
  const gripTitle = document.createElement("span");
  gripTitle.className = "sg-title";
  gripTitle.textContent = "슬라이드";
  const gripWarn = document.createElement("span");
  gripWarn.className = "sg-warn";
  grip.appendChild(gripTitle);
  const gripRef = document.createElement("span");
  gripRef.className = "sg-ref"; gripRef.hidden = true;
  grip.appendChild(gripRef);
  const mv = document.createElement("span");
  mv.className = "sg-mv"; mv.hidden = true;
  const upBtn = document.createElement("button"), downBtn = document.createElement("button");
  upBtn.type = downBtn.type = "button";
  upBtn.textContent = "▲"; downBtn.textContent = "▼";
  upBtn.title = "이 슬라이드를 한 칸 위로"; downBtn.title = "이 슬라이드를 한 칸 아래로";
  upBtn.setAttribute("aria-label", "이 슬라이드를 한 칸 위로"); downBtn.setAttribute("aria-label", "이 슬라이드를 한 칸 아래로");
  upBtn.addEventListener("click", () => moveSlide(blockIndex(block), -1));
  downBtn.addEventListener("click", () => moveSlide(blockIndex(block), 1));
  mv.append(upBtn, downBtn);
  grip.appendChild(mv);
  block._ref = gripRef; block._mv = mv; block._up = upBtn; block._down = downBtn;
  grip.appendChild(buildSlideControls(block));
  grip.appendChild(gripWarn);
  const delBtn = document.createElement("button");
  delBtn.type = "button"; delBtn.className = "sg-del"; delBtn.hidden = true; delBtn.textContent = "✕";
  delBtn.title = "이 성경 슬라이드 지우기"; delBtn.setAttribute("aria-label", "이 성경 슬라이드 지우기");
  delBtn.addEventListener("click", () => deleteSlide(blockIndex(block)));
  grip.appendChild(delBtn);
  block._del = delBtn;
  block.appendChild(grip);
  block._title = gripTitle; block._warn = gripWarn;

  const row = document.createElement("div");
  row.className = "row";
  const badge = document.createElement("div");
  badge.className = "fit-badge";
  badge.style.display = "none";
  grip.insertBefore(badge, delBtn); // 검은 슬라이드 안이 아니라 위쪽 흰 바(슬라이드 N · 크기 · 정렬 줄)의 오른쪽에 둠
  row._badge = badge;
  // 글자가 넘칠 때만 빨간 배지가 눌려요: 한 번 누르면 추천 크기로 줄고, 한 번 더 누르면 원래 크기로 돌아가요(기본은 줄이지 않고 슬라이드 밖으로 넘침)
  const toggleShrink = () => { if (!row._needFit) return; const o = slideOpts[blockIndex(block)] || {}; setSlideOpt(block, { shrink: o.shrink ? 0 : 1 }); };
  badge.addEventListener("click", toggleShrink);
  badge.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleShrink(); } });
  const refTag = document.createElement("div");
  refTag.className = "ref-tag";
  refTag.textContent = dbRefStr;
  row.appendChild(refTag);
  block._row = row;
  block._slots = {};
  LANGS.forEach(({ code, label }) => {
    const slot = document.createElement("div");
    slot.className = "slot empty";
    slot.dataset.lang = code;
    if (!inSlide(code)) slot.classList.add("hid"); // 슬라이드에 안 넣는 언어(( ) 복사·제외)면 새 자리도 처음부터 숨김

    const main = document.createElement("div");
    main.className = "slot-main";
    main.textContent = label;

    slot.appendChild(main);
    slot._main = main;
    block._slots[code] = slot;
    row.appendChild(slot);
  });
  block.appendChild(row);

  // 슬라이드 밑: 4개 언어를 각각 작은 글씨로 나열해, 같은 슬라이드에 같은 내용이 들어갔는지 대조 확인용
  const check = document.createElement("div");
  check.className = "slide-check";
  block._check = check;
  block._lines = {};
  const match = document.createElement("div"); // 오른쪽 위 [일치율] 신호등(내용은 updateMatchBadge가 채움)
  match.className = "chk-match"; match.dataset.state = "none";
  const mLamp = document.createElement("i"); mLamp.className = "cm-lamp";
  const mLabel = document.createElement("span"); mLabel.className = "cm-label"; mLabel.textContent = "일치율:";
  const mVal = document.createElement("span"); mVal.className = "cm-val"; mVal.dataset.raw = "1"; mVal.textContent = "–"; // 숫자는 화면 언어 번역 대상이 아님
  const mState = document.createElement("span"); mState.className = "cm-state"; mState.textContent = "비교할 언어 없음";
  match.append(mLamp, mLabel, mVal, mState);
  match._val = mVal; match._state = mState;
  check.appendChild(match);
  check._match = match; block._match = match;
  LANGS.forEach(({ code, label }) => {
    const line = document.createElement("div");
    line.className = "chk-line";
    line.dataset.lang = code;
    if (hiddenSet.has(code)) line.classList.add("hid");
    if (parenSet.has(code)) line.classList.add("par");

    const langEl = document.createElement("span");
    langEl.className = "chk-lang";
    langEl.textContent = label;

    const textEl = document.createElement("span");
    textEl.className = "chk-text empty";
    textEl.textContent = "(비어있음)";

    const pctEl = document.createElement("span"); // 기준 언어와 얼마나 같은지(퍼센트 · 색은 updateMatchBadge가 채움)
    pctEl.className = "chk-pct"; pctEl.hidden = true;

    line.appendChild(langEl);
    line.appendChild(textEl);
    line.appendChild(pctEl);
    line._pct = pctEl;
    line._text = textEl;
    block._lines[code] = line;
    check.appendChild(line);
  });
  block.appendChild(check);

  right.appendChild(block);
  return block;
}

// ---------------------------------------------------------------------
// 오른쪽 슬라이드 = 왼쪽 조각을 그대로 비춰 주는 화면(투사).
// 오른쪽은 자기만의 상태를 갖지 않는다: 각 언어 칸의 N번 조각이 N번 슬라이드의 그 언어 자리에 들어가고,
// 왼쪽이 바뀔 때마다 이 함수가 오른쪽을 왼쪽 기준으로 다시 맞춘다(연결·고정·배치 기록 없음).
// 조각이 비어 있으면 그 자리는 빈 칸으로 보인다.
// ---------------------------------------------------------------------
// 왼쪽 원고를 한 번만 읽어 모아 둔다: 여러 갱신 함수가 같은 조각을 저마다 다시 읽지 않도록 함
function readColumns() {
  const cols = {};
  left.querySelectorAll(".col").forEach(col => {
    cols[col.dataset.lang] = {
      col,
      items: [...col.querySelectorAll(".box")].map(box => {
        const value = box._ta.value;
        return { box, value, filled: NON_BLANK.test(value) };
      }),
    };
  });
  return cols;
}
// 줄(슬라이드)마다 { 언어: 조각 정보 | null } — 성경 조각은 모든 언어에서 같은 줄, 그 사이 일반 조각은 언어별로 위에서부터 채움
function rowsOf(cols) {
  const map = new Map();
  Object.values(cols).forEach(c => c.items.forEach(it => map.set(it.box, it)));
  return buildRowMap().map(r => {
    const o = {};
    Object.keys(r.by).forEach(code => { o[code] = r.by[code] ? map.get(r.by[code]) || null : null; });
    return o;
  });
}
function slideCountNeeded(cols) {
  const rows = rowsOf(cols);
  let n = 1;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (Object.values(rows[i]).some(it => it && it.filled)) { n = Math.max(n, i + 1); break; }
  }
  return n;
}
function syncSlides() {
  const cols = readColumns();
  const need = slideCountNeeded(cols), rows = rowsOf(cols);
  const blocks = [...right.children];
  while (blocks.length < need) blocks.push(newRow());
  blocks.splice(need).forEach(b => b.remove());

  const changed = [];
  blocks.forEach((block, i) => {
    block.id = "slide" + i;
    let dirty = applySlideOpts(block, i);
    LANGS.forEach(({ code }) => {
      const slot = block._slots[code];
      const item = rows[i] && rows[i][code];
      const text = item && item.filled ? item.value : "";
      if (slot._synced && slot._text === text) return; // 바뀐 자리만 갱신
      slot._synced = true;
      slot._text = text;
      dirty = true;
      if (text) {
        slot._main.textContent = text.trim(); // 상자 안 Shift+Enter 줄바꿈은 white-space:pre-wrap으로 슬라이드에도 그대로 나옴(앞뒤 공백·빈 줄만 뺌)
        slot.classList.remove("empty");
      } else {
        slot._main.textContent = labelOf(code);
        slot.classList.add("empty");
      }
    });
    if (dirty) changed.push(block);
  });
  changed.forEach(block => { updateSlideCheck(block); computeFitScale(block._row); });
  refreshInfoSoon();
}
const syncSlidesSoon = debounce(syncSlides, 60);

// ---------------------------------------------------------------------
// 사용 편의: 알림(toast) · 원문↔슬라이드 이동 · 조각 수/경고 표시 · 조각 합치기 · 작업 내용 지우기
// ---------------------------------------------------------------------
const toastEl = document.getElementById("toast");
let toastTimer = null;
function showToast(msg, isError, ms) { // ms: 보여 줄 시간(생략하면 기본: 일반 2.6초, 오류 4.5초)
  toastEl.textContent = msg;
  toastEl.classList.toggle("error", !!isError);
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms || (isError ? 4500 : 2600));
}

function smoothBehavior() {
  return (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) ? "auto" : "smooth";
}
function flash(el) {
  el.classList.remove("flash");
  void el.offsetWidth; // 애니메이션을 처음부터 다시 재생
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 1800);
}
// 조각 → 같은 번호의 슬라이드로 이동
function goToSlideOf(box) {
  const i = rowIndexOf(box);
  const block = right.children[i];
  if (!block) return;
  placeSlideAtTop(block, true);
  flash(block._row);
}
// 슬라이드를 오른쪽 영역 맨 위 첫째 줄에 맞춤(왼쪽 조각을 맨 위에 맞추는 placeBoxAtTop과 짝)
// 가까운 이동(화면 한 장 반 이내)만 부드럽게, 먼 이동은 곧바로(슬라이드가 수백 장일 때 스크롤을 기다리지 않게)
const NEAR_HOP = 1.5;
function placeSlideAtTop(block, smooth) {
  const go = allowSmooth => {
    const rr = right.getBoundingClientRect(), br = block.getBoundingClientRect();
    if (!br.width && !br.height) return;
    const pad = Math.min(12, parseFloat(getComputedStyle(right).paddingTop) || 10), dy = br.top - rr.top - pad; // 슬라이드 사이 간격보다 작게: 위 슬라이드가 빼꼼 보이지 않게
    const beh = allowSmooth && smooth && Math.abs(dy) < right.clientHeight * NEAR_HOP ? smoothBehavior() : "auto";
    right.scrollTo({ top: Math.max(0, Math.round(right.scrollTop + dy)), behavior: beh });
    return beh;
  };
  if (go(true) === "smooth") settleAfterScroll(right, () => { if (block.isConnected) go(false); });
}
function placeBoxAtTop(box, smooth) {
  const go = allowSmooth => {
    const lr = left.getBoundingClientRect(), br = box.getBoundingClientRect();
    if (!br.width && !br.height) return;
    const col = box.closest(".col"), head = col && col.querySelector(".col-head");
    const topInset = head ? head.getBoundingClientRect().bottom - lr.top + 6 : 6; // 조각 사이 간격(8px)보다 작게 둬서 위 조각이 빼꼼 보이지 않게
    const dy = br.top - (lr.top + topInset);
    const cr = (col || box).getBoundingClientRect();
    const padL = parseFloat(getComputedStyle(left).paddingLeft) || 14;
    const dx = cr.left - lr.left - padL;
    const beh = allowSmooth && smooth && Math.abs(dy) < left.clientHeight * NEAR_HOP ? smoothBehavior() : "auto";
    left.scrollTo({ top: Math.max(0, Math.round(left.scrollTop + dy)), left: Math.round(left.scrollLeft + dx), behavior: beh }); // 정수 위치로(고해상도 화면의 소수점 어긋남 방지)
    return beh;
  };
  if (go(true) === "smooth") settleAfterScroll(left, () => { if (box.isConnected) go(false); }); // 부드럽게 가는 동안 번역 미리보기 높이 등이 바뀌어도 도착 뒤 한 번 더 딱 맞춤
}
// 부드러운 스크롤이 끝난 뒤 한 번만 fn 실행(scrollend를 못 쓰는 브라우저는 시간으로 대신)
function settleAfterScroll(el, fn) {
  let done = false, t = 0;
  const fin = () => { if (done) return; done = true; clearTimeout(t); el.removeEventListener("scrollend", fin); fn(); };
  if ("onscrollend" in window) { el.addEventListener("scrollend", fin); t = setTimeout(fin, 1500); } else t = setTimeout(fin, 700);
}

function activeLangCodes(cols) {
  return LANGS.filter(({ code }) => cols[code] && cols[code].items.some(x => x.filled)).map(l => l.code);
}

// 칸 제목의 조각 수 + 다른 언어보다 적을 때 노란 경고
function updateColumnCounts(cols) {
  const counts = {};
  LANGS.forEach(({ code }) => { counts[code] = cols[code] ? cols[code].items.filter(x => x.filled).length : 0; });
  const max = Math.max(0, ...Object.values(counts));
  LANGS.forEach(({ code }) => {
    const el = cols[code] && cols[code].col._count;
    if (!el) return;
    const n = counts[code];
    const warn = n > 0 && n < max;
    el.textContent = n ? n + "조각" : "";
    el.classList.toggle("warn", warn);
    el.title = warn ? "다른 언어는 최대 " + max + "조각이에요. 문장을 나눈 개수가 맞는지 확인해 보세요." : "";
  });
}

// 슬라이드 번호 + 비어 있는 언어 경고
function updateSlideHeaders(cols) {
  const active = activeLangCodes(cols).filter(code => !hiddenSet.has(code));
  const shown = LANGS.filter(({ code }) => !hiddenSet.has(code));
  const refs = readRefs(), lastIdx = right.children.length - 1;
  [...right.children].forEach((block, i) => {
    const title = "슬라이드 " + (i + 1);
    if (block._title.textContent !== title) block._title.textContent = title;
    const raw = refs[i] || "", ref = refDisplay(raw);
    if (block._ref.textContent !== ref) block._ref.textContent = ref;
    block._ref.hidden = !raw; block._mv.hidden = !raw; block._del.hidden = !raw; // 성경에서 불러온 슬라이드에만 표시
    block.classList.toggle("bible", !!raw);
    if (appMode === "slide") { // 성경 DB 모드는 setRefTags가 따로 관리
      const tag = block._row.querySelector(".ref-tag");
      if (tag && tag.textContent !== ref) tag.textContent = ref;
      const want = raw ? "1" : "";
      if ((block._row.dataset.hasref || "") !== want) {
        if (want) block._row.dataset.hasref = want; else delete block._row.dataset.hasref;
        computeFitScale(block._row); // 위쪽 구절 자리만큼 글자 맞춤을 다시 계산
      }
    }
    block._up.disabled = i === 0; block._down.disabled = i === lastIdx;
    const isEmpty = code => block._slots[code].classList.contains("empty");
    const anyFilled = shown.some(({ code }) => !isEmpty(code));
    const missing = active.filter(isEmpty);
    block._warn.textContent = anyFilled && missing.length ? "⚠ " + missing.map(labelOf).join(", ") + " 비어 있음" : "";
  });
}

// 성경에서 불러온 번호의 조각(모든 언어 칸)에 보라색 표시와 "책 장:절"을 붙임
function updateBibleBoxes() {
  const inSlide = appMode === "slide";
  let selBoxes = null;
  if (refSelBox) { // 선택된 줄이 아직 있는지 확인
    if (!inSlide || !refSelBox.isConnected || !refSelBox.dataset.ref) refSelBox = null;
    else { const r = buildRowMap().find(r => rowHas(r, refSelBox)); selBoxes = r ? Object.values(r.by).filter(Boolean) : null; if (!selBoxes) refSelBox = null; }
  }
  left.querySelectorAll(":scope > .col").forEach(col => col.querySelectorAll(":scope > .box").forEach(b => {
    const r = b.dataset.ref || ""; // 표시는 조각에 붙어 다니므로 그 조각 자신의 표시만 본다
    b.classList.toggle("bible", !!r);
    b.classList.toggle("ref-sel", !!(selBoxes && selBoxes.includes(b)));
    const lock = !!r && inSlide; // 성경 조각은 슬라이드 만들기 모드에서 클릭·수정하지 않고, 줄 전체를 선택해서만 다룬다
    if (b._ta.readOnly !== lock) b._ta.readOnly = lock;
    if (lock) { if (b._ta.tabIndex !== -1) b._ta.tabIndex = -1; if (b.getAttribute("tabindex") !== "0") b.setAttribute("tabindex", "0"); }
    else { if (b._ta.tabIndex === -1) b._ta.removeAttribute("tabindex"); if (b.hasAttribute("tabindex")) b.removeAttribute("tabindex"); }
    const shownRef = refDisplay(r, true); // 왼쪽 조각 표시에는 어느 페이지인지 (a)(b)를 남김
    if ((b._num.dataset.ref || "") !== shownRef) { if (r) b._num.dataset.ref = shownRef; else delete b._num.dataset.ref; }
  }));
}
// ---- 성경 줄 선택(슬라이드 만들기 모드): 한 번 누르면 4개 언어 조각이 한꺼번에 선택되고, ↑ ↓ 로 줄 위치를 옮김 ----
function selectRefRow(box, scrollRight) {
  if (!box || !box.dataset.ref) return;
  clearPicked();
  refSelBox = box;
  updateBibleBoxes();
  box.focus({ preventScroll: true });
  if (scrollRight) goToSlideOf(box);
}
function clearRefSel() { if (!refSelBox) return; refSelBox = null; updateBibleBoxes(); }
left.addEventListener("keydown", e => {
  const bx = e.target && e.target.classList && e.target.classList.contains("box") ? e.target : null;
  if (!bx || !bx.dataset.ref || appMode !== "slide" || imeBusy(e) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  if (e.key === "Escape") { e.preventDefault(); clearRefSel(); return; }
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault(); e.stopPropagation();
  if (refSelBox !== bx) selectRefRow(bx, false);
  const i = rowIndexOf(refSelBox), d = e.key === "ArrowUp" ? -1 : 1;
  if (i < 0) return;
  const n = right.children.length;
  if (i + d < 0 || i + d >= n) { showToast(d < 0 ? "맨 위예요." : "맨 아래예요."); return; }
  moveSlide(i, d);
  const nb = refSelBox; // 조각을 옮기면 포커스가 풀리므로 다시 잡아 줌(연속으로 방향키를 누를 수 있게)
  if (nb && nb.isConnected) { nb.focus({ preventScroll: true }); nb.scrollIntoView({ block: "nearest", behavior: "auto" }); }
}, true);
// 선택된 성경 줄(4개 언어 조각)에서 Backspace / Delete: 그 슬라이드를 ✕ 버튼과 똑같이 지움(Ctrl+Z로 되돌릴 수 있음)
left.addEventListener("keydown", e => {
  if ((e.key !== "Backspace" && e.key !== "Delete") || imeBusy(e) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  if (appMode !== "slide" || !refSelBox || picked.size) return; // Ctrl/⌘+클릭으로 여러 조각을 고른 경우는 deletePicked()가 처리
  const bx = e.target && e.target.closest ? e.target.closest(".box") : null;
  if (!bx || !bx.dataset.ref || !left.contains(bx)) return;     // 성경 줄에 포커스가 있을 때만
  const rows = buildRowMap(), i = rowIndexOf(refSelBox, rows);
  if (i < 0 || !rowHas(rows[i], bx)) return;                    // 선택된 줄의 조각일 때만
  e.preventDefault(); e.stopPropagation();
  if (!readRefs()[i]) { showToast("이 줄은 언어마다 성경 표시가 달라서 지울 수 없어요. 오른쪽 위 ✕를 써 주세요.", true); return; }
  deleteSlide(i);
}, true);
// 성경 줄이 아닌 곳을 누르면 선택 해제
document.addEventListener("mousedown", e => {
  if (!refSelBox) return;
  const bx = e.target.closest ? e.target.closest(".box") : null;
  if ((bx && bx.dataset.ref && left.contains(bx)) || (e.target.closest && e.target.closest(".slot"))) return; // 성경 줄 누름은 각자 처리
  clearRefSel();
}, true);
// 조각 오른쪽 위 "슬라이드 N" 버튼 (N번 조각 = N번 슬라이드)
function updateBoxLinks(cols) {
  const total = right.children.length, rows = buildRowMap(), rowNo = new Map();
  rows.forEach((r, i) => Object.values(r.by).forEach(b => { if (b) rowNo.set(b, i); }));
  LANGS.forEach(({ code }) => {
    if (!cols[code]) return;
    cols[code].items.forEach(it => {
      const i = rowNo.get(it.box), btn = it.box._link;
      const show = i < total && it.filled;
      if (btn.hidden === show) btn.hidden = !show;
      if (show) {
        const t = "슬라이드 " + (i + 1);
        if (btn.textContent !== t) btn.textContent = t;
      }
    });
  });
}

// 단축키 안내 줄(Enter 문장 나누기 …)은 성경 DB 모드와 똑같이 슬라이드 만들기 모드에서도 항상 보여 줌
function updateHelpBars(cols) {
  tipsBar.hidden = false;
}

function refreshInfo() {
  const cols = readColumns();
  updateColumnCounts(cols);
  updateSlideHeaders(cols);
  updateBoxLinks(cols);
  updateBibleBoxes();
  if (appMode === "db") { dbRefreshTags(); dbUpdateVerseChips(); } // 슬라이드 위 구절 표시(슬라이드마다 자기 절) · 왼쪽 조각의 절 표시
  updateHelpBars(cols);
}
const refreshInfoSoon = debounce(refreshInfo, 80);

// ---- 조각 합치기(맨 앞에서 Backspace) ----
function nextBoxSibling(boxEl) {
  let sib = boxEl.nextElementSibling;
  while (sib && !sib.classList.contains("box")) sib = sib.nextElementSibling;
  return sib;
}
function prevBoxSibling(boxEl) {
  let sib = boxEl.previousElementSibling;
  while (sib && !sib.classList.contains("box")) sib = sib.previousElementSibling;
  return sib;
}
function mergeIntoPrevious(curr, prev) {
  pushUndo("조각 합치기");
  const keep = holdScroll(); // 합치는 동안 화면 위치를 그대로 붙잡아 둠(엔터로 나눌 때와 같은 방식)
  const col = curr.closest(".col");
  const currTa = curr.querySelector("textarea");
  const prevTa = prev.querySelector("textarea");
  const caret = prevTa.value.length;
  const rowsBefore = buildRowMap();
  prevTa.value += currTa.value;
  autoGrow(prevTa);
  curr.remove();
  followRefOpts(rowsBefore, buildRowMap(), curr, -1);
  renumberColumn(col);
  alignRows(); // 줄어든 높이를 지금 바로 맞춰 둠
  prevTa.focus({ preventScroll: true });
  prevTa.setSelectionRange(caret, caret);
  keep();
  syncSlides(); // 오른쪽은 왼쪽을 다시 비추기만 하면 된다
  saveStateDebounced();
}


// ---- 여러 조각 선택(Ctrl/⌘+클릭) · 한 번에 삭제 · 되돌리기/다시 ----
const picked = new Set();
function setPicked(box, on) { if (on) picked.add(box); else picked.delete(box); box.classList.toggle("picked", on); }
function clearPicked() { picked.forEach(b => b.classList.remove("picked")); picked.clear(); }
const isMulti = e => e.ctrlKey || e.metaKey;
left.addEventListener("mousedown", e => {
  const box = e.target.closest ? e.target.closest(".box") : null;
  if (!box || !left.contains(box)) { clearPicked(); return; }
  if (!isMulti(e)) { clearPicked(); return; }
  if (box.dataset.ref && appMode === "slide") { // 성경 조각은 한 슬라이드로 묶여 있어서 일부 언어만 지우면 짝이 깨짐 → Ctrl/⌘+클릭 선택·삭제를 막음
    e.preventDefault(); e.stopPropagation();
    showToast("성경 구절은 Ctrl/⌘+클릭으로 고르거나 지울 수 없어요. 구절을 눌러 고른 뒤 Delete를 누르거나 슬라이드의 ✕를 써 주세요.", true);
    return;
  }
  e.preventDefault(); e.stopPropagation(); // 커서를 옮기거나 글자 선택 번역이 시작되지 않게
  const ae = document.activeElement, cur = ae && ae.tagName === "TEXTAREA" ? ae.closest(".box") : null;
  if (cur && left.contains(cur) && !picked.size) setPicked(cur, true); // 커서가 있던 조각도 함께 선택
  if (ae && ae.blur) ae.blur();
  setPicked(box, !picked.has(box));
}, true);
left.addEventListener("click", e => { if (isMulti(e) && e.target.closest && e.target.closest(".box")) e.stopPropagation(); }, true); // Ctrl/⌘+클릭은 커서를 넣지 않고 선택만
left.addEventListener("contextmenu", e => { if (e.ctrlKey && e.target.closest && e.target.closest(".box")) e.preventDefault(); }); // 맥의 Ctrl+클릭
document.addEventListener("mousedown", e => { if (picked.size && !left.contains(e.target)) clearPicked(); }, true);

const undoStack = [], redoStack = [], UNDO_MAX = 100;
let lastTypeAt = 0, lastTypeBox = null;
const undoBtn = document.getElementById("undoBtn"), redoBtn = document.getElementById("redoBtn");
function updateUndoBtn() { undoBtn.disabled = !undoStack.length; redoBtn.disabled = !redoStack.length; }
function takeSnap(label) { // label = 이 상태로 되돌리게 될 "동작 이름"(되돌리기 알림에 씀)
  const cols = {};
  left.querySelectorAll(":scope > .col").forEach(c => {
    cols[c.dataset.lang] = [...c.querySelectorAll(":scope > .box")].map(b => ({ id: b.id, text: b._ta.value, ref: b.dataset.ref || "", v: b.dataset.v || "" }));
  });
  return { cols, opts: JSON.parse(JSON.stringify(slideOpts)), label: label || "" };
}
function pushUndo(label) { // 바꾸기 "직전" 상태를 저장 (label: "구절 삭제"처럼 무엇을 바꾸는지 짧게 → Ctrl+Z 알림에 나옴)
  undoStack.push(takeSnap(label)); if (undoStack.length > UNDO_MAX) undoStack.shift();
  redoStack.length = 0; lastTypeAt = 0; updateUndoBtn();
}
// 글 입력은 잠깐 멈출 때마다(1초) 한 단계로 묶어서 저장
left.addEventListener("beforeinput", e => {
  const w = boxOfEvent(e); if (!w) return;
  const typing = /^(insertText|insertCompositionText|deleteContentBackward|deleteContentForward)$/.test(e.inputType || "");
  const now = Date.now();
  if (!typing || now - lastTypeAt > 1000 || lastTypeBox !== w) pushUndo(!typing ? (e.inputType === "insertFromPaste" ? "붙여넣기" : e.inputType === "deleteByCut" ? "잘라내기" : "글 수정") : "글 입력");
  lastTypeAt = now; lastTypeBox = w;
});
function applySnap(s) {
  clearPicked();
  const cols = [...left.querySelectorAll(":scope > .col")];
  const same = cols.every(c => {
    const cur = [...c.querySelectorAll(":scope > .box")], sv = s.cols[c.dataset.lang] || [];
    return cur.length === sv.length && cur.every((b, i) => b.id === sv[i].id);
  });
  let focusTa = null;
  if (same) { // 조각 개수·순서가 같으면 글만 되돌림(스크롤·화면 그대로)
    cols.forEach(c => [...c.querySelectorAll(":scope > .box")].forEach((b, i) => {
      const o = s.cols[c.dataset.lang][i];
      if (b._ta.value !== o.text) { b._ta.value = o.text; autoGrowSoon(b._ta); if (!focusTa) focusTa = b._ta; }
      if (o.ref) b.dataset.ref = o.ref; else delete b.dataset.ref;
      if (o.v) b.dataset.v = o.v; else delete b.dataset.v;
    }));
  } else {
    const st = left.scrollTop, sl = left.scrollLeft;
    isRestoring = true;
    try {
      cols.forEach(c => {
        const lang = c.dataset.lang, sv = s.cols[lang] || [];
        c.querySelectorAll(":scope > .box").forEach(b => b.remove());
        let prev = null;
        sv.forEach(o => {
          const w = addBox(c, lang, o.text, prev, labelOf(lang)).closest(".box");
          w.id = o.id; if (o.ref) w.dataset.ref = o.ref; if (o.v) w.dataset.v = o.v; else delete w.dataset.v; prev = w;
        });
        if (!sv.length) addBox(c, lang, "", null, labelOf(lang));
        renumberColumn(c); resetColSelPreview(c);
      });
    } finally { isRestoring = false; }
    let mx = -1; Object.values(s.cols).forEach(l => l.forEach(o => { const m = /^b(\d+)$/.exec(o.id || ""); if (m) mx = Math.max(mx, +m[1]); }));
    uid = Math.max(uid, mx + 1); // 되돌린 조각 id와 새로 만들 id가 겹치지 않게
    requestAnimationFrame(() => { left.scrollTop = st; left.scrollLeft = sl; }); // 상자 높이가 다시 잡힌 뒤 스크롤 위치 복원
  }
  slideOpts = JSON.parse(JSON.stringify(s.opts));
  syncSlides(); refreshInfo(); saveStateDebounced();
  if (focusTa) { focusTa.focus(); const n = focusTa.value.length; focusTa.setSelectionRange(n, n); }
}
// "구절 삭제" + 을/를 → "구절 삭제를". 받침을 보고 고르고, 한글이 아니면 "을(를)"
function withJosa(w) { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c < 0 || c > 11171 ? "을(를)" : c % 28 ? "을" : "를"); }
function undo() {
  if (!undoStack.length) { showToast("되돌릴 내용이 없어요."); return; }
  const s = undoStack.pop();
  redoStack.push(takeSnap(s.label)); applySnap(s); lastTypeAt = 0; updateUndoBtn();
  showToast(s.label ? withJosa(s.label) + " 되돌렸어요." : "이전으로 되돌렸어요.");
}
function redo() {
  if (!redoStack.length) { showToast("다시 할 내용이 없어요."); return; }
  const s = redoStack.pop();
  undoStack.push(takeSnap(s.label)); applySnap(s); lastTypeAt = 0; updateUndoBtn();
  showToast(s.label ? withJosa(s.label) + " 다시 적용했어요." : "다시 적용했어요.");
}
undoBtn.addEventListener("click", undo);
redoBtn.addEventListener("click", redo);

function deletePicked() {
  [...picked].forEach(b => { if (b.dataset.ref) setPicked(b, false); }); // 혹시 섞여 있어도 성경 조각은 여기서 지우지 않음
  const n = picked.size; if (!n) return;
  if (appMode === "slide" && [...picked].some(b => NON_BLANK.test(b._ta.value))) { // 글이 든 조각을 지우기 직전 상태를 자동 백업(새로고침 후에도 백업·복구에서 되돌릴 수 있게)
    const before = serializeState(); if (textCount(before) > 0) pushBackup(before, "조각 삭제 직전", true);
  }
  pushUndo(n > 1 ? n + "개 조각 삭제" : "조각 삭제");
  isRestoring = true;
  try {
    left.querySelectorAll(":scope > .col").forEach(col => {
      const boxes = [...col.querySelectorAll(":scope > .box")], del = boxes.filter(b => picked.has(b));
      if (!del.length) return;
      if (appMode === "db") { // 성경 DB 모드: 한 절의 조각을 전부 골랐으면 그 절에 빈 조각 하나는 남김(그 칸에서 그 절이 사라지지 않게)
        const gs = new Map();
        boxes.forEach(b => { const v = b.dataset.v || ""; if (!gs.has(v)) gs.set(v, []); gs.get(v).push(b); });
        gs.forEach(list => {
          const d = list.filter(b => picked.has(b));
          if (!d.length) return;
          if (d.length === list.length) { d.slice(1).forEach(b => b.remove()); d[0]._ta.value = ""; autoGrowSoon(d[0]._ta); }
          else d.forEach(b => b.remove());
        });
        return;
      }
      if (del.length === boxes.length) { // 칸에는 조각이 항상 1개 이상: 하나만 남기고 비움
        del.slice(1).forEach(b => b.remove());
        del[0]._ta.value = ""; delete del[0].dataset.ref; autoGrowSoon(del[0]._ta);
      } else del.forEach(b => b.remove());
    });
  } finally { isRestoring = false; }
  clearPicked();
  left.querySelectorAll(":scope > .col").forEach(c => { renumberColumn(c); resetColSelPreview(c); });
  syncSlides(); refreshInfo(); saveStateDebounced();
  showToast(n + "개 조각을 지웠어요. Ctrl/⌘+Z 또는 백업·복구에서 되돌릴 수 있어요.");
}
document.addEventListener("keydown", e => {
  if (imeBusy(e) || document.querySelector(".patch-overlay.open")) return;
  const t = e.target, tag = t && t.tagName;
  if (e.key === "Escape") { clearPicked(); return; }
  if ((e.key === "Backspace" || e.key === "Delete") && picked.size && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
    e.preventDefault(); e.stopPropagation(); deletePicked(); return;
  }
  if (!isMulti(e) || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k !== "z" && k !== "y") return;
  if (/^(INPUT|SELECT)$/.test(tag) || (tag === "TEXTAREA" && !left.contains(t))) return; // 다른 입력칸은 기본 동작 유지
  e.preventDefault();
  if (k === "y" || e.shiftKey) redo(); else undo();
}, true);

// ---- 로컬 데이터 지우기 ----
// 두 모드 어디서든 사용. 지우는 대상은 이 PC 브라우저의 localStorage(원고 · 자동 백업 · 번역 캐시 · 설정)이다.
// 성경 DB 중 "내가 수정한 구절"(DB 초안, DB_KEY와 그 손상 백업)은 지우지 않는다(아직 관리자에게 못 보낸 수정이 사라지지 않게).
// 반대로 불러와 둔 성경 구절 모음 버튼(DB_SEL_KEY: 위쪽 알약·불러오기 창의 바로가기)은 함께 지우고, 화면에 떠 있는 것도 바로 없앤다.
// 홈페이지에 배포된 원본 DB(bibleDB 폴더의 장 파일)도 읽기만 하고 쓰거나 지우는 코드가 없다.
// 이 도구 것이 아닌 저장값(같은 주소의 다른 사이트)도 건드리지 않는다.
// 시작 안내·패치노트·사파리 안내를 이미 봤다는 기록(subtitleFirstVisit · subtitleStartGuideSeen · subtitlePatchNotesSeen · safariNoteSeen)은 지우지 않는다 → 전체 삭제 뒤에도 처음 온 사람으로 보지 않음.
const keepOnWipe = k => k.startsWith(DB_KEY) || k === "subtitleTool_safariNoteSeen"; // 수정한 구절 · 이미 본 안내 기록은 지우지 않아서, 전체 삭제 뒤에도 처음 온 사람처럼 안내가 다시 뜨지 않음
async function wipeSlideLocalData() {
  const wipeMsg = "이 PC의 브라우저에 저장된 로컬 데이터를 지워요.\n\n· 슬라이드 원고와 설정\n· 자동 백업(최근 3개 + 24시간 보관)\n· 번역 캐시\n· 섞인 언어 삭제 기록\n· 불러와 둔 성경 구절 모음 버튼(위쪽 알약·바로가기)\n\n내가 고친 성경 구절은 지워지지 않아요.\n지운 내용은 되돌릴 수 없으니, 필요한 원고는 백업·복구에서 파일로 저장해 두세요.\n\n계속할까요?";
  if (!(await macConfirm(wipeMsg, { title: "모든 데이터 삭제", ok: "모두 삭제", danger: true }))) return;
  const wasReady = stateReady;
  localWiped = true; stateReady = false; // 이 순간부터 자동 저장·캐시 저장이 아무것도 다시 쓰지 않음(구절 모음 위치가 다시 저장되지 않게 dbCur도 비움)
  try { localStorage.setItem("subtitleFirstVisit", "1"); } catch (e) { /* 무시 */ } // 삭제 뒤에도 처음 온 사람으로 보지 않도록 미리 남김
  let n = 0;
  try {
    Object.keys(localStorage).forEach(k => {
      const mine = k.startsWith("subtitleTool_") || k === "subtitleTheme" || k === "subtitleSlideBold";
      if (mine && !keepOnWipe(k)) { localStorage.removeItem(k); n++; }
    });
  } catch (e) { localWiped = false; stateReady = wasReady; showToast("삭제하지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.", true); return; }
  clearFilterLog(); // 섞인 언어 삭제 기록(subtitleTool_filterLog_v1)은 위 반복에서 이미 지워지지만, 키 이름이 바뀌어도 빠지지 않게 한 번 더 지움
  glossCache = new Map();
  try { // 화면에 올라와 있던 성경 구절 모음 버튼도 바로 없앰(곧 새로 불러오지만 그 사이에도 남지 않게)
    dbCur = null; dbSegs = []; dbActive = 0; if (typeof daQueue !== "undefined") daQueue = [];
    const se = document.getElementById("dbSegs"); if (se) { se.hidden = true; se.textContent = ""; }
    const is = document.getElementById("impShort"); if (is) is.hidden = true;
  } catch (e) { /* 화면 표시만 못 지울 뿐, 저장값은 이미 지웠고 곧 새로 불러옴 */ }
  showToast("로컬 데이터·캐시 " + n + "개를 지웠어요. 성경 구절 모음 버튼도 모두 없앴어요. 화면을 새로 불러와요.");
  setTimeout(() => location.reload(), 400);
}
document.getElementById("wipeBtn").addEventListener("click", wipeSlideLocalData);

async function resetAll() {
  if (appMode === "db") { showToast("성경 DB 모드에서는 작업 내용 지우기를 쓸 수 없어요.", true); return; }
  if (!(await macConfirm("왼쪽 원고와 오른쪽 슬라이드가 모두 지워져요. 계속할까요?", { title: "작업 내용 지우기", ok: "지우기", danger: true }))) return;
  pushUndo("작업 내용 지우기");
  isRestoring = true;
  try {
    left.querySelectorAll(".box").forEach(b => b.remove());
    right.innerHTML = "";
    uid = 0; slideSeq = 0; slideOpts = [];
    left.querySelectorAll(".col").forEach(col => {
      addBox(col, col.dataset.lang, "", null, labelOf(col.dataset.lang));
      renumberColumn(col);
      resetColSelPreview(col);
    });
    syncSlides();
  } finally {
    isRestoring = false;
  }
  saveStateNow();
  refreshInfo();
  showToast("처음 상태로 되돌렸어요. 지우기 직전 내용은 백업·복구에서 되돌릴 수 있어요.");
}
document.getElementById("resetBtn").addEventListener("click", resetAll);

// ---- Esc로 창 닫기 / 세부 설정은 바깥을 누르면 닫힘 ----
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  document.querySelectorAll(".patch-overlay.open").forEach(o => {
    const btn = o.querySelector(".patch-close-btn");
    if (btn) btn.click();
  });
  settingsMore.open = false;
  setComposeOpen(false);
});

// ---- 성경 표시 도우미 (예전에는 06-bible-db 안에 있었음: 시작할 때 이미 쓰여서 이쪽으로 옮김) ----
// 성경 책 이름(중국어 간체 和合本 · 인도네시아어 LAI) — 책 번호 1~66 순서. bibledb.js에 zh/id 이름이 있으면 그쪽을 먼저 씀
const BOOK_ZH = "创世记,出埃及记,利未记,民数记,申命记,约书亚记,士师记,路得记,撒母耳记上,撒母耳记下,列王纪上,列王纪下,历代志上,历代志下,以斯拉记,尼希米记,以斯帖记,约伯记,诗篇,箴言,传道书,雅歌,以赛亚书,耶利米书,耶利米哀歌,以西结书,但以理书,何西阿书,约珥书,阿摩司书,俄巴底亚书,约拿书,弥迦书,那鸿书,哈巴谷书,西番雅书,哈该书,撒迦利亚书,玛拉基书,马太福音,马可福音,路加福音,约翰福音,使徒行传,罗马书,哥林多前书,哥林多后书,加拉太书,以弗所书,腓立比书,歌罗西书,帖撒罗尼迦前书,帖撒罗尼迦后书,提摩太前书,提摩太后书,提多书,腓利门书,希伯来书,雅各书,彼得前书,彼得后书,约翰一书,约翰二书,约翰三书,犹大书,启示录".split(",");
const BOOK_ID = "Kejadian,Keluaran,Imamat,Bilangan,Ulangan,Yosua,Hakim-hakim,Rut,1 Samuel,2 Samuel,1 Raja-raja,2 Raja-raja,1 Tawarikh,2 Tawarikh,Ezra,Nehemia,Ester,Ayub,Mazmur,Amsal,Pengkhotbah,Kidung Agung,Yesaya,Yeremia,Ratapan,Yehezkiel,Daniel,Hosea,Yoel,Amos,Obaja,Yunus,Mikha,Nahum,Habakuk,Zefanya,Hagai,Zakharia,Maleakhi,Matius,Markus,Lukas,Yohanes,Kisah Para Rasul,Roma,1 Korintus,2 Korintus,Galatia,Efesus,Filipi,Kolose,1 Tesalonika,2 Tesalonika,1 Timotius,2 Timotius,Titus,Filemon,Ibrani,Yakobus,1 Petrus,2 Petrus,1 Yohanes,2 Yohanes,3 Yohanes,Yudas,Wahyu".split(",");
// 슬라이드 만들기 모드의 성경 표시: 조각에는 "BIB|영어책이름|장|절" 로 저장해 두고, 보여줄 때 슬라이드 만들기의 언어 설정에 맞춰 만든다.
// 영어 (한국어) 중국어 인도네시아어 장:절 순서 — "제외"한 언어는 뺀다(영어를 빼면 한국어는 괄호 없이). 예전 방식으로 저장된 글(요한복음 3:16)은 그대로 보여준다.
function bibleRefKey(en, ch, label) { return "BIB|" + en + "|" + ch + "|" + label; }
// 성경 이름 한 줄: 슬라이드 구성의 언어 순서(langOrder)대로, "제외"한 언어는 빼고 만든다.
// 영어·중국어는 그대로, 한국어·인도네시아어는 괄호 안에 넣는다(영어·중국어 이름이 하나도 없으면 괄호 없이). 
function bibleNameList(b, idx) {
  const nm = { en: b.en || "", ko: b.ko || "", zh: b.zh || BOOK_ZH[idx] || "", id: (typeof b.id === "string" && isNaN(+b.id) && b.id) || b.ind || BOOK_ID[idx] || "" };
  const shown = langOrder.filter(c => !hiddenSet.has(c) && nm[c]);
  const base = shown.some(c => c === "en" || c === "zh");
  const out = [];
  shown.forEach(c => out.push({ c, t: nm[c] })); // 영어와 철자가 같은 이름(1 Samuel 등)도 빼지 않고 화면의 언어를 전부 표시
  return out.map(o => (o.c === "ko" || o.c === "id") && base ? "(" + o.t + ")" : o.t);
}
function refDisplay(raw, withPage) { // withPage === true 일 때만 "3:16 (a)"처럼 페이지 표시를 붙임. 슬라이드·복사·알림에는 숫자만("3:16")
  if (!raw || raw.slice(0, 4) !== "BIB|") return raw || "";
  const [, en, ch, lab0] = raw.split("|");
  const vr = /^(\d+)~(\d+)$/.exec(lab0 || ""), pm = /^(\d+)(?:([a-z])|-(\d+))$/.exec(lab0 || ""), lab = vr ? vr[1] + "-" + vr[2] : pm ? pm[1] : lab0; // "16a" → 16 / 페이지 a
  const b = window.BibleDB ? BibleDB.book(en) : null;
  if (!b) return en + " " + ch + ":" + lab + (withPage && pm ? " (" + (pm[2] || pm[3]) + ")" : "");
  const idx = (+b.no > 0 ? +b.no : BibleDB.books.indexOf(b) + 1) - 1;
  const out = bibleNameList(b, idx);
  out.push(ch + ":" + lab + (withPage && pm ? " (" + (pm[2] || pm[3]) + ")" : ""));
  return out.join(" ");
}
// 언어 설정 순서대로 이름들 + 장:절 — 숫자(장:절)는 맨 끝에 한 번만
function dbRefText(s) {
  const b = window.BibleDB ? BibleDB.book(s.en) : null;
  if (!b) return s.en + " " + s.ch + ":" + s.v;
  const idx = (+b.no > 0 ? +b.no : BibleDB.books.indexOf(b) + 1) - 1;
  return bibleNameList(b, idx).concat(s.ch + ":" + s.v + (s.vEnd > s.v ? "-" + s.vEnd : "")).join(" ");
}
let dbRefSrc = null; // DB 모드에서 지금 라벨을 만든 절 {en,ch,v,vEnd} — 언어 설정(순서·제외)이 바뀌면 이걸로 다시 만듦
// 구절 표시가 슬라이드 너비보다 길면 잘리지 않게 글자를 줄여 한 줄에 다 보이게 함(언어를 4개 다 넣어도 인도네시아어·장:절까지 보임)
function fitRefTags() {
  requestAnimationFrame(() => right.querySelectorAll(".ref-tag").forEach(t => {
    t.style.fontSize = "";
    if (!t.textContent || t.clientWidth <= 0) return;
    const k = t.clientWidth / t.scrollWidth;
    if (k < 1) t.style.fontSize = "calc(5.4cqh * " + Math.max(0.4, k * 0.98).toFixed(3) + ")";
  }));
}
function setRefTags(str) {
  dbRefStr = str || "";
  right.querySelectorAll(".ref-tag").forEach(t => { t.textContent = dbRefStr; });
  fitRefTags();
}
// ---- 성경에서 불러온 슬라이드 표시 · 순서 바꾸기 ----
// 표시(예: "요한복음 3:16a")는 조각(상자)에 붙어 다니므로 조각을 옮기면 같이 움직인다. 슬라이드 N = 각 언어 칸의 N번 조각.
function readRefs() { // 슬라이드 번호(0부터) → 표시 문구
  // 그 줄에 조각이 있는 모든 언어 칸이 같은 표시를 가졌을 때만 성경 슬라이드로 본다.
  return buildRowMap().map(r => {
    const set = new Set();
    Object.values(r.by).forEach(b => { if (b) set.add(b.dataset.ref || ""); });
    return set.size === 1 ? [...set][0] : "";
  });
}
// 조각마다 따로 기억하는 표시(언어 칸별): 조각을 다시 만들 때(불러오기·모드 전환) 표시가 밀리거나 사라지지 않게 쓴다
function readOwnRefs() {
  const o = {};
  left.querySelectorAll(":scope > .col").forEach(col => { o[col.dataset.lang] = [...col.querySelectorAll(":scope > .box")].map(b => b.dataset.ref || ""); });
  return o;
}
function applyOwnRefs(o) {
  left.querySelectorAll(":scope > .col").forEach(col => col.querySelectorAll(":scope > .box").forEach((b, i) => {
    const r = ((o || {})[col.dataset.lang] || [])[i] || "";
    if (r) b.dataset.ref = r; else delete b.dataset.ref;
  }));
}
function applyRefs(refs) {
  left.querySelectorAll(":scope > .col").forEach(col => col.querySelectorAll(":scope > .box").forEach((b, i) => {
    if (refs[i]) b.dataset.ref = refs[i]; else delete b.dataset.ref;
  }));
}
// 성경 슬라이드 하나 지우기: 그 번호의 조각을 4개 언어 칸에서 모두 빼고, 뒤 슬라이드는 한 칸씩 당겨짐. 지우기 직전 상태는 자동 백업.
function deleteSlide(i) {
  const n = right.children.length;
  if (i < 0 || i >= n) return;
  const ref = readRefs()[i] || "";
  if (!ref) return; // 성경에서 불러온 슬라이드만 이 버튼으로 지움
  const before = serializeState(); if (textCount(before) > 0) pushBackup(before, "슬라이드 삭제 직전", true);
  pushUndo("구절 삭제"); // Ctrl+Z로도 되돌릴 수 있게(성경 표시·슬라이드별 설정까지 함께 복원됨)
  const row = buildRowMap()[i];
  isRestoring = true;
  try {
    left.querySelectorAll(":scope > .col").forEach(col => {
      const box = row && row.by[col.dataset.lang];
      if (!box) return; // 이 언어 칸에 그 줄 조각이 없으면 할 일 없음
      if (col.querySelectorAll(":scope > .box").length === 1) { box._ta.value = ""; delete box.dataset.ref; autoGrowSoon(box._ta); } // 칸에는 조각이 항상 1개 이상
      else box.remove();
    });
  } finally { isRestoring = false; }
  if (i < slideOpts.length) slideOpts.splice(i, 1); // 슬라이드별 글자 크기·정렬도 같이 당김
  left.querySelectorAll(":scope > .col").forEach(col => { renumberColumn(col); resetColSelPreview(col); });
  syncSlides(); refreshInfo(); saveStateDebounced();
  showToast(refDisplay(ref) + " 슬라이드를 지웠어요. Ctrl/⌘+Z 또는 백업·복구에서 되돌릴 수 있어요.");
}
function moveSlide(i, d) {
  const j = i + d, n = right.children.length;
  if (i < 0 || j < 0 || j >= n) return;
  const cols = [...left.querySelectorAll(":scope > .col")], rows = buildRowMap();
  const ri = rows[i], rj = rows[j];
  if (!ri || !rj) return;
  isRestoring = true; // 조각을 옮기는 동안 번호·저장을 한 번에 처리
  try {
    cols.forEach(col => { // 이 칸에 두 줄의 조각이 다 있으면 자리를 맞바꿈. 한쪽만 있으면 그대로 두어도 줄 순서가 바뀐다(빈 조각을 만들지 않음)
      const a = ri.by[col.dataset.lang], b = rj.by[col.dataset.lang];
      if (!a || !b) return;
      const first = a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? a : b, second = first === a ? b : a;
      col.insertBefore(second, first);
    });
  } finally { isRestoring = false; }
  cols.forEach(renumberColumn);
  for (let k = 0; k < n; k++) if (!slideOpts[k]) slideOpts[k] = { size: 0, align: "" };
  [slideOpts[i], slideOpts[j]] = [slideOpts[j], slideOpts[i]]; // 슬라이드별 글자 크기·정렬도 슬라이드와 같이 이동
  syncSlides(); refreshInfo(); saveStateDebounced();
  const blk = right.children[j];
  if (blk) { blk.scrollIntoView({ behavior: smoothBehavior(), block: "nearest" }); flash(blk); }
  showToast("슬라이드 순서를 바꿨어요.");
}
;

/* ===== src/04-layout-copy.js ===== */

// ---------------------------------------------------------------------
// 슬라이드 구성: 언어마다 어디에 넣을지 + 위에서 아래로 어떤 순서로 넣을지(끌어서 바꿈)
//  - 슬라이드(기본, 둘 다 아닐 때): 슬라이드·복사에 그대로 들어감
//  - ( ) 복사(parenSet): 슬라이드에는 안 들어가고, 전체 텍스트 복사에만 ( ) 안에 함께 들어감
//  - 제외(hiddenSet): 슬라이드·복사에서 모두 뺌
//  - 어느 쪽이든 왼쪽 원문 조각과 오른쪽 투사 관계는 그대로라서 다시 "슬라이드"로 바꾸면 바로 돌아옴
// ---------------------------------------------------------------------
let parenSet = new Set();                // ( ) 복사 언어
let hiddenSet = new Set();               // 제외한 언어
let langOrder = LANGS.map(l => l.code);  // 슬라이드·복사 안 순서(위 → 아래)

function orderedLangs() { return langOrder.map(code => ({ code, ...LANG_META[code] })); }
function langMode(code) { return hiddenSet.has(code) ? "hid" : parenSet.has(code) ? "paren" : "on"; }
function inSlide(code) { return langMode(code) === "on"; }
function setLangMode(code, mode) {
  parenSet.delete(code);
  hiddenSet.delete(code);
  if (mode === "paren") parenSet.add(code);
  if (mode === "hid") hiddenSet.add(code);
  refreshInfoSoon(); // 성경 표시(영어 (한국어) 중국어 인도네시아어)도 언어 설정에 맞춰 다시 만듦
}

const composeBar = document.getElementById("composeBar");
const composePanel = document.getElementById("composePanel");
const composeToggle = document.getElementById("composeToggle");
const composeList = document.getElementById("composeList");
const composeChips = document.getElementById("composeChips");
const MODE_LABELS = { on: "슬라이드", paren: "( ) 복사", hid: "제외" };

function setComposeOpen(open) {
  composePanel.hidden = !open;
  composeToggle.setAttribute("aria-expanded", open ? "true" : "false");
  composeToggle.textContent = open ? "닫기" : "설정";
}
composeToggle.addEventListener("click", () => setComposeOpen(composePanel.hidden));
document.addEventListener("click", e => { // 세부 설정 / 슬라이드 구성 패널은 바깥을 누르면 닫힘
  if (settingsMore.open && !settingsMore.contains(e.target) && !(e.target.closest && e.target.closest(".mac-menu"))) settingsMore.open = false;
  if (!composePanel.hidden && !e.composedPath().includes(composeBar)) setComposeOpen(false);
});

function onComposeMode(code, mode) {
  if (mode !== "on" && inSlide(code) && LANGS.filter(l => inSlide(l.code)).length <= 1) {
    showToast("슬라이드에는 언어가 하나 이상 있어야 해요.", true);
    return;
  }
  setLangMode(code, mode);
  applyLangLayout();
}

// 끌어서 순서 바꾸기: 끄는 동안 그 자리에서 바로 옮겨 보여 주고, 놓으면 순서를 확정한다.
function makeSortable(container, itemSel, horizontal, onCommit) {
  let dragEl = null;
  container.addEventListener("dragstart", e => {
    const el = e.target && e.target.closest ? e.target.closest(itemSel) : null;
    if (!el || !container.contains(el)) return;
    dragEl = el;
    el.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", el.dataset.lang || "");
  });
  container.addEventListener("dragover", e => {
    if (!dragEl) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const others = [...container.querySelectorAll(itemSel)].filter(x => x !== dragEl);
    const pos = horizontal ? e.clientX : e.clientY;
    const next = others.find(x => {
      const r = x.getBoundingClientRect();
      return pos < (horizontal ? r.left + r.width / 2 : r.top + r.height / 2);
    });
    if (next) {
      if (dragEl.nextElementSibling !== next) container.insertBefore(dragEl, next);
    } else if (others.length) {
      const last = others[others.length - 1];
      if (last.nextElementSibling !== dragEl) last.after(dragEl);
    }
  });
  container.addEventListener("drop", e => { if (dragEl) e.preventDefault(); });
  container.addEventListener("dragend", () => {
    if (!dragEl) return;
    dragEl.classList.remove("dragging");
    dragEl = null;
    onCommit();
  });
}
// 성경 DB 모드도 슬라이드 만들기 모드와 같은 언어 순서·설정을 그대로 씀(고정하지 않음).
function lockDbLangOrder() { applyLangLayout(); }

// 성경 DB 모드의 언어·순서 설정은 슬라이드 만들기와 따로 기억해요(처음 기본값: English → 한국어 → 中文 → Indonesia, 모두 슬라이드에 넣음).
// 예전에는 두 모드가 같은 값을 같이 쓰면서 저장은 슬라이드 쪽에만 해서, DB 모드에서 바꾼 뒤 새로고침하면 되돌아갔어요.
const DB_LANG_KEY = "subtitleTool_dbLang_v1", DB_LANG_DEFAULT = ["en", "ko", "zh", "id"];
let slideLangSnap = null; // DB 모드에 들어가기 전 슬라이드 만들기의 언어 설정(나올 때 복원)
function dbLangWrite() {
  if (appMode !== "db") return;
  try { localStorage.setItem(DB_LANG_KEY, JSON.stringify({ order: [...langOrder], hidden: [...hiddenSet], paren: [...parenSet] })); } catch (e) { /* 못 남겨도 이번 화면에서는 적용됨 */ }
}
function dbLangApply() { // 저장해 둔 DB 모드 언어 설정(없으면 기본값)을 지금 값으로
  let o = null;
  try { o = JSON.parse(localStorage.getItem(DB_LANG_KEY)); } catch (e) { /* 저장값이 없으면 기본값 */ }
  const ok = c => !!LANG_META[c];
  const order = o && Array.isArray(o.order) ? o.order.filter(ok) : DB_LANG_DEFAULT;
  langOrder = [...new Set([...order, ...DB_LANG_DEFAULT, ...LANGS.map(l => l.code)])];
  hiddenSet = new Set(o && Array.isArray(o.hidden) ? o.hidden.filter(ok) : []);
  parenSet = new Set(o && Array.isArray(o.paren) ? o.paren.filter(ok) : []);
  hiddenSet.forEach(c => parenSet.delete(c));
  if (!LANGS.some(l => !hiddenSet.has(l.code) && !parenSet.has(l.code))) { hiddenSet = new Set(); parenSet = new Set(); } // 슬라이드에 들어가는 언어가 하나도 없는 값은 무시
}
function commitOrder(newCodes) {
  // newCodes에 없는 언어(칩에 안 보이는 제외 언어)는 원래 자리를 그대로 지킨다
  const set = new Set(newCodes);
  const queue = [...newCodes];
  const next = langOrder.map(code => set.has(code) ? queue.shift() : code);
  if (next.join() === langOrder.join()) { syncComposePanel(); syncComposeChips(); return; }
  langOrder = next;
  applyLangLayout();
  refreshInfoSoon(); // 성경 이름 줄도 바뀐 순서대로 다시 만듦
}

// 패널 줄은 한 번만 만들고, 이후에는 제자리에서 갱신
LANGS.forEach(({ code, label }) => {
  const li = document.createElement("li");
  li.className = "cr";
  li.dataset.lang = code;
  li.draggable = true;
  li.title = "끌어서 순서를 바꿀 수 있어요";

  const grip = document.createElement("span");
  grip.className = "cr-grip";
  grip.textContent = "⠿";
  grip.setAttribute("aria-hidden", "true");

  const name = document.createElement("span");
  name.className = "cr-name";
  name.appendChild(document.createElement("i"));
  name.appendChild(document.createTextNode(label));

  const seg = document.createElement("span");
  seg.className = "seg cr-mode";
  Object.keys(MODE_LABELS).forEach(mode => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.mode = mode;
    b.textContent = MODE_LABELS[mode];
    b.addEventListener("click", () => onComposeMode(code, mode));
    seg.appendChild(b);
  });

  li.appendChild(grip);
  li.appendChild(name);
  li.appendChild(seg);
  composeList.appendChild(li);
});
makeSortable(composeList, ".cr", false, () =>
  commitOrder([...composeList.querySelectorAll(".cr")].map(li => li.dataset.lang)));
makeSortable(composeChips, ".rh-chip", true, () =>
  commitOrder([...composeChips.querySelectorAll(".rh-chip")].map(c => c.dataset.lang)));

function syncComposePanel() {
  const rows = [...composeList.querySelectorAll(".cr")];
  const wanted = langOrder.map(code => composeList.querySelector('.cr[data-lang="' + code + '"]'));
  if (wanted.some((li, i) => li !== rows[i])) wanted.forEach(li => composeList.appendChild(li));
  wanted.forEach(li => {
    const mode = langMode(li.dataset.lang);
    li.draggable = true;
    li.classList.toggle("excluded", mode === "hid");
    li.querySelectorAll(".cr-mode button").forEach(b => {
      const on = b.dataset.mode === mode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  });
}

function syncComposeChips() {
  composeChips.textContent = "";
  orderedLangs().forEach(({ code, label }) => {
    if (hiddenSet.has(code)) return;
    const chip = document.createElement("span");
    chip.className = "rh-chip";
    chip.dataset.lang = code;
    chip.draggable = true;
    const grip = document.createElement("span");
    grip.className = "grip";
    grip.textContent = "⠿";
    chip.appendChild(grip);
    chip.appendChild(document.createElement("i"));
    chip.appendChild(document.createTextNode(label));
    if (parenSet.has(code)) {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = "( ) 복사만";
      chip.appendChild(tag);
    }
    composeChips.appendChild(chip);
  });
}

// 구성(순서·( ) 복사·제외)을 슬라이드 미리보기 전체에 반영
function applyLangLayout() {
  langOrder.forEach((code, i) => right.style.setProperty("--o-" + code, String(i)));
  right.querySelectorAll(".slot").forEach(slot => {
    slot.classList.toggle("hid", !inSlide(slot.dataset.lang)); // 슬라이드에 안 넣는 언어는 슬라이드에서 숨김
  });
  right.querySelectorAll(".chk-line").forEach(line => {
    line.classList.toggle("hid", hiddenSet.has(line.dataset.lang));
    line.classList.toggle("par", parenSet.has(line.dataset.lang));
  });
  right.querySelectorAll(".slide-check").forEach(updateMatchBadge); // 슬라이드에 올라간 언어가 바뀌면 일치율도 다시 계산
  syncComposePanel();
  syncComposeChips();
  recomputeAllFits();
  refreshInfoSoon();
  dbLangWrite(); // 성경 DB 모드에서 바꾼 언어·순서는 바로 기억(새로고침해도 그대로)
  saveStateDebounced();
}

// ---------------------------------------------------------------------
// 슬라이드별 자동 축소(autofit): 실제 들어간 글자량에 맞춰 표시 크기를 줄이고,
// 그 결과(실제 적용된 pt)를 슬라이드 오른쪽 위 배지로 보여준다
// ---------------------------------------------------------------------
// 기준 글자 크기(기본 90pt): 슬라이드마다 따로 바꾸지 않으면 이 값이 목표, 글자가 많으면 자동 축소
const BASE_FONT_PT = 90; // 기본값(툴바 "기준 글자 크기" 칸이 비었을 때도 이 값)
const fontSizeInput = document.getElementById("fontSizeInput");
function getFontSizeInputValue() {
  const v = parseInt(fontSizeInput.value, 10);
  return Number.isFinite(v) && v >= 10 ? v : BASE_FONT_PT;
}

// ---------------------------------------------------------------------
// ProPresenter 캔버스 규격: 파워포인트(inch×72=pt)와 달리 ProPresenter는 슬라이드 캔버스를
// 출력 해상도와 같은 "픽셀" 단위로 두고, 글자 크기(pt)가 그 픽셀에 1:1로 대응한다
// (예: 1920×1080 출력이면 캔버스 높이는 1080이고, 80pt는 그 캔버스에서 세로 80픽셀 크기로 찍힘).
// 예전 코드는 파워포인트식 "7.5in = 540pt"를 기준으로 미리보기를 그려서, 실제 맥 프로프레젠터에
// 옮겼을 때(캔버스 높이 1080 기준)보다 훨씬 적은 줄만 들어가는 것처럼 보이는 불일치가 있었다
// (예: 언어 3개를 꽉 채우면 실제로는 약 10줄·80~85pt로 들어가는데, 미리보기는 그 절반도 안 되는
//  줄 수에서 이미 자동 축소가 걸림). 캔버스 높이를 1080(기본값)로 맞추면 이 실측치와 들어맞는다.
// 툴바에서 해상도를 바꾸면(HD/FHD/UHD/직접입력) 아래 canvasHeightPt만 바뀌고, 그 값이
// 미리보기(cqh)·자동축소에 동일하게 반영된다.
let canvasHeightPt = 1080;
let mainCqhValue = 0; // syncFontCqhVars가 값을 넣는 변수(선언이 빠져 "use strict"에서 오류가 나던 것을 추가)

const canvasHeightSelect = document.getElementById("canvasHeightSelect");
const canvasHeightCustom = document.getElementById("canvasHeightCustom");
const canvasWidthCustom = document.getElementById("canvasWidthCustom");   // 직접 입력의 가로
const canvasCustomWrap = document.getElementById("canvasCustomWrap");     // 가로 × 세로 입력칸 묶음(직접 입력일 때만 보임)
function getCanvasHeightPt() {
  if (canvasHeightSelect.value === "custom") {
    const v = parseInt(canvasHeightCustom.value, 10) || 1080;
    return Math.min(10000, Math.max(200, v)); // 타이핑 중 "2" 같은 한 글자가 바로 적용되지 않게 범위 제한
  }
  return parseInt(canvasHeightSelect.value, 10) || 1080;
}
// 가로: 직접 입력이면 입력한 값, 아니면 세로의 16:9(1280×720 · 1920×1080 · 3840×2160). 미리보기 슬라이드의 가로세로 비율에만 쓰임
function getCanvasWidthPt() {
  if (canvasHeightSelect.value === "custom") {
    const v = parseInt(canvasWidthCustom.value, 10) || 1920;
    return Math.min(10000, Math.max(200, v));
  }
  return Math.round(getCanvasHeightPt() * 16 / 9);
}
function applyCanvasAspect() { document.documentElement.style.setProperty("--slide-ar", getCanvasWidthPt() + " / " + getCanvasHeightPt()); }
function onCanvasHeightChanged() {
  canvasCustomWrap.style.display = canvasHeightSelect.value === "custom" ? "" : "none";
  canvasHeightPt = getCanvasHeightPt();
  syncFontCqhVars();
  recomputeAllFitsSoon();
  saveStateDebounced();
}
canvasHeightSelect.addEventListener("change", onCanvasHeightChanged);
canvasHeightCustom.addEventListener("input", onCanvasHeightChanged);
canvasWidthCustom.addEventListener("input", onCanvasHeightChanged);

function syncFontCqhVars() {
  const targetPt = getFontSizeInputValue();
  canvasHeightPt = getCanvasHeightPt();
  mainCqhValue = (targetPt / canvasHeightPt) * 100;
  applyCanvasAspect();
  document.documentElement.style.setProperty("--font-cqh", mainCqhValue.toFixed(4));
}

// 슬라이드 밑 확인 패널: 줄마다 왼쪽엔 언어 이름, 오른쪽엔 "미리보기 번역 언어"(한국어/English, 툴바 설정)로
// 번역한 문장만 보여준다(원문은 반복하지 않음). 그 언어 자체인 줄은 원문이 곧 그 언어 글이라 그대로 보여준다.
// (글이 바뀐 줄만, 타이핑이 잠깐 멈춘 뒤에 요청 / 같은 문장은 캐시에서 즉시 표시)
// ---- 슬라이드 밑 [일치율]: 글이 있는 언어들의 번역문(미리보기 번역 언어, 기본 English)이 서로 얼마나 같은지 ----
//  - 비교 대상: 글이 있는 모든 언어(슬라이드에서 제외했거나 ( ) 복사만 하는 언어도 포함). 번역이 끝난 줄만 비교하고, 하나라도 번역 중이면 "계산 중…"
//  - 점수(너그러운 방식): 조사·관사·be동사 같은 군말은 빼고 "내용 단어(명사 위주)"만 비교한다. 같은 말의 변형(forgive/forgiveness, 하나님/하나님의)과 비슷하게 시작하는 단어는 같은 단어로 쳐서,
//    자동 번역이 표현을 조금 다르게 골라도 같은 문맥이면 거의 일치로 본다. 길이가 달라도 겹치는 비율은 짧은 쪽을 기준으로 세고(길이 차이는 조금만 깎음),
//    문장이 둘 이상이면 문장끼리 가장 잘 맞는 쌍으로도 계산해 둘 중 높은 값을 쓴다. 언어가 셋 이상이면 모든 쌍의 평균
//  - 신호: 65% 이상 = 녹색(일치) · 40% 이상 = 주황(주의) · 그 아래 = 빨강(불일치). 기준은 아래 두 값만 고치면 됨
const MATCH_OK = 0.65, MATCH_WARN = 0.4;
const MATCH_TIP = "번역문끼리 핵심 단어(명사 위주)가 얼마나 겹치는지 봐요 (65% 이상 일치 · 40% 이상 주의)";
const SIM_STOP_EN = new Set(("a an the and or but nor of to in on at by for with from as into onto upon unto over under about above below between through during before after because while although though if then than so that this these those there here " +
  "is am are was were be been being do does did done doing have has had having will would shall should can could may might must let lets get gets got go goes went gone come comes came make makes made " +
  "i me my mine myself you your yours yourself he him his himself she her hers herself it its itself we us our ours ourselves they them their theirs themselves thou thee thy thine thus shalt hath doth " +
  "who whom whose which what when where why how not no yes all any each every some such only even still yet again now also just very too more most much many one ones own same other another both either neither up out off down").split(" "));
const SIM_STOP_KO = new Set("그 이 저 것 수 등 때 더 또 및 바 곳 중 점 데 우리 너희 저희 당신 그들 그분 나 너 모든 모두 매우 아주 이미 다시 또한 그리고 그러나 하지만 그러므로 그래서 왜냐하면 만약 비록 지금 여기 거기 그곳 이런 그런 저런 같은 다른 어떤 무슨".split(" "));
const KO_PARTICLE_LONG = /(으로서|으로써|에서는|에게는|에게서|까지|부터|처럼|에서|에게|께서|으로|이라|라고|하고|한테|보다|마다|조차|밖에)$/;
const KO_PARTICLE_ONE = /[은는이가을를의에와과도만로께]$/;
const KO_PREDICATE = /(하고|하며|하여|해서|하면|하지만|하는|하신|하게|하라|하자|했다|했고|했으며|합니다|입니다|습니다|이다|이며|이고|인데|는데|은데|지만|으며|으면|으니|니까|해요|예요|이에요|에요|세요|시오|소서|옵소서)$/;
function enStem(w) { // 아주 가벼운 어미 정리(복수·-ing·-ed·-ly 등). 완벽할 필요 없이 변형끼리 앞부분이 같아지면 됨
  w = w.replace(/['’]s$/, "");
  if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + "y";
  if (w.length > 6 && /ness$/.test(w)) return w.slice(0, -4);
  if (w.length > 5 && /ing$/.test(w)) return w.slice(0, -3);
  if (w.length > 4 && /ed$/.test(w)) return w.slice(0, -2);
  if (w.length > 5 && /ly$/.test(w)) return w.slice(0, -2);
  if (w.length > 4 && /(?:s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && /[^s]s$/.test(w)) return w.slice(0, -1);
  return w;
}
function koStem(w, strict) { // 조사를 떼고, 서술어(-합니다·-하고 …)는 명사가 아니므로 strict 일 때 뺀다. 못 쓰면 null
  if (strict && w.length >= 3 && (KO_PREDICATE.test(w) || /[다요죠까]$/.test(w))) return null;
  let r = w;
  if (KO_PARTICLE_LONG.test(r) && r.replace(KO_PARTICLE_LONG, "").length >= 1) r = r.replace(KO_PARTICLE_LONG, "");
  else if (r.length >= 3 && KO_PARTICLE_ONE.test(r)) r = r.slice(0, -1);
  return r;
}
// 영어는 품사 분석기가 없어서, 동사·부사로 보이는 낱말(-ed · -ly로 끝나는 말, 말 전하는 동사)을 빼 "명사 위주"로 만든다(예외 낱말은 남김)
const NOT_NOUNISH_EN = new Set("said say says told tell".split(" "));
const KEEP_ED_LY_EN = new Set("united hundred speed seed feed breed need indeed shed bed red wed sled italy family assembly july supply reply apply rally ally belly bully jelly lily".split(" "));
const nounishEn = w => !NOT_NOUNISH_EN.has(w) && (KEEP_ED_LY_EN.has(w) || !(w.length > 4 && /(?:ed|ly)$/.test(w)));
function simTokens(sentence, mode, strict) {
  const t = String(sentence).normalize("NFKC").toLowerCase();
  if (mode === "cjk") { // 띄어쓰기로 단어가 안 갈리는 글(중국어·일본어): 두 글자 묶음
    const letters = t.replace(/[^\p{L}\p{N}]+/gu, "");
    if (letters.length < 2) return letters ? [letters] : [];
    const u = []; for (let i = 0; i < letters.length - 1; i++) u.push(letters.slice(i, i + 2)); return u;
  }
  const out = [];
  t.split(/[^\p{L}\p{N}]+/u).filter(Boolean).forEach(w => {
    if (mode === "ko") { const k = koStem(w, strict); if (k && !(strict && SIM_STOP_KO.has(k))) out.push(k); }
    else if (!(strict && (SIM_STOP_EN.has(w) || !nounishEn(w)))) out.push(strict ? enStem(w) : w);
  });
  return out;
}
function simMode(text) { // 글자 종류로 비교 방식 고르기: ko(한글) · cjk(중국어·일본어) · en(띄어쓰기 있는 글)
  const letters = String(text).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const hang = (letters.match(/[\u1100-\u11ff\uac00-\ud7af]/g) || []).length;
  const cjk = (letters.match(/[\u3040-\u30ff\u3400-\u9fff]/g) || []).length;
  return hang > letters.length * 0.3 ? "ko" : (hang + cjk) > letters.length * 0.3 ? "cjk" : "en";
}
function simUnits(text) { // 내용 단어 배열 + .sents(문장별 내용 단어 배열)
  const mode = simMode(text);
  const parts = splitSentences(String(text)).filter(p => NON_BLANK.test(p));
  const build = strict => { const sents = (parts.length ? parts : [String(text)]).map(p => simTokens(p, mode, strict)).filter(a => a.length); const flat = [].concat(...sents); flat.sents = sents; return flat; };
  const strictUnits = build(true);
  return strictUnits.length ? strictUnits : build(false); // 군말뿐인 글이면 모든 단어로
}
function simFuzzyEq(x, y) { // 같은 단어이거나, 같은 말의 변형(앞부분이 충분히 같음)이면 같은 단어
  if (x === y) return true;
  const n = Math.min(x.length, y.length); let cp = 0;
  while (cp < n && x.charCodeAt(cp) === y.charCodeAt(cp)) cp++;
  if (/[\uac00-\ud7af]/.test(x) && /[\uac00-\ud7af]/.test(y)) return cp >= 2 && cp >= Math.ceil(n * 0.67);
  return n >= 4 && (cp >= 5 || cp >= n * 0.8);
}
function simPair(a, b) { // 겹치는 단어 수 ÷ (짧은 쪽 + 길이 차이의 50%)
  if (!a.length || !b.length) return 0;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a], used = new Array(l.length).fill(false);
  let common = 0;
  s.forEach(x => { for (let i = 0; i < l.length; i++) if (!used[i] && simFuzzyEq(x, l[i])) { used[i] = true; common++; break; } });
  return Math.min(1, common / (s.length + 0.5 * (l.length - s.length))); // 한쪽에 내용이 훨씬 더 많으면(문장이 빠졌거나 붙었으면) 길이 차이를 50%까지 감점
}
function bagDice(a, b) { // (이름은 예전 그대로) 두 번역문이 얼마나 같은 내용인지 0~1
  const g = simPair(a, b);
  if (!a.sents || !b.sents || (a.sents.length < 2 && b.sents.length < 2)) return g;
  const cover = (X, Y) => { let w = 0, t = 0; X.forEach(sx => { let best = 0; Y.forEach(sy => { best = Math.max(best, simPair(sx, sy)); }); w += sx.length; t += best * sx.length; }); return w ? t / w : 0; };
  return Math.max(g, (cover(a.sents, b.sents) + cover(b.sents, a.sents)) / 2); // 문장끼리 가장 잘 맞는 쌍으로 본 값과 전체로 본 값 중 높은 쪽
}
// 원문의 문장 수(띄어쓰기 없는 "합니다.그리고"도 두 문장으로 센다)
function sentCount(text) {
  const n = splitSentences(spaceAfterStops(String(text))).filter(p => /[\p{L}\p{N}]/u.test(p)).length;
  return Math.max(1, n);
}
// ── 문장 구조 비교(일치율에 곱해 깎는 값) ──
// 단어가 같아도 뜻이 달라지는 경우를 잡는다: 부정 여부 · 숫자 · 주어 · 단어 순서 · 수식 관계(붙어 있는 단어 짝).
// 문법 분석기가 아니라 번역문(영어·한국어)에 쓸 수 있는 어림 규칙이라, 확실한 신호만 감점하고 이유를 말풍선에 적는다.
const NEG_EN = /\b(?:not|no|never|none|nobody|nothing|neither|nor|cannot|without)\b|n['’]t\b/i, NEG_KO = /않|못|없|아니|말[지라]/;
const PRON_EN = { i: "1", me: "1", my: "1", we: "1", us: "1", our: "1", you: "2", your: "2", he: "3m", him: "3m", his: "3m", she: "3f", her: "3f", they: "3p", them: "3p", their: "3p", it: "3n", its: "3n" };
const LEAD_SKIP_EN = new Set(["for", "and", "but", "so", "then", "now", "yet", "thus", "therefore", "because", "if", "when", "that", "while", "also", "however"]);
function structSents(raw) {
  const mode = simMode(raw);
  const parts = splitSentences(raw).filter(p => /[\p{L}\p{N}]/u.test(p));
  return { mode, sents: (parts.length ? parts : [raw]).map(p => { let u = simTokens(p, mode, true); if (!u.length) u = simTokens(p, mode, false); return { raw: p, u }; }) };
}
function lcsLen(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = simFuzzyEq(a[i - 1], b[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length];
}
function inWords(w, b) { return b.some(y => simFuzzyEq(w, y)); }
function commonCount(a, b) { // 두 글에서 짝이 맞는 단어 수(단어 하나는 한 번만 짝지음)
  const used = new Array(b.length).fill(false); let c = 0;
  a.forEach(x => { for (let i = 0; i < b.length; i++) if (!used[i] && simFuzzyEq(x, b[i])) { used[i] = true; c++; break; } });
  return c;
}
function adjStat(a, b) { // a의 이웃한 단어 짝 중 둘 다 b에도 있는 것(total)과, 그 짝이 b에서도 같은 순서로 2칸 안에 붙어 있는 것(hit)의 개수
  let total = 0, hit = 0;
  for (let i = 0; i + 1 < a.length; i++) {
    if (!inWords(a[i], b) || !inWords(a[i + 1], b)) continue;
    total++;
    let ok = false;
    for (let j = 0; j < b.length && !ok; j++) if (simFuzzyEq(a[i], b[j])) for (let k = j + 1; k <= j + 2 && k < b.length; k++) if (simFuzzyEq(a[i + 1], b[k])) { ok = true; break; }
    if (ok) hit++;
  }
  return { total, hit };
}
function koSubject(raw) { const w = raw.split(/\s+/).find(t => /^[가-힣]{2,}(?:께서|은|는|이|가)$/.test(t)); return w ? w.replace(/(?:께서|은|는|이|가)$/, "") : ""; }
function enLeadPron(raw) { const ws = raw.toLowerCase().match(/[a-z']+/g) || []; let i = 0; while (i < ws.length && LEAD_SKIP_EN.has(ws[i])) i++; return PRON_EN[ws[i]] || ""; }
// 정보량 어림값: 핵심 단어 수 + 숫자·고유명사·절(that/because/and 같은 이음말과 쉼표)에 가중치.
// 한쪽 번역에 내용이 더 붙었거나 빠졌는지 보려는 것이라 정확한 값이 아니라 두 글의 비율만 쓴다.
const CLAUSE_EN = /\b(?:which|who|whom|whose|because|since|if|when|while|although|though|unless|until)\b/gi;
function infoAmount(p, mode) {
  const nums = (p.raw.match(/\d+(?:[.,]\d+)*/g) || []).length;
  let v = p.u.length + 1.5 * nums;
  if (mode === "en") {
    const caps = (p.raw.match(/\b[A-Z][a-z]+\b/g) || []).length - 1; // 문장 첫 글자는 빼고 센 고유명사 수
    v += 1.5 * Math.max(0, caps) + 0.5 * (p.raw.match(CLAUSE_EN) || []).length;
  }
  return v;
}
function sameRun(p, q) { return p.length === q.length && p.every((t, i) => simFuzzyEq(t, q[i])); }
function edgeMove(a, b) { // 두세 단어짜리 구절이 한쪽의 맨 앞(뒤)에서 다른 쪽의 맨 뒤(앞)로 통째로 옮겨 갔으면(예: "…yesterday morning." ↔ "Yesterday morning, …") 그 구절을 빼고 비교
  for (let len = Math.min(3, a.length - 1, b.length - 1); len >= 2; len--) for (const [x, y] of [[a, b], [b, a]]) {
    if (sameRun(x.slice(0, len), y.slice(-len))) return { x: x.slice(len), y: y.slice(0, -len), len };
    if (sameRun(x.slice(-len), y.slice(0, len))) return { x: x.slice(0, -len), y: y.slice(len), len };
  }
  return null;
}
// 문장 구조 감점 항목별 켜고 끄기(false = 감점 안 함). 번역 표현 차이로 오탐이 많은 항목(주어·앞부분·순서·수식)은 끔 — 되살리려면 true로
const STRUCT_ON = { neg: false, num: false, subj: false, lead: false, info: false, order: false, mod: false }; // 지금은 일치율을 "명사 겹침 + 정보량(길이·문장 수)"으로만 계산(matchDetail) — 예전 구조 감점은 모두 끔
function structPair(a, b, mode) { // 문장 하나씩 비교 → { f: 0.25~1, why: [이유…] }
  const why = []; let f = 1;
  const hit = (k, txt) => { f *= k; if (!why.includes(txt)) why.push(txt); };
  const neg = mode === "ko" ? NEG_KO : NEG_EN;
  const negOf = t => neg.test(mode === "ko" ? t : t.replace(/\b(?:not|never|cannot|(?:can|could|would|did|was|were|is|are|do|does)n['’]?t|unable to)\b[^.!?;]*?\buntil\b/gi, " only until")); // "~할 수 없었다 … 때까지" = "only … when"(부정 아님)
  if (STRUCT_ON.neg && negOf(a.raw) !== negOf(b.raw)) hit(0.5, "한쪽에만 부정(안·not)이 있어요");
  const nums = t => (t.replace(/(\d{1,2}):00\b/g, "$1").match(/\d+(?:[.,:]\d+)*/g) || []).join("|"); // 10:00 PM = 10 pm
  if (STRUCT_ON.num && nums(a.raw) !== nums(b.raw)) hit(0.7, "숫자가 달라요");
  if (!STRUCT_ON.subj) { /* 주어 비교 끔 */ } else if (mode === "en") {
    const pa = enLeadPron(a.raw), pb = enLeadPron(b.raw);
    if (pa && pb && pa !== pb) hit(0.6, "주어(대명사)가 달라 보여요");
  } else if (mode === "ko") {
    const sa = koSubject(a.raw), sb = koSubject(b.raw);
    if (sa && sb && !simFuzzyEq(sa, sb)) hit(0.6, "주어가 달라 보여요");
  }
  const ua = a.u, ub = b.u;
  if (ua.length && ub.length && mode !== "cjk") {
    const mv = edgeMove(ua, ub), rua = mv ? mv.x : ua, rub = mv ? mv.y : ub, mvn = mv ? mv.len : 0;
    if (STRUCT_ON.lead && !mv && !ua.slice(0, 2).some(x => ub.slice(0, 2).some(y => simFuzzyEq(x, y)))) hit(0.85, "문장 앞부분(주어 자리) 단어가 달라요");
    const ia = infoAmount(a, mode), ib = infoAmount(b, mode), ir = Math.min(ia, ib) / Math.max(ia, ib, 1);
    if (STRUCT_ON.info && Math.max(ia, ib) >= 4 && ir < 0.75) hit(Math.max(0.3, 1 - 1.2 * (0.75 - ir)), "정보량이 달라요(한쪽 내용이 더 많거나 적어요: " + Math.round(ia) + "↔" + Math.round(ib) + ")");
    const c = commonCount(rua, rub) + mvn; // 짝이 맞은 단어끼리만 순서를 본다(안 맞은 단어는 번역 차이일 수 있어서 제외)
    if ((STRUCT_ON.order || STRUCT_ON.mod) && c >= 3) {
      const order = (lcsLen(rua, rub) + mvn) / c;
      if (STRUCT_ON.order && order < 0.99) hit(0.4 + 0.6 * order * order, "단어 순서(누가 무엇을 했는지)가 달라요");
      const [x, y] = rua.length <= rub.length ? [rua, rub] : [rub, rua], st = adjStat(x, y), r = st.total >= 2 ? st.hit / st.total : 1;
      if (STRUCT_ON.mod && r < 0.85) hit(0.5 + 0.5 * (r / 0.85), "수식 관계(붙어 있는 단어 짝)가 달라요");
    }
  }
  return { f: Math.max(0.25, f), why };
}
function structFactor(rawX, rawY) { // 문장 수가 같으면 문장끼리 짝지어, 다르면 글 전체를 한 덩어리로 비교
  const X = structSents(rawX), Y = structSents(rawY);
  if (X.mode === "cjk" || Y.mode === "cjk" || X.mode !== Y.mode) return { f: 1, why: [] };
  const pairs = X.sents.length === Y.sents.length ? X.sents.map((a, i) => [a, Y.sents[i]]) : [[{ raw: rawX, u: [].concat(...X.sents.map(t => t.u)) }, { raw: rawY, u: [].concat(...Y.sents.map(t => t.u)) }]];
  let sw = 0, sf = 0; const why = [];
  pairs.forEach(([a, b]) => { const r = structPair(a, b, X.mode), w = Math.max(1, Math.min(a.u.length, b.u.length)); sw += w; sf += r.f * w; r.why.forEach(t => { if (!why.includes(t)) why.push(t); }); });
  return { f: sw ? sf / sw : 1, why };
}
// 두 언어의 일치율: 번역문의 핵심 단어 겹침 × 문장 구조 점수, 그리고 원문의 문장 수가 다르면 그 비율만큼 깎고 "일치"로는 못 올라가게 막는다
const INFO_SAME = 0.75; // 글 전체 정보량 비율이 이 이상이면 "내용 분량은 비슷"(structPair의 정보량 기준과 같은 값)
function wholeInfoRatio(x, y) { // 문장 수가 다른 두 글의 전체 정보량 비율(작은 쪽 ÷ 큰 쪽). 중국어·일본어 모드이거나 두 글의 모드가 다르면 단어 수를 비교할 수 없어 null
  if (!x.raw || !y.raw) return null;
  const mx = simMode(x.raw), my = simMode(y.raw);
  if (mx !== my || mx === "cjk") return null;
  const ia = infoAmount({ raw: x.raw, u: x.units }, mx), ib = infoAmount({ raw: y.raw, u: y.units }, my);
  return Math.min(ia, ib) / Math.max(ia, ib, 1);
}
const NOUN_W = 0.7; // 일치율의 70% = 명사(핵심 단어) 겹침, 나머지 30% = 정보량(글 길이·문장 수)이 비슷한 정도. 정보량이 같으면 명사 겹침 점수가 그대로 나옴
// 문장 수가 다른 두 번역(예: 영어 2문장 ↔ 중국어·한국어 1문장)의 "단어 분배" 점검 — 문장이 합쳐지거나 나뉘는 건 번역에서 흔하므로, 아래 두 가지가 괜찮으면 문장 수 차이로 깎지 않는다.
//  ① 분배: 문장이 더 많은 쪽의 문장마다 그 단어(40% 이상)가 다른 쪽 글에 들어 있어야 함(어느 한 문장이 통째로 빠지지 않았는지)
//  ② 덩어리 순서: 문장별로 겹친 단어의 위치가 서로 섞이지 않고 덩어리로 놓여 있는지. 앞뒤가 바뀐 것(문장·절 순서 뒤집힘)은 같은 값으로 쳐서 감점하지 않음
function mergeCheck(x, y) {
  const sx = x.units.sents || [], sy = y.units.sents || [];
  if (!sx.length || !sy.length || sx.length === sy.length) return null; // 번역문의 문장 수가 같으면 해당 없음
  const [multi, one] = sx.length > sy.length ? [sx, y.units] : [sy, x.units], used = new Array(one.length).fill(false);
  const pos = multi.map(sent => { const at = []; sent.forEach(t => { for (let j = 0; j < one.length; j++) if (!used[j] && simFuzzyEq(t, one[j])) { used[j] = true; at.push(j); break; } }); return at; });
  const cover = multi.map((sent, i) => pos[i].length / sent.length);
  const bad = multi.findIndex((sent, i) => sent.length >= 2 && cover[i] < 0.4);
  const med = a => { const b = [...a].sort((p, q) => p - q); return b.length ? b[b.length >> 1] : -1; };
  const order = pos.map((a, i) => i).filter(i => pos[i].length).sort((i, k) => med(pos[i]) - med(pos[k])); // 겹친 위치의 가운데 값 순으로 문장을 늘어놓고
  let ok = 0, all = 0; // 앞 덩어리 단어가 뒤 덩어리 단어보다 먼저 나오는 쌍의 비율 (섞여 있으면 0.5에 가까움)
  for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length; b++) pos[order[a]].forEach(p => pos[order[b]].forEach(q => { all++; if (p < q) ok++; }));
  const coh = all ? ok / all : 1;
  return { ok: bad < 0, bad, minCover: bad < 0 ? 1 : cover[bad], coh, c01: Math.max(0, Math.min(1, (coh - 0.5) / 0.5)) };
}
// 점수 곡선(S자): 단어 겹침이 어느 정도 이상이면 점수를 크게 끌어올리고, 낮은 구간은 거의 그대로 둔다(0→0, 1→1). 원점수 → 표시 점수 예: 0.3→0.30 · 0.4→0.47 · 0.5→0.63 · 0.65→0.83 · 0.75→0.91 · 0.9→0.98
//  MATCH_CURVE_K = 가파른 정도(클수록 더 가파름) · MATCH_CURVE_C = 가운데 위치(작을수록 더 일찍 올라감). 곡선을 끄려면 MATCH_CURVE_ON = false
const MATCH_CURVE_ON = true, MATCH_CURVE_K = 6, MATCH_CURVE_C = 0.4;
function matchCurve(d) {
  if (!MATCH_CURVE_ON) return d;
  const sg = v => 1 / (1 + Math.exp(-MATCH_CURVE_K * (v - MATCH_CURVE_C))), lo = sg(0), hi = sg(1);
  return Math.max(0, Math.min(1, (sg(d) - lo) / (hi - lo)));
}
function matchDetail(x, y) {
  const noun = bagDice(x.units, y.units), why = [];
  const lenR = wholeInfoRatio(x, y); // 글 전체 정보량 비율(0~1) — 중국어·일본어 모드이거나 두 글의 모드가 다르면 null
  const lenOk = lenR === null || lenR >= INFO_SAME;
  const mc = x.n !== y.n ? mergeCheck(x, y) : null;
  const merged = !!(mc && mc.ok && lenOk); // 문장이 합쳐졌거나 나뉘었어도 단어가 문장별로 고르게 들어 있고 분량도 비슷
  const nR = merged ? 1 : Math.min(x.n, y.n) / Math.max(x.n, y.n); // 원문 문장 수 비율(합쳐진 경우는 감점 안 함)
  const info = (lenR === null ? 1 : lenR) * 0.65 + nR * 0.35; // 길이 65% · 문장 수 35%
  let d = noun * (NOUN_W + (1 - NOUN_W) * info);
  if (merged) d *= 0.92 + 0.08 * mc.c01; // 덩어리 순서가 뒤섞였을 때만 최대 8% 감점
  // 줄이 한 문장씩 밀렸는지: 번역문의 문장 수가 같을 때(2문장 이상) 같은 번째 문장끼리 짝지어 보고, 어느 한 짝이 거의 안 겹치면(30% 미만) 다른 슬라이드의 문장이 섞였을 가능성이 커서 깎는다
  let shift = null; const sxs = x.units.sents || [], sys = y.units.sents || [];
  if (sxs.length >= 2 && sxs.length === sys.length) sxs.forEach((sa, i) => { if (sa.length < 2 || sys[i].length < 2) return; const p = simPair(sa, sys[i]); if (p < 0.3 && (!shift || p < shift.p)) shift = { i, p }; });
  if (shift) d *= 0.6 + 0.4 * (shift.p / 0.3);
  // 순서 바뀜: 문장 수가 같을 때, 한쪽 i번째 문장이 반대쪽 같은 번째보다 다른 번째 문장과 확실히 더 닮았으면(차이 0.2 이상, 겹침 40% 이상) 문장이 밀렸거나 순서가 뒤바뀐 것으로 본다. 의미는 번역자가 맞췄다고 보고 "배열"만 확인
  let cross = null;
  if (sxs.length >= 2 && sxs.length === sys.length) {
    const chk = (A, B) => A.forEach((sa, i) => { if (sa.length < 2) return; const own = B[i].length < 2 ? 0 : simPair(sa, B[i]); B.forEach((sb, j) => { if (j === i || sb.length < 2) return; const o = simPair(sa, sb); if (o >= 0.4 && o > own + 0.2 && (!cross || o - own > cross.gap)) cross = { i, j, gap: o - own }; }); });
    chk(sxs, sys); chk(sys, sxs);
  }
  if (cross) d *= 0.8;
  const dropped = x.n !== y.n && !merged && mc && !mc.ok;
  if (dropped) d *= 0.6 + 0.4 * mc.minCover; // 한 문장이 통째로 빠진 경우는 그 문장이 안 보일수록 더 깎음(최대 40%)
  d = matchCurve(d); // 곡선은 위 감점을 모두 반영한 뒤에 씌우고, 아래 "일치로는 못 올라가게 막기"는 곡선 뒤에 적용
  if (lenR !== null && lenR < INFO_SAME) why.push("정보량이 달라요(한쪽 내용이 더 많거나 적어요: 약 " + Math.round(lenR * 100) + "% 분량)");
  if (shift) { d = Math.min(d, MATCH_OK - 0.01); why.push(shift.i + 1 + "번째 문장끼리 내용이 달라요(줄이 어긋나 다른 슬라이드 문장이 섞였을 수 있어요)"); }
  if (cross) { d = Math.min(d, MATCH_OK - 0.01); why.push(cross.i + 1 + "번째 문장이 " + (cross.j + 1) + "번째 문장과 더 닮았어요(문장이 밀렸거나 순서가 바뀌었을 수 있어요)"); }
  if (x.n !== y.n) {
    if (merged) { d = Math.min(d, MATCH_OK - 0.01); why.push("문장 수가 달라요(" + x.n + "↔" + y.n + "): 단어는 문장별로 고르게 들어 있지만 줄바꿈·문장 나눔을 확인하세요" + (mc.c01 < 0.5 ? " (단어 위치도 많이 섞여 있어요)" : "")); }
    else { // 슬라이드는 문장 단위로 맞추므로 분배가 안 맞으면 "일치"로는 못 올라가게 막음
      d = Math.min(d, MATCH_OK - 0.01);
      why.push(mc && !mc.ok ? "한쪽 " + (mc.bad + 1) + "번째 문장의 내용이 다른 쪽에 거의 없어요(" + x.n + "↔" + y.n + ")" : "문장 수가 달라요(" + x.n + "↔" + y.n + ")" + (lenR !== null && lenR < INFO_SAME ? ", 한쪽 내용이 빠졌을 수 있어요" : ""));
    }
  }
  return { d, why };
}
function matchScore(x, y) { return matchDetail(x, y).d; }
// 기준 언어와 겹치는 단어 표시: 줄 전체 색(녹색·주황·빨강)과 별개로, 이 줄의 단어 중 기준 언어 번역문에 같은 단어(변형 포함)가 있는 부분만 파란색으로 칠한다.
//  점수 계산과 같은 규칙(군말 제외·어미 정리·앞부분이 같은 변형 인정)으로 찾고, 기준 쪽 단어 하나는 한 번만 짝지어 준다. 돌려주는 값 = [[시작, 끝], …] (글자 위치)
function wordMatchRanges(text, refUnits) {
  const str = String(text), mode = simMode(str), used = new Array(refUnits.length).fill(false), out = [];
  const take = tok => { for (let i = 0; i < refUnits.length; i++) if (!used[i] && simFuzzyEq(tok, refUnits[i])) { used[i] = true; return true; } return false; };
  if (mode === "cjk") { // 두 글자 묶음 단위: 겹친 묶음의 두 글자를 칠함
    const pos = [], ch = [];
    for (let i = 0; i < str.length; i++) { const c = str[i].normalize("NFKC").toLowerCase(); if (/[\p{L}\p{N}]/u.test(c)) { pos.push(i); ch.push(c); } }
    const hit = new Set();
    for (let i = 0; i < ch.length - 1; i++) if (take(ch[i] + ch[i + 1])) { hit.add(pos[i]); hit.add(pos[i + 1]); }
    [...hit].sort((a, b) => a - b).forEach(p => { const last = out[out.length - 1]; if (last && last[1] === p) last[1] = p + 1; else out.push([p, p + 1]); });
    return out;
  }
  const re = /[\p{L}\p{N}]+/gu; let m;
  while ((m = re.exec(str))) {
    const tok = simTokens(m[0], mode, true)[0]; // 군말·서술어면 비어 있음
    if (tok && take(tok)) out.push([m.index, m.index + m[0].length]);
  }
  return out;
}
function setWordHL(line, ranges) { // 줄의 글자 안에 파란 표시(.mh)를 넣거나(ranges), 지운다(null). 글자 자체는 그대로
  const el = line && line._text; if (!el) return;
  const txt = el.textContent, has = !!(ranges && ranges.length), sig = has ? ranges.map(r => r[0] + "-" + r[1]).join(",") + "|" + txt : "";
  if ((el._hlSig || "") === sig && (!has || el.querySelector(".mh"))) return; // 이미 같은 모양이면 그대로(번역 글자가 새로 들어와 표시가 사라졌다면 다시 칠함)
  el._hlSig = sig;
  if (!has) { if (el.querySelector(".mh")) el.textContent = txt; return; }
  const frag = document.createDocumentFragment(); let at = 0;
  ranges.forEach(([a, b]) => {
    if (a > at) frag.appendChild(document.createTextNode(txt.slice(at, a)));
    const sp = document.createElement("span"); sp.className = "mh"; sp.title = "기준 언어와 겹치는 단어"; sp.textContent = txt.slice(a, b); frag.appendChild(sp); at = b;
  });
  if (at < txt.length) frag.appendChild(document.createTextNode(txt.slice(at)));
  el.textContent = ""; el.appendChild(frag);
}
function updateMatchBadge(check) {
  const el = check && check._match; if (!el) return;
  const items = []; let pending = false, failed = false;
  check.querySelectorAll(".chk-line").forEach(line => {
    if (!line._orig) return; // 빈 언어만 비교하지 않음. 슬라이드에서 제외했거나 ( )로 뺀 언어도 글이 있으면 일치율에 넣어 봄
    if (line._text.classList.contains("err")) { failed = true; return; }
    if (!line._shown || line._text.classList.contains("busy")) { pending = true; return; }
    items.push({ code: line.dataset.lang, units: simUnits(line._text.textContent), raw: line._text.textContent, n: sentCount(line._orig), line });
  });
  const show = (state, val, word, tip) => {
    if (el.dataset.state !== state) el.dataset.state = state;
    if (el._val.textContent !== val) el._val.textContent = val;
    if (el._state.textContent !== word) el._state.textContent = word;
    if (el.title !== tip) el.title = tip;
  };
  // 줄마다 기준 언어와 얼마나 같은지: 색 밑줄·하이라이트(녹색 일치 · 주황 주의 · 빨강 불일치) + 퍼센트. marks = { 언어: {st, txt, tip} } (null이면 모두 지움)
  const paint = marks => check.querySelectorAll(".chk-line").forEach(line => {
    const p = line._pct; if (!p) return;
    const m = marks && marks[line.dataset.lang], st = m ? m.st : "", txt = m ? m.txt : "", tip = m ? m.tip : "";
    if ((line.dataset.lm || "") !== st) { if (st) line.dataset.lm = st; else delete line.dataset.lm; }
    if (p.textContent !== txt) p.textContent = txt;
    if (p.title !== tip) p.title = tip;
    p.hidden = !m;
  });
  const clearWords = () => check.querySelectorAll(".chk-line").forEach(l => setWordHL(l, null));
  if (pending) { paint(null); clearWords(); show("wait", "…", "계산 중…", MATCH_TIP); return; }
  if (items.length < 2) { paint(null); clearWords(); show("none", "–", failed ? "번역 실패" : "비교할 언어 없음", MATCH_TIP); return; }
  const ref = items.find(it => it.code === dragPreviewLang) || null, marks = {}; // 기준 = 미리보기 번역 언어(기본 English). 그 언어가 슬라이드에 없으면 나머지 언어 평균과 비교
  items.forEach(it => {
    if (it === ref) { marks[it.code] = { st: "ref", txt: "기준", tip: "비교 기준 언어(미리보기 번역 언어)" }; return; }
    let d, why = [];
    if (ref) { const r = matchDetail(ref, it); d = r.d; why = r.why; }
    else { let t = 0; items.forEach(o => { if (o !== it) t += matchScore(o, it); }); d = t / (items.length - 1); }
    const cnt = ref && ref.n !== it.n; // 기준 언어와 문장 수가 다르면 "42% · 2↔1"처럼 문장 수를 같이 보여 줌
    marks[it.code] = { st: d >= MATCH_OK ? "ok" : d >= MATCH_WARN ? "warn" : "bad", txt: Math.round(d * 100) + "%" + (cnt ? " · " + ref.n + "↔" + it.n : ""), tip: (ref ? labelOf(ref.code) + " 기준 일치율" : "다른 언어 평균 일치율") + (why.length ? "\n감점 이유: " + why.join(" · ") : "") };
  });
  paint(marks);
  items.forEach(it => setWordHL(it.line, ref && it !== ref ? wordMatchRanges(it.line._text.textContent, ref.units) : null)); // 기준 언어와 겹치는 단어만 파란색(기준 언어가 슬라이드에 없으면 표시 안 함)
  // 오른쪽 위 전체 일치율(모든 쌍의 평균)은 그대로
  let sum = 0, pairs = 0, worst = null;
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const d = matchScore(items[i], items[j]);
    sum += d; pairs++;
    if (!worst || d < worst.d) worst = { d, a: items[i].code, b: items[j].code };
  }
  const score = sum / pairs, pct = Math.round(score * 100);
  const state = score >= MATCH_OK ? "ok" : score >= MATCH_WARN ? "warn" : "bad";
  const word = state === "ok" ? "일치" : state === "warn" ? "주의" : "불일치";
  const diffN = items.some(it => it.n !== items[0].n);
  const tip = MATCH_TIP + (diffN ? "\n문장 수가 다른 언어가 있어요: " + items.map(it => labelOf(it.code) + " " + it.n).join(" · ") : "") + (items.length > 2 ? "\n가장 안 맞는 쌍: " + labelOf(worst.a) + " ↔ " + labelOf(worst.b) + " (" + Math.round(worst.d * 100) + "%)" : "");
  show(state, pct + "%", word, tip);
}
function queueCheckGloss(check) {
  check.querySelectorAll(".chk-line").forEach(line => {
    const code = line.dataset.lang;
    const textEl = line._text;
    const text = line._orig || "";
    const mode = !text ? "empty" : code === dragPreviewLang ? "same" : "tr";
    const sig = mode + "|" + dragPreviewLang + "|" + text;
    if (line._glossSig === sig) return; // 바뀐 게 없으면 다시 요청하지 않음
    line._glossSig = sig;
    clearTimeout(line._glossTimer);
    const seq = line._glossSeq = (line._glossSeq || 0) + 1;
    textEl.title = "";
    textEl.classList.remove("busy", "err");
    if (mode === "empty") { textEl.textContent = "(비어있음)"; delete textEl.dataset.raw; textEl.classList.add("empty"); line._shown = false; return; }
    textEl.classList.remove("empty");
    if (mode === "same") { textEl.textContent = text; textEl.dataset.raw = "1"; line._shown = true; return; } // data-raw: 사용자 글·번역 결과 표시(화면 언어 번역 대상 아님)
    if (!line._shown) { textEl.textContent = "번역 중..."; delete textEl.dataset.raw; }
    textEl.classList.add("busy");
    line._glossTimer = setTimeout(async () => {
      try {
        const t = await glossTranslate(text, ltcodeOf(code), ltcodeOf(dragPreviewLang));
        if (line._glossSeq !== seq) return;
        textEl.textContent = t;
        textEl.dataset.raw = "1";
        line._shown = true;
      } catch (e) {
        if (line._glossSeq !== seq) return;
        textEl.textContent = "(번역 실패 · 번역 서버 확인)";
        delete textEl.dataset.raw;
        textEl.title = e && e.message ? e.message : "";
        textEl.classList.add("err");
        line._shown = false;
      }
      textEl.classList.remove("busy");
      updateMatchBadge(check); // 번역이 하나 끝날 때마다 일치율 다시 계산
    }, 700);
  });
  updateMatchBadge(check); // 비어 있음·번역 중 같은 바로 알 수 있는 상태도 바로 반영
}
function retryAllGloss() { // 서버를 다시 켜거나 설정을 바꾼 뒤 전부 다시 번역
  right.querySelectorAll(".chk-line").forEach(l => { l._glossSig = null; });
  right.querySelectorAll(".slide-check").forEach(queueCheckGloss);
}
["ltStatusRecheck", "ltUrlSave"].forEach(id => document.getElementById(id).addEventListener("click", retryAllGloss));

// 슬라이드 밑 언어별 확인 패널 갱신: 화면표시 on/off(괄호 축소)와 무관하게 각 언어의 원문을
// 줄에 저장해 두고(_orig), 표시는 queueCheckGloss가 번역문으로 채운다.
function updateSlideCheck(block) {
  LANGS.forEach(({ code }) => {
    const slot = block._slots[code];
    const line = block._lines[code];
    const empty = slot.classList.contains("empty");
    line._orig = empty ? "" : slot._main.textContent.trim();
    slot.title = empty ? "" : "클릭하면 왼쪽 원문 조각으로 이동해요";
  });
  queueCheckGloss(block._check);
  refreshInfoSoon();
}

function computeFitScale(row) {
  const badge = row._badge;
  const mains = [...row.querySelectorAll(".slot:not(.empty):not(.hid) .slot-main")];
  const customPt = parseInt(row.dataset.tpt, 10); // 이 슬라이드만 따로 정한 크기가 있으면 그것을 우선
  const isCustom = customPt > 0;
  const targetPt = isCustom ? customPt : getFontSizeInputValue();
  const rowCqh = (targetPt / canvasHeightPt) * 100;
  row.style.setProperty("--font-cqh", rowCqh.toFixed(4));

  if (!mains.length) {
    row.style.setProperty("--fit-scale", 1);
    badge.style.display = "none";
    row.dataset.effPt = ""; row._fitScale = 1; row.classList.remove("over");
    row._needFit = false; badge.classList.remove("clickable", "on", "out-of-range"); badge.removeAttribute("role"); badge.removeAttribute("tabindex"); badge.removeAttribute("title");
    return;
  }

  const contentH = row.clientHeight; // 고정 padding 없음
  const cs = getComputedStyle(row); // 한 번만 가져와 재사용(값은 실시간으로 반영됨)
  const cssNum = (name, dflt) => { const v = parseFloat(cs.getPropertyValue(name)); return isNaN(v) ? dflt : v; };
  const padY = cssNum("--pad-y", 0), langGap = cssNum("--lang-gap", 0.05);
  const refPx = (appMode === "db" && dbRefStr) || row.dataset.hasref === "1" ? cssNum("--ref-h", 7.4) / 100 * contentH : 0; // 성경 DB 모드: 왼쪽 위 라벨 자리
  const fits = sc => {
    row.style.setProperty("--fit-scale", sc);
    let total = 0;
    for (const el of mains) total += el.scrollHeight;
    const fontPx = rowCqh / 100 * contentH * sc;
    // 글자 높이 합 + 언어 사이 띄움(칸마다 위·아래 절반씩) + 위·아래 여백이 슬라이드 높이 안에 들어가야 함
    return total + refPx + mains.length * fontPx * langGap + 2 * fontPx * padY <= contentH;
  };
  // 대부분은 100%로 그냥 들어가므로 먼저 한 번만 확인하고, 안 들어갈 때만 이진 탐색으로 가장 큰 크기를 찾는다
  let scale = 1;
  if (!fits(1)) {
    let lo = 0.25, hi = 1; // lo: 들어가는(또는 최소) 배율, hi: 안 들어가는 배율
    if (fits(lo)) {
      while (hi - lo > 0.01) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid; else hi = mid;
      }
    }
    scale = Math.round(lo * 1000) / 1000;
    row.style.setProperty("--fit-scale", scale);
  }

  // 자동 축소는 하지 않음: 글자가 넘치면 그대로 슬라이드 밖으로 나가고(프로프레젠터에서 보이는 모습),
  // 줄일 크기만 계산해 두었다가 빨간 배지를 누른 슬라이드에만 적용한다.
  const need = scale < 0.995, sugPt = Math.max(14, Math.round(targetPt * scale));
  const on = need && row.dataset.shrink === "1", ap = on ? scale : 1, effPt = on ? sugPt : targetPt;
  row.style.setProperty("--fit-scale", ap);
  row._fitScale = scale; row.dataset.effPt = effPt;
  row.classList.toggle("over", need && !on); // 넘치는 중이면 슬라이드 밖 글자도 읽히게

  // 총 줄 수(참고용): 각 언어 자리를 그 자리에 실제로 적용된 글자 크기 기준 줄 높이(1.2배)로 나눠 더함.
  const effFontPx = rowCqh / 100 * row.clientHeight * ap;
  let totalLines = 0;
  if (effFontPx > 0) mains.forEach(el => { totalLines += Math.max(1, Math.round(el.scrollHeight / (effFontPx * 1.2))); });

  badge.style.display = "block";
  const tag = isCustom ? "개별 · " : "";
  // 넘치면(줄여야 하면) 배지가 눌려요: 넘치는 동안은 빨간색 "85pt → 84pt로 바꾸기"(누르면 줄임), 바꾼 뒤에는 파란색 "84pt → 85pt 되돌리기"(누르면 원래대로)
  badge.textContent = `${tag}${totalLines}줄 · ` + (need ? (on ? `${effPt}pt → ${targetPt}pt 되돌리기` : `${targetPt}pt → ${sugPt}pt로 바꾸기`) : `${effPt}pt`);
  row._needFit = need;
  badge.classList.toggle("out-of-range", need);
  badge.classList.toggle("clickable", need);
  badge.classList.toggle("on", on);
  if (need) {
    badge.setAttribute("role", "button"); badge.tabIndex = 0; badge.setAttribute("aria-pressed", on ? "true" : "false");
    badge.title = on ? "누르면 원래 크기(" + targetPt + "pt)로 돌아가요" : "글자가 넘쳐요. 누르면 " + sugPt + "pt로 줄여요";
  } else { badge.removeAttribute("role"); badge.removeAttribute("tabindex"); badge.removeAttribute("aria-pressed"); badge.removeAttribute("title"); }
}

// 슬라이드가 많으면 전부를 한 번에 계산하지 않아요(계산마다 화면 크기를 재서 멈칫함): 화면에 보이는 슬라이드를 먼저 하고,
// 나머지는 프레임마다 8장씩. 결과가 바로 필요한 곳(자동 나눔·복사)은 recomputeAllFits(true) / flushFits()로 끝까지 계산.
let fitQueue = [], fitRaf = 0;
function flushFits() {
  if (fitRaf) { cancelAnimationFrame(fitRaf); fitRaf = 0; }
  const q = fitQueue; fitQueue = [];
  q.forEach(b => { if (b.isConnected && b._row) computeFitScale(b._row); });
}
function recomputeAllFits(sync) {
  if (fitRaf) { cancelAnimationFrame(fitRaf); fitRaf = 0; }
  fitQueue = [];
  const blocks = [...right.children];
  if (sync === true || blocks.length <= 12) { blocks.forEach(block => computeFitScale(block._row)); return; }
  const rr = right.getBoundingClientRect(), vis = [], rest = [];
  blocks.forEach(b => { const r = b.getBoundingClientRect(); (r.bottom >= rr.top - 300 && r.top <= rr.bottom + 300 ? vis : rest).push(b); });
  vis.forEach(block => computeFitScale(block._row));
  fitQueue = rest;
  const step = () => {
    fitRaf = 0;
    fitQueue.splice(0, 8).forEach(b => { if (b.isConnected && b._row) computeFitScale(b._row); });
    if (fitQueue.length) fitRaf = requestAnimationFrame(step);
  };
  if (fitQueue.length) fitRaf = requestAnimationFrame(step);
}
const recomputeAllFitsSoon = debounce(recomputeAllFits, 60);

// ---------------------------------------------------------------------
// 오른쪽 전체 내용을 텍스트로 뽑아 클립보드에 한 번에 복사
// (슬라이드 한 장 = 한 문단. 화면 밖으로 꺼둔 언어는 괄호로 표시된 그대로 포함)
// ---------------------------------------------------------------------
// 슬라이드 한 장 = 한 문단. 문단마다 언어별 글자(제외한 언어는 뺌, "( ) 복사" 언어는 괄호로 함께)와
// 언어별 원문(byLang)을 함께 돌려준다. 번호(no)는 실제 슬라이드 번호.
function collectSlidesForCopy() {
  flushFits(); // 아직 계산이 남아 있으면 끝내고 복사
  const slides = [];
  [...right.children].forEach((block, i) => {
    const byLang = {};
    LANGS.forEach(({ code }) => {
      const slot = block._slots[code];
      byLang[code] = slot.classList.contains("empty") ? "" : slot._main.textContent.trim();
    });
    const parts = [];
    orderedLangs().forEach(({ code }) => {
      if (hiddenSet.has(code)) return; // "제외"한 언어는 복사에서도 뺌
      if (!byLang[code]) return;
      parts.push({ code, text: byLang[code], paren: parenSet.has(code) });
    });
    const effPt = parseInt(block._row.dataset.effPt, 10);
    if (parts.length) slides.push({ no: i + 1, pt: Number.isFinite(effPt) && effPt > 0 ? effPt : getFontSizeInputValue(), byLang, parts });
  });
  return slides;
}
// 한 슬라이드 = 한 문단: 언어마다 한 줄씩(줄바꿈), 슬라이드 사이는 빈 줄 한 줄로 나눈다
function slideLineText(s) {
  const r0 = appMode === "db" ? dbRowRef(s.no - 1) : refDisplay(readRefs()[s.no - 1] || "");
  const ref = r0 ? r0 + "\n" : ""; // 성경 슬라이드: 문단 제일 위에 "책 이름 장:절"
  return ref + s.parts.map(p => p.paren ? "(" + p.text + ")" : p.text).join("\n");
}

async function copyToClipboard(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(okMsg);
    } catch (e2) {
      showToast("복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.", true);
    }
    document.body.removeChild(ta);
  }
}

// ---------------------------------------------------------------------
// 전체 텍스트 창: 메모장처럼 글자만 보여준다. 한 슬라이드 = 한 문단(언어마다 한 줄, 슬라이드 사이는 빈 줄).
// 창을 열어도 자동으로 복사되지 않고, 자유롭게 고친 뒤 [복사]를 눌러야 복사된다. 문단마다 언어별 글만 나옴(번호·글자 크기 없음).
// ---------------------------------------------------------------------
const copyOverlay = document.getElementById("copyOverlay");
const copyText = document.getElementById("copyText");
document.getElementById("copyTextBtn").addEventListener("click", () =>
  copyToClipboard(copyText.value, "복사했어요."));
(function () {
  const close = () => copyOverlay.classList.remove("open");
  document.getElementById("copyCloseBtn").addEventListener("click", close);
  copyOverlay.addEventListener("click", e => { if (e.target === copyOverlay) close(); });
})();

// 복사 창. 슬라이드 만들기 = 슬라이드 범위 드롭다운(기본 전부) / 성경 DB = 성경·장·절 드롭다운(성경 불러오기와 같은 맥 스타일)
// 고른 범위의 글이 아래 칸에 나오고, 필요하면 고친 뒤 [복사]를 누르면 복사된다.
let ctSlides = [];
const ssFrom = document.getElementById("ssFrom"), ssTo = document.getElementById("ssTo");
let ssInited = false;
function ssRange() { return ssFrom.value === "" ? null : [Math.min(+ssFrom.value, +ssTo.value), Math.max(+ssFrom.value, +ssTo.value)]; }
function ssFirstWords(s) { const x = String((s.parts[0] && s.parts[0].text) || "").replace(/\s+/g, " ").trim(); return x.length > 36 ? x.slice(0, 36) + "…" : x; }
function ssRefresh() {
  macSyncs.forEach(f => f());
  const r = ssRange(), n = ctSlides.length;
  const pick = r ? ctSlides.slice(r[0], r[1] + 1) : [];
  copyText.value = pick.map(slideLineText).join("\n\n");
  document.getElementById("ctSub").textContent = !n ? "복사할 슬라이드가 없어요."
    : (pick.length === n ? "슬라이드 전부 " + n + "장" : "슬라이드 " + n + "장 중 " + pick.length + "장") + " · 문단마다 언어별 글만 나와요. 필요하면 고친 뒤 [복사]를 눌러 주세요.";
}
function ssInit() {
  if (ssInited) return; ssInited = true;
  const ctx = { book: null, chap: null, from: ssFrom, to: ssTo, cells: () => ctSlides.map((s, i) => ({ label: String(s.no), item: i, title: ssFirstWords(s) })),
    loaded: () => true, range: ssRange, update: ssRefresh, all: () => { ssFill(); ssRefresh(); }, unit: "슬라이드", allText: "전부", emptyMsg: "슬라이드가 없어요." };
  pkMake([ssFrom, ssTo], () => {
    const n = ctSlides.length, r = ssRange();
    if (!n || !r) return { text: "슬라이드 선택", ph: true };
    if (r[0] === 0 && r[1] === n - 1) return { text: "전부 (" + n + "장)" };
    const a = ctSlides[r[0]].no, b = ctSlides[r[1]].no;
    return { text: a === b ? a + "번" : a + " ~ " + b + "번" };
  }, 120, close => pkVerseMenu(close, ctx)).title = "슬라이드 고르기 (시작 → 끝, 기본은 전부)";
}
function ssFill() { // 슬라이드 목록을 채우고 기본값 = 전부
  [ssFrom, ssTo].forEach(sel => { sel.textContent = ""; ctSlides.forEach((s, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = String(s.no); sel.appendChild(o); }); });
  ssFrom.value = ctSlides.length ? "0" : ""; ssTo.value = ctSlides.length ? String(ctSlides.length - 1) : "";
}
function copyAllText() {
  if (appMode !== "db") { // 슬라이드 만들기 모드
    syncSlides(); recomputeAllFits();
    ctSlides = collectSlidesForCopy();
    if (!ctSlides.length) { showToast("복사할 내용이 없어요. 왼쪽 칸에 원고를 먼저 붙여넣어 주세요.", true); return; }
    ssInit(); ssFill(); ssRefresh();
    copyOverlay.classList.add("open"); // 열기만 하고 자동 복사는 하지 않음 — [복사] 버튼을 눌러야 복사돼요
    return;
  }
  saveDbNow();
  ccOpen();
}
document.getElementById("copyAllBtn").addEventListener("click", copyAllText);

// ---------------------------------------------------------------------
// 상단 툴바: 기본 정렬
// ---------------------------------------------------------------------

function updateSizePlaceholders() {
  const v = String(getFontSizeInputValue());
  right.querySelectorAll(".sg-size-input").forEach(i => { i.placeholder = v; });
}
fontSizeInput.addEventListener("input", () => {
  syncFontCqhVars();
  recomputeAllFitsSoon(); // 숫자를 칠 때마다 전체 슬라이드를 바로 다시 계산하지 않고 잠깐 모아서 한 번에
  updateSizePlaceholders();
  saveStateDebounced();
});

const alignSeg = document.getElementById("alignSeg");
alignSeg.querySelectorAll("button").forEach(btn => {
  btn.addEventListener("click", () => {
    setDefaultAlign(btn.dataset.align);
    if (appMode === "db") dbAlign = defaultAlign; // 성경 DB 모드에서 바꾼 정렬은 그 모드에서만 기억
    saveStateDebounced();
  });
});
// 기본 정렬을 바꾸고 툴바 표시·슬라이드에 바로 반영
function setDefaultAlign(a) {
  defaultAlign = a;
  alignSeg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.align === a));
  right.querySelectorAll(".slide-block").forEach((blk, i) => applySlideOpts(blk, i));
}
let dbAlign = "right";       // 성경 DB 모드의 기본 정렬: 오른쪽
let slideAlignSnap = "left"; // DB 모드에 들어가기 전 슬라이드 만들기 모드의 기본 정렬(돌아올 때 복원)
;

/* ===== src/05-storage.js ===== */

// ---------------------------------------------------------------------
// 로컬 저장(자동 저장/복원): 브라우저의 localStorage에 항상 저장해두고,
// 새로고침하거나 다시 열어도 왼쪽 조각·오른쪽 슬라이드·연결 관계·툴바 설정을 그대로 복원합니다.
// ---------------------------------------------------------------------
const STATE_KEY = "subtitleTool_state_v1";
let isRestoring = false;

function serializeState() {
  const cols = {};
  document.querySelectorAll(".col").forEach(col => {
    cols[col.dataset.lang] = [...col.querySelectorAll(".box")].map(box => {
      const o = { id: box.id, text: (box._ta || box.querySelector("textarea")).value };
      if (box.dataset.ref) o.ref = box.dataset.ref; // 성경에서 불러온 조각 표시
      return o;
    });
  });
  return {
    v: 1,
    previewLang: dragPreviewLang,
    // 언어 설정은 항상 "슬라이드 만들기" 것(성경 DB 모드 중에 불려도 DB 모드 설정이 섞이지 않게)
    parenLangs: [...(appMode === "db" && slideLangSnap ? slideLangSnap.paren : parenSet)],
    hiddenLangs: [...(appMode === "db" && slideLangSnap ? slideLangSnap.hidden : hiddenSet)],
    langOrder: [...(appMode === "db" && slideLangSnap ? slideLangSnap.order : langOrder)],
    baseFontPt: getFontSizeInputValue(),
    baseFontVer: 3, // 3 = 기본값이 90pt가 된 뒤에 저장한 상태(옛 저장본의 옛 기본값 85·80은 90으로 올려서 불러옴)
    slideOpts,
    defaultAlign,
    canvasHeightMode: canvasHeightSelect.value,
    canvasHeightCustomValue: canvasHeightCustom.value,
    canvasWidthCustomValue: canvasWidthCustom.value,
    uid,
    cols,
  };
}

// ---------------------------------------------------------------------
// 원고 보호: ① 준비가 끝나기 전엔 저장 안 함 ② 글이 있던 저장값을 빈 화면으로 덮어쓰기 직전 백업
// ③ 5분마다 최근 3개 + 24시간 보관 1개 자동 백업 ④ 손상된 저장값은 지우지 않고 보관 + 최근 백업으로 자동 복구
// ⑤ 창을 닫기 직전에 마지막 내용 저장 ⑥ 저장 실패 표시 ⑦ 파일로 내보내기/불러오기
// ---------------------------------------------------------------------
const BACKUP_KEY = "subtitleTool_backups_v1";
const BACKUP_MAX = 3;          // 실시간(최근) 백업 개수(많을수록 저장할 때 멈칫하고 저장 공간을 먹어서 3개)
const BACKUP_GAP_MS = 300000;  // 자동 백업은 최대 5분에 한 번
const DAY_BACKUP_KEY = "subtitleTool_backup_day_v1"; // 24시간 보관 백업 1개(최근 백업 3개와 별도로 보관)
const DAY_BACKUP_MS = 24 * 60 * 60 * 1000;
let stateReady = false;      // initState가 끝나야 true (오류로 화면이 비었을 때 저장값을 덮어쓰지 않게)
let stateDirty = false;      // 아직 저장 안 된 변경이 있을 때만 창 닫기 직전 저장(안 고친 오래된 탭이 다른 탭의 새 내용을 덮어쓰지 않게)
let lastAutoBackup = 0;
const saveWarnEl = document.getElementById("saveWarn");
const storageWarnEl = document.getElementById("storageWarn");

function textCount(st) {
  let n = 0;
  Object.values((st && st.cols) || {}).forEach(list => (list || []).forEach(b => { n += ((b && b.text) || "").trim().length; }));
  return n;
}
function readRecentBackups() {
  try { const a = JSON.parse(localStorage.getItem(BACKUP_KEY) || "[]"); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function readDayBackup() {
  try { const d = JSON.parse(localStorage.getItem(DAY_BACKUP_KEY) || "null"); return d && typeof d === "object" && d.state ? d : null; }
  catch (e) { return null; }
}
// 목록(화면·손상 복구용): 최근 백업(새것 → 옛것) 뒤에 24시간 보관 백업 1개
function readBackups() {
  const list = readRecentBackups(), day = readDayBackup();
  return day ? [...list, day] : list;
}
// ---- 저장 공간 점검: 한도에 가까워지면 알리고, 백업이 지금 글의 저장을 밀어내지 않게 함 ----
const LS_LIMIT_CHARS = 5000000;   // 브라우저 localStorage 한도(대략 글자 5백만 자). 정확한 값은 브라우저마다 달라서 "약"으로만 보여 줌
const LS_WARN_RATIO = 0.85;       // 이만큼 차면 위쪽에 "⚠ 저장 공간 부족"을 띄움
let backupSqueezed = false;       // 자동 백업을 저장하지 못했거나 개수를 줄여야 했음
let lastStorageCheck = 0, warnedSqueeze = false;
function storageUsedChars() {
  let n = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || "").length; } }
  catch (e) { /* 읽을 수 없으면 0 */ }
  return n;
}
function updateStorageWarn(force) { // 전체 용량을 훑는 일이라 30초에 한 번만(force면 바로)
  if (!force && Date.now() - lastStorageCheck < 30000) return;
  lastStorageCheck = Date.now();
  storageWarnEl.hidden = !(backupSqueezed || storageUsedChars() / LS_LIMIT_CHARS >= LS_WARN_RATIO);
}
storageWarnEl.addEventListener("click", () => document.getElementById("bkOpenBtn").click());
// 공간이 모자라면 가장 오래된 백업부터 하나씩 줄여 가며 다시 시도. 저장된 개수를 돌려줌(0이면 하나도 못 둠)
function writeBackupList(list) {
  for (let n = list.length; n >= 1; n--) {
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify(list.slice(0, n))); return n; } catch (e) { /* 더 줄여서 다시 */ }
  }
  return 0;
}
// 현재 글을 저장. 공간이 모자라면 ① 번역 캐시(다시 만들 수 있음) ② 오래된 자동 백업 순으로 비우며 다시 시도(현재 원고·DB 초안은 건드리지 않음)
function writeStateWithRoom(json) {
  try { localStorage.setItem(STATE_KEY, json); return; } catch (e) { /* 공간 부족 → 아래에서 단계별로 비우며 재시도 */ }
  const steps = [
    () => { localStorage.removeItem(GLOSS_CACHE_KEY); glossCache = new Map(); },
    () => { const l = readRecentBackups(); if (l.length > 3) localStorage.setItem(BACKUP_KEY, JSON.stringify(l.slice(0, 3))); },
    () => { const l = readRecentBackups(); if (l.length > 1) localStorage.setItem(BACKUP_KEY, JSON.stringify(l.slice(0, 1))); },
  ];
  for (const step of steps) {
    try { step(); } catch (e) { /* 다음 단계로 */ }
    try {
      localStorage.setItem(STATE_KEY, json);
      backupSqueezed = true; updateStorageWarn(true);
      showToast("저장 공간이 거의 차서 번역 캐시·오래된 백업을 정리했어요. 백업·복구에서 파일로 저장해 두세요.", true);
      return;
    } catch (e) { /* 계속 */ }
  }
  localStorage.setItem(STATE_KEY, json); // 마지막 시도 — 실패하면 부른 쪽이 "⚠ 자동 저장 안 됨"을 띄움
}
function pushBackup(st, why, force) {
  try {
    if (textCount(st) === 0) return;
    if (!force && Date.now() - lastAutoBackup < BACKUP_GAP_MS) return;
    // 24시간 보관 백업: 없거나 만든 지 24시간이 지났으면 지금 내용으로 새로 잡고, 그 전까지는 그대로 둔다
    try {
      const day = readDayBackup();
      if (!day || Date.now() - day.t >= DAY_BACKUP_MS) {
        localStorage.setItem(DAY_BACKUP_KEY, JSON.stringify({ t: Date.now(), why: "24시간 보관", n: textCount(st), state: st }));
      }
    } catch (e) { /* 실패해도 최근 백업은 계속 진행 */ }
    const list = readRecentBackups();
    if (list[0] && JSON.stringify(list[0].state) === JSON.stringify(st)) return; // 같은 내용이면 또 쌓지 않음
    list.unshift({ t: Date.now(), why, n: textCount(st), state: st });
    const want = list.slice(0, BACKUP_MAX), kept = writeBackupList(want);
    lastAutoBackup = Date.now(); // 실패해도 1분에 한 번만 다시 시도
    backupSqueezed = kept < want.length;
    if (backupSqueezed && !warnedSqueeze) {
      warnedSqueeze = true;
      showToast(kept ? "저장 공간이 모자라 오래된 자동 백업을 줄였어요. 백업·복구에서 파일로 저장해 두세요." : "저장 공간이 가득 차서 자동 백업을 못 하고 있어요. 백업·복구에서 파일로 저장해 두세요.", true);
    }
    updateStorageWarn(true);
  } catch (e) { backupSqueezed = true; updateStorageWarn(true); /* 백업 저장 실패는 본 저장을 막지 않음 */ }
}
function saveStateNow() {
  if (isRestoring || !stateReady) return;
  if (appMode === "db") { dbLangWrite(); saveDbNow(); return; } // DB 모드의 글은 슬라이드 저장값(STATE_KEY)에 절대 섞이지 않음
  try {
    const st = serializeState();
    const oldRaw = textCount(st) === 0 ? localStorage.getItem(STATE_KEY) : null; // 이전 저장값은 "글을 전부 비우는 저장"일 때만 필요(매번 큰 글을 읽지 않음)
    // 지금 글을 먼저 저장(백업이 공간을 다 써서 정작 현재 글이 저장 안 되는 일이 없게). 이전 내용은 위에서 읽어 둔 값으로 백업한다
    writeStateWithRoom(JSON.stringify(st));
    if (textCount(st) === 0 && oldRaw) { // 글을 전부 비우는 저장 → 이전 내용을 백업
      try { pushBackup(JSON.parse(oldRaw), "비우기 직전", true); } catch (e) { /* 손상값은 initState가 따로 보관함 */ }
    } else {
      pushBackup(st, "자동");
    }
    stateDirty = false;
    saveWarnEl.hidden = true;
    updateStorageWarn(false);
  } catch (e) {
    saveWarnEl.hidden = false; // 시크릿 모드·저장 공간 부족 등
  }
}
// 창을 닫거나 탭을 숨길 때 아직 저장 안 된 마지막 입력까지 바로 저장
window.addEventListener("pagehide", () => { if (stateDirty) saveStateNow(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && stateDirty) saveStateNow(); });
// 다른 탭에서 같은 도구를 열어 두면 서로 덮어쓸 수 있어 한 번 알려줌
let warnedOtherTab = false;
window.addEventListener("storage", e => {
  if (e.key === STATE_KEY && stateReady && !warnedOtherTab) {
    warnedOtherTab = true;
    showToast("다른 탭에서 이 도구가 편집되고 있어요. 두 곳에서 동시에 고치면 나중에 저장된 쪽이 덮어써요.", true);
  }
});
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* 지원 안 하면 무시 */ }

function validState(st) {
  return !!st && typeof st === "object" && st.v === 1 && !!st.cols && typeof st.cols === "object"
    && Object.values(st.cols).every(l => Array.isArray(l) && l.every(b => b && typeof b.text === "string"));
}
// 저장값을 바꾼 뒤 새로 열어 initState가 그대로 복원하게 함(닫힐 때 화면 상태가 덮어쓰지 않도록 저장 잠금)
function applyStateAndReload(st) {
  const cur = serializeState();
  if (textCount(cur) > 0) pushBackup(cur, "복구 직전", true);
  try { writeStateWithRoom(JSON.stringify(st)); }
  catch (e) { showToast("복구할 내용을 저장하지 못했어요.", true); return; }
  stateReady = false;
  location.reload();
}
(function initBackupUi() {
  const ov = document.getElementById("bkOverlay"), listEl = document.getElementById("bkList"), file = document.getElementById("bkFile");
  const close = () => ov.classList.remove("open");
  document.getElementById("bkClose").addEventListener("click", close);
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  // 무엇이 공간을 차지하는지 종류별로 보여 주고, 지워도 원고에 영향 없는 것은 한 번에 비움
  const junkKey = k => k === GLOSS_CACHE_KEY || k === FILTER_LOG_KEY || k.includes("_corrupt_");
  function renderBreakdown() {
    let box = document.getElementById("bkBreak");
    if (!box) { box = document.createElement("div"); box.id = "bkBreak"; box.className = "patch-sub"; document.getElementById("bkUsageLine").after(box); }
    const sum = {}; let junk = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i), n = k.length + (localStorage.getItem(k) || "").length;
        const name = k.includes("_corrupt_") ? "읽지 못한 데이터 보관본" : k === STATE_KEY ? "현재 원고" : k === "subtitleTool_db_v1" ? "성경 DB 초안"
          : k === BACKUP_KEY || k === DAY_BACKUP_KEY ? "자동 백업" : k === GLOSS_CACHE_KEY ? "번역 캐시" : k === FILTER_LOG_KEY ? "삭제 기록" : "그 밖";
        sum[name] = (sum[name] || 0) + n;
        if (junkKey(k)) junk += n;
      }
    } catch (e) { /* 읽을 수 없으면 비움 */ }
    box.textContent = Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([name, n]) => name + " " + (n / 1e6).toFixed(2) + "MB").join(" · ");
    if (!junk) return;
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn"; btn.style.marginLeft = "8px";
    btn.textContent = "캐시·기록 비우기";
    btn.addEventListener("click", async () => {
      if (!(await macConfirm("번역 캐시, 섞인 언어 삭제 기록, 읽지 못한 데이터 보관본을 지울까요? 지금 원고·성경 DB 초안·자동 백업은 그대로예요. 지운 것은 되돌릴 수 없어요.", { title: "저장 공간 비우기", ok: "비우기", danger: true }))) return;
      try { Object.keys(localStorage).filter(junkKey).forEach(k => localStorage.removeItem(k)); glossCache = new Map(); }
      catch (e) { showToast("지우지 못했어요.", true); return; }
      backupSqueezed = false; render(); updateStorageWarn(true);
    });
    box.appendChild(btn);
  }
  function render() {
    renderBreakdown();
    const used = storageUsedChars();
    document.getElementById("bkUsageNum").textContent = "≈ " + Math.round(used / LS_LIMIT_CHARS * 100) + "% (" + (used / 1e6).toFixed(1) + " / " + (LS_LIMIT_CHARS / 1e6).toFixed(0) + " MB)";
    listEl.textContent = "";
    const recent = readRecentBackups(), day = readDayBackup();
    const list = day ? [...recent.map(b => ({ b, day: false })), { b: day, day: true }] : recent.map(b => ({ b, day: false }));
    if (!list.length) {
      const p = document.createElement("p"); p.className = "patch-sub";
      p.textContent = "아직 자동 백업이 없어요. 글을 쓰면 1분에 한 번씩 자동으로 쌓여요.";
      listEl.appendChild(p); return;
    }
    list.forEach(({ b, day: isDay }) => {
      const row = document.createElement("div"); row.className = "bk-row";
      const info = document.createElement("span");
      info.textContent = new Date(b.t).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "ko-KR") + " · " + b.n + "자 · " + b.why;
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn"; btn.textContent = "이 시점으로 복구";
      btn.addEventListener("click", async () => { if (await macConfirm("이 백업으로 되돌릴까요? 지금 내용도 백업에 남겨 둬요.", { title: "백업으로 복구", ok: "복구" })) applyStateAndReload(b.state); });
      // 백업 하나만 직접 지우기: 최근 백업은 목록에서 그 시점 것만 빼고, 24시간 보관 백업은 그 항목만 지움(현재 작업 내용은 건드리지 않음)
      const del = document.createElement("button"); del.type = "button"; del.className = "btn danger"; del.textContent = "삭제";
      del.title = "이 백업 하나만 지워요 (현재 작업 내용은 그대로예요)";
      del.addEventListener("click", async () => {
        if (!(await macConfirm("이 백업을 지울까요? 지운 백업은 되돌릴 수 없어요. 지금 작업 중인 내용은 그대로예요.", { title: "백업 삭제", ok: "삭제", danger: true }))) return;
        try {
          if (isDay) { const d = readDayBackup(); if (d && d.t === b.t) localStorage.removeItem(DAY_BACKUP_KEY); }
          else localStorage.setItem(BACKUP_KEY, JSON.stringify(readRecentBackups().filter(x => x.t !== b.t)));
        } catch (e) { showToast("백업을 지우지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.", true); return; }
        showToast("백업을 지웠어요.");
        backupSqueezed = false; // 공간을 비웠으니 경고를 다시 판단(안 그러면 새로고침 전까지 경고가 남음)
        render();
        updateStorageWarn(true);
      });
      row.append(info, btn, del); listEl.appendChild(row);
    });
  }
  document.getElementById("bkOpenBtn").addEventListener("click", () => { render(); ov.classList.add("open"); });
  document.getElementById("bkExport").addEventListener("click", () => {
    const d = new Date(), pad = n => String(n).padStart(2, "0");
    const blob = new Blob([JSON.stringify({ app: "subtitleTool", v: 1, savedAt: d.toISOString(), state: serializeState() }, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `자막백업_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    showToast("백업 파일을 저장했어요.");
  });
  document.getElementById("bkImport").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const f = file.files[0]; file.value = ""; if (!f) return;
    let st;
    try { const obj = JSON.parse(await f.text()); st = obj && obj.state ? obj.state : obj; if (!validState(st)) throw new Error("bad"); }
    catch (e) { showToast("백업 파일을 읽지 못했어요. 이 도구에서 저장한 .json 파일인지 확인해 주세요.", true); return; }
    if (await macConfirm("파일 내용으로 바꿀까요? 지금 내용도 자동 백업에 남겨 둬요.", { title: "파일로 바꾸기", ok: "바꾸기" })) applyStateAndReload(st);
  });
})();
const saveStateDebounced = (() => { const d = debounce(saveStateNow, 700); return () => { stateDirty = true; d(); }; })();

function restoreState(data) {
  isRestoring = true;
  try {
    dragPreviewLang = data.previewLang === "ko" ? "ko" : "en"; // 저장값이 없으면(처음) English
    // 예전 저장본의 "작게"(offScreen)는 없어진 기능이라 무시 → 그 언어들은 기본(슬라이드)으로 돌아옴
    parenSet = new Set((Array.isArray(data.parenLangs) ? data.parenLangs : []).filter(c => LANG_META[c]));
    hiddenSet = new Set((Array.isArray(data.hiddenLangs) ? data.hiddenLangs : []).filter(c => LANG_META[c]));
    hiddenSet.forEach(c => parenSet.delete(c));
    if (!LANGS.some(l => !hiddenSet.has(l.code) && !parenSet.has(l.code))) { hiddenSet = new Set(); parenSet = new Set(); } // 슬라이드에 들어가는 언어가 하나도 없는 저장값은 무시
    const savedOrder = (Array.isArray(data.langOrder) ? data.langOrder : []).filter(c => LANG_META[c]);
    langOrder = [...new Set([...savedOrder, ...LANGS.map(l => l.code)])];
    uid = Number.isFinite(data.uid) ? data.uid : 0;

    // 왼쪽 조각만 복원(오른쪽 슬라이드는 왼쪽에서 다시 그린다)
    document.querySelectorAll(".col").forEach(col => {
      const lang = col.dataset.lang;
      const saved = (data.cols && data.cols[lang]) || [];
      let prev = null;
      saved.forEach(b => {
        const ta = addBox(col, lang, b.text, prev, labelOf(lang));
        const wrap = ta.closest(".box");
        if (b.id) wrap.id = b.id;
        if (typeof b.ref === "string" && b.ref) wrap.dataset.ref = b.ref;
        prev = wrap;
      });
      if (!saved.length) addBox(col, lang, "", null, labelOf(lang));
      renumberColumn(col);
    });

    // 툴바 UI 동기화
    const oldDefaultPt = data.baseFontVer !== 3 && (data.baseFontPt === 85 || (data.baseFontVer !== 2 && data.baseFontPt === 80)); // 옛 기본값(85, 그 전에는 80)으로 저장돼 있던 경우
    fontSizeInput.value = !oldDefaultPt && Number.isFinite(data.baseFontPt) && data.baseFontPt >= 10 ? data.baseFontPt : BASE_FONT_PT;
    defaultAlign = ["left", "center", "right"].includes(data.defaultAlign) ? data.defaultAlign : "left";
    slideOpts = (Array.isArray(data.slideOpts) ? data.slideOpts : []).map(o => o && typeof o === "object"
      ? { size: Number.isFinite(o.size) && o.size >= 10 ? Math.min(300, o.size) : 0, align: ["left", "center", "right"].includes(o.align) ? o.align : "", shrink: o.shrink ? 1 : 0 }
      : { size: 0, align: "" });
    alignSeg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.align === defaultAlign));
    canvasHeightSelect.value = data.canvasHeightMode || "1080";
    if (canvasHeightSelect.selectedIndex === -1) canvasHeightSelect.value = "1080"; // 알 수 없는 값 방지
    canvasHeightCustom.value = data.canvasHeightCustomValue || 1080;
    canvasWidthCustom.value = data.canvasWidthCustomValue || 1920; // 옛 저장본에는 가로가 없어 기본 1920
    canvasCustomWrap.style.display = canvasHeightSelect.value === "custom" ? "" : "none";
    try { macSyncs.forEach(f => f()); } catch (e) { /* 06-bible-db.js보다 먼저 복원될 땐 macSelect가 만들어질 때 맞춰짐 */ }
    syncFontCqhVars();
    previewLangSeg.querySelectorAll("button").forEach(b => {
      b.classList.toggle("active", b.dataset.lang === dragPreviewLang);
    });
    applyLangLayout();

    recomputeAllFits();
  } finally {
    isRestoring = false;
  }
}

syncFontCqhVars(); // 저장된 상태가 없을 때(기본값 90pt)도 미리보기 크기가 처음부터 맞도록 미리 설정
checkLibreTranslateConnection(); // 페이지를 열자마자 서버 연결/언어 모델 상태를 배너로 보여줌

// 복원이 중간에 실패했을 때: 반쯤 만들어진 조각·슬라이드를 치우고 빈 상태로 되돌림
function resetBoxesBlank() {
  isRestoring = true;
  try {
    document.querySelectorAll(".col .box").forEach(b => b.remove());
    right.innerHTML = ""; uid = 0; slideSeq = 0; slideOpts = [];
    parenSet = new Set(); hiddenSet = new Set(); langOrder = LANGS.map(l => l.code);
    document.querySelectorAll(".col").forEach(col => addBox(col, col.dataset.lang, "", null, labelOf(col.dataset.lang)));
    document.querySelectorAll(".col").forEach(renumberColumn);
  } finally { isRestoring = false; }
}
// 형식 검사(validState)를 거친 저장값만 복원하고, 복원 중 오류가 나면 빈 상태로 되돌린 뒤 false
function tryRestore(st) {
  if (!validState(st)) return false;
  try { restoreState(st); return true; }
  catch (e) { console.error("[복원 실패]", e); resetBoxesBlank(); return false; }
}

(function initState() {
  let saved = null, raw = null, bad = false;
  try {
    raw = localStorage.getItem(STATE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch (e) {
    bad = !!raw;
  }
  let restored = false;
  if (!bad && saved) restored = tryRestore(saved);
  if (!restored && raw) { // 읽지 못했거나(손상·모르는 형식·깨진 항목) 복원 중 오류: 원본은 지우지 않고 따로 보관하고, 최근 백업이 있으면 그걸로 시작
    try { localStorage.setItem(STATE_KEY + "_corrupt_" + Date.now(), raw); } catch (e) { /* 공간이 없으면 무시 */ }
    const fromBackup = readBackups().find(b => b && validState(b.state));
    restored = !!(fromBackup && tryRestore(fromBackup.state));
    showToast(restored ? "저장된 데이터를 읽지 못해 가장 최근 자동 백업으로 열었어요." : "저장된 데이터를 읽지 못했어요. 원본은 브라우저에 따로 보관해 뒀어요.", true);
  }
  if (!document.querySelector(".col .box")) { // 저장값이 없거나(처음) 쓸 수 있는 저장값이 없을 때: 빈 조각으로 시작
    document.querySelectorAll(".col").forEach(col => {
      addBox(col, col.dataset.lang, "", null, labelOf(col.dataset.lang));
    });
  }
  syncSlides(); // 오른쪽 슬라이드는 항상 왼쪽 조각에서 새로 그린다
  applyLangLayout();
  stateReady = true; // 여기까지 무사히 끝나야 저장을 시작함
  saveStateNow();
  refreshInfo();
})();
;

/* ===== src/06-bible-db.js ===== */

// ---------------------------------------------------------------------
// 성경 DB 모드: 성경 책 + 장 + 절을 고르면 그 절의 내용이 왼쪽 4개 언어 칸에 올라온다.
//  - 조각(상자) 하나 = 슬라이드 하나(DB의 Page 값은 상자 순서대로 자동으로 매겨짐). 한 절이 길면 Enter로 나눠서 슬라이드를 늘린다.
//  - 절 칸에서 "시작 절 → 끝 절" 또는 [장 전체]를 고르면 여러 절을 한 화면에서 보고 고칠 수 있다(복사 창의 절 고르기와 같은 방식).
//  - [＋ 구절 추가]로 다른 성경·같은 권의 다른 장·떨어진 절을 같은 화면에 더 불러올 수 있다. 불러온 구절 묶음(구절 범위 목록 dbSegs)은 위쪽 알약으로 보이고,
//    위의 성경·장·절 칸은 "지금 고른 알약(dbActive)" 하나만 바꾼다. 서로 겹치는 절은 함께 올릴 수 없다(같은 절이 두 군데서 저장되는 일을 막음).
//    왼쪽 조각마다 "절 이름표"(data-v)가 붙어 있어서, 저장할 때는 그 이름표로만 절을 나눈다 → 절끼리 글이 섞이지 않는다.
//    이름표는 "화면에 올라온 순서의 번호(1, 2, 3 …)"이고, 번호 → 실제 {성경, 장, 절}은 dbCur.units 가 알려 준다(저장 키는 항상 성경|장|절).
//    (Enter로 나눈 조각은 같은 절에 남고, Backspace로 다른 절과 합치는 것은 막고, 이름표가 어긋나면 저장을 멈춘다)
//  - 글은 "절 하나씩" 브라우저에 초안으로 저장된다(다른 절·슬라이드 만들기 내용은 건드리지 않음).
//  - 화면에 올라오는 순서: ① 저장된 초안 → ② bibleDB/ 폴더의 장 파일(하드 코딩된 내용) → ③ 빈 화면
// ---------------------------------------------------------------------
const DB_KEY = "subtitleTool_db_v1", DB_SEL_KEY = "subtitleTool_dbSel_v1";
const DB_FIELD = { ko: "Kor", zh: "Chn", en: "Eng", id: "Ind" };
const dbRoot = document.documentElement;
const dbBook = document.getElementById("dbBook"), dbChap = document.getElementById("dbChap"),
      dbVerse = document.getElementById("dbVerse"),
      dbStat = document.getElementById("dbStat");
let dbBroken = false, dbSlideSnap = null, dbSeq = 0, dbMiss = false, dbToV = 1, dbMixWarned = false; // dbToV = 지금 고른 구절 범위의 끝 절(시작 절은 dbVerse 값)
let dbSegs = [], dbActive = 0;  // 화면에 올린 구절 범위들 [{en,ch,v,vEnd}…] · 위쪽 성경·장·절 칸이 바꾸는 범위의 번호
const DB_MAX_UNITS = 400;       // 한 화면에 올릴 수 있는 절 수 상한(너무 많으면 화면이 느려져서)
const dbChapSeen = new Map(); // "책|장" → 내용이 있는 절 수(열어 본 장만 앎)
let dbVerseHas = new Set();   // 지금 장에서 초안 또는 장 파일에 내용이 있는 절 번호
dbVerse.title = "절 고르기: 시작 절 → 끝 절을 차례로 누르거나 [장 전체] · ✎ 표시: 고쳤고 아직 안 보낸 절 · ✓ 표시: 고친 뒤 보냈다고 표시한 절 — DB 코드 복사 ② 아직 안 보낸 것에서 모아 관리자에게 보내 주세요";
dbRoot.dataset.mode = "slide";

function dbRead() {
  let raw = null;
  try { raw = localStorage.getItem(DB_KEY); } catch (e) { return { v: 1, d: {}, t: {}, s: {} }; }
  if (!raw) return { v: 1, d: {}, t: {}, s: {} };
  try {
    const o = JSON.parse(raw);
    if (o && o.v === 1 && o.d && typeof o.d === "object") { if (!o.t || typeof o.t !== "object") o.t = {}; if (!o.s || typeof o.s !== "object") o.s = {}; return o; } // o.t = 절마다 마지막으로 수정한 시각(ms) · o.s = 절마다 "관리자에게 보냈다"고 표시한 시각(ms)
    throw new Error("bad");
  } catch (e) { // 손상된 초안: 지우지 않고 따로 보관하고, 덮어쓰지 않도록 저장을 멈춤
    if (!dbBroken) {
      dbBroken = true;
      try { localStorage.setItem(DB_KEY + "_corrupt_" + Date.now(), raw); } catch (e2) { /* 무시 */ }
      showToast("DB 초안을 읽지 못해 원본을 따로 보관했어요. 덮어쓰지 않도록 저장을 멈춥니다.", true);
    }
    return { v: 1, d: {}, t: {}, s: {} };
  }
}
const dbKey = s => s.en + "|" + s.ch + "|" + s.v;
// 아직 안 보낸 수정인가: 보냈다고 표시한 기록이 없거나, 표시한 뒤에 다시 고쳤으면 true (수정 시각이 없는 옛 초안은 보낸 기록이 있어야만 "보냄")
function dbIsUnsent(o, k) { return !(o.s[k] && o.s[k] >= (o.t[k] || 0)); }
function columnsToMap() {
  const m = {};
  left.querySelectorAll(".col").forEach(c => { m[c.dataset.lang] = [...c.querySelectorAll(".box")].map(b => b._ta.value); });
  return m;
}
// 장 파일의 절별 내용(Map 절 → 행들). 한 번만 훑어서 여러 절을 다룰 때 매번 다시 찾지 않게 함
function dbFileByVerse(en, ch) {
  const m = new Map();
  if (window.BibleDB) BibleDB.rows(en, ch).forEach(r => { if (!m.has(r.Verse)) m.set(r.Verse, []); m.get(r.Verse).push(r); });
  return m;
}
// 장 파일의 절별 내용을 (성경|장)마다 한 번만 훑어 두는 도우미: fb(en, ch) → Map(절 → 행들)
function dbFileCache() {
  const c = new Map();
  return (en, ch) => { const k = en + "|" + ch; if (!c.has(k)) c.set(k, dbFileByVerse(en, ch)); return c.get(k); };
}
const dbUnitOf = ord => (dbCur && dbCur.units && dbCur.units[ord - 1]) || null; // 조각의 절 이름표(올라온 순서 번호) → 실제 {en, ch, v}
// 화면의 글을 "절 이름표(data-v)"로만 나눠, 이름표(번호) → 그 절의 페이지 목록으로 만든다. 다른 절의 조각은 절대 섞이지 않는다.
// (한 절 안에서는 뒤쪽의 빈 페이지는 버리고, 앞·사이의 빈 페이지는 빈 글로 둔다 — 예전 한 절 보기와 같은 규칙)
function dbPagesByVerse(o, fb) {
  const cols = readColumns(), rows = rowsOf(cols), meta = buildRowMap(), by = new Map(), res = new Map();
  rows.forEach((r, i) => { const v = meta[i] && meta[i].v; if (!v) return; if (!by.has(v)) by.set(v, []); by.get(v).push(r); });
  by.forEach((list, v) => {
    const u = dbUnitOf(v); if (!u) return;
    let need = 0;
    list.forEach((r, i) => { if (Object.values(r).some(it => it && it.filled)) need = i + 1; });
    const src = dbSourceWith(o, u.en, u.ch, u.v, fb(u.en, u.ch)).pages, pages = [];
    for (let i = 0; i < need; i++) {
      const p = {};
      LANGS.forEach(({ code }) => { const it = list[i][code]; p[DB_FIELD[code]] = it && it.filled ? it.value.trim() : ""; });
      if (src[i] && src[i].ChnVerseEnd) p.ChnVerseEnd = src[i].ChnVerseEnd;
      pages.push(p);
    }
    res.set(v, pages);
  });
  return res;
}
// 화면의 모든 조각이 지금 올라온 절들 중 하나의 이름표를 달고 있는지: 아니면 어느 절의 글인지 알 수 없으니 저장하지 않는다
function dbIntegrity() {
  const s = dbCur; if (!s || !s.units) return false;
  const n = s.units.length;
  return [...left.querySelectorAll(":scope > .col > .box")].every(b => { const v = +b.dataset.v; return Number.isInteger(v) && v >= 1 && v <= n; });
}
function saveDbNow() { // 지금 올라와 있는 절(들)만 저장(다른 절·다른 장·다른 성경은 그대로). 한 번에 한 번만 기록
  if (appMode !== "db" || !dbCur || dbBroken || localWiped) return;
  if (!dbIntegrity()) {
    saveWarnEl.hidden = false;
    if (!dbMixWarned) { dbMixWarned = true; showToast("절 표시가 맞지 않아 저장을 멈췄어요. 이 화면을 새로고침해 주세요(이전에 저장된 내용은 그대로예요).", true, 7000); }
    return;
  }
  try {
    const o = dbRead();
    if (dbBroken) return;
    const fb = dbFileCache(), byV = dbPagesByVerse(o, fb);
    byV.forEach((pages, ord) => { // 화면에 조각이 있는 절만 다룸(없는 절은 건드리지 않음). 저장 키는 이름표가 가리키는 실제 성경|장|절
      const u = dbUnitOf(ord); if (!u) return;
      const k = dbKey({ en: u.en, ch: u.ch, v: u.v }), fr = fb(u.en, u.ch).get(u.v) || [];
      const before = o.d[k] === undefined ? null : dbNormPages(o.d[k]);
      if (dbNormPages(pages) === dbNormPages(fr)) { delete o.d[k]; delete o.t[k]; delete o.s[k]; } // 장 파일과 같으면 초안이 필요 없음
      else if (pages.length || fr.length) { o.d[k] = pages; if (before !== dbNormPages(pages)) o.t[k] = Date.now(); } // 파일에 있는 절을 일부러 비운 경우는 빈 초안([])으로 기억 · 내용이 실제로 바뀐 때만 수정 시각 갱신
      else { delete o.d[k]; delete o.t[k]; delete o.s[k]; }
    });
    localStorage.setItem(DB_KEY, JSON.stringify(o));
    stateDirty = false; saveWarnEl.hidden = true;
    dbMarkVerses();
  } catch (e) { saveWarnEl.hidden = false; }
}
// 초안이 장 파일(하드 코딩된 내용)과 다른 절에 ✎ 표시 + 이 장에서 아직 코드에 반영 안 된 절 수를 상태줄에 표시
function dbHasSet(en, ch) { // 그 장에서 초안 또는 장 파일에 내용이 있는 절 번호들(빈 초안 = 일부러 비운 절은 뺌)
  const has = new Set(), filled = p => p && (p.Kor || p.Chn || p.Eng || p.Ind), pre = en + "|" + ch + "|", d = dbRead().d;
  if (window.BibleDB) BibleDB.rows(en, ch).forEach(r => { if (filled(r)) has.add(r.Verse); });
  Object.keys(d).forEach(k => { if (!k.startsWith(pre)) return; const v = parseInt(k.slice(pre.length), 10); if ((d[k] || []).some(filled)) has.add(v); else has.delete(v); });
  return has;
}
function dbNormPages(list) { return JSON.stringify((list || []).map(p => [p.Kor, p.Chn, p.Eng, p.Ind].map(x => (x || "").trim()).concat(p.ChnVerseEnd || 0))); }
function dbMarkVerses() {
  const s = dbCur; if (!s || !window.BibleDB) return;
  const pre = s.en + "|" + s.ch + "|", ob = dbRead(), d = ob.d, fileBy = new Map(), pend = new Set(), sentOk = new Set();
  BibleDB.rows(s.en, s.ch).forEach(r => { if (!fileBy.has(r.Verse)) fileBy.set(r.Verse, []); fileBy.get(r.Verse).push(r); });
  Object.keys(d).forEach(k => {
    if (!k.startsWith(pre)) return;
    const v = parseInt(k.slice(pre.length), 10);
    if (dbNormPages(d[k]) !== dbNormPages(fileBy.get(v))) { pend.add(v); if (!dbIsUnsent(ob, k)) sentOk.add(v); }
  });
  const has = new Set(), filled = p => p && (p.Kor || p.Chn || p.Eng || p.Ind); // 내용(한 글자라도)이 있는 절
  fileBy.forEach((rows, v) => { if (rows.some(filled)) has.add(v); });
  Object.keys(d).forEach(k => { if (!k.startsWith(pre)) return; const v = parseInt(k.slice(pre.length), 10); if ((d[k] || []).some(filled)) has.add(v); else has.delete(v); }); // 빈 초안 = 일부러 비운 절
  dbVerseHas = has; dbChapSeen.set(s.en + "|" + s.ch, has.size);
  [...dbVerse.options].forEach(o => { const t = o.value + (pend.has(+o.value) ? (sentOk.has(+o.value) ? " ✓" : " ✎") : ""); if (o.textContent !== t) o.textContent = t; });
  dbStat.textContent = dbMiss ? (dbSegs.length > 1 ? "⚠ 일부 장의 성경 데이터를 찾지 못했어요" : "⚠ 이 장의 성경 데이터를 찾지 못했어요") : ""; // 문제가 있을 때만 표시
}
function dbSourceWith(o, en, ch, v, fileBy) { // 초안이 있으면 초안, 없으면 장 파일, 그것도 없으면 빈 절
  const k = en + "|" + ch + "|" + v;
  if (o.d[k]) return { pages: o.d[k], src: "draft" };
  const rows = fileBy.get(v) || [];
  if (rows.length) return { pages: rows.map(r => ({ Kor: r.Kor || "", Chn: r.Chn || "", Eng: r.Eng || "", Ind: r.Ind || "", ChnVerseEnd: r.ChnVerseEnd || 0 })), src: "file" };
  return { pages: [], src: "empty" };
}
function dbSource(s) { return dbSourceWith(dbRead(), s.en, s.ch, s.v, dbFileByVerse(s.en, s.ch)); }
function dbVerseMax(s) { // 절 수: 장 파일의 BibleDB.ref → 없으면 이미 있는 절 중 가장 큰 번호 → 그래도 모르면 176(가장 긴 장)
  let m = window.BibleDB ? BibleDB.verses(s.en, s.ch) : 0;
  if (window.BibleDB) BibleDB.rows(s.en, s.ch).forEach(r => { m = Math.max(m, r.Verse); });
  const pre = s.en + "|" + s.ch + "|";
  Object.keys(dbRead().d).forEach(k => { if (k.startsWith(pre)) m = Math.max(m, parseInt(k.slice(pre.length), 10) || 0); });
  return m || 176;
}
function fillNum(sel, n, val) {
  sel.textContent = "";
  for (let i = 1; i <= n; i++) { const o = document.createElement("option"); o.value = o.textContent = String(i); sel.appendChild(o); }
  sel.value = String(Math.min(Math.max(1, val || 1), n));
}
// 왼쪽 칸 전체를 주어진 글로 바꿔 채운다(모드/절을 바꿀 때). 오른쪽 슬라이드는 왼쪽을 다시 비춘다.
function fillColumns(map, keepUndo) {
  if (!keepUndo) { undoStack.length = 0; redoStack.length = 0; updateUndoBtn(); }
  clearPicked();
  isRestoring = true;
  try {
    left.querySelectorAll(".box").forEach(b => b.remove());
    right.innerHTML = ""; uid = 0; slideSeq = 0;
    left.querySelectorAll(".col").forEach(col => {
      const code = col.dataset.lang, list = map[code] && map[code].length ? map[code] : [""];
      let prev = null;
      list.forEach(t => { // 성경 DB 모드는 {t: 글, v: 절 번호} — 조각마다 절 이름표(data-v)를 붙임
        const o = t !== null && typeof t === "object";
        prev = addBox(col, code, o ? t.t : t, prev, labelOf(code)).closest(".box");
        if (o && t.v) prev.dataset.v = String(t.v);
      });
      renumberColumn(col); resetColSelPreview(col);
    });
    syncSlides();
  } finally { isRestoring = false; }
  refreshInfo();
}
// 라벨에 쓸 절: 중국어가 여러 절을 묶은 구간(예: 16-18)에 들어 있는 절이면 그 구간으로 표시
function dbRefFor(en, ch, v) {
  const r = window.BibleDB ? BibleDB.rows(en, ch).find(x => x.Page === 1 && x.ChnVerseEnd >= v && x.Verse <= v && x.Chn) : null;
  return r ? { en, ch, v: r.Verse, vEnd: r.ChnVerseEnd } : { en, ch, v };
}
// 슬라이드마다 "자기 절"의 구절 표시를 넣는다(여러 절·여러 장·여러 성경을 한 화면에 볼 때 슬라이드마다 다름). 03-slides.js의 refreshInfo가 부름
function dbRefreshTags() {
  const s = dbCur; if (!s || !window.BibleDB || !s.units) return;
  const rows = buildRowMap(), blocks = right.children, cache = new Map();
  const text = ord => { let t = cache.get(ord); if (t === undefined) { const u = s.units[ord - 1]; t = u ? dbRefText(dbRefFor(u.en, u.ch, u.v)) : ""; cache.set(ord, t); } return t; };
  rows.forEach((r, i) => {
    const b = blocks[i]; if (!b || !b._row || !r.v) return;
    const tag = b._row.querySelector(".ref-tag"), t = text(r.v);
    if (tag && tag.textContent !== t) tag.textContent = t;
  });
  fitRefTags();
  dbRefStr = text(1); // 글자 맞춤 계산이 "위쪽 구절 자리가 있다"고 알게 하는 값
}
function dbRowRef(i) { const b = right.children[i], t = b && b._row && b._row.querySelector(".ref-tag"); return (t && t.textContent) || dbRefStr; } // 슬라이드 i번(0부터)의 구절 표시
// 왼쪽 조각 번호표의 구절 이름표(예: "레위기 10:6")가 칸이 좁아 잘리면 약어("레10:6" · 영어 화면은 "Lev 10:6")로 바꿔 보여 줌. 책 번호 1~66 순서.
// 전체 이름은 data-vl, 약어는 data-vs에 두고, 잘릴 때만 data-short를 켜서 CSS가 약어를 보여 줌(마우스를 올리면 전체 이름이 말풍선으로 뜸).
const VL_ABBR_KO = "창,출,레,민,신,수,삿,룻,삼상,삼하,왕상,왕하,대상,대하,스,느,에,욥,시,잠,전,아,사,렘,애,겔,단,호,욜,암,옵,욘,미,나,합,습,학,슥,말,마,막,눅,요,행,롬,고전,고후,갈,엡,빌,골,살전,살후,딤전,딤후,딛,몬,히,약,벧전,벧후,요일,요이,요삼,유,계".split(",");
const VL_ABBR_EN = "Gen,Exod,Lev,Num,Deut,Josh,Judg,Ruth,1 Sam,2 Sam,1 Kgs,2 Kgs,1 Chr,2 Chr,Ezra,Neh,Esth,Job,Ps,Prov,Eccl,Song,Isa,Jer,Lam,Ezek,Dan,Hos,Joel,Amos,Obad,Jonah,Mic,Nah,Hab,Zeph,Hag,Zech,Mal,Matt,Mark,Luke,John,Acts,Rom,1 Cor,2 Cor,Gal,Eph,Phil,Col,1 Thess,2 Thess,1 Tim,2 Tim,Titus,Phlm,Heb,Jas,1 Pet,2 Pet,1 John,2 John,3 John,Jude,Rev".split(",");
let vlFitQueued = false;
function fitVerseLabels() { // 잘리는 이름표만 약어로(읽기 → 쓰기를 한꺼번에 해서 화면 계산을 반복하지 않음)
  if (vlFitQueued) return;
  vlFitQueued = true;
  requestAnimationFrame(() => {
    vlFitQueued = false;
    const ns = [...left.querySelectorAll(".box-num[data-vl]")];
    ns.forEach(n => { if (n.dataset.short !== undefined) delete n.dataset.short; if (n.title === n.dataset.vl) n.removeAttribute("title"); });
    const clip = ns.map(n => !!n.dataset.vs && n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 1);
    ns.forEach((n, i) => { if (clip[i]) { n.dataset.short = "1"; n.title = n.dataset.vl; } });
  });
}
const vlRO = typeof ResizeObserver === "function" ? new ResizeObserver(() => fitVerseLabels()) : null;
if (vlRO) vlRO.observe(left);
window.addEventListener("resize", fitVerseLabels);
// 왼쪽 조각 번호표 옆에 "절 표시"(여러 절을 볼 때만) + 절이 바뀌는 자리의 구분선. 높이를 바꾸지 않는 표시만 써서 줄 맞춤이 어긋나지 않음
// 한 장이면 "16절", 여러 장이면 "3:16", 여러 성경이면 "요한복음 3:16"처럼 어느 장·성경의 절인지도 함께 보여 줌
function dbUpdateVerseChips() {
  const s = dbCur; if (!s || !s.units) return;
  const U = s.units, multi = U.length > 1, en = document.documentElement.lang === "en";
  const oneBk = U.every(u => u.en === U[0].en), oneCh = oneBk && U.every(u => u.ch === U[0].ch);
  const lab0 = (u, suf) => oneCh ? (en ? "v" + u.v + suf : u.v + suf + "절") : oneBk ? u.ch + ":" + u.v + suf : bkName(BibleDB.book(u.en)) + " " + u.ch + ":" + u.v + suf;
  const lab0s = (u, suf) => { const bi = BibleDB.book(u.en), n = bi ? (+bi.no > 0 ? +bi.no : BibleDB.books.indexOf(bi) + 1) - 1 : -1, a = (en ? VL_ABBR_EN : VL_ABBR_KO)[n]; return a ? a + (en ? " " : "") + u.ch + ":" + u.v + suf : ""; }; // 약어 이름표 (성경이 여러 개일 때만 이름이 들어가므로 그때만 만듦)
  left.querySelectorAll(":scope > .col").forEach(col => {
    if (vlRO) vlRO.observe(col); // 칸 너비가 바뀔 때마다 다시 판단
    const boxes = [...col.querySelectorAll(":scope > .box")], cnt = new Map(), seen = new Map();
    boxes.forEach(b => cnt.set(b.dataset.v, (cnt.get(b.dataset.v) || 0) + 1));
    let prevV = null, alt = false;
    boxes.forEach(b => {
      const v = b.dataset.v, first = v !== prevV;
      if (first) { if (prevV !== null) alt = !alt; prevV = v; }
      const k = seen.get(v) || 0; seen.set(v, k + 1);
      const u = U[(+v) - 1], suf = cnt.get(v) > 1 ? (k < 26 ? String.fromCharCode(97 + k) : "-" + (k + 1)) : "";
      const lab = (multi || suf) && u ? lab0(u, suf) : ""; // 구절이 하나뿐이어도 한 절을 여러 조각으로 나눴으면 16a·16b 표시를 붙임
      const sh = lab && !oneBk ? lab0s(u, suf) : "";
      if (sh) { if (b._num.dataset.vs !== sh) b._num.dataset.vs = sh; } else if (b._num.dataset.vs !== undefined) delete b._num.dataset.vs;
      if (lab) { if (b._num.dataset.vl !== lab) b._num.dataset.vl = lab; } else if (b._num.dataset.vl !== undefined) { delete b._num.dataset.vl; delete b._num.dataset.short; }
      b.classList.toggle("vfirst", multi && first);
      b.classList.toggle("valt", multi && alt);
    });
  });
  fitVerseLabels();
}
// ---- 불러온 구절 범위들(dbSegs) 다루기 ----
const dbSegNorm = s => { // 범위 하나를 바르게 고침(없는 성경이면 null)
  const b = window.BibleDB && s ? BibleDB.book(s.en) : null; if (!b) return null;
  const ch = Math.min(Math.max(1, s.ch | 0), b.chapters || 1), v = Math.max(1, s.v | 0);
  return { en: s.en, ch, v, vEnd: Math.max(v, s.vEnd | 0) };
};
const dbSegHit = (a, b) => a.en === b.en && a.ch === b.ch && a.v <= b.vEnd && b.v <= a.vEnd; // 같은 절이 겹치는지
const dbSegName = s => bkName(BibleDB.book(s.en)) + " " + s.ch + ":" + (s.vEnd > s.v ? s.v + "-" + s.vEnd : s.v);
const dbSegCount = segs => segs.reduce((n, s) => n + (s.vEnd - s.v + 1), 0);
function dbSegsCheck(segs) { // 문제가 없으면 "", 있으면 알려 줄 글
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (dbSegHit(segs[i], segs[j])) return "이미 불러온 절과 겹쳐요. 겹치지 않는 절을 골라 주세요.";
  if (dbSegCount(segs) > DB_MAX_UNITS) return "한 화면에는 절을 최대 " + DB_MAX_UNITS + "절까지 불러올 수 있어요.";
  return "";
}
function dbSegsClean(list) { // 저장돼 있던 목록을 다시 불러올 때: 겹치거나 너무 많은 것은 조용히 뒤쪽부터 뺌
  const out = [];
  list.forEach(s => { const n = dbSegNorm(s); if (!n || out.some(o => dbSegHit(o, n)) || dbSegCount(out.concat([n])) > DB_MAX_UNITS) return; out.push(n); });
  return out;
}
function dbSelStore() { const a = dbSegs[dbActive] || { en: "Genesis", ch: 1, v: 1, vEnd: 1 }; return { en: a.en, ch: a.ch, v: a.v, vEnd: a.vEnd, segs: dbSegs, active: dbActive }; }
function dbSaveSel() { try { localStorage.setItem(DB_SEL_KEY, JSON.stringify(dbSelStore())); } catch (e) { /* 무시 */ } }
// 위쪽 성경·장·절 칸을 지금 고른 범위(dbActive)에 맞춤(화면의 글은 그대로 둠)
function dbSyncBar() {
  const s = dbSegs[dbActive]; if (!s || !window.BibleDB) return;
  dbBook.value = s.en; fillNum(dbChap, BibleDB.book(s.en).chapters, s.ch);
  fillNum(dbVerse, Math.max(dbVerseMax(s), s.vEnd), s.v);
  dbToV = s.vEnd;
  macSyncs.forEach(f => f());
}
// 범위 i의 첫 절 자리로 왼쪽·오른쪽 화면을 옮김(첫 범위면 맨 위)
function dbFocusSeg(i, smooth) {
  const s = dbCur; if (!s) return;
  const ord = s.starts[i] || 1;
  if (ord === 1) { left.scrollTop = 0; right.scrollTop = 0; return; }
  const place = sm => {
    if (dbCur !== s) return;
    const col = left.querySelector(":scope > .col"), box = col && col.querySelector(':scope > .box[data-v="' + ord + '"]');
    const ri = buildRowMap().findIndex(r => r.v === ord), blk = right.children[ri];
    if (box && box.isConnected) placeBoxAtTop(box, sm);
    if (blk) placeSlideAtTop(blk, sm);
  };
  requestAnimationFrame(() => requestAnimationFrame(() => { place(!!smooth); setTimeout(() => place(false), 300); })); // 상자 높이가 늦게 잡혀도 한 번 더 맞춤
}
function dbActivate(i) { // 알약을 눌러 그 범위를 "지금 고른 범위"로(성경·장·절 칸이 그 범위로 바뀜)
  const s = dbCur; if (!s || !dbSegs[i]) return;
  if (i !== dbActive) {
    dbActive = i; const a = dbSegs[i];
    s.active = i; s.en = a.en; s.ch = a.ch; s.v = a.v; s.vEnd = a.vEnd;
    dbSyncBar(); dbMarkVerses(); dbRenderSegs(); dbSaveSel();
  }
  dbFocusSeg(i, true);
}
function dbRemoveSeg(i) { // 화면에서만 뺌(고친 내용은 이미 저장돼 있음)
  if (!dbCur || dbSegs.length < 2 || !dbSegs[i]) return;
  const s = dbCur, rm = dbSegs[i], cnt = rm.vEnd - rm.v + 1;
  const segs = dbSegs.filter((_, k) => k !== i);
  let a = dbActive; if (i < a) a--; else if (i === a) a = Math.min(i, segs.length - 1);
  const full = () => { dbCur = null; dbGo({ segs, active: a }); }; // 안전망: 조각·슬라이드를 처음부터 다시 만드는 예전 방식(저장은 이미 했으므로 건너뜀)
  if (!s.units || !s.starts || s.units.length !== dbSegCount(dbSegs) || !dbIntegrity()) { dbGo({ segs, active: a }); showToast("화면에서 뺐어요. 고친 내용은 저장돼 있어요."); return; }
  saveDbNow(); // 빼기 전에 고친 내용을 저장
  const first = s.starts[i], last = first + cnt - 1;
  // 빠르게 빼기: 남는 조각과 슬라이드는 그대로 두고, 뺄 구절의 조각만 지운 뒤 뒤쪽 절 번호를 당김(전체를 다시 만들면 구절이 많을 때 렉이 걸림)
  try {
    clearPicked(); clearRefSel();
    undoStack.length = 0; redoStack.length = 0; updateUndoBtn(); // 되돌리기 기록은 옛 구조 기준이라 비움(fillColumns와 같은 규칙)
    isRestoring = true;
    try {
      left.querySelectorAll(":scope > .col").forEach(col => {
        col.querySelectorAll(":scope > .box").forEach(b => {
          const v = +b.dataset.v;
          if (v >= first && v <= last) b.remove(); else if (v > last) b.dataset.v = String(v - cnt);
        });
        renumberColumn(col); resetColSelPreview(col);
      });
      s.units.splice(first - 1, cnt);
      let n = 1; s.starts = segs.map(g => { const at = n; n += g.vEnd - g.v + 1; return at; });
      dbSegs = segs; dbActive = a; s.segs = segs; s.active = a;
      const act = segs[a]; s.en = act.en; s.ch = act.ch; s.v = act.v; s.vEnd = act.vEnd;
      syncSlides(); // 바뀐 자리만 갱신(슬라이드를 새로 만들지 않음)
    } finally { isRestoring = false; }
    if (!dbIntegrity()) throw new Error("절 번호가 맞지 않음");
    dbSyncBar();
    setRefTags(dbRefText(dbRefFor(s.units[0].en, s.units[0].ch, s.units[0].v)));
    dbRefSrc = { en: act0(s).en, ch: act0(s).ch, v: act0(s).v };
    dbMarkVerses(); dbRefreshTags(); dbUpdateVerseChips(); dbRenderSegs();
    refreshInfo(); alignRows();
    dbSaveSel();
    dbFocusSeg(a, false);
  } catch (e) {
    try { console.warn("[성경 DB] 빠르게 빼기에 실패해 전체를 다시 불러와요", e); } catch (x) { /* 무시 */ }
    full();
  }
  showToast("화면에서 뺐어요. 고친 내용은 저장돼 있어요.");
}
const act0 = s => ({ en: s.en, ch: s.ch, v: s.v }); // dbCur의 "지금 고른 범위" 기준값
const dbSegsEl = document.getElementById("dbSegs");
let dbSegsSig = "";
function dbRenderSegs() {
  if (!dbSegsEl || !window.BibleDB) return;
  const many = dbSegs.length > 1;
  dbSegsEl.hidden = !many;
  const sig = many ? document.documentElement.lang + "|" + dbActive + "|" + dbSegs.map(dbSegName).join("§") : "";
  if (sig === dbSegsSig) return; dbSegsSig = sig;
  dbSegsEl.textContent = "";
  if (!many) return;
  dbSegs.forEach((s, i) => {
    const chip = document.createElement("span"); chip.className = "seg-chip" + (i === dbActive ? " active" : "");
    const b = document.createElement("button"); b.type = "button"; b.className = "seg-chip-b"; b.textContent = dbSegName(s);
    b.title = "눌러서 이 구절로 이동해요 (위의 성경·장·절이 이 구절 기준으로 바뀌어요)";
    b.addEventListener("click", () => dbActivate(i));
    const x = document.createElement("button"); x.type = "button"; x.className = "seg-chip-x"; x.textContent = "✕";
    x.title = "이 구절을 화면에서 빼요 (고친 내용은 저장돼 있어요)"; x.setAttribute("aria-label", "이 구절을 화면에서 빼요");
    x.addEventListener("click", () => dbRemoveSeg(i));
    chip.append(b, x); dbSegsEl.appendChild(chip);
  });
}
// sel = {en,ch,v,vEnd}: 지금 고른 범위(dbActive) 하나만 이 값으로 바꿔서 다시 올림 · {segs, active}: 구절 범위 목록 전체를 이 값으로 올림(복원·추가·빼기)
async function dbGo(sel) {
  if (!window.BibleDB) { saveDbNow(); dbCur = null; dbStat.textContent = "⚠ bibleDB/bibledb.js를 찾지 못했어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더가 있어야 해요."; return; }
  let segs, active;
  if (sel.segs) { // 목록 전체: 저장돼 있던 것을 되살리거나 추가·빼기한 결과
    segs = dbSegsClean(sel.segs); active = Math.min(Math.max(0, sel.active | 0), Math.max(0, segs.length - 1));
  } else { // 활성 범위 하나만 교체
    const one = dbSegNorm(sel);
    segs = dbSegs.length ? dbSegs.slice() : []; active = dbSegs.length ? Math.min(dbActive, segs.length - 1) : 0;
    if (one) { if (segs.length) segs[active] = one; else segs = [one]; }
    const bad = dbSegsCheck(segs);
    if (bad) { showToast(bad, true); if (dbCur) dbSyncBar(); return; } // 지금 화면은 그대로 두고 위쪽 칸만 원래대로
  }
  if (!segs.length) { segs = [{ en: "Genesis", ch: 1, v: 1, vEnd: 1 }]; active = 0; }
  saveDbNow(); dbCur = null; // 지금 절(들)을 먼저 저장하고, 불러오는 동안은 저장하지 않음
  const my = ++dbSeq;
  dbSegs = segs; dbActive = active;
  const act = segs[active];
  dbSaveSel();
  dbBook.value = act.en;
  fillNum(dbChap, BibleDB.book(act.en).chapters, act.ch);
  let miss = false;
  dbStat.textContent = "불러오는 중...";
  const seen = new Set();
  for (const s of segs) { // 필요한 장 파일을 차례로 불러옴(같은 장은 한 번만)
    const k = s.en + "|" + s.ch; if (seen.has(k)) continue; seen.add(k);
    try { await BibleDB.load(s.en, s.ch); } catch (e) { miss = true; }
    if (my !== dbSeq) return; // 그 사이 다른 절을 골랐으면 이 결과는 버림
  }
  segs.forEach(s => { s.vEnd = Math.min(s.vEnd, Math.max(dbVerseMax(s), s.v)); }); // 장의 마지막 절을 넘지 않게
  fillNum(dbVerse, Math.max(dbVerseMax(act), act.v), act.v);
  dbToV = act.vEnd;
  const o = dbRead(), fb = dbFileCache(), units = [], starts = [], items = [];
  segs.forEach(s => { // 범위마다 절을 차례로: 올라온 순서의 번호(1, 2, 3 …)가 곧 조각의 절 이름표
    starts.push(units.length + 1);
    for (let v = s.v; v <= s.vEnd; v++) { units.push({ en: s.en, ch: s.ch, v }); items.push({ ord: units.length, pages: dbSourceWith(o, s.en, s.ch, v, fb(s.en, s.ch)).pages }); }
  });
  setRefTags(dbRefText(dbRefFor(units[0].en, units[0].ch, units[0].v)));
  dbRefSrc = { en: act.en, ch: act.ch, v: act.v };
  const map = {};
  LANGS.forEach(({ code }) => {
    map[code] = [];
    items.forEach(({ ord, pages }) => { (pages.length ? pages : [{}]).forEach(p => map[code].push({ t: p[DB_FIELD[code]] || "", v: ord })); }); // 절마다 조각이 1개 이상, 모든 조각에 절 이름표
  });
  fillColumns(map);
  dbCur = { en: act.en, ch: act.ch, v: act.v, vEnd: act.vEnd, segs, active, units, starts }; // en·ch·v·vEnd = 지금 고른 범위(위쪽 칸 기준)
  dbMiss = miss; dbMixWarned = false;
  dbMarkVerses();
  dbRefreshTags(); dbUpdateVerseChips(); dbRenderSegs();
  macSyncs.forEach(f => f()); // 절 칸 글자(시작 ~ 끝)를 새 범위에 맞춤
  dbFocusSeg(active, false);
  dbSaveSel(); // 끝 절이 줄었을 수 있어 다시 저장
}
function dbSelNow() { const v = +dbVerse.value || 1; return { en: dbBook.value, ch: +dbChap.value || 1, v, vEnd: Math.max(v, dbToV | 0) }; }
function dbLoadSel() {
  try {
    const s = JSON.parse(localStorage.getItem(DB_SEL_KEY));
    if (s && BibleDB.book(s.en)) {
      const segs = Array.isArray(s.segs) ? dbSegsClean(s.segs) : [];
      if (segs.length) { const a = Math.min(Math.max(0, s.active | 0), segs.length - 1); return Object.assign({}, segs[a], { segs, active: a }); }
      const v = Math.max(1, s.v | 0); return { en: s.en, ch: Math.max(1, s.ch | 0), v, vEnd: Math.max(v, s.vEnd | 0) };
    }
  } catch (e) { /* 기본값 */ }
  return { en: "Genesis", ch: 1, v: 1, vEnd: 1 };
}
if (window.BibleDB) BibleDB.books.forEach(b => {
  const o = document.createElement("option"); o.value = b.en; o.textContent = b.no + ". " + b.ko + " (" + b.en + ")"; dbBook.appendChild(o);
});
dbBook.addEventListener("change", () => dbGo({ en: dbBook.value, ch: 1, v: 1, vEnd: 1 }));
dbChap.addEventListener("change", () => dbGo({ en: dbBook.value, ch: +dbChap.value, v: 1, vEnd: 1 }));
dbVerse.addEventListener("change", () => { const s = dbSelNow(); dbGo({ en: s.en, ch: s.ch, v: s.v, vEnd: s.v }); });
function dbStep(d) { // 여러 절을 보고 있으면: ‹ = 시작 절 바로 앞 절 하나, › = 끝 절 바로 뒤 절 하나
  const s = dbSelNow(), v = d < 0 ? s.v - 1 : s.vEnd + 1;
  if (v < 1 || v > dbVerse.options.length) { showToast(d < 0 ? "이 장의 첫 절이에요." : "이 장의 마지막 절이에요. 다음 장은 장 옆 › 버튼을 눌러 주세요."); return; }
  dbGo({ en: s.en, ch: s.ch, v, vEnd: v });
}
document.getElementById("dbPrev").addEventListener("click", () => dbStep(-1));
document.getElementById("dbNext").addEventListener("click", () => dbStep(1));
function dbStepChap(d) {
  if (!window.BibleDB) return;
  const s = dbSelNow(), ch = s.ch + d;
  if (ch >= 1 && ch <= BibleDB.book(s.en).chapters) { dbGo({ en: s.en, ch, v: 1, vEnd: 1 }); return; }
  const bs = Array.from(BibleDB.books), nb = bs[bs.findIndex(b => b.en === s.en) + d]; // 책 경계: 이전 책의 마지막 장 / 다음 책의 1장
  if (!nb) { showToast(d < 0 ? "성경의 첫 장이에요." : "성경의 마지막 장이에요."); return; }
  dbGo({ en: nb.en, ch: d < 0 ? BibleDB.book(nb.en).chapters : 1, v: 1, vEnd: 1 });
}
document.getElementById("dbChapPrev").addEventListener("click", () => dbStepChap(-1));
document.getElementById("dbChapNext").addEventListener("click", () => dbStepChap(1));
// 성경 DB 모드: 키보드 ← → 로 이전/다음 절 넘기기 (글 입력 중이거나 창이 열려 있을 때는 동작하지 않음)
document.addEventListener("keydown", e => {
  if (appMode !== "db" || e.defaultPrevented || imeBusy(e)) return;
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(TEXTAREA|INPUT|SELECT)$/.test(t.tagName))) return;
  if (document.querySelector(".patch-overlay.open")) return;
  e.preventDefault();
  dbStep(e.key === "ArrowRight" ? 1 : -1);
});
// 드롭다운으로 고른 직후에도 바로 방향키가 먹도록 포커스를 풀어 줌
[dbBook, dbChap, dbVerse].forEach(el => el.addEventListener("change", () => el.blur()));
// ---- 맥 스타일 팝업 메뉴(성경·장·절) ----
// 원래 <select>는 숨겨 둔 채 값 저장소로만 쓰고(기존 코드는 그대로 동작), 화면에는 유리 질감의 메뉴를 띄운다. 고르면 select 값을 바꾸고 change를 보낸다.
// 데이터가 없는 항목은 흐리게: 절 = 초안·장 파일 어디에도 내용이 없는 절 / 장 = 열어 봤는데 비어 있던 장(안 열어 본 장의 파일 내용은 미리 알 수 없어 그대로 둠)
const macSyncs = [];
const bkName = b => b ? (document.documentElement.lang === "en" ? (b.en || b.ko) : (b.ko || b.en)) || "" : ""; // 화면 언어에 맞춘 책 이름(영어 화면이면 John, 한국어 화면이면 요한복음)
function macSelect(sel, isEmpty, lock) { // lock === true 이면 isEmpty 항목은 흐리게 보일 뿐 아니라 고를 수도 없다(성경 불러오기용)
  const btn = document.createElement("button"), lbl = document.createElement("span");
  btn.type = "button"; btn.className = "mac-sel"; lbl.className = "mac-lbl"; btn.appendChild(lbl);
  btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
  btn.style.fontSize = getComputedStyle(sel).fontSize;
  sel.parentNode.insertBefore(btn, sel); sel.style.display = "none";
  let menu = null, items = [], cur = -1, typed = "", typedT = 0;
  const sync = () => {
    const o = sel.options[sel.selectedIndex], t = o ? o.textContent : "";
    if (lbl.textContent !== t) lbl.textContent = t;
    if (btn.title !== sel.title) btn.title = sel.title;
  };
  macSyncs.push(sync);
  const syncAll = () => macSyncs.forEach(f => f()); // sel.value를 코드로 바꾸면 이벤트가 없어서, 어느 하나가 바뀔 때 셋 다 다시 맞춤
  new MutationObserver(syncAll).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["title"] });
  sel.addEventListener("change", syncAll);
  sync();
  const locked = i => !!(items[i] && items[i].classList.contains("locked"));
  const nearest = (i, d) => { // i에서 d(+1/-1) 방향으로 고를 수 있는 가장 가까운 항목(없으면 -1). 잠긴 항목은 건너뜀
    for (let j = i; j >= 0 && j < items.length; j += d) if (!locked(j)) return j;
    return -1;
  };
  const hi = (i, kbd) => {
    if (items[cur]) items[cur].classList.remove("on");
    cur = i; const el = items[i]; if (!el) return;
    el.classList.add("on");
    if (kbd) { const t = el.offsetTop, b = t + el.offsetHeight; if (t < menu.scrollTop + 5) menu.scrollTop = t - 5; else if (b > menu.scrollTop + menu.clientHeight - 5) menu.scrollTop = b - menu.clientHeight + 5; }
  };
  function close() {
    if (!menu) return;
    menu.remove(); menu = null; btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", onKey, true); document.removeEventListener("mousedown", onOutside, true);
    window.removeEventListener("scroll", onScroll, true); window.removeEventListener("resize", close); window.removeEventListener("blur", close);
  }
  function pick(i) {
    if (locked(i)) return; // 내용 없는 항목은 눌러도 아무 일도 없고 메뉴도 그대로 열려 있음
    const o = sel.options[i]; close();
    if (o && sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
  }
  function onOutside(e) { if (menu && !menu.contains(e.target) && !btn.parentNode.contains(e.target)) close(); }
  function onScroll(e) { if (menu && !menu.contains(e.target)) close(); }
  function onKey(e) {
    const n = items.length, k = e.key; let i = cur < 0 ? 0 : cur;
    if (k === "Escape") { close(); btn.focus(); }
    else if (k === "Tab") { close(); return; }
    else if (k === "ArrowDown") { const j = nearest(Math.min(n - 1, cur + 1), 1); i = j < 0 ? cur : j; }
    else if (k === "ArrowUp") { const j = nearest(Math.max(0, cur - 1), -1); i = j < 0 ? cur : j; }
    else if (k === "PageDown") { const t = Math.min(n - 1, cur + 8); let j = nearest(t, 1); if (j < 0) j = nearest(t, -1); i = j < 0 ? cur : Math.max(j, cur); }
    else if (k === "PageUp") { const t = Math.max(0, cur - 8); let j = nearest(t, -1); if (j < 0) j = nearest(t, 1); i = j < 0 ? cur : Math.min(j, cur); }
    else if (k === "Home") { const j = nearest(0, 1); i = j < 0 ? cur : j; }
    else if (k === "End") { const j = nearest(n - 1, -1); i = j < 0 ? cur : j; }
    else if (k === "Enter" || k === " ") { if (cur >= 0) pick(cur); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { // 글자·숫자를 치면 그걸로 시작하는 항목으로 (예: 절 "16")
      clearTimeout(typedT); typed += k.toLowerCase(); typedT = setTimeout(() => { typed = ""; }, 700);
      const j = [...sel.options].findIndex((o, x) => !locked(x) && o.textContent.replace(/^\d+\.\s+/, "").toLowerCase().startsWith(typed));
      if (j >= 0) i = j;
    } else if (k !== "ArrowLeft" && k !== "ArrowRight") return; // ← →는 메뉴가 열려 있는 동안 "절 넘기기" 단축키가 먹지 않게 여기서 삼킴
    e.preventDefault(); e.stopPropagation();
    if (menu && i !== cur) hi(i, true);
  }
  function open() {
    menu = document.createElement("div"); menu.className = "mac-menu"; menu.setAttribute("role", "listbox");
    items = [...sel.options].map((o, i) => {
      const el = document.createElement("div"), t = document.createElement("span");
      const emp = !!(isEmpty && isEmpty(o.value));
      el.className = "mac-item" + (emp ? " empty" : "") + (emp && lock ? " locked" : "");
      el.setAttribute("role", "option"); el.setAttribute("aria-selected", i === sel.selectedIndex ? "true" : "false");
      if (emp && lock) el.setAttribute("aria-disabled", "true");
      if (o.title) el.title = o.title; // 옵션에 title이 있으면 마우스를 올렸을 때 보여줌(구절 미리보기)
      t.textContent = o.textContent; el.appendChild(t);
      el.addEventListener("mousemove", () => { if (cur !== i && !locked(i)) hi(i); });
      el.addEventListener("click", () => pick(i));
      menu.appendChild(el); return el;
    });
    cur = sel.selectedIndex; typed = "";
    if (locked(cur)) cur = nearest(cur, 1) >= 0 ? nearest(cur, 1) : nearest(cur, -1);
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect(), below = innerHeight - r.bottom - 12, above = r.top - 12, up = below < 180 && above > below;
    menu.style.minWidth = r.width + "px"; menu.style.maxHeight = Math.min(340, up ? above : below) + "px";
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + "px";
    if (up) menu.style.bottom = innerHeight - r.top + 4 + "px"; else menu.style.top = r.bottom + 4 + "px";
    if (items[cur]) menu.scrollTop = items[cur].offsetTop - (menu.clientHeight - items[cur].offsetHeight) / 2;
    btn.setAttribute("aria-expanded", "true");
    document.addEventListener("keydown", onKey, true); document.addEventListener("mousedown", onOutside, true);
    window.addEventListener("scroll", onScroll, true); window.addEventListener("resize", close); window.addEventListener("blur", close);
  }
  btn.addEventListener("click", () => { if (menu) close(); else open(); });
  btn.addEventListener("keydown", e => { if (!menu && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); open(); } });
  btn.addEventListener("keyup", e => { if (e.key === " ") e.preventDefault(); }); // 스페이스로 메뉴를 고른 직후 버튼이 다시 눌리지 않게
}
macSelect(dbBook);
macSelect(canvasHeightSelect); // 세부 설정의 "캔버스 높이"도 같은 맥 스타일 메뉴로 (값은 숨긴 <select>에 그대로 저장됨)
// ---- 성경 불러오기 전용 선택 창 ----
// 성경 = 검색 + 구약/신약 목록, 장·절 = 번호판. 원래 <select>는 숨겨 둔 값 저장소로만 쓰므로 기존 코드는 그대로 동작한다.
// 성경 → 장 → 절 순서로 고르면 다음 선택 창이 자동으로 열린다. 절은 "시작 → 끝" 두 번 누르면 범위(같은 절을 또 누르면 한 절).
let pkClose = null; // 지금 열려 있는 선택 창을 닫는 함수(한 번에 하나만)
function pkMake(hosts, labelFn, minW, make) {
  const sel = hosts[0], btn = document.createElement("button"), lbl = document.createElement("span");
  btn.type = "button"; btn.className = "mac-sel pk"; lbl.className = "mac-lbl"; btn.appendChild(lbl);
  btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
  btn.style.fontSize = getComputedStyle(sel).fontSize; btn.style.minWidth = minW + "px";
  sel.parentNode.insertBefore(btn, sel); hosts.forEach(h => { h.style.display = "none"; });
  const sync = () => { const t = labelFn(); if (lbl.textContent !== t.text) lbl.textContent = t.text; btn.classList.toggle("ph", !!t.ph); };
  macSyncs.push(sync);
  const mo = new MutationObserver(() => macSyncs.forEach(f => f()));
  hosts.forEach(h => { mo.observe(h, { childList: true, subtree: true, characterData: true }); h.addEventListener("change", () => macSyncs.forEach(f => f())); });
  sync();
  let menu = null, ctl = null;
  function close() {
    if (!menu) return;
    menu.remove(); menu = null; ctl = null; if (pkClose === close) pkClose = null; btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", onKey, true); document.removeEventListener("mousedown", onOut, true);
    window.removeEventListener("scroll", onScroll, true); window.removeEventListener("resize", close); window.removeEventListener("blur", close);
  }
  function onOut(e) { if (menu && !menu.contains(e.target) && !btn.contains(e.target)) close(); }
  function onScroll(e) { if (menu && !menu.contains(e.target)) close(); }
  function onKey(e) {
    if (!menu) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); return; }
    if (e.key === "Tab") { close(); return; }
    if (imeBusy(e)) return; // 한글 조합 중 Enter는 글자 확정용
    if (ctl.key(e)) { e.preventDefault(); e.stopPropagation(); }
  }
  function open() {
    if (pkClose) pkClose();
    ctl = make(close); menu = ctl.el; menu.classList.add("mac-menu", "pk-menu");
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect(), below = innerHeight - r.bottom - 12, above = r.top - 12, up = below < 260 && above > below;
    menu.style.maxHeight = Math.min(380, up ? above : below) + "px";
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + "px";
    if (up) menu.style.bottom = innerHeight - r.top + 4 + "px"; else menu.style.top = r.bottom + 4 + "px";
    btn.setAttribute("aria-expanded", "true"); pkClose = close;
    document.addEventListener("keydown", onKey, true); document.addEventListener("mousedown", onOut, true);
    window.addEventListener("scroll", onScroll, true); window.addEventListener("resize", close); window.addEventListener("blur", close);
    if (ctl.start) ctl.start();
  }
  btn.addEventListener("click", () => { if (menu) close(); else open(); });
  btn.addEventListener("keydown", e => { if (!menu && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); open(); } });
  btn.addEventListener("keyup", e => { if (e.key === " ") e.preventDefault(); });
  btn.pkOpen = open;
  return btn;
}
function pkCenter(sc, el) { if (el) sc.scrollTop = el.offsetTop - (sc.clientHeight - el.offsetHeight) / 2; }
function pkNear(sc, el) { if (!el) return; const t = el.offsetTop, b = t + el.offsetHeight; if (t < sc.scrollTop) sc.scrollTop = t - 4; else if (b > sc.scrollTop + sc.clientHeight) sc.scrollTop = b - sc.clientHeight + 4; }
function pkGrid(n, textOf, lockedOf, titleOf, cols) {
  const g = document.createElement("div"), cells = []; g.className = "pk-grid"; g.style.setProperty("--cols", cols);
  for (let i = 0; i < n; i++) {
    const c = document.createElement("div"); c.className = "pk-cell" + (lockedOf(i) ? " locked" : ""); c.setAttribute("role", "option");
    if (lockedOf(i)) c.setAttribute("aria-disabled", "true");
    c.textContent = textOf(i); const t = titleOf && titleOf(i); if (t) c.title = t; g.appendChild(c); cells.push(c);
  }
  return { g, cells };
}
function pkNav(e, cells, cur, locked) { // 번호판 방향키: { hit, pick, to }
  const k = e.key; let d = 0;
  if (k === "ArrowRight") d = 1; else if (k === "ArrowLeft") d = -1;
  else if (k === "ArrowDown" || k === "ArrowUp") { const cols = getComputedStyle(cells[0].parentNode).gridTemplateColumns.split(" ").length; d = k === "ArrowDown" ? cols : -cols; }
  else if (k === "Enter" || k === " ") return { hit: true, pick: true };
  else return { hit: false };
  let j = cur + d; while (j >= 0 && j < cells.length && locked(j)) j += d; // 잠긴 칸은 건너뜀
  return { hit: true, to: j >= 0 && j < cells.length ? j : -1 };
}
function pkBookMenu(close, after, C = pkImpCtx()) {
  const el = document.createElement("div"), inp = document.createElement("input"), sc = document.createElement("div"), none = document.createElement("div");
  inp.className = "pk-search"; inp.type = "text"; inp.placeholder = "책 이름 검색  (요한 · John · 43)"; inp.setAttribute("autocomplete", "off"); inp.spellcheck = false;
  sc.className = "pk-scroll"; none.className = "pk-none"; none.textContent = "찾는 책이 없어요"; none.hidden = true;
  el.style.width = "min(300px, 92vw)"; el.append(inp, sc); sc.appendChild(none);
  const rows = [], heads = [];
  let lastG = "";
  [...C.book.options].forEach((o, i) => {
    const b = BibleDB.book(o.value) || {}, no = +b.no > 0 ? +b.no : i + 1, g = no <= 39 ? "구약" : "신약";
    if (g !== lastG) { const h = document.createElement("div"); h.className = "pk-group"; h.textContent = g; h.dataset.g = g; sc.insertBefore(h, none); heads.push(h); lastG = g; }
    const r = document.createElement("div"), a = document.createElement("span"), k = document.createElement("span"), n = document.createElement("span");
    r.className = "mac-item pk-book"; r.setAttribute("role", "option"); r.setAttribute("aria-selected", i === C.book.selectedIndex ? "true" : "false");
    a.className = "pk-no"; a.textContent = no; k.className = "pk-ko"; k.textContent = b.ko || o.value; n.className = "pk-en"; n.textContent = b.en || "";
    r.append(a, k, n); r.dataset.g = g; sc.insertBefore(r, none);
    const hay = ((b.ko || "") + " " + (b.en || o.value) + " " + no).toLowerCase();
    rows.push({ el: r, i, hay, flat: hay.replace(/\s+/g, ""), on: true });
    r.addEventListener("mousemove", () => { const j = vis().findIndex(x => x.el === r); if (j >= 0 && j !== cur) mark(j); });
    r.addEventListener("click", () => pick(rows.findIndex(x => x.el === r)));
  });
  const vis = () => rows.filter(r => r.on);
  let cur = 0, shown = [];
  function mark(j, scroll) { const v = vis(); if (v[cur]) v[cur].el.classList.remove("on"); cur = j; if (v[j]) { v[j].el.classList.add("on"); if (scroll) pkNear(sc, v[j].el); } }
  function filter() {
    const q = inp.value.trim().toLowerCase(), qf = q.replace(/\s+/g, "");
    rows.forEach(r => { r.on = !q || r.hay.includes(q) || r.flat.includes(qf); r.el.hidden = !r.on; r.el.classList.remove("on"); });
    heads.forEach(h => { h.hidden = !rows.some(r => r.on && r.el.dataset.g === h.dataset.g); });
    none.hidden = vis().length > 0; cur = 0; mark(0, true); if (!q) pkCenter(sc, rows[C.book.selectedIndex].el);
  }
  function pick(ri) {
    const r = rows[ri]; if (!r) return; const o = C.book.options[r.i];
    close();
    if (o && C.book.value !== o.value) { C.book.value = o.value; C.book.dispatchEvent(new Event("change", { bubbles: true })); }
    after();
  }
  inp.addEventListener("input", filter);
  return {
    el,
    start() { inp.focus(); const v = vis(), j = v.findIndex(r => r.i === C.book.selectedIndex); mark(j < 0 ? 0 : j); pkCenter(sc, v[j < 0 ? 0 : j].el); },
    key(e) {
      const v = vis();
      if (e.key === "ArrowDown") { if (v.length) mark(Math.min(v.length - 1, cur + 1), true); return true; }
      if (e.key === "ArrowUp") { if (v.length) mark(Math.max(0, cur - 1), true); return true; }
      if (e.key === "Enter") { if (v[cur]) pick(rows.indexOf(v[cur])); return true; }
      return false; // 나머지 키는 검색창에 그대로 입력
    }
  };
}
function pkChapMenu(close, after, C = pkImpCtx()) {
  const n = C.chap.options.length, empty = i => dbChapSeen.get(C.book.value + "|" + (i + 1)) === 0;
  const lockE = C.lockEmpty !== false, locked = i => lockE && empty(i); // lockEmpty:false = 내용 없는 장도 고를 수 있음(흐리게만 보임)
  const el = document.createElement("div"), sc = document.createElement("div"), { g, cells } = pkGrid(n, i => String(i + 1), locked, null, C.cols || 7);
  if (!lockE) cells.forEach((c, i) => c.classList.toggle("dim", empty(i)));
  sc.className = "pk-scroll"; sc.appendChild(g); el.appendChild(sc); el.style.width = "min(316px, 92vw)";
  let cur = Math.max(0, C.chap.selectedIndex);
  if (cells[cur]) cells[cur].classList.add("sel");
  const mark = (j, scroll) => { if (cells[cur]) cells[cur].classList.remove("cur"); cur = j; cells[j].classList.add("cur"); if (scroll) pkNear(sc, cells[j]); };
  const pick = j => {
    if (locked(j)) return;
    close(); const v = String(j + 1);
    if (C.chap.value !== v) { C.chap.value = v; C.chap.dispatchEvent(new Event("change", { bubbles: true })); }
    after();
  };
  g.addEventListener("mouseover", e => { const c = e.target.closest(".pk-cell"), j = cells.indexOf(c); if (c && !locked(j)) mark(j); });
  g.addEventListener("click", e => { const c = e.target.closest(".pk-cell"); if (c) pick(cells.indexOf(c)); });
  return {
    el,
    start() { mark(cur); pkCenter(sc, cells[cur]); },
    key(e) { const r = pkNav(e, cells, cur, locked); if (!r.hit) return false; if (r.pick) pick(cur); else if (r.to >= 0) mark(r.to, true); return true; }
  };
}
// 번호판에서 하나만 고르는 메뉴 (성경 DB 상단바의 절). 항목 글자 = 드롭다운 항목 그대로(✎·✓ 표시 포함), 내용 없는 절은 흐리게(고를 수는 있음)
function pkOneMenu(close, C) {
  const el = document.createElement("div"), lg = document.createElement("div"), sc = document.createElement("div"), opts = [...C.sel.options];
  lg.className = "pk-legend"; lg.textContent = C.legend; sc.className = "pk-scroll"; el.style.width = "min(352px, 92vw)"; el.append(lg, sc);
  const { g, cells } = pkGrid(opts.length, i => opts[i].textContent, () => false, null, C.cols || 6);
  cells.forEach((c, i) => c.classList.toggle("dim", C.dim(+opts[i].value)));
  sc.appendChild(g);
  let cur = Math.max(0, C.sel.selectedIndex);
  if (cells[cur]) cells[cur].classList.add("sel");
  const mark = (j, scroll) => { if (cells[cur]) cells[cur].classList.remove("cur"); cur = j; cells[j].classList.add("cur"); if (scroll) pkNear(sc, cells[j]); };
  const pick = j => { const o = opts[j]; close(); if (o && C.sel.value !== o.value) { C.sel.value = o.value; C.sel.dispatchEvent(new Event("change", { bubbles: true })); } };
  g.addEventListener("mouseover", e => { const c = e.target.closest(".pk-cell"), j = cells.indexOf(c); if (c) mark(j); });
  g.addEventListener("click", e => { const c = e.target.closest(".pk-cell"); if (c) pick(cells.indexOf(c)); });
  return {
    el,
    start() { mark(cur); pkCenter(sc, cells[cur]); },
    key(e) { if (!cells.length) return false; const r = pkNav(e, cells, cur, () => false); if (!r.hit) return false; if (r.pick) pick(cur); else if (r.to >= 0) mark(r.to, true); return true; }
  };
}
function pkVerseMenu(close, C = pkImpCtx()) {
  const el = document.createElement("div"), top = document.createElement("div"), hint = document.createElement("span"), all = document.createElement("button"), sc = document.createElement("div");
  top.className = "pk-top"; sc.className = "pk-scroll"; all.type = "button"; all.className = "pk-all"; all.textContent = C.allText;
  el.style.width = "min(352px, 92vw)"; top.append(hint, all); el.append(top, sc);
  const cs = C.cells(), n = cs.length;
  if (!n) {
    hint.textContent = C.unit + " 선택"; all.hidden = true;
    const m = document.createElement("div"); m.className = "pk-none"; m.textContent = C.loaded() ? C.emptyMsg : "불러오는 중이에요…"; sc.appendChild(m);
    return { el, key: () => false };
  }
  const locked0 = i => cs[i].item < 0, taken = i => !!cs[i].taken, locked = i => locked0(i) || taken(i); // taken = 이미 화면에 있거나 추가 목록에 담긴 절(파란색, 누를 수 없음)
  const { g, cells } = pkGrid(n, i => cs[i].label, locked0, i => cs[i].title, 6);
  cells.forEach((c, i) => {
    if (cs[i].dim) c.classList.add("dim"); // 내용 없는 절은 흐리게만(고를 수는 있음) — 성경 DB 편집용
    if (taken(i)) { c.classList.add("taken"); c.setAttribute("aria-disabled", "true"); c.title = "이미 추가된 절이에요"; }
  });
  if (cells.some((c, i) => taken(i))) { const lg = document.createElement("div"); lg.className = "pk-legend pk-legend-taken"; lg.textContent = "파란색 = 이미 추가된 절"; el.insertBefore(lg, sc); }
  sc.appendChild(g);
  let anchor = -1, hov = -1, cur = -1;
  const range = () => { if (anchor >= 0) { const h = hov >= 0 ? hov : anchor; return [Math.min(anchor, h), Math.max(anchor, h)]; } return C.range() || [-1, -1]; };
  function paint() {
    const [a, b] = range();
    cells.forEach((c, i) => { c.classList.toggle("sel", i === a || i === b); c.classList.toggle("rng", i > a && i < b); c.classList.toggle("cur", i === cur); });
    hint.textContent = anchor < 0 ? (C.unit === "절" ? "시작 절을 누르세요" : "시작 슬라이드를 누르세요") : (C.unit === "절" ? "끝 절을 누르세요 (같은 절 = 한 절만)" : "끝 슬라이드를 누르세요 (같은 슬라이드 = 한 장만)");
  }
  function pick(i) {
    if (locked(i)) return;
    if (anchor < 0) { anchor = i; hov = -1; C.from.value = String(i); C.to.value = String(i); C.update(); paint(); return; }
    C.from.value = String(Math.min(anchor, i)); C.to.value = String(Math.max(anchor, i)); C.update(); close();
    if (C.commit) C.commit(); // 끝 절까지 고른 뒤에만 적용(성경 DB 화면은 고를 때마다 다시 불러오지 않게)
  }
  g.addEventListener("mouseover", e => { const c = e.target.closest(".pk-cell"), i = cells.indexOf(c); if (!c || locked(i)) return; cur = i; if (anchor >= 0) hov = i; paint(); });
  g.addEventListener("click", e => { const c = e.target.closest(".pk-cell"); if (c) pick(cells.indexOf(c)); });
  all.addEventListener("click", () => { close(); C.all(); });
  return {
    el,
    start() {
      const r = C.range(), a = r ? r[0] : -1; cur = a >= 0 ? a : cs.findIndex((c, i) => !locked(i));
      paint(); pkCenter(sc, cells[cur]);
    },
    key(e) {
      if (cur < 0) return false;
      const r = pkNav(e, cells, cur, locked); if (!r.hit) return false;
      if (r.pick) pick(cur); else if (r.to >= 0) { cur = r.to; if (anchor >= 0) hov = cur; paint(); pkNear(sc, cells[cur]); }
      return true;
    }
  };
}
// ---- 성경 DB 상단바: 장·절을 한 줄 목록 대신 번호판(박스)으로 한눈에 ----
// 장(7칸) · 절(6칸). 내용 없는 장·절은 흐리게만 보이고 그래도 고를 수 있어요(새로 입력하려고). 절의 ✎ 고침 / ✓ 보냄 표시도 그대로 보여요.
pkMake([dbChap], () => ({ text: dbChap.value || "-" }), 52, close => pkChapMenu(close, () => {}, { book: dbBook, chap: dbChap, lockEmpty: false, cols: 7 })).title = "장 고르기";
// 절: 복사 창과 같은 선택기. 시작 절 → 끝 절을 차례로 누르면(같은 절을 또 누르면 한 절) 그 범위가 한 화면에 올라오고, [장 전체]로 한 번에 고를 수도 있다.
// 선택기가 건드리는 값(from/to)은 임시 번호일 뿐이고, 끝 절까지 확정(commit)했을 때만 dbGo로 다시 불러온다.
const dbVPick = { f: 0, t: 0 };
const dbVCtx = {
  from: { get value() { return String(dbVPick.f); }, set value(x) { dbVPick.f = +x; } },
  to: { get value() { return String(dbVPick.t); }, set value(x) { dbVPick.t = +x; } },
  cells: () => [...dbVerse.options].map((o, i) => ({ label: o.textContent, item: i, title: "", dim: !dbVerseHas.has(+o.value) })), // 글자 = ✎ 고침 / ✓ 보냄 표시 포함, 내용 없는 절은 흐리게
  loaded: () => !!dbCur,
  range: () => { const s = dbSelNow(); return [s.v - 1, s.vEnd - 1]; },
  update: () => { /* 고르는 중에는 화면을 다시 불러오지 않음 */ },
  commit: () => { const s = dbSelNow(), a = Math.min(dbVPick.f, dbVPick.t) + 1, b = Math.max(dbVPick.f, dbVPick.t) + 1; dbGo({ en: s.en, ch: s.ch, v: a, vEnd: b }); },
  all: () => { const s = dbSelNow(); dbGo({ en: s.en, ch: s.ch, v: 1, vEnd: dbVerse.options.length }); },
  unit: "절", allText: "장 전체", emptyMsg: "이 장의 절 목록을 아직 불러오지 못했어요."
};
pkMake([dbVerse], () => {
  const o = dbVerse.options[dbVerse.selectedIndex]; if (!o) return { text: "-" };
  if (dbToV > +o.value) return { text: o.value + " ~ " + dbToV };
  return { text: o.textContent };
}, 60, close => pkVerseMenu(close, dbVCtx)).title = dbVerse.title;
// ---- 성경 DB 모드: [＋ 구절 추가] — 다른 성경 · 같은 권의 다른 장 · 떨어진 절을 같은 화면에 더 불러오기 ----
// 성경 → 장 → 절(시작 → 끝, 또는 장 전체)을 고르면 "지금 고른 구절 바로 뒤"에 새 범위로 들어간다. 이미 올라온 절과 겹치면 막는다.
// 올라온 범위들은 위쪽 알약으로 보이고, 알약을 누르면 위쪽 성경·장·절 칸이 그 범위 기준으로 바뀐다. 저장은 절마다 성경|장|절 키로 따로 된다.
const daOverlay = document.getElementById("daOverlay"), daBook = document.getElementById("daBook"), daChap = document.getElementById("daChap"),
      daFrom = document.getElementById("daFrom"), daTo = document.getElementById("daTo"), daSum = document.getElementById("daSum"), daGo = document.getElementById("daGo"),
      daAdd = document.getElementById("daAdd"), daTray = document.getElementById("daTray");
let daSeq = 0, daInited = false, daLoaded = false, daLoading = null, daCells = [];
let daQueue = []; // 이 창에서 "목록에 담아" 둔 새 구절 범위들(아직 화면에는 안 올라감). [추가하기]를 누르면 한꺼번에 올라간다
function daFill(sel, placeholder) {
  sel.textContent = "";
  const ph = document.createElement("option"); ph.value = ""; ph.textContent = placeholder; sel.appendChild(ph);
  daCells.forEach((c, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = c.label; if (c.title) o.title = c.title; sel.appendChild(o); });
  sel.value = "";
}
function daRange() { // 고른 범위 [처음 번호, 끝 번호] (시작 절을 안 골랐으면 null)
  if (daFrom.value === "" || !daCells[+daFrom.value]) return null;
  const a = +daFrom.value, b = daTo.value === "" || !daCells[+daTo.value] ? a : +daTo.value;
  return [Math.min(a, b), Math.max(a, b)];
}
function daSeg() { const r = daRange(); return r ? { en: daBook.value, ch: +daChap.value || 1, v: r[0] + 1, vEnd: r[1] + 1 } : null; }
// 화면에 올라갈 전체 목록: 담아 둔 구절들(+ 지금 고른 구절)이 지금 고른 범위 바로 뒤에 순서대로 들어간다
function daList(seg) { const l = dbSegs.slice(); l.splice(dbActive + 1, 0, ...daQueue, ...(seg ? [seg] : [])); return l; }
// 지금 장의 v절이 이미 화면에 있거나 담아 둔 목록에 있는지(파란색으로 표시)
function daTaken(v) { const en = daBook.value, ch = +daChap.value || 1; return dbSegs.concat(daQueue).some(s => s.en === en && s.ch === ch && v >= s.v && v <= s.vEnd); }
function daChip(text, cls, onX) {
  const c = document.createElement("span"); c.className = "seg-chip " + cls;
  const b = document.createElement("button"); b.type = "button"; b.className = "seg-chip-b"; b.textContent = text; b.tabIndex = -1; b.style.pointerEvents = "none"; c.appendChild(b);
  if (onX) { const x = document.createElement("button"); x.type = "button"; x.className = "seg-chip-x"; x.textContent = "✕"; x.title = "목록에서 빼요"; x.setAttribute("aria-label", "목록에서 빼요"); x.addEventListener("click", onX); c.appendChild(x); b.style.pointerEvents = ""; b.tabIndex = 0; b.style.cursor = "default"; }
  return c;
}
function daRenderTray() { // 이미 올라온 구절(파란색) + 이 창에서 담아 둔 구절(✕로 뺄 수 있음)
  daTray.textContent = "";
  const row = (label, chips) => {
    const r = document.createElement("div"); r.className = "dbsegs da-row";
    const l = document.createElement("span"); l.className = "dbsegs-l"; l.textContent = label; r.appendChild(l);
    chips.forEach(c => r.appendChild(c)); daTray.appendChild(r);
  };
  row("이미 불러온 구절", dbSegs.map(s => daChip(dbSegName(s), "loaded")));
  if (daQueue.length) row("추가할 구절 " + daQueue.length + "개", daQueue.map((s, i) => daChip(dbSegName(s), "queued", () => { daQueue.splice(i, 1); daUpdateSum(); })));
}
function daUpdateSum() {
  macSyncs.forEach(f => f());
  daRenderTray();
  const seg = daSeg(), n = daQueue.length;
  let msg = "", segOk = false;
  if (!daLoaded) msg = "불러오는 중...";
  else if (!seg) msg = n ? "더 담거나 [추가하기]를 눌러 한꺼번에 불러오세요." : "절을 골라 주세요.";
  else { const bad = dbSegsCheck(daList(seg)); if (bad) msg = bad; else { msg = dbSegName(seg) + " · " + (seg.vEnd - seg.v + 1) + "절"; segOk = true; } }
  daSum.textContent = msg;
  daAdd.disabled = !segOk;
  const total = n + (segOk ? 1 : 0);
  daGo.disabled = total === 0 || !!dbSegsCheck(daList(segOk ? seg : null));
  daGo.textContent = total > 1 ? total + "개 한꺼번에 추가" : "추가하기";
}
async function daLoad() {
  const my = ++daSeq, en = daBook.value, ch = +daChap.value || 1;
  daCells = []; daLoaded = false; daFill(daFrom, "시작 절 선택"); daFill(daTo, "끝 절 선택"); daUpdateSum();
  try { await BibleDB.load(en, ch); } catch (e) { /* 장 파일이 없으면 초안만 보임 */ }
  if (my !== daSeq) return; // 그 사이 다른 장을 골랐으면 이 결과는 버림
  const top = Math.max(dbVerseMax({ en, ch }), 1), has = dbHasSet(en, ch);
  for (let v = 1; v <= top; v++) daCells.push({ label: String(v), item: v - 1, title: has.has(v) ? "" : "아직 데이터가 없어요", dim: !has.has(v) }); // 내용 없는 절도 고를 수 있음(새로 입력하려고)
  daFill(daFrom, "시작 절 선택"); daFill(daTo, "끝 절 선택");
  dbChapSeen.set(en + "|" + ch, has.size);
  daLoaded = true; daUpdateSum();
}
function daInit() {
  if (daInited) return; daInited = true;
  BibleDB.books.forEach(b => { const o = document.createElement("option"); o.value = b.en; o.textContent = b.no + ". " + b.ko + " (" + b.en + ")"; daBook.appendChild(o); });
  const ctx = { book: daBook, chap: daChap, lockEmpty: false, cols: 7 };
  let chapBtn = null, verseBtn = null;
  const afterChap = () => { const seq = daSeq; Promise.resolve(daLoading).then(() => { if (seq === daSeq && daOverlay.classList.contains("open") && !pkClose) verseBtn.pkOpen(); }); };
  pkMake([daBook], () => { const b = daBook.value ? BibleDB.book(daBook.value) : null; return { text: b ? bkName(b) : "성경 선택", ph: !b }; }, 118, close => pkBookMenu(close, () => chapBtn.pkOpen(), ctx)).title = "성경 고르기 (이름·영어·번호로 검색)";
  chapBtn = pkMake([daChap], () => ({ text: daChap.value ? daChap.value + "장" : "장", ph: !daChap.value }), 64, close => pkChapMenu(close, afterChap, ctx)); chapBtn.title = "장 고르기";
  const vctx = { book: null, chap: null, from: daFrom, to: daTo, cells: () => daCells.map(c => ({ ...c, taken: daTaken(c.item + 1) })), loaded: () => daLoaded, range: daRange, update: daUpdateSum,
    all: () => { if (!daCells.length) return; daFrom.value = "0"; daTo.value = String(daCells.length - 1); daUpdateSum(); }, unit: "절", allText: "장 전체", emptyMsg: "이 장의 절 목록을 아직 불러오지 못했어요." };
  verseBtn = pkMake([daFrom, daTo], () => {
    const r = daRange();
    if (!r) return { text: daLoaded || !daSeq ? "절 선택" : "불러오는 중…", ph: true };
    const a = daCells[r[0]].label, b = daCells[r[1]].label;
    return { text: a === b ? a + "절" : a + " ~ " + b + "절" };
  }, 108, close => pkVerseMenu(close, vctx)); verseBtn.title = "절 고르기 (시작 절 → 끝 절)";
  daBook.addEventListener("change", () => { fillNum(daChap, BibleDB.book(daBook.value).chapters, 1); daLoading = daLoad(); });
  daChap.addEventListener("change", () => { daLoading = daLoad(); });
  daFrom.addEventListener("change", () => { // 시작 절을 고르면 끝 절이 비었거나 시작보다 앞일 때 같은 절로 맞춤(= 한 절만)
    if (daFrom.value === "") daTo.value = "";
    else if (daTo.value === "" || +daTo.value < +daFrom.value) daTo.value = daFrom.value;
    daUpdateSum();
  });
  daTo.addEventListener("change", () => { if (daTo.value !== "" && (daFrom.value === "" || +daTo.value < +daFrom.value)) daFrom.value = daTo.value; daUpdateSum(); });
  daAdd.addEventListener("click", () => { // 지금 고른 구절을 목록에 담고, 절 선택만 비워서 이어서 다음 구절을 고르게 함(창은 닫지 않음)
    const seg = daSeg(); if (!seg || dbSegsCheck(daList(seg))) return;
    daQueue.push(seg);
    daFrom.value = ""; daTo.value = "";
    daUpdateSum();
    if (verseBtn) verseBtn.focus();
  });
  daGo.addEventListener("click", () => { // 담아 둔 구절 전부(+ 지금 고른 구절이 있으면 그것도)를 한꺼번에 화면에 올림
    if (!dbCur) return;
    const seg = daSeg(), segOk = !!seg && !dbSegsCheck(daList(seg));
    const segs = daList(segOk ? seg : null), bad = dbSegsCheck(segs);
    if (segs.length === dbSegs.length) return;
    if (bad) { showToast(bad, true); return; }
    daQueue = [];
    daOverlay.classList.remove("open");
    dbGo({ segs, active: dbActive + 1 });
  });
  const close = () => daOverlay.classList.remove("open");
  document.getElementById("daClose").addEventListener("click", close);
  daOverlay.addEventListener("click", e => { if (e.target === daOverlay) close(); });
}
document.getElementById("dbAddSeg").addEventListener("click", e => {
  if (e.detail > 0) e.currentTarget.blur();
  if (!window.BibleDB) { showToast("bibleDB 폴더를 찾지 못했어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더가 있어야 해요.", true); return; }
  if (!dbCur) { showToast("절을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.", true); return; }
  daInit();
  daQueue = daQueue.filter((s, i, arr) => !dbSegs.some(o => dbSegHit(o, s)) && !arr.slice(0, i).some(o => dbSegHit(o, s))); // 닫았다 다시 열었을 때: 그 사이 화면에 올라온 절과 겹치는 것은 뺌
  const a = dbSegs[dbActive] || dbSelNow();
  daBook.value = a.en; fillNum(daChap, BibleDB.book(a.en).chapters, a.ch);
  daOverlay.classList.add("open"); daLoading = daLoad();
});
macSyncs.push(() => { if (appMode === "db" && dbCur) { dbRenderSegs(); dbUpdateVerseChips(); } }); // 화면 언어를 바꾸면 알약·절 표시 글자도 새 언어로
// ---- 삭제 ▾ → [작업 내용 지우기] (성경 DB 모드) ----
// 내가 고친 구절(DB 초안 = DB_KEY)만 지우고 원래 내용으로 되돌린다.
// 화면에 불러와 둔 성경 구절 모음 버튼(dbSegs · DB_SEL_KEY)과 위쪽 성경·장·절 선택은 그대로 둔다(버튼들은 [성경 구절 모음 지우기]로 따로 지움).
// 슬라이드 만들기 모드의 원고·백업·설정·번역 캐시는 건드리지 않는다. 홈페이지에 배포된 원본(bibleDB 폴더)은 읽기만 한다.
async function dbResetWork() {
  if (appMode !== "db") return;
  if (!window.BibleDB || !dbCur) { showToast("절을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.", true); return; }
  saveDbNow(); // 화면에서 막 고치던 글도 세어 보도록 먼저 저장
  const o = dbRead(), keys = Object.keys(o.d), unsent = keys.filter(k => dbIsUnsent(o, k)).length;
  if (!keys.length && !dbBroken) { showToast("고친 구절이 없어요. 지울 내용이 없어요."); return; }
  const msg = "고친 구절을 모두 지우고 원래 내용으로 되돌려요.\n\n· 내가 고친 구절 " + keys.length + "개(아직 안 보낸 것 " + unsent + "개)를 지워요.\n· 불러와 둔 성경 구절 모음 버튼과 위쪽 성경·장·절 선택은 그대로예요.\n· 슬라이드 만들기 모드의 원고·백업·설정도 그대로예요.\n\n지운 내용은 되돌릴 수 없어요. 아직 안 보낸 수정이 있으면 먼저 DB 코드 복사로 보내 두세요. 계속할까요?";
  if (!(await macConfirm(msg, { title: "작업 내용 지우기", ok: "지우기", danger: true }))) return;
  try { localStorage.removeItem(DB_KEY); } catch (e) { showToast("지우지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.", true); return; }
  dbBroken = false;
  const segs = dbSegs.map(g => Object.assign({}, g)), active = dbActive;
  dbCur = null; // 화면에 남은 고친 글이 다시 초안으로 저장되지 않게(다시 불러오는 동안 저장 멈춤)
  await dbGo({ segs, active }); // 같은 구절 모음을 원래 내용으로 바로 다시 그림
  showToast("고친 구절 " + keys.length + "개를 지우고 원래 내용으로 되돌렸어요.");
}
document.getElementById("dbResetBtn").addEventListener("click", dbResetWork);

// ---- 삭제 ▾ → [성경 구절 모음 지우기] (두 모드 모두) ----
// 화면에 불러와 둔 성경 구절 모음 버튼(위쪽 알약 · 불러오기 창의 바로가기)을 지운다. 지금 선택된(파란색) 버튼 하나만 남긴다.
// 내가 고친 구절(DB_KEY)·원고·백업·설정은 그대로. 성경 DB 모드에서는 남은 구절로 화면을 바로 다시 그린다.
async function dbClearSegs() {
  const segs = impShortSegs(); // 화면에 올라온 목록(없으면 마지막에 저장해 둔 목록)
  if (segs.length < 2) { showToast("지울 구절 모음 버튼이 없어요. (버튼이 하나뿐이면 그대로 둬요)"); return; }
  const act = Math.min(Math.max(0, dbSegs.length ? dbActive : ((dbLoadSel().active | 0))), segs.length - 1);
  const one = { en: segs[act].en, ch: segs[act].ch, v: segs[act].v, vEnd: segs[act].vEnd };
  const msg = "불러와 둔 성경 구절 모음 버튼 " + segs.length + "개 중, 지금 선택된 파란색 버튼 하나만 남기고 모두 없애요.\n\n· 내가 고친 구절은 그대로 있어요.\n· 원고·백업·설정도 그대로예요.\n\n계속할까요?";
  if (!(await macConfirm(msg, { title: "성경 구절 모음 지우기", ok: "구절 모음 지우기", danger: true }))) return;
  daQueue = [];
  if (appMode === "db" && window.BibleDB) { // dbCur가 null(구절을 불러오는 중)이어도 화면을 다시 그림: 안 그러면 목록만 줄고 조각은 그대로 남음. dbGo가 dbSeq를 올려서 진행 중이던 불러오기는 버려짐
    saveDbNow(); dbCur = null; // 고치던 글을 먼저 저장하고(불러오는 중이면 저장할 게 없어 건너뜀), 남은 구절로 화면을 다시 그림(저장된 구절 모음 위치는 dbGo가 갱신)
    await dbGo({ segs: [one], active: 0 });
  } else {
    try { localStorage.setItem(DB_SEL_KEY, JSON.stringify({ en: one.en, ch: one.ch, v: one.v, vEnd: one.vEnd, segs: [one], active: 0 })); }
    catch (e) { showToast("지우지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.", true); return; }
    if (dbSegs.length) { dbSegs = [one]; dbActive = 0; }
  }
  impRenderShort(); // 슬라이드 만들기의 바로가기 알약도 바로 맞춤
  showToast("성경 구절 모음 버튼을 지웠어요. 고친 구절은 그대로예요.");
}
document.getElementById("verseClearBtn").addEventListener("click", dbClearSegs);
// ---- 슬라이드 만들기 모드에서 성경 DB 구절 불러오기 ----
// 성경·장·시작 절·끝 절을 드롭다운으로 고른다(처음엔 아무것도 선택돼 있지 않음). 시작 절만 고르면 그 절 하나, 끝 절까지 고르면 그 사이 전부.
// 한 절이 여러 페이지면 드롭다운에는 "16 (a)", "16 (b)"로 나뉘어 보이지만, 조각에 붙는 표시는 "16a"로 저장하고 슬라이드에는 숫자(16)만 보인다(refDisplay).
// 내용이 없는 절은 드롭다운에서 흐리게 보이고 고를 수 없다. 고른 페이지는 원고 맨 뒤(기본) 또는 선택한 조각 바로 아래에 조각으로 들어간다(언어별 칸에 각 언어 글이 들어가고, N번 조각 = N번 슬라이드). 기존 원고는 그대로 두고, 넣기 직전 상태는 자동 백업.
const impOverlay = document.getElementById("impOverlay"), impBook = document.getElementById("impBook"), impChap = document.getElementById("impChap"),
      impFrom = document.getElementById("impFrom"), impTo = document.getElementById("impTo"), impAllBtn = document.getElementById("impAll"),
      impSum = document.getElementById("impSum"), impGo = document.getElementById("impGo"), impPrev = document.getElementById("impPrev");
let impSeq = 0, impInited = false, impSel = null, impLoading = null, impLoaded = false;
let impItems = [];  // 가져올 수 있는 페이지들(내용 있음): { page, ref, label }
let impCells = [];  // 드롭다운 항목 전체(내용 없는 절 포함), 순서대로: { label, item(impItems 번호, 없으면 -1), title }
const pageHas = p => !!(p && (p.Kor || p.Chn || p.Eng || p.Ind));
const impMark = i => i < 26 ? String.fromCharCode(97 + i) : String(i + 1);                    // a, b, c … (26쪽을 넘으면 숫자)
const impLabel = (v, i, n) => n < 2 ? String(v) : v + (i < 26 ? impMark(i) : "-" + (i + 1));  // 조각에 저장하는 표시: 16a
const impShow = (v, i, n) => n < 2 ? String(v) : v + " (" + impMark(i) + ")";                 // 드롭다운에 보이는 표시: 16 (a)
const impIsEmpty = val => val !== "" && !!impCells[+val] && impCells[+val].item < 0;
function impFill(sel, placeholder) {
  sel.textContent = "";
  const ph = document.createElement("option"); ph.value = ""; ph.textContent = placeholder; sel.appendChild(ph);
  impCells.forEach((c, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = c.label; if (c.title) o.title = c.title; sel.appendChild(o); });
  sel.value = "";
}
function impRange() { // 고른 범위 [처음 항목 번호, 끝 항목 번호] (시작 절을 안 골랐으면 null)
  if (impFrom.value === "") return null;
  const a = +impFrom.value, b = impTo.value === "" ? a : +impTo.value;
  return [Math.min(a, b), Math.max(a, b)];
}
function impPicked() {
  const r = impRange();
  return r ? impCells.slice(r[0], r[1] + 1).filter(c => c.item >= 0).map(c => impItems[c.item]) : [];
}
// ---- 바로가기: 성경 DB 모드에서 편집 중인 구절 알약을 눌러 그 구절을 한 번에 고름 ----
// 화면에 떠 있는 구절(dbSegs)이 있으면 그것을, 이번에 DB 모드를 안 열었으면 마지막에 저장해 둔 구절 목록(DB_SEL_KEY)을 보여 준다. 한 번도 DB 모드를 쓴 적이 없으면 숨김.
function impShortSegs() {
  if (dbSegs.length) return dbSegs;
  let raw = null; try { raw = localStorage.getItem(DB_SEL_KEY); } catch (e) { /* 저장소를 못 쓰면 바로가기 없음 */ }
  if (!raw) return [];
  const s = dbLoadSel();
  return s.segs || [{ en: s.en, ch: s.ch, v: s.v, vEnd: s.vEnd }];
}
const impCellNum = c => parseInt(c.label, 10) || 0; // "16" · "16 (a)" · "16-18" → 16
function impRenderShort() {
  const box = document.getElementById("impShort"), list = document.getElementById("impShortList");
  const segs = impShortSegs();
  list.textContent = ""; box.hidden = !segs.length;
  segs.forEach(s => {
    const b = document.createElement("button"); b.type = "button"; b.className = "imp-chip"; b.textContent = dbSegName(s);
    b.title = "눌러서 이 구절을 고르기"; b.dataset.en = s.en; b.dataset.ch = s.ch; b.dataset.v = s.v; b.dataset.vEnd = s.vEnd;
    b.addEventListener("click", () => impPickSeg(s));
    list.appendChild(b);
  });
  impSyncShort();
}
function impSyncShort() { // 지금 고른 범위와 같은 알약만 진하게
  const list = document.getElementById("impShortList"); if (!list) return;
  const r = impRange(), a = r && impCells[r[0]], z = r && impCells[r[1]];
  list.querySelectorAll(".imp-chip").forEach(b => b.classList.toggle("active", !!a && !!z && b.dataset.en === impBook.value && +b.dataset.ch === (+impChap.value || 1) && +b.dataset.v === impCellNum(a) && +b.dataset.vEnd === impCellNum(z)));
}
async function impPickSeg(s) {
  impBook.value = s.en; fillNum(impChap, BibleDB.book(s.en).chapters, s.ch);
  impLoading = impLoad(); await impLoading;
  if (impBook.value !== s.en || (+impChap.value || 1) !== s.ch) return; // 기다리는 사이 다른 장을 골랐으면 그만둠
  const idx = impCells.map((c, i) => c.item >= 0 && impCellNum(c) >= s.v && impCellNum(c) <= s.vEnd ? i : -1).filter(i => i >= 0);
  if (!idx.length) { showToast("이 구절에는 아직 불러올 내용이 없어요.", true); return; }
  impFrom.value = String(idx[0]); impTo.value = String(idx[idx.length - 1]); impUpdateSum();
}
function impUpdateSum() {
  macSyncs.forEach(f => f()); // 코드로 값을 바꿨을 때 드롭다운 글자도 맞춤
  impSyncShort();
  const picks = impPicked();
  if (!impItems.length) return;
  if (!picks.length) { impSum.textContent = impRange() ? "고른 범위에 내용이 있는 절이 없어요." : "절을 골라 주세요."; impPrev.textContent = ""; impGo.disabled = true; return; }
  const first = picks[0].label, last = picks[picks.length - 1].label, bk = BibleDB.book(impBook.value), nm = bkName(bk) || impBook.value;
  impSum.textContent = nm + " " + impChap.value + ":" + (picks.length > 1 ? first + " ~ " + last : first) + " · " + picks.length + "개 조각";
  const p0 = picks[0].page, tx = (p0.Kor || p0.Eng || p0.Chn || p0.Ind || "").replace(/\s+/g, " ").trim();
  impPrev.textContent = tx.length > 72 ? tx.slice(0, 72) + "…" : tx; // 첫 절 미리보기
  impGo.disabled = false;
}
async function impLoad() {
  const my = ++impSeq, en = impBook.value, ch = +impChap.value || 1;
  impSel = { en, ch }; impItems = []; impCells = []; impLoaded = false; impSum.textContent = "불러오는 중..."; impPrev.textContent = ""; impGo.disabled = true; impAllBtn.disabled = true;
  impFill(impFrom, "시작 절 선택"); impFill(impTo, "끝 절 선택"); macSyncs.forEach(f => f());
  try { await BibleDB.load(en, ch); } catch (e) { /* 장 파일이 없으면 초안만 보임 */ }
  if (my !== impSeq) return; // 그 사이 다른 장을 골랐으면 이 결과는 버림
  const d = dbRead().d, by = new Map(), pre = en + "|" + ch + "|";
  BibleDB.rows(en, ch).forEach(r => { if (!by.has(r.Verse)) by.set(r.Verse, []); by.get(r.Verse).push({ Kor: r.Kor || "", Chn: r.Chn || "", Eng: r.Eng || "", Ind: r.Ind || "", ChnVerseEnd: r.ChnVerseEnd || 0 }); });
  Object.keys(d).forEach(k => { const v = k.startsWith(pre) ? parseInt(k.slice(pre.length), 10) : 0; if (v > 0) by.set(v, d[k] || []); }); // 초안이 있으면 초안이 우선(dbSource와 같은 규칙)
  let top = 0; try { top = +BibleDB.verses(en, ch) || 0; } catch (e) { /* 절 수를 모르면 내용이 있는 마지막 절까지만 */ }
  by.forEach((pgs, v) => { if (pgs.some(pageHas)) top = Math.max(top, v); });
  let filled = 0;
  for (let v = 1; v <= top; v++) {
    const pgs = (by.get(v) || []).filter(pageHas);
    if (!pgs.length) { impCells.push({ label: String(v), item: -1, title: "아직 데이터가 없어요" }); continue; }
    filled++;
    pgs.forEach((p, i) => {
      const rangeEnd = p.ChnVerseEnd > v ? p.ChnVerseEnd : 0;
      const label = rangeEnd ? v + "-" + rangeEnd : impShow(v, i, pgs.length);
      const refLabel = rangeEnd ? v + "~" + rangeEnd : impLabel(v, i, pgs.length);
      const item = impItems.push({ page: p, ref: bibleRefKey(en, ch, refLabel), label }) - 1;
      impCells.push({ label, item, title: (p.Kor || p.Eng || p.Chn || p.Ind).replace(/\s+/g, " ").slice(0, 80) });
    });
  }
  impFill(impFrom, "시작 절 선택"); impFill(impTo, "끝 절 선택");
  dbChapSeen.set(en + "|" + ch, filled);
  impLoaded = true;
  if (impItems.length) { impAllBtn.disabled = false; impSum.textContent = "절을 골라 주세요."; impUpdateSum(); macSyncs.forEach(f => f()); }
  else { impSum.textContent = "이 장에는 아직 불러올 내용이 없어요."; impGo.disabled = true; }
}
// ---- 넣을 위치: "원고 맨 뒤"(기본) · "선택한 조각 아래" ----
// 기준 조각 = 눌러 고른 성경 줄 → Ctrl/⌘+클릭으로 고른 조각 → 마지막으로 커서가 있던 조각 순서. 줄(슬라이드) 단위로 그 줄 바로 아래에 들어간다.
let impAnchor = null, impLastBox = null, impWhere = "end";
left.addEventListener("focusin", e => { const b = e.target.closest && e.target.closest(".box"); if (b) impLastBox = b; });
function impFindAnchor() { // {box, explicit}: explicit = 사용자가 줄을 일부러 골라 둔 경우
  if (refSelBox && refSelBox.isConnected) return { box: refSelBox, explicit: true };
  const pk = [...picked].filter(b => b.isConnected);
  if (pk.length) { const rows = buildRowMap(); pk.sort((x, y) => rowIndexOf(x, rows) - rowIndexOf(y, rows)); return { box: pk[pk.length - 1], explicit: true }; }
  if (impLastBox && impLastBox.isConnected && left.contains(impLastBox)) return { box: impLastBox, explicit: false };
  return { box: null, explicit: false };
}
function impWhereSync() {
  const seg = document.getElementById("impWhereSeg"), aft = seg.querySelector('[data-where="after"]');
  const i = impAnchor && impAnchor.isConnected ? rowIndexOf(impAnchor) : -1;
  aft.disabled = i < 0;
  aft.textContent = i < 0 ? "선택한 조각 아래" : "슬라이드 " + (i + 1) + " 아래";
  aft.title = i < 0 ? "원고에서 조각을 하나 고르거나 커서를 두면 그 아래에 넣을 수 있어요" : "슬라이드 " + (i + 1) + " 바로 아래에 넣어요";
  if (i < 0) impWhere = "end";
  seg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.where === impWhere));
  impGo.textContent = impWhere === "after" ? "선택한 조각 아래에 넣기" : "원고 뒤에 넣기";
}
// 줄 i 아래에 넣을 자리: s = 몇 번째 구간(성경 줄로 나뉜 덩어리), pre = 그 구간에서 앞에 남길 줄 수
function impTarget(rows, i) {
  let s = 0, start = 0;
  for (let k = 0; k < i; k++) if (rows[k].anchor) { s++; start = k + 1; }
  if (rows[i].anchor) return { s: s + 1, pre: 0 };
  return { s, pre: i - start + 1 };
}
function impInsertIndex(refs, t) { // 한 언어 칸(조각 목록)에서 실제로 끼워 넣을 위치
  const anc = []; refs.forEach((r, k) => { if (r) anc.push(k); });
  const start = t.s === 0 ? 0 : (anc[t.s - 1] === undefined ? refs.length : anc[t.s - 1] + 1);
  if (t.pre === 0) return start;
  const end = anc[t.s] === undefined ? refs.length : anc[t.s];
  return Math.min(start + t.pre, end);
}
function impImport() {
  const pickItems = impPicked(), picks = pickItems.map(x => x.page);
  if (!picks.length) return;
  const rows0 = buildRowMap(), at = impWhere === "after" && impAnchor && impAnchor.isConnected ? rowIndexOf(impAnchor, rows0) : -1;
  const tgt = at >= 0 ? impTarget(rows0, at) : null;
  const before = serializeState(); if (textCount(before) > 0) pushBackup(before, "성경 불러오기 직전", true);
  pushUndo("성경 불러오기");
  const map = columnsToMap(), out = {}, newOwn = {}, oldOwn = readOwnRefs(), insAt = {};
  LANGS.forEach(({ code }) => {
    let base = (map[code] || []).slice(), refs = base.map((_, k) => (oldOwn[code] || [])[k] || "");
    const add = picks.map(p => p[DB_FIELD[code]] || ""), addRefs = pickItems.map(x => x.ref);
    if (!tgt) {
      while (base.length && !NON_BLANK.test(base[base.length - 1]) && !refs[refs.length - 1]) { base.pop(); refs.pop(); } // 맨 뒤의 빈 조각은 버리고
      insAt[code] = base.length;
      base = base.concat(add); refs = refs.concat(addRefs);                  // 성경 조각은 모든 언어 칸의 맨 뒤에 붙임(기준점이라 같은 줄에 옴)
    } else {
      const idx = impInsertIndex(refs, tgt); insAt[code] = idx;               // 선택한 줄 아래: 그 구간을 둘로 나눠 사이에 끼움
      base.splice(idx, 0, ...add); refs.splice(idx, 0, ...addRefs);
    }
    out[code] = base; newOwn[code] = refs;                                    // 기존 표시는 그대로, 새 조각엔 "책 장:절" 표시
  });
  fillColumns(out, true);
  applyOwnRefs(newOwn);
  const total = buildRowMap().length, n = picks.length, first = tgt ? at + 1 : Math.max(0, total - n);
  if (tgt) { while (slideOpts.length < rows0.length) slideOpts.push({ size: 0, align: "" }); slideOpts.splice(first, 0, ...picks.map(() => ({ size: 0, align: "" }))); } // 뒤 슬라이드의 글자 크기·정렬이 같이 밀리게
  for (let k = 0; k < total; k++) if (!slideOpts[k]) slideOpts[k] = { size: 0, align: "" };
  for (let k = first; k < first + n && k < total; k++) slideOpts[k].align = dbAlign; // 새 성경 슬라이드는 성경 DB 모드 정렬(기본 오른쪽)로
  syncSlides(); refreshInfo(); saveStateDebounced();
  impOverlay.classList.remove("open");
  showToast(tgt ? n + "개 조각을 슬라이드 " + (at + 1) + " 아래에 넣었어요." : n + "개 조각을 원고 뒤에 넣었어요.");
  const col = left.querySelector(".col"), box = col && col.querySelectorAll(":scope > .box")[insAt[col.dataset.lang]];
  if (box) { box.scrollIntoView({ behavior: smoothBehavior(), block: "center" }); flash(box); }
}
function pkImpCtx() { // 성경 불러오기 창이 쓰는 선택기 값 묶음
  return { book: impBook, chap: impChap, from: impFrom, to: impTo, cells: () => impCells, loaded: () => impLoaded, range: impRange, update: impUpdateSum,
    all: () => impAllBtn.click(), unit: "절", allText: "장 전체", emptyMsg: "이 장에는 아직 불러올 내용이 없어요." };
}
function impInit() {
  if (impInited) return; impInited = true;
  BibleDB.books.forEach(b => { const o = document.createElement("option"); o.value = b.en; o.textContent = b.no + ". " + b.ko + " (" + b.en + ")"; impBook.appendChild(o); });
  // 성경(검색) → 장(번호판) → 절(번호판) 순서로 고르면 다음 창이 자동으로 열림. 열어 보니 비어 있던 장·내용 없는 절은 흐리게 + 고를 수 없음
  let chapBtn = null, verseBtn = null;
  const afterChap = () => { const seq = impSeq; Promise.resolve(impLoading).then(() => { if (seq === impSeq && impOverlay.classList.contains("open") && !pkClose) verseBtn.pkOpen(); }); };
  pkMake([impBook], () => { const b = impBook.value ? BibleDB.book(impBook.value) : null; return { text: b ? bkName(b) : "성경 선택", ph: !b }; }, 118, close => pkBookMenu(close, () => chapBtn.pkOpen())).title = "성경 고르기 (이름·영어·번호로 검색)";
  chapBtn = pkMake([impChap], () => ({ text: impChap.value ? impChap.value + "장" : "장", ph: !impChap.value }), 64, close => pkChapMenu(close, afterChap)); chapBtn.title = "장 고르기";
  verseBtn = pkMake([impFrom, impTo], () => {
    if (impFrom.value === "" || !impCells[+impFrom.value]) return { text: impLoaded || !impSeq ? "절 선택" : "불러오는 중…", ph: true };
    const a = impCells[+impFrom.value].label, b = impTo.value === "" || !impCells[+impTo.value] ? a : impCells[+impTo.value].label;
    return { text: a === b ? a + "절" : a + " ~ " + b + "절" };
  }, 108, pkVerseMenu); verseBtn.title = "절 고르기 (시작 절 → 끝 절)";
  impBook.addEventListener("change", () => { fillNum(impChap, BibleDB.book(impBook.value).chapters, 1); impLoading = impLoad(); });
  impChap.addEventListener("change", () => { impLoading = impLoad(); });
  impFrom.addEventListener("change", () => { // 시작 절을 고르면 끝 절이 비었거나 시작보다 앞일 때 같은 절로 맞춤(= 한 절만)
    if (impFrom.value === "") impTo.value = "";
    else if (impTo.value === "" || +impTo.value < +impFrom.value) impTo.value = impFrom.value;
    impUpdateSum();
  });
  impTo.addEventListener("change", () => { // 끝 절이 시작보다 앞이면 시작도 그 절로 끌어옴
    if (impTo.value !== "" && (impFrom.value === "" || +impTo.value < +impFrom.value)) impFrom.value = impTo.value;
    impUpdateSum();
  });
  impAllBtn.addEventListener("click", () => { // 장 전체: 내용이 있는 첫 항목 ~ 마지막 항목
    const has = impCells.map((c, i) => c.item >= 0 ? i : -1).filter(i => i >= 0);
    if (!has.length) return;
    impFrom.value = String(has[0]); impTo.value = String(has[has.length - 1]); impUpdateSum();
  });
  impGo.addEventListener("click", impImport);
  document.getElementById("impWhereSeg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.disabled) return; impWhere = b.dataset.where; impWhereSync(); });
  const close = () => impOverlay.classList.remove("open");
  document.getElementById("impClose").addEventListener("click", close);
  impOverlay.addEventListener("click", e => { if (e.target === impOverlay) close(); });
}
document.getElementById("bibImpBtn").addEventListener("click", () => {
  if (!window.BibleDB) { showToast("bibleDB 폴더를 찾지 못했어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더가 있어야 해요.", true); return; }
  impInit();
  const sel = impSel || dbLoadSel();
  impBook.value = sel.en; fillNum(impChap, BibleDB.book(sel.en).chapters, sel.ch);
  const an = impFindAnchor(); impAnchor = an.box; impWhere = an.explicit ? "after" : "end"; impWhereSync(); // 줄을 일부러 골라 둔 때만 처음부터 "아래"로, 커서만 있으면 맨 뒤(전과 같음)
  impRenderShort();
  impOverlay.classList.add("open"); impLoad();
});

// 모드 전환: 어느 쪽이든 지금 모드의 내용을 먼저 저장한 뒤 바꾼다. 두 모드의 저장 공간은 완전히 따로다.
// 모드마다 보던 자리(왼쪽·오른쪽 스크롤, 커서가 있던 조각)를 기억했다가 돌아오면 그대로 복원
const viewSnap = { slide: null, db: null };
function captureView() {
  const ae = document.activeElement; let focus = null;
  if (ae && ae.tagName === "TEXTAREA" && left.contains(ae)) {
    const box = ae.closest(".box"), col = box && box.parentElement;
    if (col) focus = { lang: col.dataset.lang, idx: [...col.querySelectorAll(":scope > .box")].indexOf(box), s: ae.selectionStart, e: ae.selectionEnd };
  }
  return { lt: left.scrollTop, ll: left.scrollLeft, rt: right.scrollTop, rl: right.scrollLeft, focus };
}
function restoreView(v) {
  if (!v) return;
  const apply = () => { left.scrollTop = v.lt; left.scrollLeft = v.ll; right.scrollTop = v.rt; right.scrollLeft = v.rl; };
  requestAnimationFrame(() => requestAnimationFrame(() => {
    apply();
    if (v.focus) { // 커서가 있던 조각에 다시 커서를 둠(스크롤은 그대로)
      const col = left.querySelector('.col[data-lang="' + v.focus.lang + '"]'), box = col && col.querySelectorAll(":scope > .box")[v.focus.idx];
      if (box && !box.dataset.ref) { box._ta.focus({ preventScroll: true }); try { box._ta.setSelectionRange(v.focus.s, v.focus.e); } catch (err) { /* 무시 */ } }
    }
    apply();
  }));
  setTimeout(() => { if (Math.abs(left.scrollTop - v.lt) > 2 || Math.abs(right.scrollTop - v.rt) > 2) { left.scrollTop = v.lt; left.scrollLeft = v.ll; right.scrollTop = v.rt; right.scrollLeft = v.rl; } }, 300); // 글꼴·높이가 늦게 잡혀 위치가 밀렸을 때 한 번 더
}
const dbGuideOverlay = document.getElementById("dbGuideOverlay");
// 성경 DB 사용 안내: 처음 DB 모드에 들어갈 때 딱 한 번만 저절로 열린다(그 뒤로는 위쪽 "ℹ️ 사용 안내" 버튼으로만).
// 키는 "로컬 데이터 지우기"가 지우는 subtitleTool_ 계열이 아니라서, 지운 뒤에도 다시 뜨지 않는다.
const DB_GUIDE_SEEN_KEY = "subtitleDbGuideSeen";
function dbGuideFirstTime() {
  try {
    if (localStorage.getItem(DB_GUIDE_SEEN_KEY) === "1") return;
    localStorage.setItem(DB_GUIDE_SEEN_KEY, "1");
  } catch (e) { return; } // 저장소를 못 쓰면 매번 뜨지 않도록 아예 띄우지 않음
  dbGuideOverlay.classList.add("open");
}
// 위쪽 안내 버튼: 슬라이드 만들기 = "ℹ️ 시작 안내"(원래대로), 성경 DB = "ℹ️ 사용 안내"
function syncGuideBtn() {
  const b = document.getElementById("patchReopenBtn"), db = appMode === "db";
  b.innerHTML = (typeof icon === "function" ? icon("info") : "") + (db ? "사용 안내" : "시작 안내");
  b.title = db ? "성경 DB 작업 안내(수정한 내용 보내는 법, 로컬 데이터 등)를 다시 봐요" : "사용법 · 번역 체험 · 최신 패치노트 · 개발자 노트";
}
document.getElementById("dbGuideClose").addEventListener("click", () => dbGuideOverlay.classList.remove("open"));
dbGuideOverlay.addEventListener("click", e => { if (e.target === dbGuideOverlay) dbGuideOverlay.classList.remove("open"); });
function setMode(m) {
  if (m === appMode || !stateReady) return;
  viewSnap[appMode] = captureView(); clearRefSel();
  if (appMode === "db" || stateDirty) saveStateNow(); // 슬라이드 모드는 바뀐 게 있을 때만 저장(전체 원고를 다시 직렬화·백업하는 일이 가장 무거움). 고치면 stateDirty가 켜지고 400ms 뒤 저장되므로 빠뜨리는 변경은 없음
  try {
  if (m === "db") {
    if (!window.BibleDB) { showToast("bibleDB 폴더를 찾지 못해 DB 모드를 열 수 없어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더를 두세요.", true); return; }
    dbSlideSnap = { opts: slideOpts, map: columnsToMap(), refs: readOwnRefs() };
    slideAlignSnap = defaultAlign;
    slideLangSnap = { order: [...langOrder], hidden: new Set(hiddenSet), paren: new Set(parenSet) };
    appMode = "db"; dbRoot.dataset.mode = "db"; slideOpts = [];
    setDefaultAlign(dbAlign); // 성경 DB 모드 기본 정렬 = 오른쪽
    dbLangApply();            // 성경 DB 모드 자기만의 언어 순서·설정(기본: 영어·한국어·중국어·인니어)
    lockDbLangOrder(true);
    dbGo(dbLoadSel()).then(() => restoreView(viewSnap.db));
    dbGuideFirstTime();
  } else {
    dbSeq++; dbCur = null; appMode = "slide"; dbRoot.dataset.mode = "slide"; dbRefSrc = null; setRefTags("");
    const sn = dbSlideSnap || { opts: [], map: {} };
    if (slideLangSnap) { langOrder = [...slideLangSnap.order]; hiddenSet = new Set(slideLangSnap.hidden); parenSet = new Set(slideLangSnap.paren); } // 슬라이드 만들기의 언어 설정으로 되돌림
    lockDbLangOrder(false);
    slideOpts = sn.opts; setDefaultAlign(slideAlignSnap); fillColumns(sn.map); applyOwnRefs(sn.refs || {}); refreshInfo();
    restoreView(viewSnap.slide);
  }
  } finally { // 위 작업 중 어디서 오류가 나도 버튼 색(선택 표시)과 안내 버튼 글자는 항상 지금 모드를 따라가게
    document.querySelectorAll("#modeSeg button").forEach(b => b.classList.toggle("active", b.dataset.mode === appMode));
    syncGuideBtn();
  }
}
// 누르는 즉시 버튼 모양과 커서부터 바꾸고, 무거운 전환(조각·슬라이드를 다시 만드는 일)은 한 프레임 뒤에 한다: 누른 뒤 화면이 멈춘 것처럼 보이던 시간을 줄임
// 주소 끝에 ?perf=1 을 붙이면 전환에 걸린 시간을 콘솔에 찍어 줌(어느 구간이 느린지 확인용)
let modeBusy = false;
function setModeSoon(m) {
  if (m === appMode || !stateReady || modeBusy) return;
  modeBusy = true;
  document.querySelectorAll("#modeSeg button").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
  document.documentElement.classList.add("mode-busy");
  requestAnimationFrame(() => setTimeout(() => {
    const t0 = performance.now();
    try { setMode(m); } finally {
      modeBusy = false; document.documentElement.classList.remove("mode-busy");
      if (/[?&]perf=1/.test(location.search)) { try { console.info("[성능] 모드 전환(" + m + ") 동기 구간 " + Math.round(performance.now() - t0) + "ms"); } catch (e) { /* 무시 */ } }
    }
  }, 0));
}
document.querySelectorAll("#modeSeg button").forEach(b => b.addEventListener("click", () => setModeSoon(b.dataset.mode)));

// 성경 DB 모드에 처음 들어갈 때 기다리지 않도록: 페이지가 한가해지면 "마지막으로 보던 구절"의 장 파일만 미리 읽어 둔다(성경 전체가 아니라 그 장 하나씩).
// BibleDB.load는 같은 장을 한 번만 읽고 결과를 기억하므로, 나중에 dbGo가 같은 장을 부르면 이미 받아 둔 것을 곧바로 씀. 파일이 없어도 조용히 무시.
(function prefetchLastChapter() {
  if (!window.BibleDB) return;
  const run = () => {
    try {
      const s = dbLoadSel(), segs = s.segs && s.segs.length ? s.segs : [s], seen = new Set();
      segs.forEach(g => { const k = g.en + "|" + g.ch; if (seen.has(k) || seen.size >= 5) return; seen.add(k); BibleDB.load(g.en, g.ch).catch(() => {}); });
    } catch (e) { /* 미리 읽기는 못 해도 괜찮음: 들어갈 때 읽음 */ }
  };
  if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 2500 }); else setTimeout(run, 800);
})();
;

/* ===== src/07-bible-copy.js ===== */

// ---- DB 코드 복사: {Bible:"John",Chapter:3,Verse:16,Page:1,Kor:"",Chn:"",Eng:"",Ind:""}, 형식 ----
const dbCodeOverlay = document.getElementById("dbCodeOverlay"), dbCodeText = document.getElementById("dbCodeText"),
      dbCodeSub = document.getElementById("dbCodeSub"), dbScopeSeg = document.getElementById("dbScopeSeg");
const jq = JSON.stringify; // 따옴표·줄바꿈을 코드에 안전하게 넣기
function dbLine(en, ch, v, i, p) {
  const rangeEnd = p.ChnVerseEnd > v ? ",ChnVerseEnd:" + p.ChnVerseEnd : "";
  return "  {Bible:" + jq(en) + ", Chapter:" + ch + ", Verse:" + v + ", Page:" + (i + 1) + ",\n"
    + "    Kor:" + jq(p.Kor || "") + ",\n"
    + "    Chn:" + jq(p.Chn || "") + ",\n"
    + "    Eng:" + jq(p.Eng || "") + ",\n"
    + "    Ind:" + jq(p.Ind || "") + rangeEnd + "\n"
    + "  },";
}
function dbChapterEntries(en, ch) { // [[절, 페이지들]...] — 절마다 초안이 있으면 초안, 없으면 장 파일 내용
  const by = new Map();
  BibleDB.rows(en, ch).forEach(r => { if (!by.has(r.Verse)) by.set(r.Verse, []); by.get(r.Verse).push({ Kor: r.Kor, Chn: r.Chn, Eng: r.Eng, Ind: r.Ind, ChnVerseEnd: r.ChnVerseEnd || 0 }); });
  const pre = en + "|" + ch + "|", d = dbRead().d;
  Object.keys(d).forEach(k => { if (k.startsWith(pre)) by.set(parseInt(k.slice(pre.length), 10), d[k]); });
  return [...by.entries()].filter(e => e[1].length).sort((a, b) => a[0] - b[0]);
}
// 아직 안 보낸 수정 모으기: 절마다 "마지막 수정 시각"(o.t)과 "보냈다고 표시한 시각"(o.s)을 견줘, 수정이 더 나중인(또는 보낸 기록이 없는) 절만
// 날짜와 상관없이 책·장·절 순서로 모아 장별로 묶어 보여 줌. [보냈어요]를 누르면 그 절들의 o.s가 지금 시각으로 찍힘 → 다시 고친 절만 다시 모임
const dbInclSent = document.getElementById("dbInclSent"), dbInclWrap = document.getElementById("dbInclWrap"), dbSentBtn = document.getElementById("dbSentBtn");
function dbToday() { const t = new Date(), p = x => String(x).padStart(2, "0"); return t.getFullYear() + "-" + p(t.getMonth() + 1) + "-" + p(t.getDate()); }
function dbUnsentList() { // {list:[{en,ch,v,pages,unsent}], unsent: 안 보낸 절 수, sent: 보냈다고 표시한 절 수}
  const o = dbRead(), incl = dbInclSent.checked;
  const order = new Map(); BibleDB.books.forEach((b, i) => order.set(b.en, +b.no > 0 ? +b.no : i + 1));
  const list = []; let unsent = 0, sent = 0;
  Object.keys(o.d).forEach(k => {
    const q = k.split("|"), un = dbIsUnsent(o, k);
    if (un) unsent++; else sent++;
    if (un || incl) list.push({ en: q[0], ch: +q[1], v: +q[2], pages: o.d[k], unsent: un });
  });
  list.sort((a, b) => (order.get(a.en) || 999) - (order.get(b.en) || 999) || a.ch - b.ch || a.v - b.v);
  return { list, unsent, sent };
}
function buildDbUnsentCode() { // 설명 글(주석) 없이, 그대로 붙여 넣어 갱신할 항목만 책·장·절 순서로
  const out = [];
  dbUnsentList().list.forEach(x => x.pages.forEach((p, i) => out.push(dbLine(x.en, x.ch, x.v, i, p)))); // 내용을 비운 절(pages 없음)은 코드로 나타낼 수 없어 넣지 않음
  return out.join("\n");
}
// (DB 코드 복사 창에서 쓰는 도우미)
let dbScope = "cur"; // dbScope: "cur"(지금 보고 있는 절) | "unsent"(아직 안 보낸 것)
const dcFilled = p => p && (p.Kor || p.Chn || p.Eng || p.Ind);
function dcEntries(en, ch) { return dbChapterEntries(en, ch).map(([v, pages]) => [v, pages.map((p, i) => ({ p, i })).filter(x => dcFilled(x.p))]).filter(e => e[1].length); }
function dcKey(en, ch, v, i) { return en + "|" + ch + "|" + v + "|" + i; }
// 지금 화면에 올라와 있는 절 전부(여러 절·여러 장·여러 성경을 함께 올렸으면 그 모두, 내용이 있는 모든 페이지)의 선택 키 집합
function dbCurSel() {
  const s = dbCur, sel = new Set(); if (!s) return sel;
  const cache = new Map();
  (s.units || []).forEach(u => {
    const ck = u.en + "|" + u.ch; if (!cache.has(ck)) cache.set(ck, new Map(dcEntries(u.en, u.ch)));
    const pgs = cache.get(ck).get(u.v); if (pgs) pgs.forEach(({ i }) => sel.add(dcKey(u.en, u.ch, u.v, i)));
  });
  return sel;
}
function dbCurLabel() { // "요한복음 3:16" 또는 여러 절이면 "요한복음 3:16~18", 여러 구절을 함께 올렸으면 "요한복음 3:16~18 · 로마서 5:8"
  const s = dbCur; if (!s || !window.BibleDB) return "";
  return (s.segs || [s]).map(g => BibleDB.book(g.en).ko + " " + g.ch + ":" + g.v + (g.vEnd > g.v ? "~" + g.vEnd : "")).join(" · ");
}
const dbCurMulti = () => !!(dbCur && (dbCur.units ? dbCur.units.length > 1 : dbCur.vEnd > dbCur.v)); // 절이 둘 이상 올라와 있는지
function dcBuildPickCode(sel) {
  const order = new Map(); BibleDB.books.forEach((b, i) => order.set(b.en, +b.no > 0 ? +b.no : i + 1));
  const items = [...sel].map(k => { const q = k.split("|"); return { en: q[0], ch: +q[1], v: +q[2], i: +q[3] }; })
    .sort((a, b) => (order.get(a.en) || 999) - (order.get(b.en) || 999) || a.ch - b.ch || a.v - b.v || a.i - b.i);
  if (!items.length) return "";
  const cache = new Map(), pageOf = x => {
    const ck = x.en + "|" + x.ch; if (!cache.has(ck)) cache.set(ck, new Map(dbChapterEntries(x.en, x.ch)));
    const pages = cache.get(ck).get(x.v); return pages && pages[x.i];
  };
  const out = [];
  items.forEach(x => {
    const p = pageOf(x); if (!p) return;
    out.push(dbLine(x.en, x.ch, x.v, x.i, p));
  });
  return out.join("\n");
}
function buildDbCode() {
  saveDbNow(); // 지금 화면의 내용까지 초안에 반영한 뒤 뽑음
  return dbScope === "unsent" ? buildDbUnsentCode() : dcBuildPickCode(dbCurSel());
}
function refreshDbCode() {
  const code = buildDbCode();
  dbCodeText.value = code;
  if (dbScope === "unsent") {
    const r = dbUnsentList();
    dbCodeSub.textContent = r.unsent
      ? "아직 안 보낸 수정 " + r.unsent + "절을 날짜와 상관없이 모두 모았어요. 복사해서 관리자 이메일(" + APP_CONFIG.adminEmail + ") 혹은 카카오톡으로 보낸 뒤 [보냈어요]를 눌러 주세요. 보낸 뒤 다시 고친 절은 다시 모여요."
        + (dbInclSent.checked && r.sent ? " (이미 보낸 " + r.sent + "절 포함)" : "")
      : "아직 안 보낸 수정이 없어요 ✓" + (!r.sent ? "" : dbInclSent.checked ? " (아래는 이미 보낸 " + r.sent + "절이에요)" : " (이미 보낸 " + r.sent + "절은 [보낸 것도 포함]을 체크하면 다시 볼 수 있어요)");
    dbSentBtn.disabled = !r.unsent;
  } else {
    const cs = dbCurLabel();
    dbCodeSub.textContent = "지금 보고 있는 " + (dbCurMulti() ? "절들 " : "절 ") + cs + "의 코드예요. 복사해서 관리자 이메일(" + APP_CONFIG.adminEmail + ") 혹은 카카오톡으로 보내 주세요."
      + (code ? "" : (dbCurMulti() ? " (이 절들에는 내용이 없어요)" : " (이 절에는 내용이 없어요)"));
  }
}
function dbSetScope(sc) {
  dbScope = sc; dbInclWrap.hidden = sc !== "unsent"; dbSentBtn.hidden = sc !== "unsent";
  dbScopeSeg.querySelectorAll("button").forEach(x => x.classList.toggle("active", x.dataset.scope === sc));
  refreshDbCode();
}
document.getElementById("dbCodeBtn").addEventListener("click", () => {
  if (dbBroken) { showToast("DB 초안을 읽지 못하는 상태라 코드를 만들지 않아요. 원본은 브라우저에 보관돼 있어요.", true); return; }
  if (!dbCur) { showToast("절을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.", true); return; }
  saveDbNow();
  dbInclSent.checked = false;
  dbSetScope("cur"); // 열 때마다 지금 보고 있는 절부터
  dbCodeOverlay.classList.add("open");
});
dbScopeSeg.querySelectorAll("button").forEach(b => b.addEventListener("click", () => dbSetScope(b.dataset.scope)));
dbInclSent.addEventListener("change", refreshDbCode);
dbSentBtn.addEventListener("click", () => {
  if (dbBroken) { showToast("DB 초안을 읽지 못하는 상태라 표시하지 않아요. 원본은 브라우저에 보관돼 있어요.", true); return; }
  saveDbNow(); // 지금 화면의 내용까지 먼저 반영
  const targets = dbUnsentList().list.filter(x => x.unsent);
  if (!targets.length) { showToast("보냈다고 표시할 절이 없어요.", true); return; }
  try {
    const o = dbRead(), now = Date.now();
    targets.forEach(x => { const k = x.en + "|" + x.ch + "|" + x.v; if (o.d[k]) o.s[k] = now; });
    localStorage.setItem(DB_KEY, JSON.stringify(o));
  } catch (e) { showToast("표시를 저장하지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.", true); return; }
  showToast(targets.length + "절을 보낸 것으로 표시했어요. 다시 고친 절만 다시 모여요.");
  refreshDbCode(); dbMarkVerses();
});
document.getElementById("dbCodeCopy").addEventListener("click", () => {
  if (!dbCodeText.value.trim()) { showToast("복사할 내용이 없어요.", true); return; }
  copyToClipboard(dbCodeText.value, "DB 코드를 복사했어요.");
});
document.getElementById("dbCodeClose").addEventListener("click", () => dbCodeOverlay.classList.remove("open"));
dbCodeOverlay.addEventListener("click", e => { if (e.target === dbCodeOverlay) dbCodeOverlay.classList.remove("open"); });

// ---- 복사 창 (성경 DB 모드): 성경 → 장 → 절 범위를 성경 불러오기와 같은 맥 스타일 선택기로 고름 ----
// 문단 하나 = 한 페이지: 맨 위에 "책 이름 장:절", 그 아래 언어마다 한 줄, 문단 사이는 빈 줄. 한 절이 여러 페이지면 16 (a) · 16 (b)처럼 나뉨.
const ccBook = document.getElementById("ccBook"), ccChap = document.getElementById("ccChap"), ccFrom = document.getElementById("ccFrom"), ccTo = document.getElementById("ccTo");
let ccSeq = 0, ccInited = false, ccLoaded = false, ccItems = [];
function ccFill(sel) { // 내용 있는 절만 항목으로 (한 절이 여러 페이지면 16 (a) · 16 (b))
  sel.textContent = "";
  ccItems.forEach((x, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = x.label; sel.appendChild(o); });
}
const ccRefName = document.getElementById("ccRefName");
function ccNameText() { // 맨 위 칸에 넣을 성경 이름 + 고른 범위의 첫 장:절. 화면에 보이는 언어 순서대로 "요한복음 約翰福音 John … 3:16"
  if (!window.BibleDB || !ccBook.value) return "";
  const b = BibleDB.book(ccBook.value); if (!b) return "";
  const idx = (+b.no > 0 ? +b.no : BibleDB.books.indexOf(b) + 1) - 1;
  const name = bibleNameList(b, idx).join(" ");
  // 시작 절(범위 중 앞쪽). 절을 아직 불러오는 중이면 이름만
  const a = ccFrom.value === "" ? -1 : Math.min(+ccFrom.value, ccTo.value === "" ? +ccFrom.value : +ccTo.value), first = ccLoaded && a >= 0 ? ccItems[a] : null;
  return first ? name + " " + first.ch + ":" + first.v : name;
}
document.getElementById("ccRefCopy").addEventListener("click", () => {
  if (!ccRefName.value.trim()) { showToast("복사할 성경 이름이 없어요.", true); return; }
  copyToClipboard(ccRefName.value, "성경 이름과 장·절을 복사했어요.");
});
let ccMeasure = null;
function ccFitRef() { // 성경 이름 칸 너비를 글자 길이에 맞춤([이름 복사] 버튼이 글 바로 옆에 붙도록)
  try {
    const cs = getComputedStyle(ccRefName), c = ccMeasure || (ccMeasure = document.createElement("canvas").getContext("2d"));
    c.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    const w = c.measureText(ccRefName.value || ccRefName.placeholder || "").width;
    ccRefName.style.width = Math.ceil(w + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 4) + "px";
  } catch (e) { /* 못 재면 기본 너비 */ }
}
function ccRefresh() {
  macSyncs.forEach(f => f());
  ccRefName.value = ccNameText(); ccFitRef();
  const sub = document.getElementById("ctSub");
  if (!ccLoaded) { sub.textContent = "불러오는 중..."; return; }
  if (!ccItems.length) { copyText.value = ""; sub.textContent = "이 장에는 아직 복사할 내용이 없어요. 다른 장을 골라 주세요."; return; }
  const a = Math.min(+ccFrom.value, +ccTo.value), b = Math.max(+ccFrom.value, +ccTo.value), picks = ccItems.slice(a, b + 1);
  const res = ctPickText(new Set(picks.map(x => dcKey(x.en, x.ch, x.v, x.i))));
  copyText.value = res.text;
  const bk = BibleDB.book(ccBook.value), nm = bkName(bk) || ccBook.value;
  sub.textContent = nm + " " + ccChap.value + "장 · " + res.n + "페이지의 글을 모았어요. 문단마다 언어별 글만 나와요(성경 이름은 맨 위 칸에서 따로 복사). 필요하면 고친 뒤 [복사]를 눌러 주세요.";
}
async function ccLoad(wantV, wantEnd) { // wantV~wantEnd: 처음 골라 둘 절 범위(없으면 그 장의 첫 절 하나). 한 절만 골라져 있다가 끝 절을 바꾸면 범위가 늘어남
  const my = ++ccSeq, en = ccBook.value, ch = +ccChap.value || 1;
  ccLoaded = false; ccItems = []; ccFill(ccFrom); ccFill(ccTo); ccRefresh();
  try { await BibleDB.load(en, ch); } catch (e) { /* 장 파일이 없으면 초안만 보임 */ }
  if (my !== ccSeq) return;
  const entries = dbChapterEntries(en, ch); let filled = 0;
  entries.forEach(([v, pages]) => {
    const pgs = pages.map((p, i) => ({ p, i })).filter(x => dcFilled(x.p)); if (!pgs.length) return;
    filled++;
    pgs.forEach(({ p, i }, k) => { const end = p.ChnVerseEnd > v ? p.ChnVerseEnd : 0; ccItems.push({ en, ch, v, i, label: end ? v + "-" + end : impShow(v, k, pgs.length) }); });
  });
  dbChapSeen.set(en + "|" + ch, filled);
  ccFill(ccFrom); ccFill(ccTo); ccLoaded = true;
  if (ccItems.length) {
    let v0 = wantV && ccItems.some(x => x.v === wantV) ? wantV : ccItems[0].v;
    const v1 = wantV && wantEnd > v0 ? wantEnd : v0;
    const idx = ccItems.map((x, i) => x.v >= v0 && x.v <= v1 ? i : -1).filter(i => i >= 0);
    ccFrom.value = String(idx[0]); ccTo.value = String(idx[idx.length - 1]); // 그 절(범위)의 모든 페이지(a·b)
  }
  ccRefresh();
}
function ccInit() {
  if (ccInited) return; ccInited = true;
  BibleDB.books.forEach(b => { const o = document.createElement("option"); o.value = b.en; o.textContent = b.no + ". " + b.ko + " (" + b.en + ")"; ccBook.appendChild(o); });
  const ctx = { book: ccBook, chap: ccChap };
  let chapBtn = null;
  pkMake([ccBook], () => { const b = ccBook.value ? BibleDB.book(ccBook.value) : null; return { text: b ? bkName(b) : "성경 선택", ph: !b }; }, 118, close => pkBookMenu(close, () => chapBtn.pkOpen(), ctx)).title = "성경 고르기 (이름·영어·번호로 검색)";
  chapBtn = pkMake([ccChap], () => ({ text: ccChap.value ? ccChap.value + "장" : "장", ph: !ccChap.value }), 64, close => pkChapMenu(close, () => {}, ctx)); chapBtn.title = "장 고르기";
  // 절도 성경 불러오기와 같은 번호판(박스)으로: 시작 절 → 끝 절을 차례로 누르면 범위가 잡히고, [장 전체]로 한 번에 고를 수도 있음
  const ccRange = () => { if (ccFrom.value === "" || !ccItems[+ccFrom.value]) return null; const a = +ccFrom.value, b = ccTo.value === "" ? a : +ccTo.value; return [Math.min(a, b), Math.max(a, b)]; };
  const vctx = { book: null, chap: null, from: ccFrom, to: ccTo, cells: () => ccItems.map((x, i) => ({ label: x.label, item: i, title: "" })),
    loaded: () => ccLoaded, range: ccRange, update: ccRefresh, all: () => { if (!ccItems.length) return; ccFrom.value = "0"; ccTo.value = String(ccItems.length - 1); ccRefresh(); },
    unit: "절", allText: "장 전체", emptyMsg: "이 장에는 복사할 내용이 없어요." };
  pkMake([ccFrom, ccTo], () => {
    const r = ccRange();
    if (!r) return { text: ccLoaded ? "절 선택" : "불러오는 중…", ph: true };
    const a = ccItems[r[0]].label, b = ccItems[r[1]].label;
    return { text: a === b ? a + "절" : a + " ~ " + b + "절" };
  }, 108, close => pkVerseMenu(close, vctx)).title = "절 고르기 (시작 절 → 끝 절)";
  ccBook.addEventListener("change", () => { fillNum(ccChap, BibleDB.book(ccBook.value).chapters, 1); ccLoad(); });
  ccChap.addEventListener("change", () => { ccLoad(); });
  ccFrom.addEventListener("change", () => { if (+ccTo.value < +ccFrom.value) ccTo.value = ccFrom.value; ccRefresh(); }); // 끝이 시작보다 앞이면 끝도 맞춤
  ccTo.addEventListener("change", () => { if (+ccTo.value < +ccFrom.value) ccFrom.value = ccTo.value; ccRefresh(); });
}
function ccOpen() {
  if (!window.BibleDB) { showToast("bibleDB 폴더를 찾지 못했어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더가 있어야 해요.", true); return; }
  ccInit();
  const sel = dbCur || dbLoadSel();
  ccBook.value = sel.en; fillNum(ccChap, BibleDB.book(sel.en).chapters, sel.ch); macSyncs.forEach(f => f());
  copyText.value = ""; copyOverlay.classList.add("open");
  ccLoad(sel.v, sel.vEnd); // 처음엔 지금 보던 절(여러 절을 보고 있었으면 그 범위)만
}
function ctPickText(sel) {
  saveDbNow(); // 지금 화면의 내용까지 반영한 뒤 뽑음
  const order = new Map(); BibleDB.books.forEach((b, i) => order.set(b.en, +b.no > 0 ? +b.no : i + 1));
  const items = [...sel].map(k => { const q = k.split("|"); return { en: q[0], ch: +q[1], v: +q[2], i: +q[3] }; })
    .sort((a, b) => (order.get(a.en) || 999) - (order.get(b.en) || 999) || a.ch - b.ch || a.v - b.v || a.i - b.i);
  const cache = new Map(), paras = [], verses = new Set();
  items.forEach(x => {
    const ck = x.en + "|" + x.ch; if (!cache.has(ck)) cache.set(ck, new Map(dbChapterEntries(x.en, x.ch)));
    const pages = cache.get(ck).get(x.v), p = pages && pages[x.i]; if (!p) return;
    const lines = [];
    orderedLangs().forEach(({ code }) => {
      if (hiddenSet.has(code)) return; // "제외"한 언어는 복사에서도 뺌
      const t = String(p[DB_FIELD[code]] || "").trim(); if (!t) return;
      lines.push(parenSet.has(code) ? "(" + t + ")" : t);
    });
    if (!lines.length) return;
    paras.push(lines.join("\n")); // 문단 맨 앞의 성경 이름·장절은 넣지 않음(성경 이름은 창 맨 위 칸에 따로)
    verses.add(x.en + "|" + x.ch + "|" + x.v);
  });
  return { text: paras.join("\n\n"), n: paras.length, verses: verses.size };
}
;

/* ===== src/08-welcome-demo.js ===== */

(function initWelcomeTry() {
  const VERSES = {
    ko: "하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다 멸망하지 않고 영생을 얻게 하려 하심이니라",
    zh: "神爱世人，甚至将他的独生子赐给他们，叫一切信他的，不至灭亡，反得永生。",
    en: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
    id: "Karena demikianlah Allah mengasihi isi dunia ini, sehingga dikaruniakan-Nya Anak-Nya yang tunggal itu, supaya barangsiapa yang percaya akan Dia jangan binasa, melainkan beroleh hidup yang kekal.",
  };

  // ─ 시작 화면 체험은 번역 서버를 쓰지 않는다. 처음 쓰는 사용자는 아직 번역 서버가 없으니, 미리 만들어 둔 번역표(js/15-welcome-rec-table.js, WEL_REC)만 쓴다 ─
  // 번역표에는 드래그로 고를 수 있는 모든 구간의 영어 번역이 번역기 출력 그대로 들어 있다. 표에 없는 구간은 지어내지 않고 안내만 한다.
  // 표는 약 120KB라서 체험을 처음 쓸 때(또는 창이 처음부터 열려 있으면 브라우저가 한가할 때) 받는다.
  const SCRIPT_Q = (() => { try { const s = document.currentScript && document.currentScript.src; return s && s.indexOf("?") > -1 ? s.slice(s.indexOf("?")) : ""; } catch (e) { return ""; } })();
  const scriptOnce = {};
  function loadScriptOnce(path) { // 같은 파일은 한 번만 받고, 실패하면 다음에 다시 시도할 수 있게 기억을 지운다
    if (!scriptOnce[path]) scriptOnce[path] = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = path + SCRIPT_Q; s.onload = resolve; s.onerror = () => { delete scriptOnce[path]; reject(new Error(path)); };
      document.head.appendChild(s);
    });
    return scriptOnce[path];
  }
  async function loadRecTable() { // 성공하면 true, 파일을 못 받으면 false
    if (window.WEL_REC) return true;
    try { await loadScriptOnce("js/15-welcome-rec-table.js"); } catch (e) { return false; }
    return !!window.WEL_REC;
  }

  const NOT_FOUND = "이 구간은 체험용 번역표에 없어요. 다른 구간을 드래그해 보세요.";
  const LOAD_FAIL = "체험용 번역표를 불러오지 못했어요. 페이지를 새로고침해 주세요.";

  // ─ 개발용 "번역기 출력 기록": 평소엔 받지 않고, 개발용 줄이 보이는 상태에서 버튼을 처음 누를 때만 불러온다 ─
  // 주소 끝에 ?welrec 를 붙여 열면 숨겨 둔 개발용 줄이 나타난다(예: PPTgenerator.html?welrec).
  const recBtn = document.getElementById("welRecBtn");
  const recRow = document.querySelector("[data-devonly]");
  const recOutBox = document.getElementById("welRecOut");
  if (recRow && /[?&]welrec(=|&|$)/.test(location.search)) { recRow.style.display = ""; if (recOutBox) recOutBox.style.display = ""; }
  if (recBtn) recBtn.addEventListener("click", async () => {
    try {
      if (!(await loadRecTable())) throw new Error("15-welcome-rec-table.js");
      window.__welCtx = { VERSES, WEL_REC: window.WEL_REC };
      await loadScriptOnce("js/welcome-rec-dev.js");
    } catch (e) { showToast("개발용 기록 파일을 불러오지 못했어요: " + (e && e.message || e), true); return; }
    window.__welRecRun();
  });

  // ─ 튜토리얼(시작 안내 안에서 바로 연습): 요한복음 3:16을 한국어·영어는 이미 2조각으로 나눠 보여 주고, 중국어·인도네시아어는 1조각으로 보여 준다.
  //   번역표를 보면서 Enter로 같은 뜻이 시작되는 곳에서 직접 나눠 보고, 맞게 나눴는지 알려 준다. 왼쪽 원고 칸·저장 데이터는 건드리지 않는다. ─
  (function initWelTutorial() {
    const grid = document.getElementById("tutGrid"), prev = document.getElementById("tutPrev");
    const done = document.getElementById("tutDone"), resetBtn = document.getElementById("tutReset"), ov = document.getElementById("patchOverlay");
    if (!grid || !prev) return;
    const M_SUB_FIXED = "미리 나뉘어 있어요";
    const M_SUB_EDIT = "직접 나눠 보세요";
    const M_ST_OK = "잘 나눴어요! 한국어·영어와 같은 자리에서 나뉘었어요.";
    const M_ST_MANY = "조각이 너무 많아요. 한국어·영어처럼 2조각이 되게 해 보세요. (조각 맨 앞에서 Backspace를 누르면 앞 조각과 합쳐져요)";
    const M_ST_OFF = "나뉜 자리가 한국어·영어와 조금 달라요. 2번 조각이 “믿는 자마다 … 영생을 얻게 하려…(that whosoever…)”로 시작하게 나눠 보세요. (조각 맨 앞에서 Backspace로 합친 뒤 다시 나눠도 돼요)";
    const M_ST_MID = "글 중간에 커서를 두고 Enter를 눌러 주세요.";
    const M_SEL_PLACE = "드래그하면 번역이 여기 보여요"; // 실제 화면(02-translate.js)의 칸 미리보기 안내와 같은 문구
    const M_SEL_EN = "영어 구절은 번역하지 않아요.";
    const ORDER = ["ko", "zh", "en", "id"], FIXED = new Set(["ko", "en"]);
    const cutAt = (v, m) => { const i = v.indexOf(m); return i < 0 ? [v] : [v.slice(0, i).trim(), v.slice(i).trim()]; };
    const START = { ko: cutAt(VERSES.ko, " 이는 "), en: cutAt(VERSES.en, " that whosoever") }; // 이미 나뉘어 있는 칸
    const GOAL = { zh: cutAt(VERSES.zh, "叫一切信他的"), id: cutAt(VERSES.id, " supaya") };      // 같은 뜻으로 나뉘는 자리(정답)
    const norm = s => s.replace(/[\s，,。.、;；]/g, "");
    let pieces = {}, recAsked = false, selSeq = 0;
    const previews = {};
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const isOpen = () => ov && ov.classList.contains("open");

    function offsets(code) { // 각 조각이 구절 안에서 시작하는 자리
      let p = 0;
      return pieces[code].map(t => { const i = VERSES[code].indexOf(t, p), o = i < 0 ? p : i; p = o + t.length; return o; });
    }
    function recAt(code, s, e) { // 번역표에서 [s, e) 구간 찾기(띄어쓰기 언어는 걸친 단어까지 넓혀 찾음)
      const v = VERSES[code], rec = (window.WEL_REC && window.WEL_REC[code]) || {};
      while (s < e && /\s/.test(v[s])) s++;
      while (e > s && /\s/.test(v[e - 1])) e--;
      if (s >= e) return "";
      if (rec[v.slice(s, e)]) return rec[v.slice(s, e)];
      if (code !== "zh") { while (s > 0 && !/\s/.test(v[s - 1])) s--; while (e < v.length && !/\s/.test(v[e])) e++; }
      return rec[v.slice(s, e)] || "";
    }
    function ensureRec() {
      if (window.WEL_REC) return;
      if (recAsked) return;
      recAsked = true;
      loadRecTable().then(ok => { if (!ok) recAsked = false; });
    }
    function autosize() {
      grid.querySelectorAll("textarea").forEach(t => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; });
    }
    function check(code) {
      const p = pieces[code], g = GOAL[code];
      if (p.length === 1) return { k: "none", msg: "" }; // 아직 안 나눴을 때는 칸 안에 안내를 띄우지 않음(맨 위 큰 안내만)
      if (p.length > 2) return { k: "hint", msg: M_ST_MANY };
      if (norm(p[0]) === norm(g[0]) && norm(p[1]) === norm(g[1])) return { k: "ok", msg: M_ST_OK };
      return { k: "hint", msg: M_ST_OFF };
    }
    function updateStats() {
      grid.querySelectorAll(".tut-stat").forEach(st => { const c = check(st.dataset.lang); st.className = "tut-stat " + c.k; st.textContent = c.msg; st.hidden = c.k === "none"; });
      if (done) done.hidden = !(check("zh").k === "ok" && check("id").k === "ok");
    }
    // 오른쪽에서 실제로 쓰는 슬라이드와 같은 모양(제목줄 + 검은 화면 + 언어별 글자 + 글자 크기 맞춤): N번 조각이 N번 슬라이드에 들어감
    function refitPrev() { // 실제 슬라이드와 같은 글자 크기 맞춤(04-layout-copy.js의 computeFitScale). 창이 보일 때만 계산됨
      if (typeof computeFitScale !== "function") return;
      requestAnimationFrame(() => { if (!isOpen()) return; prev.querySelectorAll(".row").forEach(r => { try { computeFitScale(r); } catch (e) { /* 표시만 못 맞출 뿐 */ } }); });
    }
    function renderPrev() {
      prev.textContent = "";
      const n = Math.max(...ORDER.map(c => pieces[c].length));
      for (let i = 0; i < n; i++) {
        const block = el("div", "slide-block"), grip = el("div", "slide-grip");
        grip.appendChild(el("span", "sg-title", "슬라이드 " + (i + 1)));
        const row = el("div", "row"), badge = el("div", "fit-badge");
        badge.style.display = "none"; grip.appendChild(badge); row._badge = badge; // 실제 슬라이드와 같게: 흰 바 오른쪽
        ORDER.forEach(c => {
          const t = pieces[c][i], slot = el("div", "slot" + (t ? "" : " empty"));
          slot.dataset.lang = c; slot.appendChild(el("div", "slot-main", t || labelOf(c))); // 비어 있으면 실제처럼 언어 이름만 흐리게
          row.appendChild(slot);
        });
        block.append(grip, row); prev.appendChild(block);
      }
      refitPrev();
    }
    function resetOne(c) { const p = previews[c]; if (p) { p.textContent = M_SEL_PLACE; p.classList.remove("has-text", "pending"); } }
    function cell(code, extra) { const c = el("div", "tut-cell" + (FIXED.has(code) ? " fixed" : "") + (extra ? " " + extra : "")); c.dataset.lang = code; return c; }

    // 실제 화면과 같은 모양: 맨 윗줄에 언어 칸 제목 4개가 나란히(제목 + 선택 번역 상자), 그 아래로 같은 번호의 조각이 줄 맞춰 놓임
    function render(focus) {
      grid.textContent = "";
      ORDER.forEach(code => {
        const c = cell(code), head = el("div", "col-head"), title = el("div", "col-title");
        title.append(el("span", "ct-name", labelOf(code)), el("span", "ct-count", pieces[code].length + "조각"));
        const pv = el("div", "col-selpreview", M_SEL_PLACE); previews[code] = pv;
        head.append(title, pv, el("div", "tut-sub", FIXED.has(code) ? M_SUB_FIXED : M_SUB_EDIT));
        c.appendChild(head); grid.appendChild(c);
      });
      const n = Math.max(...ORDER.map(c => pieces[c].length));
      for (let i = 0; i < n; i++) ORDER.forEach(code => {
        const t = pieces[code][i];
        if (t == null) { grid.appendChild(cell(code, "gap")); return; }
        const c = cell(code), box = el("div", "box"), ta = document.createElement("textarea");
        ta.className = "tut-ta"; ta.readOnly = true; ta.rows = 1; ta.spellcheck = false; ta.value = t;
        ta.dataset.lang = code; ta.dataset.idx = String(i);
        box.append(el("div", "box-num", String(i + 1)), ta);
        c.appendChild(box); grid.appendChild(c);
      });
      ORDER.forEach(code => {
        if (FIXED.has(code)) { grid.appendChild(cell(code, "gap")); return; }
        const c = cell(code), st = el("div", "tut-stat"); st.dataset.lang = code; c.appendChild(st); grid.appendChild(c);
      });
      updateStats(); renderPrev(); autosize();
      if (focus) {
        const ta = grid.querySelector('textarea[data-lang="' + focus.code + '"][data-idx="' + focus.idx + '"]');
        if (ta) { ta.focus({ preventScroll: true }); try { ta.setSelectionRange(focus.caret, focus.caret); } catch (e) { /* 무시 */ } }
      }
    }
    function reset() { pieces = { ko: START.ko.slice(), en: START.en.slice(), zh: [VERSES.zh], id: [VERSES.id] }; render(); }

    function split(code, idx, at) {
      const t = pieces[code][idx], l = t.slice(0, at).trim(), r = t.slice(at).trim();
      if (!l || !r) { const st = grid.querySelector('.tut-stat[data-lang="' + code + '"]'); if (st) { st.className = "tut-stat hint"; st.textContent = M_ST_MID; } return; }
      pieces[code].splice(idx, 1, l, r);
      render({ code, idx: idx + 1, caret: 0 });
    }
    function merge(code, idx) { // 조각 맨 앞에서 Backspace: 앞 조각과 합침
      const a = pieces[code][idx - 1], b = pieces[code][idx];
      pieces[code].splice(idx - 1, 2, a + (code === "zh" ? "" : " ") + b);
      render({ code, idx: idx - 1, caret: a.length });
    }
    grid.addEventListener("keydown", e => {
      const ta = e.target;
      if (!ta.classList || !ta.classList.contains("tut-ta") || imeBusy(e)) return;
      const code = ta.dataset.lang, idx = +ta.dataset.idx;
      if (FIXED.has(code) || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); split(code, idx, ta.selectionStart); }
      else if (e.key === "Backspace" && idx > 0 && ta.selectionStart === 0 && ta.selectionEnd === 0) { e.preventDefault(); e.stopPropagation(); merge(code, idx); }
    });
    async function showSel(ta) { // 드래그로 고른 부분의 번역을, 그 언어 칸 제목 아래 상자에 보여 줌(실제 화면과 같음)
      if (!ta || !ta.classList || !ta.classList.contains("tut-ta")) return;
      const s = ta.selectionStart, e = ta.selectionEnd, code = ta.dataset.lang, my = ++selSeq, pv = previews[code];
      ORDER.forEach(c => { if (c !== code) resetOne(c); }); // 다른 칸 상자는 비움. 이 칸 상자는 새 번역이 나올 때까지 이전 글을 둬서 깜빡이지 않음
      if (!pv) return;
      if (s === e) { resetOne(code); return; }
      if (code === "en") { pv.textContent = M_SEL_EN; pv.classList.remove("has-text"); return; }
      if (!window.WEL_REC) { pv.textContent = "불러오는 중..."; pv.classList.add("has-text", "pending"); }
      const ok = await loadRecTable();
      if (my !== selSeq) return;
      pv.classList.remove("pending");
      if (!ok) { pv.textContent = LOAD_FAIL; pv.classList.remove("has-text"); return; }
      const o = offsets(code)[+ta.dataset.idx], text = recAt(code, o + s, o + e);
      if (text) { pv.textContent = text; pv.classList.add("has-text"); } else { pv.textContent = NOT_FOUND; pv.classList.remove("has-text"); }
    }
    // 실제 화면(03-slides.js)과 같이: 마우스를 누르고 끄는 동안에도 선택이 바뀔 때마다 바로(0.06초 간격) 번역하고, 놓은 자리의 최종 선택까지 반영
    const liveSel = throttleTrailing(showSel, 60);
    grid.addEventListener("mousedown", e => {
      ensureRec();
      const ta = e.target;
      if (!ta.classList || !ta.classList.contains("tut-ta")) return;
      let last = "";
      const onMove = () => {
        const key = ta.selectionStart + "," + ta.selectionEnd;
        if (key === last) return;
        last = key;
        liveSel(ta);
      };
      const onUp = () => {
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        setTimeout(() => showSel(ta), 0); // 클릭으로 선택이 풀리는 것까지 반영
      };
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
    });
    grid.addEventListener("keyup", e => showSel(e.target)); // Shift+방향키 선택
    grid.addEventListener("select", e => liveSel(e.target));
    grid.addEventListener("focusout", e => { const t = e.target; if (t.classList && t.classList.contains("tut-ta")) { selSeq++; resetOne(t.dataset.lang); } }); // 실제 화면처럼 칸을 벗어나면 안내 문구로 돌아감
    grid.addEventListener("focusin", ensureRec);
    if (resetBtn) resetBtn.addEventListener("click", reset);
    if (ov) new MutationObserver(() => { if (isOpen()) { ensureRec(); requestAnimationFrame(autosize); refitPrev(); } }).observe(ov, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", () => { if (isOpen()) { autosize(); refitPrev(); } });
    reset();
    if (isOpen()) { ensureRec(); requestAnimationFrame(autosize); }
  })();

  // 시작 안내 창이 처음부터 열려 있으면 곧 체험을 쓸 가능성이 높으니 한가할 때 미리 받아 둔다(드래그 즉시 번역)
  const welOverlay = document.getElementById("patchOverlay");
  if (welOverlay && welOverlay.classList.contains("open")) (window.requestIdleCallback || (f => setTimeout(f, 800)))(() => { loadRecTable(); });
})();
;