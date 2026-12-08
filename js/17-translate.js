"use strict";

// 번역 기능 한 파일: Gemini 번역 + [자동 번역] 창(칸 전체 번역). 순서가 중요해서 아래 3부분을 이 순서대로 둠.
// Gemini는 [자동 번역] 창(칸 전체 번역)에서만 써요. 슬라이드 밑 일치율 검사와 드래그 번역 미리보기는 기존처럼 크롬 내장 번역(안 되면 서버·무료 API)으로 해요.

/* ================= 1) 번역 엔진 보강: Gemini → 기존 방식 → 무료 API ================= */
// 번역 보강: 일반 번역은 기존 방식(크롬 내장 번역 / LibreTranslate 서버) → 안 되면 Google 무료 주소 → MyMemory. Gemini API(무료 키)는 [자동 번역] 창(칸 전체 번역)에서만 사용.
//  - app.js의 requestTranslateOnce를 감싸기만 해서 app.js는 고치지 않았어요. 결과는 기존 캐시(glossCache)에 그대로 쌓여요.
//  - Gemini 키: [자동 번역] 창에서 한 번 붙여 넣으면 이 브라우저에 저장돼요(https://aistudio.google.com/apikey 에서 무료로 발급).
//    키를 비워 두면 Gemini는 건너뛰고 나머지 방법으로 번역해요.
//  - 무료 키는 분당·하루 요청 수 제한이 있어서(한도에 걸리면 자동으로 다음 방법으로 넘어감) 참고 번역 용도에 맞아요.
//  - 모델 이름을 바꾸려면 콘솔에서 localStorage.setItem("subtitleGeminiModel","모델이름")
(function initAiTranslate() {
  if (typeof requestTranslateOnce !== "function") return;
  const KEY_STORE = "subtitleGeminiKey", MODEL_STORE = "subtitleGeminiModel";
  const DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
  const LANG_NAME = { ko: "Korean", en: "English", id: "Indonesian", zh: "Simplified Chinese" };
  const base = c => String(c || "").toLowerCase().split("-")[0];
  const getKey = () => { try { return (localStorage.getItem(KEY_STORE) || "").trim(); } catch (e) { return ""; } };
  const toGoogle = c => (/^zh/i.test(c) ? "zh-CN" : c);
  window.FREE_TRANSLATE = window.FREE_TRANSLATE !== false;

  // ---- Gemini ----
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // 범용 호출: system 지침 + user 글 → 답 글. opts: { json, timeout, retry429(한도에 걸렸을 때 15초 쉬고 다시 해 보는 횟수), onWait }
  // 쓰는 모델 목록(앞에서부터 시도). 콘솔에서 localStorage "subtitleGeminiModel"을 지정했으면 그것 하나만.
  function getModels() {
    let models = DEFAULT_MODELS.slice();
    try { const m = (localStorage.getItem(MODEL_STORE) || "").trim(); if (m) models = [m]; } catch (e) { /* 기본 모델 */ }
    return models;
  }
  window.__geminiModels = getModels;
  async function geminiCall(system, user, opts) {
    opts = opts || {};
    const key = getKey(); if (!key) throw new Error("Gemini 키가 없어요");
    const models = getModels();
    const gen = { temperature: 0 }; if (opts.json) gen.responseMimeType = "application/json";
    const tries = Math.max(1, opts.retry429 || 1);
    let lastErr;
    for (const model of models) {
      for (let t = 0; t < tries; t++) {
        try {
          const res = await fetchWithTimeout("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", opts.timeout || 9000, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }], generationConfig: gen }),
          });
          if (res.status === 429) { lastErr = new Error("Gemini 한도(429)"); if (t + 1 < tries) { if (opts.onWait) opts.onWait(15); await sleep(15000); continue; } break; }
          if (!res.ok) throw new Error("Gemini 오류 " + res.status);
          const data = await res.json();
          const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
          const out = Array.isArray(parts) ? parts.map(p => p.text || "").join("").trim() : "";
          if (!out) throw new Error("Gemini 응답이 비었어요");
          return out;
        } catch (e) { lastErr = e; break; } // 이 모델은 포기하고 다음 모델로
      }
      if (lastErr && /429/.test(lastErr.message)) break; // 한도는 모델을 바꿔도 같으니 멈춤
    }
    throw lastErr || new Error("Gemini 호출 실패");
  }
  window.__geminiHasKey = () => !!getKey();
  window.__geminiGenerate = geminiCall; // 17b-column-translate.js(칸 전체 번역)에서 씀

  // ---- 키 없이 되는 무료 후보 ----
  async function viaGoogleFree(text, from, to, ms) {
    const body = new URLSearchParams({ client: "gtx", sl: toGoogle(from), tl: toGoogle(to), dt: "t", q: text });
    const res = await fetchWithTimeout("https://translate.googleapis.com/translate_a/single", ms, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body,
    });
    if (!res.ok) throw new Error("Google 번역 오류 " + res.status);
    const data = await res.json();
    const out = Array.isArray(data && data[0]) ? data[0].map(s => (s && s[0]) || "").join("") : "";
    if (!out) throw new Error("Google 번역 응답이 비었어요");
    return out;
  }
  async function viaMyMemory(text, from, to, ms) {
    if (text.length > 480) throw new Error("MyMemory는 한 번에 500자까지");
    const res = await fetchWithTimeout("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=" + encodeURIComponent(toGoogle(from) + "|" + toGoogle(to)), ms);
    if (!res.ok) throw new Error("MyMemory 오류 " + res.status);
    const data = await res.json();
    const out = data && data.responseData && data.responseData.translatedText;
    if (!out || data.responseStatus !== 200 || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) throw new Error("MyMemory 한도 초과 또는 실패");
    return out;
  }

  const original = requestTranslateOnce;
  requestTranslateOnce = async function (clean, fromCode, toCode, attempt, timeoutMs) {
    const text = spaceAfterStops(clean), ms = Math.max(timeoutMs || 7000, 9000);
    try {
      return await original.apply(this, arguments);
    } catch (firstErr) {
      if (!window.FREE_TRANSLATE) throw firstErr;
      for (const fn of [viaGoogleFree, viaMyMemory]) { try { return await fn(text, fromCode, toCode, ms); } catch (e) { /* 다음 후보 */ } }
      throw firstErr;
    }
  };

})();

/* ================= 2) 칸 전체 번역 패널 ================= */
// [자동 번역] 창의 "칸 전체 번역" 탭: 기준 언어(기본 한국어) 칸의 조각을 언어별로 차례로 번역해, 바로 옆 칸(같은 줄)의 조각에 넣는다.
//  규칙(예배 자막용 프롬프트)
//   1) 한 언어를 끝내면 다음 언어로 넘어간다.  2) 조각 하나 = 슬라이드 하나: 그 조각의 내용만, 같은 줄의 목표 언어 조각에 번역한다(앞뒤 조각은 문맥 이해용으로만 본다).
//   3) 조각마다 문장 수가 같아야 한다(언어 구조 때문에 어려우면 문맥을 살려 문장을 나눠 맞추고, 정말 안 될 때만 그대로 둔다). 뜻과 정보량이 같아야 한다.
//  Gemini 키가 있으면 문맥을 보고 번역(17-free-translate.js의 __geminiGenerate), 없으면 조각별 일반 번역(문맥 없음)으로 한다.
(function initColumnTranslate() {
  if (typeof buildRowMap !== "function" || typeof splitSentences !== "function") return;

  const NAMES = { ko: "Korean", zh: "Simplified Chinese", en: "English", id: "Indonesian" };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const hasLetters = s => /[\p{L}\p{N}]/u.test(s);
  const countSent = t => Math.max(1, splitSentences(String(t)).filter(hasLetters).length);
  const BATCH_PIECES = 10, BATCH_CHARS = 2500, CONTEXT = 3;

  // 용어집: 교회 고정 용어. 칸을 비워 둔 언어(zh/id 등)는 지정하지 않은 것이라 모델이 일반 개신교 표현으로 번역해요.
  // 아래는 "기본값"이에요. [자동 번역] 창의 번역 용어집 표에서 칸을 눌러 고치면 이 브라우저(localStorage "subtitleAiGlossary")에 저장되고,
  // 번역할 때 지침(glossaryRule)에는 저장된 값이 들어가요. 기본값으로 되돌리려면 표 아래 [기본값으로].
  const GLOSSARY0 = [
    { ko: "성령", en: "Holy Spirit" },
    { ko: "목장", en: "house church", zh: "牧场" },
    { ko: "목자", en: "shepherd", zh: "牧者" },
    { ko: "목녀", en: "shepherdess", zh: "牧女" },
    { ko: "목부", en: "shepherd's husband", zh: "牧夫" },
    { ko: "일꾼반", en: "worker's class" },
    { ko: "일꾼모임", en: "worker's meeting" },
    { ko: "복음반", en: "gospel class" },
  ];
  // 호칭: 이름 앞뒤에 붙는 형제/자매 (exKo·exEn은 지침에 넣는 예시라 표에서 고치지 않아요)
  const TITLES0 = [
    { ko: "~형제", en: "brother ~", exKo: "김철수 형제", exEn: "Brother Kim Chul-soo" },
    { ko: "~자매", en: "sister ~", exKo: "김영희 자매", exEn: "Sister Kim Young-hee" },
  ];
  const GLOSS_STORE = "subtitleAiGlossary";
  const glossCodes = () => (typeof LANGS !== "undefined" && Array.isArray(LANGS) ? LANGS.map(l => l.code) : ["ko", "zh", "en", "id"]);
  const cleanCell = v => (typeof v === "string" ? v.replace(/\s*[\r\n]+\s*/g, " ").trim().slice(0, 80) : "");
  const cleanRow = r => { const o = {}; glossCodes().forEach(c => { o[c] = cleanCell(r && r[c]); }); return o; };
  const GLOSSARY = GLOSSARY0.map(r => Object.assign({}, r)), TITLES = TITLES0.map(r => Object.assign({}, r));
  function glossDefaults() {
    GLOSSARY.length = 0; GLOSSARY0.forEach(r => GLOSSARY.push(Object.assign({}, r)));
    TITLES.length = 0; TITLES0.forEach(r => TITLES.push(Object.assign({}, r)));
  }
  (function loadGloss() { // 저장된 값이 있으면 기본값 대신 씀(깨졌거나 없으면 기본값 그대로)
    try {
      const o = JSON.parse(localStorage.getItem(GLOSS_STORE) || "null");
      if (o && Array.isArray(o.g)) { GLOSSARY.length = 0; o.g.filter(r => r && typeof r === "object").forEach(r => GLOSSARY.push(cleanRow(r))); }
      if (o && Array.isArray(o.t)) o.t.forEach((r, i) => { if (TITLES[i] && r && typeof r === "object") Object.assign(TITLES[i], cleanRow(r)); });
    } catch (e) { /* 기본값 */ }
  })();
  function saveGloss() {
    try {
      const g = GLOSSARY.map(cleanRow).filter(r => Object.values(r).some(Boolean)), t = TITLES.map(cleanRow);
      localStorage.setItem(GLOSS_STORE, JSON.stringify({ v: 1, g, t }));
    } catch (e) { /* 저장 못 해도 이번 화면에서는 쓰임 */ }
  }

  // AI 프롬프트(추가 지침): [자동 번역] 창에서 직접 적은 글을 지침 맨 끝에 덧붙여요. 이 브라우저에 저장돼요.
  const PROMPT_STORE = "subtitleAiPrompt";
  const readPrompt = () => { try { return (localStorage.getItem(PROMPT_STORE) || "").trim(); } catch (e) { return ""; } };
  function extraRule() {
    const v = readPrompt(); if (!v) return "";
    return "9. ADDITIONAL INSTRUCTIONS FROM THE USER (follow them as long as they do not conflict with the JSON output format or rules 1-3):\n" + v;
  }

  // 번역 언어(도착 언어)별 개신교 표기 지침. 새 언어를 LANG_META에 추가하면 여기에도 한 줄 추가하세요(없으면 일반 개신교 표현으로 안내).
  const TARGET_STYLE = {
    ko: "For Korean use the standard Korean Protestant terms (하나님, not 하느님; 예수 그리스도, 성령, 은혜, 구원, 기도) and the wording of the common Korean Protestant Bible (개역개정); avoid Catholic-only terms (천주, 성당, 미사, 성모).",
    en: "For English use standard Protestant wording (God, the Lord, Jesus Christ, the Holy Spirit, grace, salvation, prayer); avoid Catholic-only terms (Mass, parish, Our Lady, rosary).",
    zh: "For Chinese use Simplified Chinese with the usual Protestant (Chinese Union Version) terms (神, 主, 耶稣基督, 圣灵, 恩典, 救恩, 祷告); avoid Catholic-only terms (天主, 圣母, 弥撒).",
    id: "For Indonesian use the usual Protestant Indonesian terms (Tuhan, Allah, Yesus Kristus, Roh Kudus, anugerah, keselamatan, doa); avoid Catholic-only terms (Misa, Bunda Maria, paroki).",
  };

  function glossaryRule(src, tgt) {
    if (src === tgt) return "";
    const lines = [];
    GLOSSARY.forEach(g => {
      const from = cleanCell(g[src]), to = cleanCell(g[tgt]);
      if (from && to) lines.push("  - " + from + " = " + to);
    });
    TITLES.forEach(t => {
      const from = cleanCell(t[src]), to = cleanCell(t[tgt]);
      if (!from || !to) return;
      if (src === "ko" && tgt === "en" && t.exKo && t.exEn) lines.push("  - " + from + " (name + title, e.g. " + t.exKo + ") = " + to + " (e.g. " + t.exEn + ")");
      else lines.push("  - " + from + " (name + title) = " + to);
    });
    if (!lines.length) return "";
    return "8. GLOSSARY (fixed church terms, always use exactly these in the translation, in any grammatical form, never a synonym):\n" + lines.join("\n");
  }

  // 한글(원문)이 번역문에 그대로 남는 일을 막는 지침: 용어집에 없는 용어·이름·호칭을 모델이 번역하지 않고 원문 그대로 두는 경우가 있어서 따로 못 박아 둠
  function noLeftoverRule(src, tgt) {
    if (tgt === "ko" || src === tgt) return "";
    const how = tgt === "zh" ? "Chinese characters (Simplified Chinese; for a personal or place name use its usual Chinese rendering or a phonetic transliteration)" : "the target language's own script (for a personal or place name use its usual form or a Latin-letter romanization)";
    return "7b. NO UNTRANSLATED TEXT: the translation must not contain ANY Korean (Hangul) characters. Translate every word, church term, title, group name, and personal or place name into " + how + ", even when it is not in the glossary or is in parentheses. Never copy a Korean word through as is.";
  }

  const HANGUL_RUN = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]+(?:[ \u00A0]+[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]+)*/g;
  const hangulRuns = t => String(t).match(HANGUL_RUN) || [];

  function systemPrompt(src, tgt, noExtra) {
    return [
      "You are an expert translator for live subtitles at a multi-ethnic Protestant (Christian) church worship service. Many nationalities worship together and read the translation next to the original, so accuracy and naturalness matter greatly.",
      "Translate from " + NAMES[src] + " to " + NAMES[tgt] + ".",
      "",
      "INPUT: a JSON object { context_before:[...], pieces:[{id, sentences, text}], context_after:[...] }. Each piece is ONE slide.",
      "OUTPUT: JSON only: { \"translations\": [ {\"id\": <same id>, \"text\": \"<translation>\"} ] } with every piece, same ids, same order. No other text.",
      "",
      "RULES",
      "1. Translate each piece on its own as a direct subtitle of that slide. Its translation must carry the SAME meaning and the SAME amount of information as that piece: do not add, drop, summarize, or move content between pieces, and never merge or split pieces. If a sentence is cut off at the end of a piece, translate it as the fragment it is.",
      "2. context_before and context_after are neighbouring slides, given ONLY so you understand the flow (who is speaking, what a pronoun refers to, how a sentence continues). Never translate them or copy their content into a piece.",
      "3. SENTENCE COUNT: each piece's translation must have exactly the number of sentences given in `sentences`. When the target language naturally uses a different structure (for example two English sentences versus one long comma-linked Korean or Chinese sentence), split or join the sentences using the context so the count matches, keeping the meaning intact. Keep the natural structure only if matching is truly impossible.",
      "4. Use the standard Protestant church vocabulary of the target language (God, the Lord, Jesus Christ, the Holy Spirit, grace, salvation, prayer, etc.). Do not use Catholic-only or secular wording where a Protestant term exists. " + (TARGET_STYLE[tgt] || ""),
      "5. If a piece quotes Scripture, use the wording a reader of the target language's standard Protestant Bible would recognise when you are sure of it; otherwise translate faithfully. Write Bible book names in the target language (e.g. John 3:16 = 요한복음 3:16 = 约翰福音 3:16 = Yohanes 3:16). Never invent verses, names, or numbers.",
      "6. Keep the speaker's tone and register (sermon, prayer, hymn lyric, announcement). Make it fluent, short enough to read as a subtitle, and keep any line breaks of a piece in the corresponding places.",
      "7. If a piece has a `note` field, it is feedback on a previous attempt: fix exactly that problem.",
      noLeftoverRule(src, tgt),
      glossaryRule(src, tgt),
      noExtra ? "" : extraRule(),
    ].filter(Boolean).join("\n");
  }

  function parseJson(raw) {
    let s = String(raw).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const a = s.indexOf("{"), b = s.lastIndexOf("}"); if (a > 0 && b > a) s = s.slice(a, b + 1);
    return JSON.parse(s);
  }

  // 조각 묶음 번역(Gemini): { id → 번역 } 로 돌려줌. 빠진 id는 호출한 쪽이 따로 처리.
  async function geminiBatch(src, tgt, pieces, before, after, onWait) {
    const payload = { context_before: before, pieces, context_after: after };
    const raw = await window.__geminiGenerate(systemPrompt(src, tgt), JSON.stringify(payload), { json: true, timeout: 90000, retry429: 4, onWait });
    const obj = parseJson(raw), arr = Array.isArray(obj) ? obj : (obj && obj.translations) || [];
    const out = new Map();
    arr.forEach(x => { if (x && x.id != null && typeof x.text === "string" && x.text.trim()) out.set(String(x.id), x.text.trim()); });
    return out;
  }

  function build(host) {
    const panel = el("div", "at-panel");
    const KEY_STORE = "subtitleGeminiKey";
    const readKey = () => { try { return (localStorage.getItem(KEY_STORE) || "").trim(); } catch (e) { return ""; } };

    // Gemini API 키
    const keyRow = el("div", "at-field"); keyRow.appendChild(el("span", "at-flabel", "Gemini API 키"));
    const keyIn = el("input"); keyIn.type = "password"; keyIn.autocomplete = "off"; keyIn.spellcheck = false;  keyIn.value = readKey();
    const keyMsg = el("span", "at-keymsg");
    const paintKey = () => { keyMsg.textContent = readKey() ? (window.__keyFromLink ? "링크로 받은 키 적용됨" : "저장됨") : "없음"; keyMsg.dataset.on = readKey() ? "1" : ""; };
    const saveKey = () => { try { const v = keyIn.value.trim(); if (v) localStorage.setItem(KEY_STORE, v); else localStorage.removeItem(KEY_STORE); } catch (e) { /* 저장 못 해도 이번 화면에서는 안 쓰임 */ } paintKey(); };
    keyIn.addEventListener("change", saveKey); keyIn.addEventListener("blur", saveKey);
    keyIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); saveKey(); keyIn.blur(); } });
    paintKey(); keyRow.append(keyIn, keyMsg);

    // 사용 모델 표시(읽기 전용)
    const modelRow = el("div", "at-field"); modelRow.appendChild(el("span", "at-flabel", "사용 모델"));
    const modelTxt = el("span", "at-keymsg"); modelTxt.style.cssText = "font-size:.8rem;";
    const paintModel = () => {
      const m = typeof window.__geminiModels === "function" ? window.__geminiModels() : [];
      modelTxt.textContent = m.length ? m[0] + (m.length > 1 ? "  (안 되면 " + m.slice(1).join(", ") + ")" : "") : "";
    };
    paintModel(); modelRow.appendChild(modelTxt);

    // 기준 언어(하나만 고르는 토글) · 번역할 언어(여러 개 켜는 토글)
    let srcCode = "ko"; const on = {};
    const srcRow = el("div", "at-field"); srcRow.appendChild(el("span", "at-flabel", "기준 언어"));
    const srcSeg = el("span", "seg"); const srcBtns = {};
    const tgtRow = el("div", "at-field"); tgtRow.appendChild(el("span", "at-flabel", "번역 언어"));
    const tgtSeg = el("span", "seg"); const tgtBtns = {};
    function paintLangs() {
      LANGS.forEach(l => {
        srcBtns[l.code].classList.toggle("active", l.code === srcCode);
        tgtBtns[l.code].classList.toggle("active", !!on[l.code] && l.code !== srcCode);
        tgtBtns[l.code].disabled = l.code === srcCode;
      });
    }
    LANGS.forEach(l => {
      const sb = el("button", null, l.label); sb.type = "button"; srcBtns[l.code] = sb; srcSeg.appendChild(sb);
      sb.addEventListener("click", () => { srcCode = l.code; LANGS.forEach(x => { on[x.code] = x.code !== srcCode; }); paintLangs(); });
      const tb = el("button", null, l.label); tb.type = "button"; tgtBtns[l.code] = tb; tgtSeg.appendChild(tb);
      tb.addEventListener("click", () => { if (l.code === srcCode) return; on[l.code] = !on[l.code]; paintLangs(); });
      on[l.code] = l.code !== srcCode;
    });
    paintLangs(); srcRow.appendChild(srcSeg); tgtRow.appendChild(tgtSeg);

    // 번역할 줄(행) 범위: 시작~끝 줄 번호(왼쪽 칸에 보이는 조각 번호). 비워 두면 전부. 한쪽만 적으면 그 줄부터 끝까지 / 처음부터 그 줄까지.
    const rgRow = el("div", "at-field"); rgRow.appendChild(el("span", "at-flabel", "번역할 줄"));
    const mkNum = ph => { const i = el("input"); i.type = "number"; i.min = "1"; i.step = "1"; i.placeholder = ph; i.inputMode = "numeric"; i.style.cssText = "flex:0 0 5.2em; width:5.2em;"; return i; };
    const rgFrom = mkNum("처음"), rgTo = mkNum("끝"), rgMsg = el("span", "at-keymsg", "비워 두면 전부 번역해요"); rgMsg.style.cssText = "font-size:.78rem;";
    const rgTilde = el("span", null, "~"), rgUnit = el("span", null, "번 줄");
    const readRange = () => { // { from, to } (둘 다 비면 null). 시작이 끝보다 크면 서로 바꿔 줌
      let a = parseInt(rgFrom.value, 10), b = parseInt(rgTo.value, 10);
      a = a >= 1 ? a : 0; b = b >= 1 ? b : 0;
      if (!a && !b) return null;
      if (a && b && a > b) { const t = a; a = b; b = t; }
      return { from: a || 1, to: b || Infinity };
    };
    const paintRange = () => { const r = readRange(); rgMsg.textContent = r ? (r.from + "번 ~ " + (r.to === Infinity ? "끝" : r.to + "번") + " 줄만 번역해요") : "비워 두면 전부 번역해요"; };
    [rgFrom, rgTo].forEach(i => i.addEventListener("input", paintRange));
    rgRow.append(rgFrom, rgTilde, rgTo, rgUnit, rgMsg);

    // 번역 용어집(보기 토글): 지침에 들어가는 고정 용어 표. 칸에 마우스를 올리면 살짝 그림자가 지고, 눌러서 고칠 수 있어요(이 브라우저에 저장).
    const glRow = el("div", "at-field"); glRow.appendChild(el("span", "at-flabel", "번역 용어집"));
    const glBtn = el("button", "btn quiet", "보기 ▾"); glBtn.type = "button"; glBtn.setAttribute("aria-expanded", "false");
    glRow.appendChild(glBtn);
    const glBox = el("div", "at-gloss"); glBox.hidden = true;
    glBox.style.cssText = "margin-top:8px; padding:8px 10px; border:1px solid var(--line); border-radius:8px; font-size:.78rem; line-height:1.6; overflow:auto;";
    const stg = document.createElement("style");
    stg.textContent = "#autoTransOverlay .gl-cell{width:100%; min-width:7em; box-sizing:border-box; background:transparent; color:inherit; border:1px solid transparent; border-radius:6px; padding:3px 6px; font:inherit; cursor:text; transition:box-shadow .15s ease, background .15s ease, border-color .15s ease;} #autoTransOverlay .gl-cell::placeholder{color:var(--sub); opacity:.7;} #autoTransOverlay .gl-cell:hover{background:color-mix(in srgb,var(--ink) 5%,transparent); box-shadow:0 2px 8px color-mix(in srgb,var(--ink) 22%,transparent);} #autoTransOverlay .gl-cell:focus{outline:none; background:var(--bg); border-color:var(--accent); box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 30%,transparent);} #autoTransOverlay .gl-del{background:transparent; border:0; color:var(--sub); cursor:pointer; padding:2px 6px; border-radius:6px; font:inherit;} #autoTransOverlay .gl-del:hover{color:var(--cm-bad); box-shadow:0 2px 8px color-mix(in srgb,var(--ink) 22%,transparent);}";
    document.head.appendChild(stg);
    const glTable = el("table"); glTable.style.cssText = "border-collapse:collapse; width:100%;";
    const glCell = (row, code, label) => {
      const td = el("td"); td.style.cssText = "padding:1px 4px 1px 0;";
      const inp = el("input", "gl-cell"); inp.type = "text"; inp.spellcheck = false; inp.autocomplete = "off"; inp.placeholder = "—"; inp.value = row[code] || "";
      inp.setAttribute("aria-label", label); inp.title = "눌러서 고칠 수 있어요";
      let saved = inp.value;
      inp.addEventListener("input", () => { row[code] = inp.value; });                          // 쓰는 대로 지침 미리보기에 반영
      inp.addEventListener("change", () => { row[code] = cleanCell(inp.value); inp.value = row[code]; saved = row[code]; saveGloss(); });
      inp.addEventListener("keydown", e => {
        if (e.key === "Enter") { e.preventDefault(); inp.blur(); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); inp.value = saved; row[code] = saved; inp.blur(); } // 창이 닫히지 않고 이 칸만 되돌림
      });
      td.appendChild(inp); return td;
    };
    function renderGloss() {
      glTable.textContent = "";
      const hr = el("tr");
      LANGS.forEach(l => { const th = el("th", null, l.label); th.style.cssText = "text-align:left; padding:2px 12px 2px 6px; white-space:nowrap; color:var(--sub); font-weight:600;"; hr.appendChild(th); });
      hr.appendChild(el("th")); glTable.appendChild(hr);
      GLOSSARY.forEach((g, i) => {
        const tr = el("tr");
        LANGS.forEach(l => tr.appendChild(glCell(g, l.code, "용어집 " + (i + 1) + "번째 줄 · " + l.label)));
        const td = el("td"), del = el("button", "gl-del", "✕"); del.type = "button"; del.title = "이 용어 지우기"; del.setAttribute("aria-label", "이 용어 지우기");
        del.addEventListener("click", () => { GLOSSARY.splice(i, 1); saveGloss(); renderGloss(); if (!pmBox.hidden) paintPrev(); });
        td.appendChild(del); tr.appendChild(td); glTable.appendChild(tr);
      });
      TITLES.forEach((t, i) => {
        const tr = el("tr");
        LANGS.forEach(l => tr.appendChild(glCell(t, l.code, "호칭 " + (i + 1) + "번째 줄 · " + l.label)));
        tr.appendChild(el("td")); glTable.appendChild(tr);
      });
    }
    renderGloss();
    glBox.appendChild(glTable);
    const glAct = el("div"); glAct.style.cssText = "display:flex; gap:8px; margin-top:8px;";
    const glAdd = el("button", "btn quiet", "+ 용어 추가"); glAdd.type = "button";
    const glReset = el("button", "btn quiet", "기본값으로"); glReset.type = "button";
    glAdd.addEventListener("click", () => { GLOSSARY.push(cleanRow({})); renderGloss(); const ins = glTable.querySelectorAll("tr"); const last = ins[GLOSSARY.length]; const f = last && last.querySelector("input"); if (f) { f.focus(); f.scrollIntoView({ block: "nearest" }); } });
    glReset.addEventListener("click", () => {
      if (!window.confirm("번역 용어집을 처음 기본값으로 되돌릴까요? 고친 내용은 사라져요.")) return;
      glossDefaults(); try { localStorage.removeItem(GLOSS_STORE); } catch (e) { /* 무시 */ } renderGloss(); if (!pmBox.hidden) paintPrev();
    });
    glAct.append(glAdd, glReset); glBox.appendChild(glAct);
    glBox.appendChild(el("div", null, "칸을 눌러서 고칠 수 있어요(이 브라우저에 저장). 여기 적은 용어는 번역할 때 AI 지침에 그대로 들어가요. 빈 칸은 정해 두지 않은 것이라 모델이 일반 개신교 표현으로 번역하고, 기준·번역 언어 칸이 둘 다 차 있는 줄만 지침에 넣어요. ~형제·~자매는 이름 앞뒤에 붙여요 (예: " + TITLES.map(t => t.exKo + " → " + t.exEn).join(", ") + ")."));
    glBox.lastChild.style.cssText = "margin-top:6px; font-size:.72rem; color:var(--sub);";
    glBtn.addEventListener("click", () => { glBox.hidden = !glBox.hidden; glBtn.setAttribute("aria-expanded", String(!glBox.hidden)); glBtn.textContent = glBox.hidden ? "보기 ▾" : "접기 ▴"; });

    // AI 프롬프트(보기 토글): 번역할 때 모델에게 덧붙일 지침을 직접 적는 칸(저장됨)
    const pmRow = el("div", "at-field"); pmRow.appendChild(el("span", "at-flabel", "AI 프롬프트"));
    const pmBtn = el("button", "btn quiet", "보기 ▾"); pmBtn.type = "button"; pmBtn.setAttribute("aria-expanded", "false");
    const pmMsg = el("span", "at-keymsg");
    pmRow.append(pmBtn, pmMsg);
    const pmBox = el("div", "at-gloss"); pmBox.hidden = true;
    pmBox.style.cssText = "margin-top:8px;";
    const pmPrevLabel = el("div", null, "기본 지침 (지금 고른 기준→번역 언어 기준으로 모델에게 보내는 글, 읽기 전용)");
    pmPrevLabel.style.cssText = "margin-bottom:4px; font-size:.74rem; font-weight:700;";
    const pmPrev = el("textarea"); pmPrev.readOnly = true; pmPrev.rows = 12; pmPrev.spellcheck = false;
    pmPrev.style.cssText = "width:100%; box-sizing:border-box; resize:vertical; background:var(--bg); color:var(--sub); border:1px solid var(--line); border-radius:8px; padding:8px 10px; font:inherit; font-size:.76rem; line-height:1.55;";
    const paintPrev = () => {
      const t = LANGS.map(l => l.code).filter(c => c !== srcCode && on[c]);
      const tgt = t[0] || LANGS.map(l => l.code).find(c => c !== srcCode);
      pmPrev.value = systemPrompt(srcCode, tgt, true);
    };
    const pmExtraLabel = el("div", null, "추가 지침 (직접 적는 칸)");
    pmExtraLabel.style.cssText = "margin:10px 0 4px; font-size:.74rem; font-weight:700;";
    const pmTa = el("textarea"); pmTa.rows = 5; pmTa.spellcheck = false; pmTa.value = readPrompt();
    pmTa.placeholder = "예) 설교 문체는 존댓말로 번역해 주세요. 기도문은 \"당신\" 대신 \"주님\"으로 옮겨 주세요.";
    pmTa.style.cssText = "width:100%; box-sizing:border-box; resize:vertical; background:var(--bg); color:var(--ink); border:1px solid var(--line); border-radius:8px; padding:8px 10px; font:inherit; font-size:.82rem; line-height:1.55;";
    const pmHint = el("div", null, "여기에 적은 글은 번역할 때마다 기본 지침 뒤에 덧붙여져요(이 브라우저에 저장). 비워 두면 기본 지침만 써요.");
    pmHint.style.cssText = "margin-top:6px; font-size:.72rem; color:var(--sub);";
    pmBox.append(pmPrevLabel, pmPrev, pmExtraLabel, pmTa, pmHint);
    const paintPm = () => { pmMsg.textContent = readPrompt() ? "입력됨" : ""; pmMsg.dataset.on = readPrompt() ? "1" : ""; };
    const savePm = () => { try { const v = pmTa.value.trim(); if (v) localStorage.setItem(PROMPT_STORE, v); else localStorage.removeItem(PROMPT_STORE); } catch (e) { /* 저장 못 해도 이번 화면에서는 안 쓰임 */ } paintPm(); };
    pmTa.addEventListener("input", savePm); pmTa.addEventListener("change", savePm); pmTa.addEventListener("blur", savePm);
    pmBtn.addEventListener("click", () => { pmBox.hidden = !pmBox.hidden; pmBtn.setAttribute("aria-expanded", String(!pmBox.hidden)); pmBtn.textContent = pmBox.hidden ? "보기 ▾" : "접기 ▴"; if (!pmBox.hidden) paintPrev(); });
    panel.addEventListener("click", () => setTimeout(() => { if (!pmBox.hidden) paintPrev(); }, 0));
    panel.addEventListener("input", () => { if (!pmBox.hidden) paintPrev(); }); // 용어집 칸을 고치면 위 [기본 지침]에도 바로 반영
    paintPm();

    const go = el("button", "btn primary", "번역 시작"); go.type = "button";
    const stop = el("button", "btn", "중단"); stop.type = "button"; stop.hidden = true;
    const status = el("span", "at-status"); // 번역 시작·중단·상태는 창 맨 아래 줄(닫기 왼쪽)에 놓여요(아래 footer)
    const log = el("div", "at-log");
    // 창 맨 밑의 작은 안내문(원고가 구글로 간다는 점)
    const note = el("div", "at-note", "※ 원고 내용이 구글 서버로 전송돼요. 무료 키는 입력 내용이 구글의 서비스 개선에 쓰일 수 있다고 알려져 있어서, 공개되면 곤란한 원고라면 구글의 약관을 한 번 확인해 보세요.");
    note.style.cssText = "margin-top:10px; font-size:.72rem; line-height:1.5; opacity:.65;";
    panel.append(keyRow, modelRow, srcRow, tgtRow, rgRow, glRow, glBox, pmRow, pmBox, log, note);

    const st = document.createElement("style");
    st.textContent = "#autoTransOverlay .at-field{display:flex; align-items:center; flex-wrap:wrap; gap:6px 12px; margin-top:12px;} #autoTransOverlay .at-flabel{flex:0 0 5.6em; font-size:.82rem; font-weight:700;} #autoTransOverlay .at-field input{flex:1 1 220px; min-width:0; background:var(--bg); color:var(--ink); border:1px solid var(--line); border-radius:7px; padding:6px 9px; font:inherit; font-size:.85rem;} #autoTransOverlay .at-field input:focus-visible{outline:2px solid var(--accent); outline-offset:1px;} #autoTransOverlay .at-keymsg{font-size:.74rem; color:var(--sub);} #autoTransOverlay .at-keymsg[data-on=\"1\"]{color:var(--cm-ok);} #autoTransOverlay .seg button:disabled{opacity:.35; cursor:default;} #autoTransOverlay .at-log{margin-top:10px; font-size:.78rem; line-height:1.6; max-height:200px; overflow:auto;} #autoTransOverlay .at-log div.warn{color:var(--cm-warn);} #autoTransOverlay .at-log div.bad{color:var(--cm-bad);}";
    document.head.appendChild(st);

    let running = false, cancelled = false;
    const say = (msg, cls) => { const d = el("div", cls || "", msg); log.appendChild(d); log.scrollTop = log.scrollHeight; };

    function ensureBox(rows, k, tgt) { // 목표 언어 칸에 이 줄의 조각이 없으면 만들어 끼워 넣음(앞 줄의 같은 언어 조각 바로 뒤)
      let b = rows[k].by[tgt]; if (b) return b;
      const col = left.querySelector(':scope > .col[data-lang="' + tgt + '"]'); if (!col) return null;
      let prev = null; for (let j = k - 1; j >= 0; j--) if (rows[j].by[tgt]) { prev = rows[j].by[tgt]; break; }
      const ta = addBox(col, tgt, "", prev || null), wrap = ta.parentElement;
      if (!prev) col.insertBefore(wrap, col.firstChild);
      rows[k].by[tgt] = wrap; return wrap;
    }
    function writeBox(box, text) {
      box._ta.value = text;
      box._ta.dispatchEvent(new Event("input", { bubbles: true })); // 높이 맞춤·정렬·저장은 기존 입력 처리에 맡김
    }

    async function run() {
      if (running) return;
      const src = srcCode, targets = LANGS.map(l => l.code).filter(c => c !== src && on[c]);
      if (!targets.length) { showToast("번역할 언어를 하나 이상 고르세요.", true); return; }
      saveKey(); const hasKey = typeof window.__geminiHasKey === "function" && window.__geminiHasKey() && typeof window.__geminiGenerate === "function";
      const rows0 = buildRowMap();
      if (!rows0.some(r => !r.anchor && r.by[src] && r.by[src]._ta.value.trim())) { showToast(labelOf(src) + " 칸에 번역할 글이 없어요.", true); return; }
      if (!hasKey && !window.confirm("Gemini 키가 없어서, 앞뒤 문맥을 보지 못하는 일반 번역(조각마다 따로)으로 해요. 예배용으로는 품질이 떨어질 수 있어요.\n그래도 계속할까요? (위 칸에 무료 Gemini 키를 넣을 수 있어요)")) return;
      running = true; cancelled = false; go.disabled = true; stop.hidden = false; log.textContent = "";
      pushUndo("칸 전체 번역");
      try {
        for (const tgt of targets) {
          if (cancelled) break;
          await translateLanguage(src, tgt, hasKey);
        }
        say(cancelled ? "중단했어요. 지금까지 넣은 것은 그대로 있고, Ctrl/⌘+Z로 되돌릴 수 있어요." : "모두 끝났어요.", cancelled ? "warn" : "");
        status.textContent = cancelled ? "중단됨" : "완료";
      } catch (e) {
        say("오류: " + (e && e.message ? e.message : e), "bad"); status.textContent = "오류로 멈춤";
      } finally {
        running = false; go.disabled = false; stop.hidden = true;
        alignRowsSoon(); refreshInfoSoon(); saveStateDebounced();
      }
    }

    async function translateLanguage(src, tgt, hasKey) {
      const L = labelOf(tgt), rows = buildRowMap();
      const items = []; // 이 줄에서 번역할 원문들(성경 줄·빈 조각 제외), 줄 번호 k 기준
      rows.forEach((r, k) => { const b = r.anchor ? null : r.by[src]; if (b && !b.dataset.ref && b._ta.value.trim()) items.push({ k, id: String(k), text: b._ta.value.trim(), n: countSent(b._ta.value) }); });
      const rg = readRange(); // 번역할 줄 범위(앞뒤 문맥은 범위 밖 줄도 그대로 참고함)
      const numOf = k => { const b = rows[k] && rows[k].by[src], n = b && b._num ? parseInt(b._num.textContent, 10) : NaN; return n >= 1 ? n : k + 1; };
      const inRange = it => !rg || (numOf(it.k) >= rg.from && numOf(it.k) <= rg.to);
      const todo = items.filter(it => inRange(it) && !(rows[it.k].by[tgt] && rows[it.k].by[tgt]._ta.value.trim()));
      if (!todo.length) { say(rg ? L + ": 고른 줄(" + rg.from + "번 ~ " + (rg.to === Infinity ? "끝" : rg.to + "번") + ")에 번역할 조각이 없어요(글이 없거나 이미 들어 있어요). 다시 번역하려면 그 칸을 먼저 비워 주세요." : L + ": 번역할 조각이 없어요(이미 다 들어 있어요). 다시 번역하려면 그 언어 칸을 먼저 비워 주세요.", "warn"); return; }
      say(L + " 번역 시작 · " + todo.length + "조각" + (rg ? " (" + rg.from + "번 ~ " + (rg.to === Infinity ? "끝" : rg.to + "번") + " 줄)" : ""));
      const mismatched = [], failed = [], hangulLeft = [];
      let done = 0, i = 0;
      const upd = extra => { status.textContent = L + " " + done + "/" + todo.length + (extra ? " · " + extra : ""); };
      upd();
      while (i < todo.length && !cancelled) {
        const chunk = []; let chars = 0;
        while (i < todo.length && chunk.length < BATCH_PIECES && (chunk.length === 0 || chars + todo[i].text.length <= BATCH_CHARS)) { chars += todo[i].text.length; chunk.push(todo[i++]); }
        const first = items.indexOf(chunk[0]), last = items.indexOf(chunk[chunk.length - 1]);
        const before = items.slice(Math.max(0, first - CONTEXT), first).map(x => x.text), after = items.slice(last + 1, last + 1 + CONTEXT).map(x => x.text);
        const ctx = it => { const p = items.indexOf(it); return { b: items.slice(Math.max(0, p - CONTEXT), p).map(x => x.text), a: items.slice(p + 1, p + 1 + CONTEXT).map(x => x.text) }; };
        let got = new Map();
        if (hasKey) {
          try { got = await geminiBatch(src, tgt, chunk.map(c => ({ id: c.id, sentences: c.n, text: c.text })), before, after, s => upd("한도에 걸려 " + s + "초 쉬어요")); }
          catch (e) { say(L + ": 묶음 번역 실패(" + (e && e.message ? e.message : e) + ") → 조각별로 다시 해 봐요", "warn"); }
        }
        for (const it of chunk) {
          if (cancelled) break;
          let text = got.get(it.id) || "";
          if (hasKey && !text) { // 이 조각만 다시 요청
            try { const c = ctx(it); text = (await geminiBatch(src, tgt, [{ id: it.id, sentences: it.n, text: it.text }], c.b, c.a, s => upd("한도에 걸려 " + s + "초 쉬어요"))).get(it.id) || ""; } catch (e) { /* 아래 일반 번역으로 */ }
          }
          if (!text) { // 키가 없거나 Gemini가 안 될 때: 문장 단위 일반 번역(문장 수는 대체로 유지됨)
            try { text = await glossTranslate(it.text, ltcodeOf(src), ltcodeOf(tgt)); } catch (e) { failed.push(it.k); }
          }
          if (text && tgt !== "ko" && hangulRuns(text).length) { // 번역문에 한글이 그대로 남았으면: ① Gemini에 고쳐 달라고(키가 있을 때) ② 남은 한글 덩어리만 따로 번역해서 바꿔 넣음
            if (hasKey) {
              try {
                const c = ctx(it), left = hangulRuns(text).map(r => "\"" + r + "\"").join(", ");
                const fix = (await geminiBatch(src, tgt, [{ id: it.id, sentences: it.n, text: it.text, note: "Your previous translation was: \"" + text + "\" but it still contains untranslated Korean (Hangul) text: " + left + ". Rewrite the whole translation so that NO Korean characters remain: translate those words, and write names in the target language's usual form (Chinese characters for Chinese, Latin letters otherwise)." }], c.b, c.a, s => upd("한도에 걸려 " + s + "초 쉬어요"))).get(it.id);
                if (fix && hangulRuns(fix).length < hangulRuns(text).length) text = fix;
              } catch (e) { /* 아래에서 남은 한글만 따로 번역 */ }
            }
            const runs = [...new Set(hangulRuns(text))];
            if (runs.length) {
              const map = new Map();
              await Promise.all(runs.map(async r => { try { const t = (await glossTranslate(r, ltcodeOf("ko"), ltcodeOf(tgt))).trim(); if (t && !hangulRuns(t).length) map.set(r, t); } catch (e) { /* 못 바꾸면 그대로 둠 */ } }));
              if (map.size) text = text.replace(HANGUL_RUN, r => map.has(r) ? map.get(r) : r);
            }
            if (hangulRuns(text).length) hangulLeft.push(it.k);
          }
          if (text && hasKey && countSent(text) !== it.n) { // 문장 수가 다르면 한 번 더 고쳐 달라고 요청
            try {
              const c = ctx(it);
              const fix = (await geminiBatch(src, tgt, [{ id: it.id, sentences: it.n, text: it.text, note: "Your previous translation was: \"" + text + "\" which has " + countSent(text) + " sentence(s). It must have exactly " + it.n + " sentence(s) with the same meaning and information. Split or join sentences using the context." }], c.b, c.a, s => upd("한도에 걸려 " + s + "초 쉬어요"))).get(it.id);
              if (fix) text = fix;
            } catch (e) { /* 고치지 못하면 처음 번역을 씀 */ }
          }
          if (text) {
            const box = ensureBox(rows, it.k, tgt);
            if (box) { writeBox(box, text); if (countSent(text) !== it.n) mismatched.push(it.k); }
          }
          done++; upd();
        }
      }
      const num = k => { const b = rows[k] && rows[k].by[src]; return b && b._num && b._num.textContent ? b._num.textContent : String(k + 1); };
      say(L + (cancelled ? " 중단" : " 완료") + " · " + done + "/" + todo.length + "조각", cancelled ? "warn" : "");
      if (mismatched.length) say(L + ": 문장 수가 원문과 다른 조각 " + mismatched.length + "개 (줄 번호 " + mismatched.map(num).join(", ") + ") — 한번 확인해 주세요", "warn");
      if (hangulLeft.length) say(L + ": 한글이 그대로 남은 조각 " + hangulLeft.length + "개 (줄 번호 " + hangulLeft.map(num).join(", ") + ") — 직접 고쳐 주세요", "warn");
      if (failed.length) say(L + ": 번역하지 못한 조각 " + failed.length + "개 (줄 번호 " + failed.map(num).join(", ") + ")", "bad");
    }

    go.addEventListener("click", run);
    stop.addEventListener("click", () => { cancelled = true; status.textContent = "중단하는 중..."; });
    return { el: panel, footer: [status, stop, go], onOpen() { LANGS.forEach(x => { on[x.code] = x.code !== srcCode; }); /* 창을 열 때마다 번역 언어는 슬라이드 설정(제외·( ) 복사)과 상관없이 기준 언어 빼고 전부 켠 상태로 시작 */ paintRange(); keyIn.value = readKey(); paintKey(); pmTa.value = readPrompt(); paintPm(); if (!pmBox.hidden) paintPrev(); paintModel(); paintLangs(); }, onClose() { cancelled = true; }, isRunning: () => running };
  }
  window.__buildColumnPanel = build;
})();

/* ================= 3) [자동 번역] 버튼과 창 ================= */
// [자동 번역] 창: 칸 전체 번역(위 2번 패널)을 보여 준다. 번역은 Gemini(키가 있을 때)로 하고, 일치율 검사·드래그 미리보기는 건드리지 않는다.
(function initAutoTranslate() {
  const btn = document.getElementById("autoTransBtn");
  if (!btn || typeof window.__buildColumnPanel !== "function") return;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  const st = document.createElement("style");
  st.textContent = `
#autoTransOverlay .patch-modal,#autoTransHelpOverlay .patch-modal{width:min(640px,94vw); max-height:92vh; overflow:auto;}
#autoTransOverlay h2{margin:0 0 6px;}
#autoTransOverlay .at-sub{margin:0 0 10px; font-size:.78rem; color:var(--sub); line-height:1.5;}
#autoTransOverlay .at-row{display:flex; align-items:center; flex-wrap:wrap; gap:6px 14px; margin-top:10px;}
#autoTransOverlay .at-row label{display:inline-flex; align-items:center; gap:5px; font-size:.8rem; cursor:pointer;}
#autoTransOverlay .at-status{font-size:.74rem; color:var(--sub); flex:1 1 auto; min-width:0; text-align:left; margin-right:auto;}
#autoTransOverlay .at-actions,#autoTransHelpOverlay .at-actions{display:flex; justify-content:flex-end; gap:8px; margin-top:14px;}
`;
  document.head.appendChild(st);

  const overlay = el("div", "patch-overlay"); overlay.id = "autoTransOverlay";
  const modal = el("div", "patch-modal"); modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true"); modal.setAttribute("aria-labelledby", "atTitle"); modal.tabIndex = -1;
  const title = el("h2", null, "자동 번역"); title.id = "atTitle";
  const colPanel = window.__buildColumnPanel();
  const actions = el("div", "at-actions"); const closeBtn = el("button", "patch-close-btn", "닫기"); closeBtn.type = "button"; actions.appendChild(closeBtn);
  actions.insertBefore(colPanel.footer[0], closeBtn); colPanel.footer.slice(1).forEach(b => actions.insertBefore(b, closeBtn)); // [상태 … 중단 번역 시작 | 닫기]
  modal.append(title, colPanel.el, actions); overlay.appendChild(modal); document.body.appendChild(overlay);

  const open = () => { overlay.classList.add("open"); colPanel.onOpen(); };
  const close = () => { colPanel.onClose(); overlay.classList.remove("open"); };
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && overlay.classList.contains("open")) { e.preventDefault(); close(); } });

  // ---- 도움말 ▾ → [자동 번역 안내] ----
  const helpBtn = document.getElementById("autoTransHelpBtn");
  if (helpBtn) {
    const hOv = el("div", "patch-overlay"); hOv.id = "autoTransHelpOverlay";
    const hm = el("div", "patch-modal"); hm.setAttribute("role", "dialog"); hm.setAttribute("aria-modal", "true"); hm.tabIndex = -1;
    hm.appendChild(el("h2", null, "자동 번역 안내"));
    const ul = el("ul");
    [
      ["하는 일", "기준 언어 칸의 조각을 다른 언어 칸에 번역해 넣어요. 이미 번역이 있는 조각은 건너뛰어요."],
      ["Gemini 키", "aistudio.google.com/apikey 에서 무료로 받아요. 이 브라우저에만 저장되고, 없으면 문맥 없는 일반 번역으로 해요."],
      ["번역자용 링크", "https://hyuntak600.github.io/PPTgenerator/PPTgenerator.html?key=여기에Gemini키 — 키를 붙여 보내면 한 번 열 때 저장돼요."],
      ["되돌리기", "Ctrl/⌘+Z로 되돌려요. 번역 중에는 창을 닫지 마세요."],
    ].forEach(([h, t]) => { const li = el("li"); li.append(el("b", null, h + " "), document.createTextNode(t)); ul.appendChild(li); });
    const hAct = el("div", "at-actions"); const hClose = el("button", "patch-close-btn", "닫기"); hClose.type = "button"; hAct.appendChild(hClose);
    hm.append(ul, hAct); hOv.appendChild(hm); document.body.appendChild(hOv);
    const hOpen = () => { const menu = document.getElementById("helpMenu"); if (menu) menu.open = false; hOv.classList.add("open"); };
    const hShut = () => hOv.classList.remove("open");
    helpBtn.addEventListener("click", hOpen); hClose.addEventListener("click", hShut);
    hOv.addEventListener("click", e => { if (e.target === hOv) hShut(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && hOv.classList.contains("open")) { e.preventDefault(); hShut(); } });
  }

  btn.addEventListener("click", e => {
    if (e.detail > 0) btn.blur();
    if (appMode !== "slide") return;
    if (document.documentElement.getAttribute("data-view") === "slides") { showToast("편집 화면에서 쓸 수 있어요.", true); return; }
    open();
  });
})();
