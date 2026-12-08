"use strict";
// 자동 생성 파일 — 직접 고치지 말고 src/ 의 파일을 고친 뒤 python3 build.py 를 실행하세요.

/* ===== src/09-theme.js ===== */
(function(){
  const btn=document.getElementById("themeBtn"); if(!btn) return;
  const root=document.documentElement;
  const ic=n=>typeof icon==="function"?icon(n):""; // 01-core.js의 아이콘 함수가 없어도 버튼이 멈추지 않게
  const LABEL={dark:ic("moon")+"다크",light:ic("sun")+"라이트"};
  // 다크/라이트 두 가지만. 저장된 값이 없는 첫 방문에는 기기 설정을 한 번만 참고해 시작 모드를 정하고,
  // 버튼을 누르면 그때부터 고른 값이 저장된다.
  let mode=root.getAttribute("data-theme");
  if(mode!=="dark" && mode!=="light") mode=(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  function apply(save){
    root.setAttribute("data-theme",mode);
    btn.innerHTML=LABEL[mode];
    if(save){ try{ localStorage.setItem("subtitleTheme",mode); }catch(e){} }
  }
  btn.addEventListener("click",()=>{ mode = mode==="dark" ? "light" : "dark"; apply(true); });
  apply(false);
})();
(function(){
  const seg=document.getElementById("boldSeg"); if(!seg) return;
  const root=document.documentElement;
  function show(){
    const on=root.getAttribute("data-slide-bold")==="1";
    seg.querySelectorAll("button").forEach(b=>b.classList.toggle("active",(b.dataset.bold==="1")===on));
  }
  seg.addEventListener("click",e=>{
    const b=e.target.closest("button"); if(!b) return;
    if(b.dataset.bold==="1") root.setAttribute("data-slide-bold","1"); else root.removeAttribute("data-slide-bold");
    try{ localStorage.setItem("subtitleSlideBold", b.dataset.bold); }catch(err){}
    show();
    if(typeof recomputeAllFits==="function") recomputeAllFits();
  });
  show();
})();
;

/* ===== src/10-i18n.js ===== */
/* ── 화면 언어(한국어 / English) 전환 ──
   사전(EN)에 있는 한글 문구를 영어로 바꿔 보여주고, 한국어로 돌아가면 원래 문구로 복원한다.
   글자·툴팁·placeholder뿐 아니라 나중에 스크립트가 만드는 알림/라벨(MutationObserver), confirm 창도 같이 바꾼다.
   사전에 없는 문구는 그대로 한글로 남는다(새 문구는 EN 또는 RX에 한 줄 추가).
   굵은 글씨가 섞인 긴 문장은 요소에 data-en="영어 HTML"을 달면 통째로 바뀐다(어순이 달라도 자연스럽게).
   ※ data-en="…" 값 안에는 큰따옴표(")를 쓰지 말 것: <svg class="ic"> 같은 마크업은 class='ic'처럼 작은따옴표로 쓴다.
     큰따옴표가 있으면 속성이 거기서 끊겨 영어 문장이 중간까지만 보인다. */
(function(){
  const EN = {
    "지우는 기준":"Deletion rules","이렇게 판단해요":"How it decides","줄마다 글자 종류(한글·한자·알파벳·일본어 등)를 보고, 같은 언어 줄이 이어진 덩어리 단위로 그 칸의 언어인지 가려요. 영어와 인도네시아어는 대표 낱말로 구분해요.":"Each line is classified by script (Hangul, Han, Latin, Japanese…), then runs of same-language lines are judged as blocks against the column's language. English and Indonesian are told apart by common words.","지우는 것":"What gets deleted","그 칸 언어가 아닌 덩어리(예: 한국어 칸에 섞인 영어·중국어 원문)와, 일본어·그 밖의 문자 덩어리는 어느 칸에서든 지워요. 한 줄은 통째로 지우거나 남기고, 줄 안의 일부만 지우지는 않아요.":"Blocks that are not the column's language (e.g. English or Chinese source text mixed into the Korean column), and Japanese or other-script blocks in any column. A line is deleted or kept whole, never partly.","그대로 두는 것":"What stays","성경 구절 조각, 빈 줄, 숫자·기호뿐인 줄과 아주 짧은 줄(Amen·이름 등)은 앞 덩어리를 따라가요. 영어·인도네시아어를 가를 수 없는 알파벳 줄은 영어·인도네시아어 칸에서 남겨요.":"Bible pieces and blank lines stay. Number/symbol-only lines and very short lines (Amen, names) follow the block before them. Latin lines that can't be told apart as English or Indonesian stay in the English and Indonesian columns.","건너뛰는 칸":"Skipped columns","남는 줄이 10% 미만이면 칸을 잘못 고른 것으로 보고 그 칸은 통째로 건너뛰어요.":"If fewer than 10% of lines would remain, the column is assumed to be the wrong one and is skipped entirely.","글이 다 사라진 조각":"Pieces left empty","칸에 조각이 둘 이상이면 조각째 삭제하고, 하나뿐이면 빈 조각으로 남겨요.":"If the column has two or more pieces the empty piece is removed; if it's the only one it stays as an empty piece.","[삭제하기]를 누르기 전에는 아무것도 지워지지 않아요. 누른 뒤에는 Ctrl/⌘+Z로 되돌리고, 지운 글자는 삭제 ▾ → 섞인 언어 삭제 기록에서 볼 수 있어요.":"Nothing is deleted until you press [Delete]. Afterwards, undo with Ctrl/⌘+Z; deleted text is in Delete ▾ → Mixed-language deletion log.",
    "번역기 출력을 기록해요 (개발용)":"Record translator output (dev)",
    /* 자동 번역 창·Docs 저장·슬라이드 줌 */
    "자동 번역":"Auto translate","자동 번역 안내":"Auto translate guide","한국어를 中文·English·Indonesia로 자동 번역해요":"Auto-translate Korean into 中文 · English · Indonesia","[자동 번역] 창 사용법 · Gemini 키 받는 법":"[Auto translate] guide · How to get a Gemini key","사용법 · 서버 설치 안내":"Usage · Server setup guide","삭제 · 백업·복구":"Delete · Backup·Restore","섞인 언어 삭제 기록":"Mixed-language deletion log","[섞인 언어 자동 삭제]로 지운 글자 기록이에요":"Log of text removed by [Auto-delete mixed languages]","⏹ 중지하고 지금까지 저장":"⏹ Stop and save so far","확인 중...":"Checking...","복사하기":"Copy","클립보드로 복사":"Copy to clipboard","Docs 파일로 저장":"Save as Docs file","아래 글을 클립보드로 복사해요":"Copy the text below to the clipboard","아래 글을 .docx 파일로 저장해요":"Save the text below as a .docx file","슬라이드 전체 글자를 보고 복사해요":"View and copy all slide text","내보낼 내용이 없어요.":"Nothing to export.","파일을 만들지 못했어요.":"Couldn't create the file.","슬라이드 크기":"Slide size","슬라이드 축소":"Zoom out slides","슬라이드 확대":"Zoom in slides","눌러서 100%로":"Click to reset to 100%","Gemini API 키":"Gemini API key","없음":"None","저장됨":"Saved","링크로 받은 키 적용됨":"Key from link applied","사용 모델":"Model in use","기준 언어":"Source language","번역 언어":"Target languages","번역 용어집":"Translation glossary","보기 ▾":"Show ▾","접기 ▴":"Hide ▴","AI 프롬프트":"AI prompt","입력됨":"Entered","기본 지침 (지금 고른 기준→번역 언어 기준으로 모델에게 보내는 글, 읽기 전용)":"Default instructions (the text sent to the model for the source → target language you picked now, read-only)","추가 지침 (직접 적는 칸)":"Extra instructions (write your own)","예) 설교 문체는 존댓말로 번역해 주세요. 기도문은 \"당신\" 대신 \"주님\"으로 옮겨 주세요.":"e.g. Translate the sermon in a polite register. In prayers, render the address as “Lord” rather than “you”.","여기에 적은 글은 번역할 때마다 기본 지침 뒤에 덧붙여져요(이 브라우저에 저장). 비워 두면 기본 지침만 써요.":"Whatever you write here is added after the default instructions every time you translate (saved in this browser). Leave it empty to use only the default instructions.","번역 시작":"Start translating","중단":"Stop","중단됨":"Stopped","완료":"Done","오류로 멈춤":"Stopped by an error","중단하는 중...":"Stopping...","모두 끝났어요.":"All done.","※ 원고 내용이 구글 서버로 전송돼요. 무료 키는 입력 내용이 구글의 서비스 개선에 쓰일 수 있다고 알려져 있어서, 공개되면 곤란한 원고라면 구글의 약관을 한 번 확인해 보세요.":"※ Your script is sent to Google's servers. Free keys are reported to allow Google to use your input to improve its services, so if the script must not become public, check Google's terms first.","번역할 언어를 하나 이상 고르세요.":"Pick at least one language to translate into.","중단했어요. 지금까지 넣은 것은 그대로 있고, Ctrl/⌘+Z로 되돌릴 수 있어요.":"Stopped. What was filled in so far stays, and you can undo it with Ctrl/⌘+Z.","Gemini 키가 없어서, 앞뒤 문맥을 보지 못하는 일반 번역(조각마다 따로)으로 해요. 예배용으로는 품질이 떨어질 수 있어요.\n그래도 계속할까요? (위 칸에 무료 Gemini 키를 넣을 수 있어요)":"There is no Gemini key, so the plain translation that can't see the surrounding context (each piece separately) is used. Quality may be lower for worship use.\nContinue anyway? (You can enter a free Gemini key in the field above.)","하는 일":"What it does","기준 언어(기본 한국어) 칸의 조각을 언어별로 차례로 번역해서, 같은 줄의 다른 언어 조각에 넣어요. 한 언어가 끝나면 다음 언어로 넘어가요.":"Translates the pieces of the source-language column (Korean by default) one language at a time and puts each into the other languages' piece on the same row. When one language is finished it moves on to the next.","조각마다 따로":"Piece by piece","조각 하나가 슬라이드 하나예요. 번역은 그 조각의 내용만 담고, 앞뒤 조각은 문맥을 이해하는 데만 쓰여요. 뜻과 정보량이 같게 번역해요.":"One piece is one slide. A translation contains only that piece's content; neighbouring pieces are used only to understand the context. Translations keep the same meaning and amount of information.","문장 수 맞추기":"Matching sentence counts","조각마다 원문과 문장 수를 같게 맞춰요(영어 두 문장 ↔ 한국어·중국어의 긴 한 문장 같은 경우는 문맥을 살려 나눠서 맞춰요). 정말 안 될 때만 그대로 두고, 끝난 뒤 줄 번호를 알려 줘요.":"Each piece is made to have the same number of sentences as the original (when, for example, two English sentences correspond to one long Korean or Chinese sentence, it splits them using the context). It is left as is only when that truly isn't possible, and the row numbers are listed afterwards.","예배용 번역":"Worship translation","여러 민족이 함께 드리는 개신교 예배 자막으로 번역하도록 지시해요. 교회 용어와 성경 구절은 그 언어의 개신교 표현을 써요.":"The model is told to translate for the subtitles of a Protestant worship service attended by many ethnic groups. Church terms and Bible verses use the Protestant wording of each language.","이미 번역이 있는 조각":"Pieces already translated","건너뛰어요. 다시 번역하려면 [전체 조각 삭제]로 그 언어 칸을 먼저 비워 주세요. 성경 줄은 건드리지 않아요.":"are skipped. To translate again, first empty that language column with [Delete all pieces]. Bible rows are left alone.","Gemini 키":"Gemini key","https://aistudio.google.com/apikey 에서 구글 계정으로 무료로 받을 수 있어요. 이 브라우저에만 저장돼요. 키가 없으면 문맥을 보지 못하는 일반 번역(크롬 내장 번역 등)으로 해요. 무료 키는 분당 요청 수가 제한돼서, 한도에 걸리면 15초씩 쉬고 다시 해요.":"Get one free with a Google account at https://aistudio.google.com/apikey. It is saved only in this browser. Without a key, plain translation that can't see the context (Chrome's built-in translation, etc.) is used. Free keys limit requests per minute, so when the limit is hit it waits 15 seconds and tries again.","번역자용 링크":"Link for the translator","https://hyuntak600.github.io/PPTgenerator/PPTgenerator.html?key=여기에Gemini키  ← ?key= 바로 뒤에 키를 공백 없이 붙여서 보내세요. 받은 사람이 이 링크로 한 번 열면 키가 그 브라우저에 저장되고 주소창에서는 키가 지워져요. 그 뒤로는 키 없는 일반 주소로 열어도 돼요.":"https://hyuntak600.github.io/PPTgenerator/PPTgenerator.html?key=YOUR_GEMINI_KEY  ← Put the key right after ?key= with no spaces and send the link. When the recipient opens it once, the key is saved in their browser and removed from the address bar. After that they can open the normal address without the key.","다른 번역 기능":"Other translation features","슬라이드 밑 일치율 검사와 드래그 번역 미리보기는 Gemini를 쓰지 않고, 기존처럼 크롬 내장 번역(안 되면 서버)으로 해요.":"The match-rate check under slides and the drag-translation preview don't use Gemini; as before, they use Chrome's built-in translation (or the server if that fails).","번역을 시작할 때 한 번 저장돼요. Ctrl/⌘+Z로 되돌릴 수 있고, 번역 중에는 창을 닫지 말아 주세요(닫으면 그 자리에서 멈춰요).":"One undo point is saved when translation starts. You can undo with Ctrl/⌘+Z. Please don't close the window while translating (closing stops it right there).",
    "남은 모델은 자동으로 이어서 받아요":"Remaining models continue downloading automatically","모델 하나가 끝나면, 화면 아무 곳이나 한 번 누르거나 키를 누를 때 다음 모델을 이어서 받아요. 번역 칩을 여러 번 누를 필요가 없어요.":"When one model finishes, the next one continues the next time you click anywhere or press a key. No need to click the translation chip again and again.",
    "번역 모델을 모두 받았어요.":"All translation models are downloaded.","받을 번역 모델이 남았어요":"Translation models remain",
    "성경 DB에서 편집 중인 구절":"Verses you're editing in Bible DB","눌러서 이 구절을 고르기":"Click to pick this passage","이 구절에는 아직 불러올 내용이 없어요.":"This passage has no content to import yet.",
    "성경 DB 모드를 처음 상태로 되돌려요: 내가 고친 구절, 불러와 둔 구절들, 위쪽 성경·장·절 선택을 모두 초기화해요. 슬라이드 만들기 모드의 원고·백업·설정은 그대로예요":"Resets Bible DB mode to its starting state: your edited verses, the loaded verses and the book/chapter/verse picker at the top. Your script, backups and settings in Make slides mode stay as they are",
    "일치율:":"Match:","일치":"Match","주의":"Caution","불일치":"Mismatch","계산 중…":"Calculating…","비교할 언어 없음":"Nothing to compare","번역 실패":"Translation failed","번역문끼리 핵심 단어(명사 위주)가 얼마나 겹치는지 봐요 (65% 이상 일치 · 40% 이상 주의)":"Shows how many key words (mostly nouns) the translations share (65%+ match · 40%+ caution)",
    "전체 조각 삭제":"Delete all pieces","언어별 전체 조각 삭제":"Delete all pieces by language","칸의 글을 전부 지워요(성경 구절 줄은 그대로). 되돌리기: Ctrl/⌘+Z":"Deletes all text in this column (Bible verse rows stay). Undo: Ctrl/⌘+Z","칸에 지울 글이 없어요.":"Nothing to delete in this column.","칸의 글을 모두 지웠어요. (되돌리기: Ctrl/⌘+Z)":"Deleted all text in this column. (Undo: Ctrl/⌘+Z)",
    "글자 상태":"Text fit","글자 크기":"Font size","넘침":"Overflow","널널함":"Roomy","널널해서 그대로 둠":"Left as is: plenty of room",
    "기준 언어와 겹치는 단어":"Word shared with the reference language",
    "한 슬라이드에 넣을 문장 수":"Sentences per slide","2문장씩":"2 sentences each","1문장씩":"1 sentence each","2문장씩 나눠도 글자가 너무 크면 1문장씩을 고르세요.":"If the text is still too large with 2 sentences, choose 1 sentence each.","2문장이라 그대로 둠 (1문장씩을 고르면 나눠요)":"Left as is: 2 sentences (choose 1 sentence each to split)","1문장이라 그대로 둠":"Left as is: 1 sentence",
    "되돌리기":"Undo","다시 하기":"Redo","글자가 많으면 슬라이드마다 자동으로 줄어들어요. 슬라이드 위쪽 칸으로 그 슬라이드만 따로 정할 수도 있어요.":"Long text shrinks automatically per slide. You can also set one slide separately with the box above it.","모든 슬라이드의 기본 정렬이에요. 슬라이드 위쪽 버튼으로 그 슬라이드만 따로 바꿀 수 있어요.":"This is the default alignment for all slides. Use the buttons above a slide to change just that slide.",
    "슬라이드 자동 나눔":"Auto-split slides","글자가 넘치는 슬라이드를 문장 단위로 나눠요":"Split overflowing slides by sentence","오른쪽 슬라이드가 보이는 상태에서 눌러 주세요.":"Press this while the slides on the right are visible.","글자가 넘치는 슬라이드가 없어요.":"No slides have overflowing text.","결과":"Result","나누기":"Split","나눌 언어":"Languages to split","슬라이드당 문장":"Sentences / slide","기준":"Ref.","글자가 넘치는 슬라이드를 문장 단위로 나눠요. 나눌 언어를 고르면, 고른 언어끼리 문장 수가 같은 슬라이드만 나뉘어요. 아직 아무것도 바뀌지 않았고, [나누기]를 눌러야 나뉘어요.":"Splits slides whose text overflows into sentences. Choose the languages to split; only slides where the chosen languages have the same number of sentences are split. Nothing has changed yet — press [Split] to apply.","고르지 않은 언어는 글을 그대로 두고, 줄(슬라이드)이 어긋나지 않게 빈 조각만 뒤에 끼워 넣어요.":"Languages you don't choose keep their text as it is; only empty pieces are added after it so the rows (slides) stay aligned.","문장 수가 달라 건너뜀":"Skipped: sentence counts differ","2문장 이하라 그대로 둠":"Left as is: 2 sentences or fewer","고른 언어에 글이 없음":"No text in the chosen languages","나눌 수 있는 슬라이드가 없어요.":"No slides can be split.","비교 기준 언어(미리보기 번역 언어)":"Reference language (preview translation language)","다른 언어 평균 일치율":"Average match with the other languages",
    "처음 상태예요. 지울 내용이 없어요.":"Already in the starting state. Nothing to delete.","성경 DB를 처음 상태로 되돌렸어요.":"Bible DB was reset to its starting state.",
    "성경 구절 모음 지우기":"Clear verse collection","구절 모음 지우기":"Clear collection",
    "원고와 슬라이드를 비워요. 백업·복구에서 되돌릴 수 있어요":"Clear the script and slides. Restorable from Backup · Restore",
    "내가 고친 구절을 지우고 원래 내용으로 되돌려요":"Discard my edits and restore the original verses",
    "불러온 구절 모음 버튼을 지워요 (선택된 것만 남아요)":"Clear loaded verse buttons (keeps the selected one)",
    "⚠ 이 PC에 저장된 원고·백업·번역 캐시·설정을 모두 지워요":"⚠ Delete all saved script, backups, translation cache and settings on this PC",
    "고친 구절이 없어요. 지울 내용이 없어요.":"No edited verses. Nothing to delete.",
    "성경 구절 모음 버튼을 지웠어요. 고친 구절은 그대로예요.":"Verse-collection buttons cleared. Your edited verses are untouched.",
    "지울 구절 모음 버튼이 없어요. (버튼이 하나뿐이면 그대로 둬요)":"No verse-collection buttons to clear. (A single button is left as is.)",
    "다시 보지 않기":"Don't show again","다음 패치노트까지 안 보기":"Hide until the next patch note","새 패치노트가 나올 때까지 이 창을 자동으로 띄우지 않아요":"This window won't open by itself until the next patch note",
    "자동으로 띄우지 않아요. 시작 안내에서 다시 볼 수 있어요":"Won't open automatically. Reopen from Getting started",
    "이 안내 창은 이제 저절로 뜨지 않아요. 위쪽 [시작 안내]로 언제든 다시 볼 수 있어요.":"This guide won't open by itself any more. Reopen it any time with [Getting started] at the top.",
    "다음 패치노트가 나올 때까지 이 창이 뜨지 않아요. 위쪽 [패치노트]로 언제든 다시 볼 수 있어요.":"This window won't open until the next patch note. Reopen it any time with [Patch notes] at the top.",
    "패치노트":"Patch notes","기준 언어 칸의 조각을 다른 언어 칸에 번역해 넣어요. 이미 번역이 있는 조각은 건너뛰어요.":"Translates the source-language pieces into the other language columns. Pieces that already have a translation are skipped.","aistudio.google.com/apikey 에서 무료로 받아요. 이 브라우저에만 저장되고, 없으면 문맥 없는 일반 번역으로 해요.":"Get one free at aistudio.google.com/apikey. Stored only in this browser; without it, plain translation without context is used.","https://hyuntak600.github.io/PPTgenerator/PPTgenerator.html?key=여기에Gemini키 — 키를 붙여 보내면 한 번 열 때 저장돼요.":"https://hyuntak600.github.io/PPTgenerator/PPTgenerator.html?key=YourGeminiKey — send it with the key attached; it is saved when opened once.","Ctrl/⌘+Z로 되돌려요. 번역 중에는 창을 닫지 마세요.":"Undo with Ctrl/⌘+Z. Don't close the window while translating.","지우는 기준":"Criteria","줄마다 그 칸의 언어가 아닌 글자 위주면 지워요. 성경 조각과 숫자·기호뿐인 줄은 건드리지 않아요.":"Lines that are mostly not in the column's language are removed. Bible pieces and lines of only digits/symbols are left alone.","Ctrl/⌘+Z로 되돌려요. 지운 글자는 데이터 ▾ → 섞인 언어 삭제 기록에서 볼 수 있어요.":"Undo with Ctrl/⌘+Z. Removed text can be seen in Data ▾ → Mixed-language removal log.","새로 바뀐 기능이에요.":"What's new.","서버 없이 번역 칩을 눌러 모델만 받으면 돼요(크롬 138+ · 엣지 148+).":"No server needed: click the translation chip to download the models (Chrome 138+ · Edge 148+).","모델 받는 진행률 표시":"Model download progress","번역 칩에 %와 남은 모델 수가 보여요. 남은 모델은 화면을 누를 때 이어서 받아요.":"The chip shows the % and models left. Remaining models resume when you click the screen.","이번에 새로 생기거나 바뀐 기능이에요.":"What's new or changed in this version.","새 기능":"New","안내":"Note","닫기":"Close",
    "브라우저 내장 번역기":"Built-in browser translation","데스크톱 크롬 138 이상·엣지 148 이상에서는 Docker나 번역 서버 없이 번역해요. 위쪽 번역 칩을 눌러 모델을 한 번만 받으면 돼요.":"On desktop Chrome 138+ and Edge 148+, translate with no Docker or translation server. Click the translation chip at the top once to download the models.",
    "모델 받은 정도를 보여 줘요":"See how much has downloaded","번역 칩과 번역 안내 창에 받는 진행률과 아직 못 받은 모델이 표시돼요.":"The translation chip and the translation guide show the progress and which models are still missing.",
    "모델이 남았다고 뜨면 칩을 다시 눌러요":"If models are still left, click the chip again","브라우저가 한 번에 하나씩만 받게 해서, 남은 모델이 있으면 번역 칩을 한 번 더 눌러야 해요.":"The browser only downloads one at a time, so if any models are left, click the translation chip once more.",
    "받은 뒤에는 인터넷 없이도 돼요":"Works offline once downloaded","모델은 처음 한 번만 받아요. 내장 번역이 안 되는 언어 쌍이나 사파리 같은 다른 브라우저는 예전처럼 번역 서버로 넘어가요.":"Models are downloaded only the first time. Language pairs the built-in translator can't do, and other browsers like Safari, still use the translation server.",
    "성경 DB 모드에서 내가 고친 구절(초안)을 모두 지우고 원래 내용으로 되돌려요. 슬라이드 만들기 모드의 원고·백업·설정은 그대로예요":"Delete all verses you edited in Bible DB mode and restore the original text. Your script, backups and settings in Make slides mode stay as they are",
    "지울 수정 내용이 없어요.":"There are no edits to delete.","지우지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.":"Couldn't delete. Browser storage isn't available.",
    "＋ 목록에 담기":"＋ Add to list","추가할 구절":"Passages to add","이미 추가된 절이에요":"Already added","파란색 = 이미 추가된 절":"Blue = already added","목록에서 빼요":"Remove from list","더 담거나 [추가하기]를 눌러 한꺼번에 불러오세요.":"Add more, or press [Add] to load them all at once.",
    "＋ 구절 추가":"＋ Add verses","구절 추가":"Add verses","추가하기":"Add","불러온 구절":"Loaded passages","다른 성경·장·절을 함께 불러와요":"Load another Bible, chapter or verses too","눌러서 이 구절로 이동해요 (위의 성경·장·절이 이 구절 기준으로 바뀌어요)":"Click to jump to this passage (the Bible / Chapter / Verse boxes above switch to it)","이 구절을 화면에서 빼요 (고친 내용은 저장돼 있어요)":"Take this passage off the screen (your edits stay saved)","이 구절을 화면에서 빼요":"Take this passage off the screen","화면에서 뺐어요. 고친 내용은 저장돼 있어요.":"Taken off the screen. Your edits are still saved.","이미 불러온 절과 겹쳐요. 겹치지 않는 절을 골라 주세요.":"That overlaps verses already on screen. Pick verses that don't overlap.","⚠ 일부 장의 성경 데이터를 찾지 못했어요":"⚠ Couldn't find Bible data for some chapters","아직 데이터가 없어요":"No data yet",
    "슬라이드만 보기":"Slides only","슬라이드만":"Slides","툴팁":"Tips","사용 팁":"Tips","모든 사용 팁 보기":"Show all tips","편집":"Edit","편집 화면":"Editor view","편집 화면으로":"Back to editor","왼쪽 원고 칸을 숨기고 슬라이드만 크게 봐요 (끄기: Esc)":"Hide the script columns and view slides only (turn off: Esc)","왼쪽 원고 칸을 다시 보여 줘요 (Esc)":"Show the script columns again (Esc)",
    "취소":"Cancel","모두 삭제":"Delete all","삭제":"Delete","지우기":"Clear","복구":"Restore","바꾸기":"Replace","슬라이드에서 제외하거나 ( ) 복사로 둔 언어는 처음에 체크가 빠져 있어요. 필요하면 직접 체크하세요.":"Languages set to Exclude or ( ) copy start unchecked. Tick them if you want them split too.",
    "수정한 성경 구절 삭제":"Delete your Bible verse edits","성경 구절은 Ctrl/⌘+클릭으로 고르거나 지울 수 없어요. 구절을 눌러 고른 뒤 Delete를 누르거나 슬라이드의 ✕를 써 주세요.":"Bible verses can't be picked or deleted with Ctrl/⌘+click. Click the verse to select it, then press Delete, or use the ✕ on the slide.","백업으로 복구":"Restore backup","파일로 바꾸기":"Replace with file",
    "⚠ 저장 공간 부족":"⚠ Storage almost full","브라우저 저장 공간 사용량":"Browser storage used",
    "저장 공간이 부족해요. 눌러서 백업·복구를 열어요":"Storage is almost full. Click to open Backup · Restore",
    "저장 공간이 모자라 오래된 자동 백업을 줄였어요. 백업·복구에서 파일로 저장해 두세요.":"Storage is low, so older automatic backups were reduced. Save a file in Backup & Restore.",
    "저장 공간이 가득 차서 자동 백업을 못 하고 있어요. 백업·복구에서 파일로 저장해 두세요.":"Storage is full, so automatic backups can't be made. Save a file in Backup & Restore.",
    "저장 공간이 거의 차서 번역 캐시·오래된 백업을 정리했어요. 백업·복구에서 파일로 저장해 두세요.":"Storage was nearly full, so the translation cache and older backups were cleared. Save a file in Backup & Restore.",
    "이 성경 슬라이드 지우기":"Delete this Bible slide",
    "이 슬라이드를 한 칸 위로":"Move this slide up one","이 슬라이드를 한 칸 아래로":"Move this slide down one","슬라이드 순서를 바꿨어요.":"Slide order changed.",
    "다국어 자막 정렬 도구":"Multilingual Subtitle Alignment Tool",
    "슬라이드 만들기":"Make slides","성경 DB":"Bible DB","슬라이드 만들기 ↔ 성경 구절 데이터베이스 만들기":"Make slides ↔ Build the Bible verse database",
    "DB 코드 복사":"Copy DB code","슬라이드 선택":"Select slides","슬라이드 고르기 (시작 → 끝, 기본은 전부)":"Pick slides (start → end, default: all)","불러오는 중...":"Loading...","모든 데이터 삭제":"Delete all data","성경 DB 사용 안내":"Bible DB guide","ℹ️ 사용 안내":"ℹ️ Guide","성경 DB 작업 안내(수정한 내용 보내는 법, 로컬 데이터 등)를 다시 봐요":"View the Bible DB instructions again (how to send your edits, local data, etc.)","성경 DB 모드를 쓰기 전에 꼭 읽어 주세요.":"Please read this before using Bible DB mode.","이 구절들은 어디에 있나요?":"Where do these verses live?","수정한 내용을 프로그램에 반영하려면":"To get your edits into the program","슬라이드를 만들 때는":"When making slides","확인했어요":"Got it","① 선택한 절":"① Selected verses","① 지금 보고 있는 절":"① Current verse","② 선택한 절":"② Selected verses","지금 화면에 열려 있는 절(모든 페이지 a·b·c)의 코드를 만들어요":"Makes the code for the verse open on screen (all its pages a·b·c)","지금 화면에 열려 있는 절을 그대로 보여 줘요 (필요하면 고쳐서 복사)":"Shows the verse open on screen as is (edit it if you like, then copy)","성경·장을 바꿔 가며 절 또는 페이지(a·b·c)를 체크하면, 체크한 글만 한꺼번에 복사해요":"Change the book/chapter and check verses or pages (a·b·c) — only the checked text is copied together","성경·장을 골라 절을 체크하면 글이 아래에 모여요. (체크한 절이 없어요)":"Pick a book and chapter and check verses — their text gathers below. (No verses checked)","지금 보고 있는 절에는 복사할 내용이 없어요.":"The verse you are viewing has nothing to copy.","② 아직 안 보낸 것":"② Not sent yet","보낸 것도 포함":"Include already sent","보냈어요":"Mark as sent","고친 뒤 아직 '보냈어요'를 안 누른 모든 절":"All edited verses not yet marked as sent","이미 보냈다고 표시한 절도 목록에 함께 보여 줘요":"Also lists verses already marked as sent","코드를 보낸 뒤 눌러서 '보냈다'고 표시해요":"Press after sending the code to mark these verses as sent","✎ 표시: 고쳤고 아직 안 보낸 절 · ✓ 표시: 고친 뒤 보냈다고 표시한 절 — DB 코드 복사 ② 아직 안 보낸 것에서 모아 관리자에게 보내 주세요":"✎ = edited, not sent yet · ✓ = edited and marked as sent — collect them in Copy DB code ② Not sent yet and send them to the administrator","보냈다고 표시할 절이 없어요.":"There are no verses to mark as sent.","지금 보고 있는 절이 기본으로 체크돼 있어요. 다른 절이나 페이지(a·b·c)를 더 체크하거나 뺄 수 있어요":"The verse you are viewing is checked by default. Check more verses or pages (a·b·c), or uncheck some","고른 날짜에 수정한 모든 절을 (여러 장이어도) 한 번에 모아서 — 관리자에게 보낼 때 쓰세요":"All verses edited on the chosen date (even across chapters) in one go — use this to send to the administrator","이 장 전체 선택":"Select whole chapter","전체 해제":"Select none","선택 없음":"Nothing selected","이 장에는 내용이 있는 절이 없어요.":"This chapter has no verses with content.","날짜":"Date","이 날짜에 수정한 절을 모아요 (기본: 오늘)":"Gathers the verses edited on this date (default: today)","성경":"Bible","장":"Chapter","절":"Verse",
    "이전 장":"Previous chapter","다음 장":"Next chapter","이전 절 (키보드 ←)":"Previous verse (keyboard ←)","다음 절 (키보드 →)":"Next verse (keyboard →)","이전 절":"Previous verse","다음 절":"Next verse",
    "성경의 첫 장이에요.":"This is the first chapter of the Bible.","성경의 마지막 장이에요.":"This is the last chapter of the Bible.","이 장의 첫 절이에요.":"This is the first verse of the chapter.",
    "이 장의 마지막 절이에요. 다음 장은 장 옆 › 버튼을 눌러 주세요.":"This is the last verse of the chapter. Press the › next to Chapter to go to the next chapter.",
    "성경 불러오기":"Import Bible","성경 DB의 구절을 지금 원고 맨 뒤에 조각으로 넣어요":"Add verses from the Bible DB to the end of your script as pieces",
    "성경 DB에서 불러오기":"Import from Bible DB",
    "시작 절과 끝 절을 고르면 그 사이 구절이 지금 원고 맨 뒤에 조각으로 추가돼요(한 절만 넣으려면 시작 절만 고르세요). 흐리게 보이는 절은 아직 내용이 없어서 고를 수 없어요. 절이 여러 페이지면 16 (a) · 16 (b)처럼 나뉘어 보이지만, 슬라이드에는 숫자만 표시돼요. 넣은 뒤에는 슬라이드 위쪽의 ▲ ▼로 순서를 바꾸고, ✕로 지울 수 있어요.":"Pick a start and an end verse and everything in between is added to the end of your script as pieces (to add just one verse, pick only the start). Dimmed verses have no content yet and can’t be chosen. A verse with several pages appears as 16 (a) · 16 (b), but slides show only the number. Afterwards you can reorder with ▲ ▼ above a slide and delete with ✕.",
    "장 전체":"Whole chapter","이 장에서 내용이 있는 절을 처음부터 끝까지 고릅니다":"Selects every verse with content in this chapter","시작 절":"Start verse","끝 절":"End verse","시작 절 선택":"Select start verse","끝 절 선택":"Select end verse",
    "시작 절을 골라 주세요.":"Pick a start verse.","고른 범위에 내용이 있는 절이 없어요.":"No verse with content in the chosen range.",
    "전체 선택":"Select all","원고 뒤에 넣기":"Add to script","선택된 조각이 없어요.":"Nothing selected.",
    "이 장에는 아직 불러올 내용이 없어요.":"This chapter has no content to import yet.","아직 데이터가 없어요":"No data yet","성경 불러오기 직전":"Before Bible import",
    "bibleDB 폴더를 찾지 못했어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더가 있어야 해요.":"Couldn't find the bibleDB folder. It must be in the same place as PPTgenerator.html.",
    "언어별 원고를 문장 단위로 나눠 한 슬라이드에 짝지어 보고, 확인한 뒤 텍스트로 복사해 가는 도구예요.":"Split each language's script into sentences, pair them on one slide, check them, then copy the text out.",
    "이렇게 써요":"How to use", "직접 해보기 — 요한복음 3:16":"Try it — John 3:16",
    "성경 구절 언어":"Verse language","번역 결과":"Translate to","한국어":"Korean",
    "다음 패치노트까지 안 뜨게 하기":"Hide until the next patch note","이 창을 닫고, 다음 패치노트가 나올 때까지 열 때 자동으로 뜨지 않게 해요":"Closes this window and keeps it from opening automatically until the next patch note","다음 패치노트가 나올 때까지 이 창이 뜨지 않아요. 위쪽 [시작 안내]로 언제든 다시 볼 수 있어요.":"This window won't appear until the next patch note. You can reopen it anytime with [Getting started] at the top.",
    "왼쪽 칸 4개에 넣고 직접 나눠 보기":"Put it in the 4 left columns and try splitting",
    "왼쪽 칸 4개에 넣고 직접 나눠 보기":"Put it in the 4 left columns and try splitting",
    "이 체험은 영어로 번역해서 보여줘요. 영어 구절은 쓰지 않아요":"This tryout translates into English, so the English verse isn't used",
    "번역기 출력 기록":"Record translator output",
    "🆕 최신 패치노트":"🆕 Latest patch notes","개발자 노트":"Developer notes",
    "다음부터 처음에 자동으로 열지 않기":"Don't open this automatically next time","시작하기":"Get started",
    "번역 서버(LibreTranslate) 설치 안내":"Translation server (LibreTranslate) setup guide",
    "확인":"OK","전체 텍스트":"Full text","복사":"Copy","닫기":"Close","백업 · 복구":"Backup · Restore",
    "글은 이 브라우저에 자동 저장돼요. 브라우저 데이터를 지우거나 다른 브라우저·다른 파일 위치로 열면 보이지 않으니, 중요한 원고는 파일로도 받아 두세요.":"Your text is auto-saved in this browser. It won't appear if you clear browser data or open the file from another browser or location, so save important scripts to a file too.",
    "파일로 저장":"Save to file","파일에서 불러오기":"Load from file","자동 백업":"Auto backups",
    "(최근 3개 · 5분마다 · 24시간 보관 1개 · 지우기·복구 직전 내용도 여기에 남아요)":"(latest 3 · every 5 min · 1 kept for 24 hours · content from just before clearing/restoring is kept here too)",
    "ℹ️ 시작 안내":"ℹ️ Getting started","서버 안내":"Server guide",
    "번역 서버 확인 중":"Checking translation server","번역 서버 연결 안 됨":"Translation server not connected",
    "번역 서버 오류":"Translation server error","번역 서버 응답 이상":"Translation server bad response",
    "번역 서버 연결됨 · 언어 모델 부족":"Translation server connected · language models missing","번역 서버 연결됨":"Translation server connected",
    "⚠ 자동 저장 안 됨":"⚠ Auto-save off","자동":"Auto","다크":"Dark","라이트":"Light",
    "백업·복구":"Backup·Restore","작업 내용 지우기":"Clear current work","복사":"Copy",
    "기준 글자 크기":"Base font size","기본 정렬":"Default alignment","왼쪽":"Left","가운데":"Center","오른쪽":"Right",
    "세부 설정":"Advanced settings","선택한 글자 번역 언어":"Language for selected-text translation",
    "드래그한 글자를 이 언어로 번역해 보여줘요.":"Drag text to see it translated into this language.",
    "ProPresenter 캔버스 크기":"ProPresenter canvas size","가로":"Width","세로":"Height","직접 입력…":"Custom…",
    "출력 해상도예요 (1pt = 1px).":"Output resolution (1pt = 1px).",
    "슬라이드 글자 굵기":"Slide font weight","보통":"Regular","굵게":"Bold",
    "설치 안내 보기":"View setup guide","다시 확인":"Re-check","저장하고 다시 확인":"Save and re-check","서버 주소":"Server address",
    "언어별 칸에 원고를 붙여넣어요":"Paste each language's script into its column",
    "문장이 끝나는 곳에서 Enter로 나눠요":"Split at the end of each sentence with Enter",
    "오른쪽 슬라이드에서 언어끼리 짝이 맞는지 확인해요":"Check on the right that the languages line up",
    "전체 텍스트를 복사해 가져가요":"Copy the full text and take it away",
    "문장 나누기":"Split sentence","줄바꿈":"New line","조각 맨 앞에서":"At the start of a piece","앞 조각과 합치기":"Merge with previous piece",
    "슬라이드 속 문장을 클릭하면 원문 조각으로 이동":"Click a sentence in a slide to jump to its source piece",
    "슬라이드 구성":"Slide layout","설정":"Settings","슬라이드에 넣을 언어와 순서":"Languages and order on the slide",
    "⠿를 끌어서 순서를 바꿔요.":"Drag ⠿ to reorder.",
    "슬라이드":"Slide","슬라이드에 표시(기본)":"Show on the slide (default)","( ) 복사":"( ) copy",
    "복사할 때만 ( ) 안에 넣어요":"Only in ( ) when copying",
    "제외":"Exclude","슬라이드·복사에서 빼요":"Removed from slides and copy",
    "( ) 복사만":"( ) copy only","끌어서 순서를 바꿀 수 있어요":"Drag to reorder","기준 글자 크기 ":"Base font size",
    /* 툴팁 · placeholder */
    "요한복음 3장 16절":"John 3:16","요한복음 3:16을 언어별 칸 4개에 넣어요. 한국어·영어는 2조각으로 나눠 두고, 중국어·인도네시아어는 1조각으로 넣어 두니 직접 나눠 보세요 (칸이 모두 비어 있을 때만)":"Puts John 3:16 into the 4 language columns. Korean and English come already split into 2 pieces; Chinese and Indonesian are 1 piece each, so try splitting them yourself (only when all columns are empty)",
    "사용법 · 번역 체험 · 최신 패치노트 · 개발자 노트":"Usage · Translation demo · Patch notes · Developer notes",
    "번역 미리보기에 쓰는 번역 서버 설치 방법":"How to install the translation server used for previews",
    "눌러서 번역 서버 연결을 다시 확인":"Click to re-check the translation server connection",
    "브라우저 저장소를 쓸 수 없어요. 백업·복구에서 파일로 저장해 두세요":"Browser storage is unavailable. Save to a file from Backup·Restore.",
    "화면 색: 다크 ↔ 라이트 전환":"Theme: switch between Dark and Light",
    "자동 백업 목록에서 되돌리거나, 원고를 파일로 저장·불러와요":"Restore from the auto-backup list, or save/load the script as a file",
    "왼쪽 원고와 오른쪽 슬라이드를 모두 지우고 처음부터 시작해요":"Clear the left script and right slides and start over",
    "슬라이드 전체 글자를 메모장처럼 보여 주는 창을 열어요 (복사는 창 안의 복사 버튼)":"Open a notepad-style window with all slide text (use the Copy button inside)",
    "기준 글자 크기예요. 글자가 많으면 자동으로 줄어들어요":"Target font size. Shrinks automatically when text is long",
    "모든 슬라이드의 기본 정렬이에요":"Default alignment for all slides",
    "끌어서 순서를 바꿔요":"Drag to reorder",
    "기본은 프로프레젠터와 같은":"The default matches ProPresenter:",
    "예요.":".",
    "화면 언어 · Interface language":"Interface language · 화면 언어",
    /* 스크립트가 만드는 문구 */
    "안 받음":"Not downloaded","받기 실패":"Download failed","받음 · 최근 번역 오류":"Downloaded · recent translation error",
    "지원 안 함 (서버가 맡아요)":"Not supported (the server handles it)",
    "안 받은 팩은 위쪽 번역 칩을 눌러 받아요 (한 번에 하나씩 받아져서 여러 번 눌러야 할 수 있어요)":"Click the translation chip at the top to download missing packs (only one at a time, so you may need to click several times).",
    "툴팁 줄 숨기기 (위쪽 도움말 → 툴팁에서 다시 켜요)":"Hide the tips bar (turn it back on from Help → Tips)","툴팁 줄 숨기기":"Hide tips bar",
    "숨겨 둔 툴팁 줄(단축키 안내)을 다시 보여 줘요":"Show the hidden tips bar (shortcut hints) again",
    "툴팁 줄을 숨겼어요. 위쪽 도움말 → 툴팁에서 다시 볼 수 있어요.":"Tips bar hidden. You can bring it back from Help → Tips at the top.",
    "툴팁 줄을 다시 보여 줘요.":"Tips bar is back.","툴팁 줄이 이미 보이고 있어요.":"The tips bar is already showing.",
    "브라우저 내장 번역 팩":"Browser built-in packs","번역 서버 언어 모델":"Translation server language models",
    "받음":"Downloaded","받음 · 최근 번역 오류 (마우스를 올려 보세요)":"Downloaded · recent translation error (hover to see)","받는 중":"Downloading","안 받음 (번역 칩을 눌러 받기)":"Not downloaded (click the translation chip)",
    "받기 실패 (번역 칩을 다시 눌러 주세요)":"Download failed (click the translation chip again)",
    "이 브라우저는 지원 안 함 (서버가 맡아요)":"Not supported by this browser (the server handles it)",
    "이 브라우저에는 내장 번역기가 없어요":"This browser has no built-in translator",
    "설치됨":"Installed","서버에 없음 (설치 필요)":"Not on the server (install needed)",
    "서버에 연결되지 않아 확인할 수 없어요":"Can't check: the server isn't connected",
    "LibreTranslate 서버 연결 확인 중...":"Checking LibreTranslate server connection...",
    "맥의 5000번 포트를 AirPlay 수신 모드가 쓰고 있는 것 같아요(HTTP 403). 시스템 설정 → 일반 → AirDrop 및 Handoff에서 AirPlay 수신 모드를 끄고 다시 확인해 주세요.":"Port 5000 on your Mac seems to be used by AirPlay Receiver (HTTP 403). Turn off AirPlay Receiver in System Settings → General → AirDrop & Handoff, then check again.",
    "사파리는 일주일 넘게 안 열면 저장 데이터가 지워질 수 있어요. 수정한 구절은 그때그때 DB 코드로 보내 주세요.":"Safari may erase saved data if you don\u2019t open this page for over a week. Send edited verses as a DB code as you go.",
    "주소는 http:// 로 시작해야 해요. 예: http://localhost:5000":"The address must start with http://, e.g. http://localhost:5000",
    "서버 주소를 저장했어요. 다시 확인합니다.":"Server address saved. Re-checking.",
    "드래그하면 번역이 여기 보여요":"Drag to see the translation here",
    "이 조각이 들어간 슬라이드로 이동":"Go to the slide containing this piece","(비어있음)":"(empty)","번역 중...":"Translating...",
    "(번역 실패 · 번역 서버 확인)":"(Translation failed · check the translation server)",
    "클릭하면 왼쪽 원문 조각으로 이동해요":"Click to jump to the source piece on the left",
    "이 슬라이드만 글자 크기를 따로 정해요. 비워 두면 위쪽 기준 글자 크기를 따라가요":"Set the font size for this slide only. Leave empty to follow the base font size.",
    "이 슬라이드 글자 크기(pt)":"Font size for this slide (pt)","이 슬라이드만 글자를 줄여서 넘치지 않게 해요 (다시 누르면 원래대로)":"Shrink the text on this slide only so it fits (click again to undo)","이 슬라이드의 개별 설정을 지우고 기본값으로":"Clear this slide's own settings and use the defaults",
    "왼쪽 원고와 오른쪽 슬라이드가 모두 지워져요. 계속할까요?":"The left script and right slides will all be cleared. Continue?",
    "처음 상태로 되돌렸어요. 지우기 직전 내용은 백업·복구에서 되돌릴 수 있어요.":"Reset to the initial state. Content from just before clearing can be restored in Backup·Restore.",
    "슬라이드에는 언어가 하나 이상 있어야 해요.":"At least one language must be on the slide.",
    "복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.":"Couldn't copy. Please check your browser's clipboard permission.","복사했어요.":"Copied.",
    "복사할 내용이 없어요. 왼쪽 칸에 원고를 먼저 붙여넣어 주세요.":"Nothing to copy. Paste a script into the left columns first.",
    "비우기 직전":"Before clearing","24시간 보관":"24-hour keep","자동":"Auto","복구 직전":"Before restoring",
    "다른 탭에서 이 도구가 편집되고 있어요. 두 곳에서 동시에 고치면 나중에 저장된 쪽이 덮어써요.":"This tool is being edited in another tab. If you edit in both, the one saved last overwrites the other.",
    "복구할 내용을 저장하지 못했어요.":"Couldn't save the content to restore.",
    "아직 자동 백업이 없어요. 글을 쓰면 1분에 한 번씩 자동으로 쌓여요.":"No auto backups yet. They accumulate every minute as you type.",
    "이 시점으로 복구":"Restore to this point","이 백업 하나만 지워요 (현재 작업 내용은 그대로예요)":"Delete just this backup (your current work stays as it is)","백업 삭제":"Delete backup","이 백업을 지울까요? 지운 백업은 되돌릴 수 없어요. 지금 작업 중인 내용은 그대로예요.":"Delete this backup? A deleted backup can't be brought back. Your current work stays as it is.","백업을 지웠어요.":"Backup deleted.","백업을 지우지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.":"Couldn't delete the backup. Browser storage isn't available.","이 백업으로 되돌릴까요? 지금 내용도 백업에 남겨 둬요.":"Restore this backup? The current content is also kept as a backup.",
    "백업 파일을 저장했어요.":"Backup file saved.","백업 파일을 읽지 못했어요. 이 도구에서 저장한 .json 파일인지 확인해 주세요.":"Couldn't read the backup file. Make sure it's a .json saved by this tool.",
    "파일 내용으로 바꿀까요? 지금 내용도 자동 백업에 남겨 둬요.":"Replace with the file's content? The current content is also kept in the auto backups.",
    "저장된 데이터를 읽지 못해 가장 최근 자동 백업으로 열었어요.":"Couldn't read the saved data, so the latest auto backup was opened.",
    "저장된 데이터를 읽지 못했어요. 원본은 브라우저에 따로 보관해 뒀어요.":"Couldn't read the saved data. The original is kept separately in the browser.",
    "위 구절을 마우스로 드래그해 보세요. 고른 부분의 번역이 여기에 나와요.":"Drag over the verse above with your mouse. The translation of what you select appears here.",
    "이 체험에서는 English 번역만 보여줘요":"This tryout only shows English",
    "이 구간은 체험용 번역표에 없어요. 다른 구간을 드래그해 보세요.":"This span isn't in the tryout's translation table. Try dragging a different span.",
    "체험용 번역표를 불러오지 못했어요. 페이지를 새로고침해 주세요.":"Couldn't load the tryout translation table. Please refresh the page.",
    "요한복음 3:16을 넣었어요. 한국어·영어는 2조각으로 나눠 뒀어요. 중국어·인도네시아어도 내용에 맞게 다른 조각으로 나눠 보세요 (나눌 자리에 커서를 두고 Enter)!":"John 3:16 inserted. Korean and English are already split into 2 pieces. Now split the Chinese and Indonesian ones to match the meaning (put the cursor where you want to split and press Enter)!",
    "이미 원고가 있어서 예시를 넣지 않았어요. \"작업 내용 지우기\" 후 다시 눌러 주세요.":"There is already text, so the example wasn't inserted. Press \"Clear current work\" and try again.",
    "요한복음 3:16을 넣었어요. 왼쪽 글자를 드래그하면 번역을 확인할 수 있어요.":"John 3:16 inserted. Drag over the text on the left to see the translation.",
    /* 영어 화면 보강(빠져 있던 문구) */
    "中文":"Chinese","Indonesia":"Indonesian","이전으로 되돌리기 (Ctrl/⌘+Z)":"Undo (Ctrl/⌘+Z)","다시 하기 (Ctrl/⌘+Shift+Z)":"Redo (Ctrl/⌘+Shift+Z)","시작 슬라이드":"Start slide","끝 슬라이드":"End slide","지금 만들던 왼쪽 원고와 오른쪽 슬라이드만 비우고 새로 시작해요. 백업·설정·번역 캐시는 그대로 남고, 지우기 직전 내용은 백업·복구에서 되돌릴 수 있어요":"Clears only the left script and right slides you're working on and starts fresh. Backups, settings and the translation cache stay, and what you had just before clearing can be restored from Backup·Restore.","수정한 구절을 관리자에게 보낼 코드로 복사해요":"Copy your edited verses as code to send to the administrator","⚠ 이 PC에 저장된 데이터(원고·자동 백업·번역 캐시·설정)를 지우고 처음 상태로 되돌려요. 성경 DB(내가 수정한 구절 포함)는 지워지지 않아요":"⚠ Deletes the data saved on this PC (script, automatic backups, translation cache, settings) and resets to the starting state. The Bible DB (including your own verse edits) is not deleted.","성경 구절은 한 슬라이드로 고정돼 있어서 합칠 수 없어요.":"A Bible verse is fixed as one slide, so it can't be merged.","성경 구절 위에 합칠 조각이 없어요.":"There's no piece above this verse to merge with.","성경 구절은 한 슬라이드로 고정돼 있어서 나눌 수 없어요.":"A Bible verse is fixed as one slide, so it can't be split.","맨 위예요.":"Already at the top.","맨 아래예요.":"Already at the bottom.","이 줄은 언어마다 성경 표시가 달라서 지울 수 없어요. 오른쪽 위 ✕를 써 주세요.":"This line can't be deleted on its own because each language shows the verse reference differently. Use the ✕ at the top right.","되돌릴 내용이 없어요.":"Nothing to undo.","이전으로 되돌렸어요.":"Undone.","다시 할 내용이 없어요.":"Nothing to redo.","다시 적용했어요.":"Redone.","삭제하지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.":"Couldn't delete. Browser storage isn't available.","성경 DB 모드에서는 작업 내용 지우기를 쓸 수 없어요.":"Clear current work isn't available in Bible DB mode.","슬라이드 삭제 직전":"Before slide delete","복사할 슬라이드가 없어요.":"There are no slides to copy.","슬라이드가 없어요.":"There are no slides.","전부":"All","DB 초안을 읽지 못해 원본을 따로 보관했어요. 덮어쓰지 않도록 저장을 멈춥니다.":"Couldn't read the DB draft, so the original was set aside. Saving is paused so nothing gets overwritten.","⚠ 이 장의 성경 데이터를 찾지 못했어요":"⚠ Couldn't find Bible data for this chapter","⚠ bibleDB/bibledb.js를 찾지 못했어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더가 있어야 해요.":"⚠ Couldn't find bibleDB/bibledb.js. The bibleDB folder must be in the same place as PPTgenerator.html.","bibleDB 폴더를 찾지 못해 DB 모드를 열 수 없어요. PPTgenerator.html과 같은 위치에 bibleDB 폴더를 두세요.":"Couldn't find the bibleDB folder, so DB mode can't be opened. Put the bibleDB folder in the same place as PPTgenerator.html.","책 이름 검색  (요한 · John · 43)":"Search books  (John · 요한 · 43)","찾는 책이 없어요":"No matching book","구약":"Old Testament","신약":"New Testament","선택":"Select","불러오는 중이에요…":"Loading…","불러오는 중…":"Loading…","시작 절을 누르세요":"Click the start verse","시작 슬라이드를 누르세요":"Click the start slide","끝 절을 누르세요 (같은 절 = 한 절만)":"Click the end verse (same verse = just one)","끝 슬라이드를 누르세요 (같은 슬라이드 = 한 장만)":"Click the end slide (same slide = just one)","장 고르기":"Pick a chapter","성경 선택":"Select Bible","성경 고르기 (이름·영어·번호로 검색)":"Pick a book (search by name, English or number)","절 선택":"Select verse","절 고르기 (시작 절 → 끝 절)":"Pick verses (start verse → end verse)","절 고르기: 시작 절 → 끝 절을 차례로 누르거나 [장 전체] · ✎ 표시: 고쳤고 아직 안 보낸 절 · ✓ 표시: 고친 뒤 보냈다고 표시한 절 — DB 코드 복사 ② 아직 안 보낸 것에서 모아 관리자에게 보내 주세요":"Pick verses: press a start verse then an end verse, or [Whole chapter] · ✎ = edited, not sent yet · ✓ = marked as sent after editing — collect them in Copy DB code ② Not sent yet and send them to the administrator","다른 절과는 합칠 수 없어요. 절마다 따로 저장돼요.":"Pieces of different verses can't be merged. Each verse is saved separately.","이 장의 절 목록을 아직 불러오지 못했어요.":"The verse list for this chapter hasn't loaded yet.","절 표시가 맞지 않아 저장을 멈췄어요. 이 화면을 새로고침해 주세요(이전에 저장된 내용은 그대로예요).":"Verse labels don't match, so saving was stopped. Please reload this page (what was saved before is unchanged).","✎ 고친 절 · ✓ 보낸 절 · 흐림 = 내용 없음":"✎ edited · ✓ sent · dimmed = no content","절을 골라 주세요.":"Pick a verse.","복사할 내용이 없어요.":"Nothing to copy.","DB 코드를 복사했어요.":"DB code copied.","DB 초안을 읽지 못하는 상태라 코드를 만들지 않아요. 원본은 브라우저에 보관돼 있어요.":"The DB draft can't be read, so no code is generated. The original is kept in your browser.","DB 초안을 읽지 못하는 상태라 표시하지 않아요. 원본은 브라우저에 보관돼 있어요.":"The DB draft can't be read, so nothing was marked. The original is kept in your browser.","절을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.":"The verse is still loading. Please try again in a moment.","표시를 저장하지 못했어요. 브라우저 저장소를 쓸 수 없는 상태예요.":"Couldn't save the marking. Browser storage isn't available.","이 장에는 아직 복사할 내용이 없어요. 다른 장을 골라 주세요.":"This chapter has nothing to copy yet. Pick another chapter.",
    "전체화면":"Full screen","전체화면 끝내기":"Exit full screen","전체화면을 끝내요 (Esc)":"Exit full screen (Esc)","슬라이드를 화면 가득 보여 줘요 (끝내기: Esc)":"Show the slides full screen (exit: Esc)","전체화면을 열지 못했어요.":"Couldn't open full screen.","첫 슬라이드예요.":"This is the first slide.","마지막 슬라이드예요.":"This is the last slide.","이동":"Go","슬라이드 번호":"Slide number","슬라이드 번호로 이동":"Go to slide number","찾기":"Find","원고에서 찾기":"Find in script","결과 없음":"No results","이전 결과 (Shift+Enter)":"Previous result (Shift+Enter)","다음 결과 (Enter)":"Next result (Enter)","닫기 (Esc)":"Close (Esc)","원고에서 글자를 찾아요 (Ctrl/⌘+F)":"Find text in the script (Ctrl/⌘+F)","편집 화면에서 원고를 찾을 수 있어요.":"You can search the script in the editor view.","슬라이드 번호를 입력해 바로 이동해요 (Ctrl/⌘+G)":"Type a slide number to jump straight to it (Ctrl/⌘+G)","문장 나누기":"Split sentence","조각 합치기":"Merge pieces","조각 삭제":"Delete piece","작업 내용 지우기":"Clear current work","구절 삭제":"Delete verse","글 입력":"Typing","붙여넣기":"Paste","잘라내기":"Cut","글 수정":"Text edit","성경 불러오기":"Bible import","예시 넣기":"Insert example","넣을 위치":"Insert at","원고 맨 뒤":"End of script","선택한 조각 아래":"Below selected piece","선택한 조각 아래에 넣기":"Insert below selected piece","원고에서 조각을 하나 고르거나 커서를 두면 그 아래에 넣을 수 있어요":"Pick a piece in the script or place the cursor in one to insert below it","성경 DB의 구절을 원고 맨 뒤나 선택한 조각 아래에 조각으로 넣어요":"Insert verses from the Bible DB as pieces at the end of the script or below the selected piece",
    "기타 ▾":"More ▾","기타":"More","그 밖의 도구 (다른 언어 줄 거르기)":"More tools (filter out other-language lines)","다른 언어 줄 거르기":"Filter out other-language lines","각 언어 칸에서 그 칸 언어가 아닌 줄(원문 등)을 빼요. 되돌리기: Ctrl/⌘+Z":"Remove lines that are not in each column's language (originals, etc.). Undo: Ctrl/⌘+Z","다른 언어로 보이는 줄이 없어요.":"No lines in another language were found.","편집 화면에서 쓸 수 있어요.":"You can use this in the editor view.","언어 거르기":"Language filter","붙여넣기(단락 나누기)":"Paste (split into paragraphs)",
    "도움말":"Help","데이터":"Data","화면 색":"Theme","화면 언어":"Language","섞인 언어 자동 삭제":"Auto-delete mixed languages","각 칸에 섞인 다른 언어 줄을 지워요":"Remove lines in other languages from each column",
    "미리 나뉘어 있어요":"Already split","직접 나눠 보세요":"Split it yourself","아직 한 조각이에요. 글자를 드래그해서 번역을 보고, 한국어·영어의 2번 조각과 같은 뜻이 시작되는 곳에 커서를 두고 Enter를 눌러 보세요.":"Still one piece. Drag over the text to see its translation, then put the cursor where the same meaning starts as piece 2 of Korean and English, and press Enter.","잘 나눴어요! 한국어·영어와 같은 자리에서 나뉘었어요.":"Well done! It is split at the same place as Korean and English.","조각이 너무 많아요. 한국어·영어처럼 2조각이 되게 해 보세요. (조각 맨 앞에서 Backspace를 누르면 앞 조각과 합쳐져요)":"Too many pieces. Try to end up with 2 pieces, like Korean and English. (Backspace at the start of a piece merges it with the previous one)","나뉜 자리가 한국어·영어와 조금 달라요. 2번 조각이 “믿는 자마다 … 영생을 얻게 하려…(that whosoever…)”로 시작하게 나눠 보세요. (조각 맨 앞에서 Backspace로 합친 뒤 다시 나눠도 돼요)":"The split is a little different from Korean and English. Make piece 2 start with the meaning of “that whosoever…”. (You can merge with Backspace at the start of a piece and split again)","글 중간에 커서를 두고 Enter를 눌러 주세요.":"Put the cursor in the middle of the text and press Enter.","글자를 드래그하면 그 부분의 번역이 여기에 나와요. 번역을 보고 같은 뜻이 시작되는 곳을 찾아 보세요.":"Drag over the text and its translation appears here. Use it to find where the same meaning starts.","영어 구절은 번역하지 않아요.":"English verses are not translated.","처음부터 다시":"Start over","튜토리얼 — 번역을 보고 직접 나눠 보기":"Tutorial — split it yourself using the translation",
  };
  const L = x => EN[x] || x;
  const errT = m => String(m).replace("Gemini 키가 없어요", "No Gemini key").replace("Gemini 한도(429)", "Gemini limit (429)").replace(/Gemini 오류 (\d+)/, "Gemini error $1").replace("Gemini 응답이 비었어요", "Gemini response was empty").replace("Gemini 호출 실패", "Gemini call failed").replace(/Google 번역 오류 (\d+)/, "Google Translate error $1").replace("Google 번역 응답이 비었어요", "Google Translate response was empty");
  const PN = n => n + (n === "1" ? " piece" : " pieces");
  const LB = "(한국어|中文|English|Indonesia)";
  const undoName = a => EN[a] || a.replace(/^(\d+)개 조각 삭제$/, (m, n) => "Delete " + n + " pieces");
  const RX = [
    [/^글자가 넘치는 슬라이드 (\d+)장 · 널널한 슬라이드 (\d+)장 \(넘치는 슬라이드만 나눠요\)$/, (a, b) => a + " slide(s) with overflowing text · " + b + " roomy slide(s) (only overflowing slides are split)"],
    [/^글자가 넘쳐요\. 누르면 (\d+)pt로 줄여요$/, p => "Text overflows. Click to shrink to " + p + "pt"],
  [/^누르면 원래 크기\((\d+)pt\)로 돌아가요$/, p => "Click to go back to the original size (" + p + "pt)"],
  [/^글자가 넘쳐요\. (\d+)pt로 줄이면 들어가요$/, p => "Text overflows. Shrinking to " + p + "pt would make it fit"],
  [/^글자가 넘치지 않아요\. (\d+)pt 그대로예요$/, p => "Text fits. Stays at " + p + "pt"],
    [/^(.+) 칸에 지울 글이 없어요\.$/, l => "Nothing to delete in the " + L(l) + " column."],
    [/^(.+) 칸의 글을 모두 지웠어요\. \(되돌리기: Ctrl\/⌘\+Z\)$/, l => "Deleted all text in the " + L(l) + " column. (Undo: Ctrl/⌘+Z)"],
    [/^(.+) 전체 조각 삭제$/, l => "Delete all " + L(l) + " pieces"],
    [/^(.+) 칸의 글 (\d+)조각을 전부 지울까요\?( \(성경 구절 줄은 그대로 남아요\))?\n다른 언어 칸은 그대로예요\. 되돌리기: Ctrl\/⌘\+Z 또는 백업·복구$/, (l, n, r) => "Delete all " + n + " pieces of text in the " + L(l) + " column?" + (r ? " (Bible verse rows stay.)" : "") + "\nOther language columns stay as they are. Undo: Ctrl/⌘+Z or Backup & restore"],
    [/^(.+) 칸 전체 삭제$/, l => "Delete all in " + L(l)],
    [/^나눔 ([\d+]+)$/, p => "Split " + p],
    [/^슬라이드 (\d+)장을 (\d+)장으로 나눠요$/, (a, b) => "Split " + a + (a === "1" ? " slide" : " slides") + " into " + b],
    [/^(.+) 기준 일치율$/, l => "Match with " + l + " (reference)"],
    [/^번역 모델 (\d+)개가 남았어요\. 아무 곳이나 한 번 누르거나 키를 누르면 이어서 받아요\.$/, n => n + " translation model(s) left. Click anywhere or press a key to continue downloading."],
    [/^받을 번역 모델이 (\d+)개 남았어요\. 위쪽 번역 칩을 한 번 더 눌러 주세요\.$/, n => n + " translation model(s) left. Click the translation chip at the top once more."],
    [/^(번역문끼리[^\n]*)\n가장 안 맞는 쌍: (.+) ↔ (.+) \((\d+)%\)$/s, (a, x, y, n) => T(a) + "\nWeakest pair: " + L(x) + " ↔ " + L(y) + " (" + n + "%)"],
    [/^슬라이드 (\d+)장을 (\d+)장으로 나눴어요\.(?: 언어마다 문장 수가 달라 건너뛴 슬라이드: ([^.]+)\.)?(?: 2문장 이하라 그대로 둔 슬라이드: ([^.]+)\.)? \(되돌리기: Ctrl\/⌘\+Z\)$/, (a, b, k, sh) => "Split " + a + (a === "1" ? " slide" : " slides") + " into " + b + "." + (k ? " Skipped (sentence counts differ between languages): " + k + "." : "") + (sh ? " Left as is (2 sentences or fewer): " + sh + "." : "") + " (Undo: Ctrl/⌘+Z)"],
    [/^나눌 수 있는 슬라이드가 없어요\.(?: 언어마다 문장 수가 달라 건너뛴 슬라이드: ([^.]+)\.)?(?: 2문장 이하라 그대로 둔 슬라이드: ([^.]+)\.)?$/, (k, sh) => "No slides can be split." + (k ? " Skipped (sentence counts differ between languages): " + k + "." : "") + (sh ? " Left as is (2 sentences or fewer): " + sh + "." : "")],
    [/^(\d+)개 한꺼번에 추가$/, n => "Add " + n + " at once"],
    [/^추가할 구절 (\d+)개$/, n => "Passages to add: " + n],
    [/^받는 중 (\d+)%$/, n => "Downloading " + n + "%"],
    [/^번역 모델 받는 중 (\d+)% \((\d+)\/(\d+)\)$/, (p, d, n) => "Downloading models " + p + "% (" + d + "/" + n + ")"],
    [/^모델 (\d+)개 남음 · 아무 곳이나 누르면 이어받기$/, n => n + " models left · click anywhere to resume"],
    [/^한 화면에는 절을 최대 (\d+)절까지 불러올 수 있어요\.$/, n => "You can load up to " + n + " verses on one screen."],
    [/^(.+) · (\d+)절$/, (a, n) => a + " · " + n + (n === "1" ? " verse" : " verses")],
    [/^다른 언어로 보이는 (\d+)줄을 뺐어요\.(?: (.+) 칸은 거의 다른 언어라 그대로 뒀어요\.)? \(되돌리기: Ctrl\/⌘\+Z\)$/, (n, k) => n + " other-language lines removed." + (k ? " Left as is (almost entirely another language): " + k.split("·").map(L).join(", ") + "." : "") + " (Undo: Ctrl/⌘+Z)"],
    [/^(.+) 칸은 거의 다른 언어라 그대로 뒀어요\.$/, k => "Left as is (almost entirely another language): " + k.split("·").map(L).join(", ") + "."],
    [/^선택 (\d+)개(?: \((.*)\))?$/, (n, r) => n + " selected" + (r ? " (" + r + ")" : "")],
    [/^(\d+)개 조각을 원고 뒤에 넣었어요\.$/, n => n + " pieces added to the end of your script."],
    [/^(.+) 텍스트 붙여넣기$/, a => "Paste " + L(a) + " text here"],
    [/^슬라이드 (\d+)$/, n => "Slide " + n],
    [/^슬라이드 번호 \(1–(\d+)\)$/, n => "Slide number (1–" + n + ")"],
    [/^1~(\d+) 사이의 번호를 입력해 주세요\.$/, n => "Enter a number between 1 and " + n + "."],
    [/^(.+?)(?:을|를|을\(를\)) 되돌렸어요\.$/, a => "Undid: " + undoName(a)],
    [/^(.+?)(?:을|를|을\(를\)) 다시 적용했어요\.$/, a => "Redid: " + undoName(a)],
    [/^슬라이드 (\d+) 아래$/, n => "Below slide " + n],
    [/^슬라이드 (\d+) 바로 아래에 넣어요$/, n => "Insert right below slide " + n],
    [/^(\d+)개 조각을 슬라이드 (\d+) 아래에 넣었어요\.$/, (n, m) => n + " pieces added below slide " + m + "."],
    [/^(\d+)조각$/, n => n + (n === "1" ? " piece" : " pieces")],
    [/^다른 언어는 최대 (\d+)조각이에요\. .*$/, n => "Other languages have up to " + n + " pieces. Check that the sentence splits match."],
    [/^⚠ (.+) 비어 있음$/, a => "⚠ " + a.split(", ").map(L).join(", ") + " empty"],
    [/^(개별 · )?(\d+)줄 · (\d+)pt → (\d+(?:\.\d+)?)pt로 축소$/, (c, l, t, e) => (c ? "Custom · " : "") + l + " lines · " + t + "pt → " + e + "pt (shrunk)"],
    [/^(개별 · )?(\d+)줄 · (\d+)pt → (\d+)pt로 바꾸기$/, (c, l, t, e) => (c ? "Custom · " : "") + l + " lines · " + t + "pt → " + e + "pt Change"],
    [/^(개별 · )?(\d+)줄 · (\d+)pt → (\d+)pt 되돌리기$/, (c, l, t, e) => (c ? "Custom · " : "") + l + " lines · " + t + "pt → " + e + "pt Revert"],
    [/^(개별 · )?(\d+)줄 · (\d+(?:\.\d+)?)pt$/, (c, l, e) => (c ? "Custom · " : "") + l + " lines · " + e + "pt"],
    [/^(\d+)pt로 축소$/, n => "Shrink to " + n + "pt"],
    [/^(\d+)pt로 축소됨 · 되돌리기$/, n => "Shrunk to " + n + "pt · Undo"],
    [/^(개별 · )?(\d+)줄 · (\d+(?:\.\d+)?)pt \(여유\)$/, (c, l, e) => (c ? "Custom · " : "") + l + " lines · " + e + "pt (fits)"],
    [/^(.*) · (\d+)자 · (.+)$/, (d, n, w) => d + " · " + n + " chars · " + L(w)],
    [/^이 슬라이드만 (.+) 정렬 \(한 번 더 누르면 기본 정렬로\)$/, a => "Align only this slide " + L(a).toLowerCase() + " (click again for default)"],
    [/^(.+) 슬라이드를 지웠어요\..*$/s, r => "Deleted the " + r + " slide. Undo with Ctrl/⌘+Z or restore it from Backup·Restore."],
    [/^(.+): 번역 중\.\.\.$/, a => L(a) + ": translating..."],
    [/^\[번역 실패: (.*)\]$/, m => "[Translation failed: " + m.replace("번역 서비스 오류:", "Translation service error:").replace("번역 실패: 응답 형식이 올바르지 않습니다", "Unexpected response format").replace("알 수 없는 오류", "Unknown error") + "]"],
    [/^없는 언어: ?(.*)$/, a => "Missing languages: " + a],
    [/^사파리에서는 https 페이지가 http 번역 서버\((.+)\)에 연결하지 못할 수 있어요\..*$/s, u => "Safari may block an https page from reaching an http translation server (" + u + "). Try opening this page in Chrome."],
    [/^맥에서 번역 서버\((.+)\)에 연결되지 않았어요\..*$/s, u => "Can't reach the translation server (" + u + "). If the server is running but it still fails, turn off AirPlay Receiver on your Mac."],
    [/^번역 서버\((.+)\)에 연결되지 않았어요\..*$/s, u => "Can't reach the translation server (" + u + "). Everything except translation still works."],
    [/^LibreTranslate 서버\((.+)\) 연결 정상,.*$/s, u => "LibreTranslate server (" + u + ") is connected and all required language models are installed."],
    [/^LibreTranslate 서버\((.+)\)에 연결할 수 없습니다\..*?\((.*)\)$/s, (u, m) => "Cannot reach the LibreTranslate server (" + u + "). Check that it is running, that the address is correct, and the server's CORS settings. (" + m + ")"],
    [/^LibreTranslate 서버\((.+)\)가 오류를 반환했습니다: (.*)$/s, (u, m) => "The LibreTranslate server (" + u + ") returned an error: " + m],
    [/^LibreTranslate 서버\((.+)\) 응답을 해석할 수 없습니다.*$/s, u => "Couldn't parse the response from the LibreTranslate server (" + u + ") (not JSON)."],
    [/^LibreTranslate 서버에는 연결됐지만 다음 언어 모델이 설치돼 있지 않습니다: (.+?)\. .*$/s, m => "Connected to LibreTranslate, but these language models are not installed: " + m + ". Translations involving them will keep failing until you install them on the server."]
,
    [/^이 PC의 브라우저에 저장된 로컬 데이터를 지워요\..*$/s, () => "This deletes local data saved in this PC's browser.\n\n· Slide script and settings\n· Automatic backups\n· Translation cache\n· Mixed-language deletion log\n· Loaded verse-collection buttons (pills at the top and shortcuts)\n\nYour edited Bible verses are NOT deleted.\nDeleted items can't be restored, so save any script you need as a file in Backup·Restore.\n\nContinue?"],
    [/^고친 구절을 모두 지우고 원래 내용으로 되돌려요\..*내가 고친 구절 (\d+)개\(아직 안 보낸 것 (\d+)개\)를 지워요\..*$/s, (n, u) => "This deletes all edited verses and restores the original text.\n\n· Deletes your " + n + " edited verses (" + u + " not sent yet).\n· The loaded verse-collection buttons and the book/chapter/verse picker at the top stay.\n· Your script, backups and settings in Make slides mode stay too.\n\nDeleted items can't be restored. If there are edits you haven't sent, send them first with Copy DB code. Continue?"],
    [/^고친 구절 (\d+)개를 지우고 원래 내용으로 되돌렸어요\.$/, n => "Deleted " + n + " edited verses and restored the original text."],
    [/^불러와 둔 성경 구절 모음 버튼 (\d+)개 중,.*$/s, n => "Of the " + n + " loaded verse-collection buttons, only the currently selected (blue) one stays; all others are removed.\n\n· Your edited verses stay as they are.\n· Your script, backups and settings stay too.\n\nContinue?"],
    [/^아직 안 보낸 수정 (\d+)절을 날짜와 상관없이 모두 모았어요\..*?(?: \(이미 보낸 (\d+)절 포함\))?$/s, (n, m) => "Gathered all " + n + (n === "1" ? " edited verse" : " edited verses") + " not yet sent, whatever the date. Copy them, send them to the administrator by email (" + APP_CONFIG.adminEmail + ") or KakaoTalk, then press [Mark as sent]. Verses you edit again after that are collected again." + (m ? " (including " + m + " already sent)" : "")],
    [/^아직 안 보낸 수정이 없어요 ✓(?: \(아래는 이미 보낸 (\d+)절이에요\)| \(이미 보낸 (\d+)절은 .*\))?$/s, (a, b) => "Nothing is waiting to be sent ✓" + (a ? " (below are the " + a + " already sent)" : b ? " (the " + b + " already sent can be shown by checking [Include already sent])" : "")],
    [/^(\d+)절을 보낸 것으로 표시했어요\..*$/s, n => "Marked " + n + (n === "1" ? " verse" : " verses") + " as sent. Only verses you edit again will be collected again."]
,
    [/^지금 보고 있는 절 (.*)의 코드예요\..*?(\(이 절에는 내용이 없어요\))?$/s, (c, x) => "Code for the verse you are viewing" + (c ? " (" + c + ")" : "") + ". Copy it and send it to the administrator by email (" + APP_CONFIG.adminEmail + ") or KakaoTalk." + (x ? " (This verse has no content)" : "")],
    [/^(.+?) (\d+)장 · (\d+)페이지의 글을 모았어요\..*$/s, (nm, ch, p) => "Gathered " + p + (p === "1" ? " page" : " pages") + " of text from " + nm + " chapter " + ch + ". Each paragraph shows the verse name and the text per language. Edit it if you like, then press [Copy]."],
    [/^슬라이드 (?:전부 (\d+)장|(\d+)장 중 (\d+)장) · 문단마다.*$/s, (all, n, k) => (all ? "All " + all + " slides" : k + " of " + n + " slides") + " · One paragraph per slide, text only. Edit it if you like, then press [Copy]."],
    [/^선택 (\d+)절 · (\d+)페이지$/, (v, p) => v + " verses · " + p + " pages selected"],
    [/^(\d+)개 단락을 조각으로 나눠 넣었어요\. \(되돌리기: Ctrl\/⌘\+Z\)$/, n => "Split into " + n + " pieces by paragraph. (Undo: Ctrl/⌘+Z)"],
    [/^(\d+)개 조각으로 나눠 넣었어요\. 다른 언어로 보이는 (\d+)줄은 뺐어요\.(?: 처음 뺀 줄: “(.*)”)? \(되돌리기: Ctrl\/⌘\+Z\)$/s, (n, k, eg) => "Split into " + n + " pieces. Left out " + k + (k === "1" ? " line" : " lines") + " that look like another language." + (eg ? " First one left out: “" + eg + "”" : "") + " (Undo: Ctrl/⌘+Z)"],
    [/^다른 언어로 보이는 (\d+)줄은 빼고 넣었어요\.(?: 처음 뺀 줄: “(.*)”)? \(되돌리기: Ctrl\/⌘\+Z\)$/s, (k, eg) => "Left out " + k + (k === "1" ? " line" : " lines") + " that look like another language." + (eg ? " First one left out: “" + eg + "”" : "") + " (Undo: Ctrl/⌘+Z)"],
    /* 영어 화면 보강 */
    [new RegExp("^" + LB + " 칸에 번역할 글이 없어요\\.$"), l => L(l) + " column has no text to translate."],
    [new RegExp("^" + LB + ": 번역할 조각이 없어요\\(이미 다 들어 있어요\\)\\. 다시 번역하려면 그 언어 칸을 먼저 비워 주세요\\.$"), l => L(l) + ": no pieces to translate (all are already filled in). To translate again, empty that language column first."],
    [new RegExp("^" + LB + " 번역 시작 · (\\d+)조각$"), (l, n) => L(l) + " translation started · " + PN(n)],
    [new RegExp("^" + LB + " (\\d+)/(\\d+)(?: · 한도에 걸려 (\\d+)초 쉬어요)?$"), (l, a, b, s) => L(l) + " " + a + "/" + b + (s ? " · rate limit hit, waiting " + s + " s" : "")],
    [new RegExp("^" + LB + ": 묶음 번역 실패\\((.*)\\) → 조각별로 다시 해 봐요$", "s"), (l, m) => L(l) + ": batch translation failed (" + errT(m) + ") → retrying piece by piece"],
    [new RegExp("^" + LB + " (중단|완료) · (\\d+)/(\\d+)조각$"), (l, k, a, b) => L(l) + (k === "중단" ? " stopped" : " done") + " · " + a + "/" + b + (b === "1" ? " piece" : " pieces")],
    [new RegExp("^" + LB + ": 문장 수가 원문과 다른 조각 (\\d+)개 \\(줄 번호 (.*)\\) — 한번 확인해 주세요$"), (l, n, r) => L(l) + ": " + n + (n === "1" ? " piece has" : " pieces have") + " a different sentence count from the original (row " + r + ") — please check"],
    [new RegExp("^" + LB + ": 번역하지 못한 조각 (\\d+)개 \\(줄 번호 (.*)\\)$"), (l, n, r) => L(l) + ": " + n + (n === "1" ? " piece" : " pieces") + " could not be translated (row " + r + ")"],
    [/^오류: (.*)$/s, m => "Error: " + errT(m)],
    [/^(\S+)\s+\(안 되면 (.+)\)$/, (a, b) => a + "  (if unavailable: " + b + ")"],
    [/^~형제·~자매는 이름 앞뒤에 붙여요 \(예: (.*)\)\. 표에서 —인 칸은 정해 두지 않아서 모델이 일반 개신교 표현으로 번역해요\.$/s, ex => "~형제 / ~자매 (brother / sister) are attached before or after a name (e.g. " + ex + "). A — in the table means no fixed term, so the model uses the usual Protestant wording."],
    [/^저장했어요: (.+)$/, n => "Saved: " + n],
    [/^이 브라우저는 저장 위치를 고르는 창을 지원하지 않아서 다운로드 폴더로 내려받았어요: (.+)$/, n => "This browser can't show a save-location window, so the file was downloaded to your Downloads folder: " + n],
    [/^(\d+)개 조각을 지웠어요\. Ctrl\/⌘\+Z로 되돌릴 수 있어요\.$/, n => n + (n === "1" ? " piece" : " pieces") + " deleted. Undo with Ctrl/⌘+Z."],
    [/^로컬 데이터·캐시 (\d+)개를 지웠어요\. 성경 구절 모음 버튼도 모두 없앴어요\. 화면을 새로 불러와요\.$/, n => "Deleted " + n + " local data/cache items and all verse-collection buttons. Reloading the page."],
    [/^전부 \((\d+)장\)$/, n => "All (" + n + ")"],
    [/^(\d+)번$/, n => "Slide " + n],
    [/^(\d+) ~ (\d+)번$/, (a, b) => "Slides " + a + " ~ " + b],
    [/^(\d+)장$/, n => "Ch. " + n],
    [/^(.+) · 눌러서 번역 서버 연결을 다시 확인$/, u => u + " · Click to re-check the translation server connection"],
    [/^(.*) · (\d+)개 조각$/, (a, n) => a + " · " + n + (n === "1" ? " piece" : " pieces")]
  ];
  // 아이콘(SVG)으로 바꾼 버튼 글자는 이모지가 빠진 채로 들어오므로, 이모지·여분 공백을 뺀 형태로도 사전을 찾는다
  const EMO = /[\u2139\u2600-\u27BF\u2B50\u25C0\u25B6\uFE0F\u{1F000}-\u{1FFFF}]/gu;
  const nz = s => s.replace(EMO, "").replace(/\s+/g, " ").trim();
  const NZ = {}; for (const key in EN) { const n = nz(key); if (n && n !== key && NZ[n] === undefined) NZ[n] = nz(EN[key]); }
  function T(s) {
    const k = s.trim(); if (!k) return s;
    let v = EN[k];
    if (v === undefined) { const n = nz(k); if (NZ[n] !== undefined) v = NZ[n]; }
    if (v === undefined) for (const [re, f] of RX) { const m = k.match(re); if (m) { v = f.apply(null, m.slice(1)); break; } }
    return v === undefined ? s : s.replace(k, () => v);
  }
  const KEY = "subtitleUiLang", ATTRS = ["title", "placeholder", "aria-label"], SKIP = /^(SCRIPT|STYLE|TEXTAREA)$/;
  let lang = "ko"; try { if (localStorage.getItem(KEY) === "en") lang = "en"; } catch (e) {}

  // 사용자가 쓴 원고(슬라이드 글)와 번역 결과(슬라이드 밑 대조 줄)는 화면 문구가 아니므로 번역 대상에서 뺀다
  // (원고가 "슬라이드 3" 같은 문구와 같아도 바뀌지 않고, 복사되는 글도 달라지지 않음). 빈 자리의 언어 이름·"(비어있음)" 같은 안내는 그대로 번역됨
  const USER_TEXT = ".slot:not(.empty) .slot-main, .chk-text[data-raw]";
  function isUserText(n) { const p = n.parentNode; return !!(p && p.nodeType === 1 && p.closest(USER_TEXT)); }
  function txt(n) {
    if (n._en !== undefined && n.data === n._en) { if (lang === "ko") { n.data = n._ko; n._en = undefined; } return; }
    if (lang !== "en") return;
    if (isUserText(n)) return;
    const s = n.data, v = T(s);
    if (v !== s) { n._ko = s; n._en = v; n.data = v; }
  }
  function attr(el, a) {
    const v = el.getAttribute(a); if (v == null) return;
    const r = el._a && el._a[a];
    if (r && v === r.en) { if (lang === "ko") { el.setAttribute(a, r.ko); delete el._a[a]; } return; }
    if (lang !== "en") return;
    const t = T(v);
    if (t !== v) { (el._a || (el._a = {}))[a] = { ko: v, en: t }; el.setAttribute(a, t); }
  }
  function swapHtml() {
    document.querySelectorAll("[data-en]").forEach(el => {
      if (lang === "en") { if (el._ko === undefined) { el._ko = el.innerHTML; el.innerHTML = el.dataset.en; } }
      else if (el._ko !== undefined) { el.innerHTML = el._ko; el._ko = undefined; }
    });
  }
  function pass(root) {
    if (root.nodeType === 3) { if (root.parentNode && !SKIP.test(root.parentNode.tagName)) txt(root); return; } // 이미 지워진 글자 조각(부모 없음)은 건너뜀
    if (root.nodeType !== 1 || SKIP.test(root.tagName) && root.tagName !== "TEXTAREA") return;
    const els = [root, ...root.querySelectorAll("*")];
    els.forEach(el => ATTRS.forEach(a => attr(el, a)));
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => SKIP.test(n.parentNode.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const list = []; while (w.nextNode()) list.push(w.currentNode);
    list.forEach(txt);
  }
  // 화면 전체를 감시하는 장치는 English일 때만 켜요(한국어일 때는 쓸 일이 없는데도 모든 화면 변화를 받아서 앱이 느려짐)
  const langMo = new MutationObserver(ms => {
    if (lang !== "en") return;
    for (const m of ms) {
      if (m.type === "childList") m.addedNodes.forEach(pass);
      else if (m.type === "characterData") txt(m.target);
      else if (m.type === "attributes") attr(m.target, m.attributeName);
    }
  });
  const watchLang = on => { langMo.disconnect(); if (on) langMo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); };

  const _confirm = window.confirm; window.confirm = m => _confirm.call(window, lang === "en" ? T(String(m)) : m);
  const _alert = window.alert; window.alert = m => _alert.call(window, lang === "en" ? T(String(m)) : m);
  const koTitle = document.title;

  const btns = document.querySelectorAll(".lang-toggle");
  function setLang(l, save) {
    lang = l;
    watchLang(false); // 아래에서 글자를 바꾸는 동안에는 감시를 잠깐 끔(바뀐 글자를 다시 처리하지 않게)
    if (save) try { localStorage.setItem(KEY, l); } catch (e) {}
    document.documentElement.lang = l;
    document.title = l === "en" ? T(koTitle) : koTitle;
    swapHtml(); // 조각 번역보다 먼저: 원래 한글 HTML을 그대로 보관하기 위해
    pass(document.body);
    try { macSyncs.forEach(f => f()); } catch (e) { /* 06-bible-db.js 전이면 건너뜀 */ } // 성경 이름 등 코드로 만든 글자도 새 언어로
    // 아이콘 함수(01-core.js)를 못 찾는 상황(파일 일부만 옛 버전일 때)에도 언어 전환 버튼이 멈추지 않도록 글자만이라도 바꿈
    btns.forEach(b => { b.innerHTML = (typeof icon === "function" ? icon("globe") : "") + (l === "en" ? "English" : "한국어"); });
    watchLang(l === "en");
  }
  btns.forEach(b => b.addEventListener("click", () => setLang(lang === "en" ? "ko" : "en", true)));
  setLang(lang, false);
})();
;

/* ===== src/21-patch-notes.js ===== */

// 패치노트 창: 시작 안내(#patchOverlay)가 닫힌 다음에 이어서 뜨는 별도 창.
//  - 이 브라우저에서 "진짜 처음" 연 사람(app.js가 정한 window.__firstVisit)에게만 저절로 뜬다. 새 버전이 나와도 저절로는 뜨지 않는다.
//  - 시작 안내가 열려 있는 동안은 기다렸다가, 닫히면 이어서 뜬다.
//  - 맨 아래 [다음 패치노트까지 안 보기]는 그대로 이 버전(NOTES.version)을 읽은 것으로 기억한다.
//  - 언제든 다시 보려면 시작 안내 옆 [패치노트] 버튼.
//  - 새 버전을 낼 때는 아래 NOTES의 version과 items만 고치면 된다.
//  - PPTgenerator.html에서 01-core.js 뒤, 11-modal-guard.js "앞"에 <script> 한 줄을 넣어 주세요
//    (11이 창 안 포커스 가두기를 걸 때 이 창도 함께 잡아 주기 때문).
(function initPatchNotes2() {
  const NOTES = {
    version: "2026-10-24",
    title: "패치노트",
    sub: "새로 바뀐 기능이에요.",
    // tag: 새 기능 / 개선 / 수정 중 아무 글자나. desc 안에서 줄바꿈은 \n
    items: [
      { tag: "새 기능", title: "브라우저 내장 번역기", desc: "서버 없이 번역 칩을 눌러 모델만 받으면 돼요(크롬 138+ · 엣지 148+)." },
      { tag: "새 기능", title: "모델 받는 진행률 표시", desc: "번역 칩에 %와 남은 모델 수가 보여요. 남은 모델은 화면을 누를 때 이어서 받아요." },
    ],
  };

  const SEEN_KEY = "subtitlePatchNotesSeen";
  const tut = document.getElementById("patchOverlay");
  const reopenBtn = document.getElementById("patchReopenBtn");
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  let seen = false;
  try { seen = localStorage.getItem(SEEN_KEY) === NOTES.version; } catch (e) { /* 저장소를 못 쓰면 열 때마다 뜸 */ }
  const markSeen = () => { try { localStorage.setItem(SEEN_KEY, NOTES.version); } catch (e) { /* 못 남기면 다음에도 뜰 뿐 */ } };

  // 보조 스타일(다크/라이트 모두에서 어색하지 않게 색은 상속·반투명만 사용)
  const st = el("style");
  st.textContent =
    ".pn-list{list-style:none;margin:14px 0 4px;padding:0;display:flex;flex-direction:column;gap:10px;max-height:min(56vh,460px);overflow:auto}" +
    ".pn-item{border:1px solid rgba(128,128,128,.28);border-radius:10px;padding:10px 12px}" +
    ".pn-head{display:flex;align-items:center;gap:8px;font-weight:600}" +
    ".pn-tag{font-size:11px;font-weight:600;padding:1px 7px;border-radius:999px;border:1px solid currentColor;opacity:.75;white-space:nowrap}" +
    ".pn-desc{margin:6px 0 0;opacity:.85;line-height:1.55;white-space:pre-line}" +
    ".pn-ver{opacity:.6;font-size:12px;margin-left:auto;align-self:center}";
  document.head.appendChild(st);

  const ov = el("div", "patch-overlay pn-overlay");
  const md = el("div", "patch-modal pn-modal");
  md.setAttribute("role", "dialog"); md.setAttribute("aria-modal", "true"); md.setAttribute("aria-labelledby", "pnTitle"); md.tabIndex = -1;
  const h = el("h2", "", NOTES.title); h.id = "pnTitle";
  const sub = el("p", "patch-sub", NOTES.sub);
  const ul = el("ul", "pn-list");
  NOTES.items.forEach(it => {
    const li = el("li", "pn-item");
    const head = el("div", "pn-head");
    if (it.tag) head.appendChild(el("span", "pn-tag", it.tag));
    head.appendChild(el("span", "", it.title));
    li.append(head, el("p", "pn-desc", it.desc));
    ul.appendChild(li);
  });
  const act = el("div", "copy-actions");
  act.appendChild(el("span", "pn-ver", "버전 " + NOTES.version));
  const hideBtn = el("button", "btn", "다음 패치노트까지 안 보기"); hideBtn.type = "button";
  hideBtn.title = "새 패치노트가 나올 때까지 이 창을 자동으로 띄우지 않아요";
  const ok = el("button", "btn primary", "닫기"); ok.type = "button";
  act.append(hideBtn, ok);
  md.append(h, sub, ul, act); ov.appendChild(md); document.body.appendChild(ov);

  function open() { ov.classList.add("open"); requestAnimationFrame(() => ok.focus({ preventScroll: true })); }
  function close() { ov.classList.remove("open"); }
  hideBtn.addEventListener("click", () => {
    markSeen(); close();
    if (typeof showToast === "function") showToast("다음 패치노트가 나올 때까지 이 창이 뜨지 않아요. 위쪽 [패치노트]로 언제든 다시 볼 수 있어요.");
  });
  ok.addEventListener("click", close);
  ov.addEventListener("click", e => { if (e.target === ov) close(); }); // 11-modal-guard가 "바깥에서 눌러 안에서 뗀" 경우를 걸러 줌
  ov.addEventListener("keydown", e => {
    e.stopPropagation(); // 창이 떠 있는 동안 단축키가 뒤쪽 화면에 닿지 않게
    if (e.key === "Escape" && !(typeof imeBusy === "function" && imeBusy(e))) { e.preventDefault(); close(); }
  }, true);

  // 시작 안내가 열려 있는 동안은 기다렸다가, 닫히면 이어서 띄움
  let pending = !seen && window.__firstVisit === true; // 처음 온 사람에게만 저절로 뜸(패치노트 버튼으로는 언제든 볼 수 있음)
  function maybeShow() {
    if (!pending) return;
    if (document.querySelector(".patch-overlay.open:not(.pn-overlay)")) return; // 다른 안내 창이 열려 있으면 그 창이 닫힐 때까지
    pending = false;
    open();
  }
  if (tut) new MutationObserver(() => { if (!tut.classList.contains("open")) setTimeout(maybeShow, 150); }).observe(tut, { attributes: true, attributeFilter: ["class"] });
  maybeShow();

  // 언제든 다시 볼 수 있는 [패치노트] 버튼: 시작 안내 버튼 바로 옆에 붙임
  if (reopenBtn) {
    const b = el("button", reopenBtn.className); b.type = "button"; b.id = "patchNotesBtn";
    b.innerHTML = (typeof icon === "function" ? icon("sparkles") : "") + "패치노트";
    b.title = "이번 버전에서 새로 생긴 기능 보기";
    b.addEventListener("click", e => { if (e.detail > 0) b.blur(); open(); });
    reopenBtn.insertAdjacentElement("afterend", b);
  }
})();
;

/* ===== src/11-modal-guard.js ===== */
// 안내 창(모달) 바깥을 "눌렀다 뗐을 때만" 닫는다. 창 안에서 글자를 드래그하다가 바깥에서 마우스를 놓거나,
// 바깥에서 눌러 안으로 끌어온 경우에는 click 이 바깥 배경에 잡혀 창이 저절로 닫히던 문제를 막는다.
(function(){
  let downTarget = null;
  const remember = e => { downTarget = e.target; };
  document.addEventListener("mousedown", remember, true);
  document.addEventListener("touchstart", remember, true);
  document.addEventListener("click", e => {
    const t = e.target;
    if (t && t.classList && t.classList.contains("patch-overlay") && downTarget !== t) { e.stopPropagation(); e.stopImmediatePropagation(); }
  }, true);
})();

// 안내 창(모달) 키보드 사용성: 열리면 창 안으로 포커스를 옮기고, Tab이 창 뒤쪽 화면으로 새지 않게 하고, 닫히면 열기 전 자리로 돌려 놓는다.
// (확인 시트 macConfirm은 자체로 처리하므로 건드리지 않음)
(function(){
  const FOCUSABLE = 'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  const before = new Map();
  const topOverlay = () => { const l = document.querySelectorAll(".patch-overlay.open"); return l.length ? l[l.length - 1] : null; };
  const mo = new MutationObserver(ms => ms.forEach(m => {
    const ov = m.target;
    if (!ov.classList || ov.classList.contains("mc-overlay")) return;
    const on = ov.classList.contains("open");
    if (on && !before.has(ov)) {
      before.set(ov, document.activeElement);
      const md = ov.querySelector(".patch-modal");
      if (md) { md.tabIndex = -1; requestAnimationFrame(() => { if (!ov.contains(document.activeElement)) md.focus({ preventScroll: true }); }); }
    } else if (!on && before.has(ov)) {
      const p = before.get(ov); before.delete(ov);
      try { if (p && p.isConnected && p !== document.body && p.focus) p.focus({ preventScroll: true }); } catch (e) { /* 돌려줄 수 없어도 무시 */ }
    }
  }));
  document.querySelectorAll(".patch-overlay").forEach(o => mo.observe(o, { attributes: true, attributeFilter: ["class"] }));
  document.addEventListener("keydown", e => {
    if (e.key !== "Tab" || e.defaultPrevented) return;
    const ov = topOverlay();
    if (!ov || ov.classList.contains("mc-overlay")) return;
    const items = [...ov.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1], a = document.activeElement;
    if (!ov.contains(a)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && (a === first || a.classList.contains("patch-modal"))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }, true);
})();
;

/* ===== src/12-view-only.js ===== */

// 슬라이드만 보기: 왼쪽 원고 칸을 숨기고 오른쪽 결과(슬라이드)를 화면 전체에 넓게 보여 준다.
// 눌러서 켜고 끄며(슬라이드 구성 줄 맨 오른쪽 버튼 · Esc), 원고·슬라이드 데이터는 건드리지 않고 화면 배치만 바꾼다.
// 켜 있는 동안: 슬라이드를 눌러도 원문 조각으로 이동하지 않고(왼쪽이 숨겨져 있어서), 성경 불러오기 버튼은 숨긴다.
//  - 켜 둔 상태는 이 브라우저에 기억해서 새로고침해도 이어진다(localStorage "subtitleViewOnly").
//  - ← → ↑ ↓ 로 슬라이드를 하나씩 넘기고(Home·End = 처음·끝), 지금 슬라이드에는 테두리가 생긴다.
//  - 슬라이드를 더블클릭하거나, 방향키로 고른 슬라이드에서 Enter를 누르면 슬라이드만 보기를 끄고, 그 슬라이드의 원문 조각 자리로 바로 이동한다(커서도 그 칸에 둠).
(function initViewOnly() {
  const btn = document.getElementById("viewOnlyBtn");
  if (!btn) return;
  const root = document.documentElement, KEY = "subtitleViewOnly";
  const ic = n => (typeof icon === "function" ? icon(n) : "");
  const LABEL = { off: () => ic("slides") + "슬라이드만", on: () => ic("split") + "편집 화면으로" };
  const TITLE = {
    off: "왼쪽 원고 칸을 숨기고 슬라이드만 크게 봐요 (끄기: Esc)",
    on: "왼쪽 원고 칸을 다시 보여 줘요 (Esc)",
  };
  const isOn = () => root.getAttribute("data-view") === "slides";

  // 마우스로 누른 버튼은 포커스를 풀어 줌: 남겨 두면 이어서 방향키를 누르는 순간 파란 포커스 테두리가 버튼에 켜져 거슬림(키보드로 누른 경우는 그대로 둠)
  const dropFocus = (b, e) => { if (e && e.detail > 0) b.blur(); };

  function refit() { // 슬라이드 너비가 바뀌었으니 글자 맞춤을 다시 계산(배치가 끝난 다음 프레임에)
    requestAnimationFrame(() => requestAnimationFrame(() => { if (typeof recomputeAllFits === "function") recomputeAllFits(); }));
  }

  // ── 방향키로 슬라이드 넘기기 ──
  let cur = 0;
  const blocks = () => [...right.querySelectorAll(":scope > .slide-block")];
  function mark() { // 지금 슬라이드에 테두리(.vo-cur). 화면을 다시 그리면 사라지므로 필요할 때마다 다시 붙임
    const bs = blocks();
    if (cur >= bs.length) cur = Math.max(0, bs.length - 1);
    bs.forEach((b, i) => b.classList.toggle("vo-cur", isOn() && i === cur));
    return bs;
  }
  // 지금 슬라이드(테두리 포함)가 화면 안에 다 보이면 가만히 두고, 벗어날 때만 딱 필요한 만큼 움직임. 먼 이동(Home·End 등)은 곧바로
  function keepInView(el) {
    const rr = right.getBoundingClientRect(), r = el.getBoundingClientRect(), m = 14; // 테두리(바깥으로 6px)가 잘리지 않을 여유
    let dy = 0;
    if (r.height + 2 * m > rr.height || r.top < rr.top + m) dy = r.top - rr.top - m;   // 위로 벗어났거나 화면보다 크면 윗부분이 보이게
    else if (r.bottom > rr.bottom - m) dy = r.bottom - rr.bottom + m;                   // 아래로 벗어났으면 아래 끝이 보이게
    if (Math.abs(dy) < 1) return;
    const far = Math.abs(dy) > right.clientHeight * 1.5, beh = far || typeof smoothBehavior !== "function" ? "auto" : smoothBehavior();
    right.scrollTo({ top: Math.max(0, Math.round(right.scrollTop + dy)), behavior: beh });
  }
  function go(to, abs) {
    const bs = blocks();
    if (!bs.length) { showToast("슬라이드가 없어요."); return; }
    const n = abs ? to : cur + to;
    if (n < 0 || n >= bs.length) { showToast(n < 0 ? "첫 슬라이드예요." : "마지막 슬라이드예요."); return; }
    cur = n; mark();
    keepInView(bs[cur]); // 방향키로 넘길 때는 맨 위로 맞추지 않고, 파란 테두리가 화면 밖으로 나갈 때만 자연스럽게 움직임
  }
  // ↑ ↓: 화면에서 정말 바로 위·아래에 있는 슬라이드로(여러 칸으로 늘어놓았을 때는 같은 세로줄의 윗줄·아랫줄, 가로 위치가 가장 가까운 것)
  function goVert(d) {
    const bs = blocks();
    if (!bs.length) { showToast("슬라이드가 없어요."); return; }
    const c = bs[Math.min(cur, bs.length - 1)].getBoundingClientRect(), cx = (c.left + c.right) / 2;
    let rowTop = null, best = -1, bestDx = Infinity;
    bs.forEach((b, i) => {
      const r = b.getBoundingClientRect();
      const ok = d > 0 ? r.top >= c.bottom - 2 : r.bottom <= c.top + 2;       // 현재 슬라이드보다 완전히 아래/위에 있는 것만
      if (!ok) return;
      if (rowTop === null || (d > 0 ? r.top < rowTop - 2 : r.top > rowTop + 2)) { rowTop = r.top; best = -1; bestDx = Infinity; } // 가장 가까운 줄
      if (Math.abs(r.top - rowTop) > 2) return;
      const dx = Math.abs((r.left + r.right) / 2 - cx);
      if (dx < bestDx) { bestDx = dx; best = i; }
    });
    if (best < 0) { showToast(d < 0 ? "맨 위예요." : "맨 아래예요."); return; }
    go(best, true);
  }
  right.addEventListener("click", e => { // 슬라이드를 직접 누르면 거기서부터 이어서 넘김
    if (!isOn()) return;
    const b = e.target.closest(".slide-block"), i = b ? blocks().indexOf(b) : -1;
    if (i >= 0) { cur = i; mark(); }
  });

  // 조각 자리 잡기는 03-slides.js의 placeBoxAtTop을 씀(평소 슬라이드 클릭 이동과 같은 위치 계산)
  const placeBox = box => placeBoxAtTop(box, false);

  // 슬라이드 i번의 원문 조각으로 순간이동: 슬라이드만 보기를 끄고 그 칸에 커서를 둠(lang이 있으면 그 언어 칸, 없으면 그 줄의 첫 조각)
  function jumpToSource(i, lang) {
    const row = buildRowMap()[i];
    const box = row && ((lang && row.by[lang]) || Object.values(row.by).find(Boolean));
    cur = i;
    apply(false, true); // 왼쪽 칸이 다시 보이게(저장된 "슬라이드만" 상태도 꺼짐)
    if (!box) return;
    const jump = () => {
      if (!box.isConnected) return;
      placeBox(box); // 순간이동: 부드러운 스크롤 없이, 고정 영역에 가리지 않는 자리로
      if (typeof flash === "function") flash(box);
      if (box.dataset.ref) { if (typeof selectRefRow === "function") selectRefRow(box, false); return; } // 성경 조각은 수정하지 않고 줄만 선택
      const ta = box.querySelector("textarea");
      if (ta) { ta.focus({ preventScroll: true }); try { ta.setSelectionRange(0, 0); } catch (err) { /* 커서를 맨 앞에 둠: 긴 글이어도 맨 위부터 보이게 */ } }
    };
    // 왼쪽 칸이 숨겨져 있는 동안 칸 너비가 0이 되어 조각 높이가 틀어져 있다. 그대로 자리를 잡으면 나중에 높이가 바로잡히며 엉뚱한 조각으로 밀리므로,
    // 먼저 모든 조각의 높이와 줄 정렬을 지금 바로 계산해 두고(03-slides.js의 autoGrowSoon·alignRows와 같은 방식) 그 위에서 자리를 잡는다.
    const tas = [...left.querySelectorAll(".box > textarea")];
    tas.forEach(t => { t.style.height = "auto"; });
    const hs = tas.map(t => t.scrollHeight);
    tas.forEach((t, k) => { t.style.height = hs[k] + "px"; });
    if (typeof alignRows === "function") alignRows();
    jump();
    // 칸 너비 감시(ResizeObserver)가 한 번 더 높이를 다시 맞추므로, 그게 끝난 뒤(두 프레임 뒤) 같은 조각으로 한 번 더 맞춤
    requestAnimationFrame(() => requestAnimationFrame(() => { if (box.isConnected) placeBox(box); }));
  }

  // 슬라이드 더블클릭 → 슬라이드만 보기를 끄고 그 슬라이드의 원문 조각으로 순간이동(커서를 그 칸에 둠)
  right.addEventListener("dblclick", e => {
    if (!isOn() || appMode !== "slide") return;
    if (e.target.closest && e.target.closest("button,input,select,textarea,a,.sg-ctl")) return;
    const block = e.target.closest && e.target.closest(".slide-block");
    if (!block) return;
    const i = blocks().indexOf(block);
    if (i < 0) return;
    try { const sel = window.getSelection(); if (sel) sel.removeAllRanges(); } catch (err) { /* 더블클릭으로 잡힌 글자 선택만 풀어 줌 */ }
    // 더블클릭한 자리에 있는 언어 칸을 우선(슬라이드 글자는 pointer-events:none이라 좌표로 찾음), 없으면 그 줄의 첫 조각
    let lang = "";
    block.querySelectorAll(".slot").forEach(sl => {
      const r = sl.getBoundingClientRect();
      if (!lang && !sl.classList.contains("empty") && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) lang = sl.dataset.lang;
    });
    jumpToSource(i, lang);
  });
  window.viewOnlySetCur = i => { cur = i; mark(); }; // 번호로 이동(18-goto-slide.js)에서 "지금 슬라이드"를 맞출 때
  new MutationObserver(() => { if (isOn()) requestAnimationFrame(mark); }).observe(right, { childList: true });

  function apply(on, save) {
    const st = typeof right !== "undefined" && right ? right.scrollTop : 0;
    if (on) root.setAttribute("data-view", "slides"); else { root.removeAttribute("data-view"); }
    const k = on ? "on" : "off";
    btn.innerHTML = LABEL[k]();
    btn.title = TITLE[k];
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    if (save) { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) { /* 못 남겨도 이번 화면에서는 적용됨 */ } }
    if (typeof clearPicked === "function") clearPicked(); // 안 보이는 조각에 선택이 남지 않게
    if (typeof clearRefSel === "function") clearRefSel();
    mark();
    refit();
    requestAnimationFrame(() => { if (typeof right !== "undefined" && right) right.scrollTop = st; });
  }

  btn.addEventListener("click", e => { apply(!isOn(), true); dropFocus(btn, e); });
  document.addEventListener("keydown", e => {
    if (imeBusy(e)) return;
    if (e.key === "Escape") {
      if (!isOn()) return;
      if (document.querySelector(".patch-overlay.open")) return;          // 열린 창이 있으면 그 창이 먼저 닫힘
      const cp = document.getElementById("composePanel");
      if (cp && !cp.hidden) return;                                         // 슬라이드 구성 패널도 먼저 닫힘
      apply(false, true);
      return;
    }
    if (e.key === "Enter") { // 방향키로 고른 슬라이드에서 Enter → 그 슬라이드의 원문 조각으로 이동
      if (!isOn() || appMode !== "slide" || e.defaultPrevented || e.repeat) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(TEXTAREA|INPUT|SELECT|BUTTON|A)$/.test(t.tagName))) return;
      if (document.querySelector(".patch-overlay.open")) return;
      const cp = document.getElementById("composePanel");
      if (cp && !cp.hidden) return;
      if (!blocks().length) return;
      e.preventDefault();
      jumpToSource(Math.min(cur, blocks().length - 1));
      return;
    }
    const K = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
    const isNav = e.key in K || e.key === "Home" || e.key === "End";
    if (!isNav || !isOn() || appMode !== "slide" || e.defaultPrevented) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(TEXTAREA|INPUT|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector(".patch-overlay.open")) return;
    const cp = document.getElementById("composePanel");
    if (cp && !cp.hidden) return;
    e.preventDefault();
    if (e.key === "Home") go(0, true);
    else if (e.key === "End") go(blocks().length - 1, true);
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") goVert(K[e.key]);
    else go(K[e.key]);
  });

  let saved = false;
  try { saved = localStorage.getItem(KEY) === "1"; } catch (e) { /* 저장소를 못 쓰면 편집 화면으로 시작 */ }
  apply(saved, false);
})();
;

/* ===== src/17-tips-pop.js ===== */

// 안내 줄 맨 오른쪽 [툴팁] 버튼: 누르면 모든 사용 팁을 한 번에 보여 주는 작은 창이 열린다.
// (줄이 좁아서 숨겨진 안내도 여기서는 전부 보임. 현재 화면 언어(한국어/English)로 열 때마다 새로 만든다)
// 닫기: 바깥 클릭 · Esc · 버튼을 다시 누름 · 창 크기 변경
(function initTipsPop() {
  const btn = document.getElementById("tipsMoreBtn"), list = document.querySelector("#tipsBar .tips-list");
  if (!btn || !list) return;
  let pop = null;

  function close() {
    if (!pop) return;
    pop.remove(); pop = null;
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("mousedown", onOutside, true);
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", close);
  }
  function onOutside(e) { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) close(); }
  function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); btn.focus(); } }
  function place() {
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.round(r.bottom + 8) + "px";
    pop.style.right = Math.max(12, Math.round(window.innerWidth - r.right)) + "px";
  }
  function open() {
    pop = document.createElement("div");
    pop.className = "tips-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "사용 팁");
    const h = document.createElement("div"); h.className = "tp-title"; h.textContent = "사용 팁";
    const ul = document.createElement("ul");
    list.querySelectorAll(":scope > span").forEach(s => { const li = document.createElement("li"); li.innerHTML = s.innerHTML; ul.appendChild(li); });
    pop.append(h, ul); document.body.appendChild(pop);
    place();
    btn.setAttribute("aria-expanded", "true");
    document.addEventListener("mousedown", onOutside, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", close);
  }
  btn.addEventListener("click", () => (pop ? close() : open()));
})();

// 툴팁 줄 숨기기/다시 보기: 줄 맨 오른쪽 ✕ = 숨김, 위쪽 도움말 ▾ → [툴팁] = 다시 보임(원래 모양 그대로).
//  - 03-slides.js가 줄의 hidden 속성을 계속 풀어 놓으므로, 숨김은 <html data-tips="off">(CSS)로 처리함
//  - 고른 상태는 이 브라우저에 기억(localStorage "subtitleTipsHidden"). 첫 화면 깜빡임을 막으려고 같은 값을 HTML에서도 먼저 읽음
//  - 기본값은 "숨김": 저장된 값이 없으면 숨기고, 도움말 → 툴팁으로 켰을 때만 "0"이 저장되어 보임
(function initTipsToggle() {
  const x = document.getElementById("tipsCloseBtn"), back = document.getElementById("tipsToggleBtn");
  if (!x || !back) return;
  const root = document.documentElement, KEY = "subtitleTipsHidden";
  const hidden = () => root.getAttribute("data-tips") === "off";
  function set(off, msg) {
    if (off) root.setAttribute("data-tips", "off"); else root.removeAttribute("data-tips");
    try { localStorage.setItem(KEY, off ? "1" : "0"); } catch (e) { /* 못 남겨도 이번 화면에서는 적용됨 */ }
    if (msg && typeof showToast === "function") showToast(msg);
  }
  x.addEventListener("click", e => { if (e.detail > 0) x.blur(); set(true, "툴팁 줄을 숨겼어요. 위쪽 도움말 → 툴팁에서 다시 볼 수 있어요."); });
  back.addEventListener("click", e => {
    if (e.detail > 0) back.blur();
    if (hidden()) set(false, "툴팁 줄을 다시 보여 줘요."); else if (typeof showToast === "function") showToast("툴팁 줄이 이미 보이고 있어요.");
  });
})();
;

/* ===== src/18-goto-slide.js ===== */

// 슬라이드 번호로 바로 가기: 슬라이드가 많을 때 번호를 입력하면 그 슬라이드로 이동한다.
//  - 슬라이드 구성 줄의 [이동] 버튼 또는 Ctrl/⌘+G → 작은 입력 창이 열리고, 번호를 쓰고 Enter
//  - 오른쪽에서는 그 슬라이드로 스크롤해 깜빡이고, 왼쪽 원고 칸도 같은 번호의 조각 자리로 함께 옮겨 줘요
//    (슬라이드만 보기 중에는 왼쪽이 숨겨져 있으니 오른쪽만, 방향키 이동의 "지금 슬라이드"도 여기로 맞춤)
//  - 원고·슬라이드 데이터는 건드리지 않고 화면 위치만 바꿈. 성경 DB 모드에서는 슬라이드가 한 장이라 쓰지 않음
(function initGotoSlide() {
  const btn = document.getElementById("gotoBtn");
  if (!btn) return;
  let pop = null;
  const blocks = () => [...right.querySelectorAll(":scope > .slide-block")];

  function close(refocus) {
    if (!pop) return;
    pop.remove(); pop = null;
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("mousedown", onOutside, true);
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    if (refocus) btn.focus();
  }
  const onResize = () => close();
  function onOutside(e) { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) close(); }
  function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); close(true); } }

  function go(n) {
    const bs = blocks(), i = n - 1;
    if (!bs.length) { showToast("슬라이드가 없어요.", true); return false; }
    if (!(i >= 0 && i < bs.length)) { showToast("1~" + bs.length + " 사이의 번호를 입력해 주세요.", true); return false; }
    const beh = typeof smoothBehavior === "function" ? smoothBehavior() : "auto";
    placeSlideAtTop(bs[i], beh !== "auto"); // 오른쪽: 그 슬라이드를 맨 위 첫째 줄에 맞춤
    if (typeof flash === "function" && bs[i]._row) flash(bs[i]._row);
    if (document.documentElement.getAttribute("data-view") === "slides") {
      if (typeof window.viewOnlySetCur === "function") window.viewOnlySetCur(i);
    } else {
      const row = buildRowMap()[i], box = row && Object.values(row.by).find(Boolean);
      if (box) { placeBoxAtTop(box, beh !== "auto"); if (typeof flash === "function") flash(box); } // 왼쪽: 그 조각을 고정 영역 바로 아래 첫째 줄에, 그 언어 칸을 맨 왼쪽에
    }
    return true;
  }

  function place() {
    const r = btn.getBoundingClientRect(), w = pop.offsetWidth || 230;
    pop.style.top = Math.round(r.bottom + 8) + "px";
    pop.style.left = Math.max(12, Math.min(Math.round(r.right - w), window.innerWidth - w - 12)) + "px";
  }
  function open() {
    if (appMode !== "slide") return;
    const total = blocks().length;
    if (!total) { showToast("슬라이드가 없어요.", true); return; }
    pop = document.createElement("div");
    pop.className = "goto-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "슬라이드 번호로 이동");
    const lab = document.createElement("label"); lab.className = "gp-label"; lab.textContent = "슬라이드 번호 (1–" + total + ")";
    const row = document.createElement("div"); row.className = "gp-row";
    const inp = document.createElement("input"); inp.type = "number"; inp.min = "1"; inp.max = String(total); inp.step = "1"; inp.inputMode = "numeric"; inp.className = "gp-input";
    inp.setAttribute("aria-label", "슬라이드 번호");
    const ok = document.createElement("button"); ok.type = "button"; ok.className = "btn primary gp-go"; ok.textContent = "이동";
    row.append(inp, ok); pop.append(lab, row); document.body.appendChild(pop);
    place();
    btn.setAttribute("aria-expanded", "true");
    const submit = () => { const v = parseInt(inp.value, 10); if (isNaN(v)) { showToast("1~" + total + " 사이의 번호를 입력해 주세요.", true); inp.focus(); return; } if (go(v)) close(); };
    ok.addEventListener("click", submit);
    inp.addEventListener("keydown", e => { if (e.key === "Enter" && !imeBusy(e)) { e.preventDefault(); submit(); } });
    document.addEventListener("mousedown", onOutside, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    inp.focus();
  }

  btn.addEventListener("click", () => (pop ? close() : open()));
  document.addEventListener("keydown", e => { // Ctrl/⌘+G (브라우저의 "다음 찾기"보다 먼저 가로챔)
    if (e.key.toLowerCase() !== "g" || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || imeBusy(e)) return;
    if (appMode !== "slide") return;
    if (document.querySelector(".patch-overlay.open")) return;
    e.preventDefault();
    if (pop) { const i = pop.querySelector("input"); if (i) i.select(); } else open();
  });
})();
;

/* ===== src/19-find.js ===== */

// 원고 찾기: 한·중·영·인니 4개 언어 칸의 글자를 한꺼번에 검색하고, 찾은 조각으로 이동한다.
//  - 위쪽 [찾기] 버튼 또는 Ctrl+F / ⌘+F → 버튼 바로 아래에 작은 검색 줄이 뜸 (편집 화면에서만. 그 밖에서는 브라우저 기본 검색 그대로)
//  - 검색 줄 오른쪽에 "지금 번호/전체 개수"(예: 3/12)가 보임
//  - 글자를 쓰면 바로 첫 결과로, Enter = 다음 · Shift+Enter = 이전 (끝에 닿으면 처음으로 돌아감). 대소문자는 구분하지 않음
//  - 찾은 조각마다 테두리가 생기고(지금 결과는 진하게), 오른쪽에서는 같은 번호의 슬라이드로 함께 이동
//  - Esc 또는 ✕: 검색 줄을 닫고, 지금 결과 자리에 커서를 둬서 바로 고칠 수 있게 함
//  - 원고·슬라이드 데이터는 건드리지 않음(보기만). 글자 선택 번역이 켜지지 않도록 글자를 "선택"하지 않고 커서만 둠
(function initFind() {
  const btn = document.getElementById("findBtn");
  if (!btn) return;
  let bar = null, inp = null, cnt = null, prevB = null, nextB = null;
  let pos = null, list = [], cur = -1;   // pos = 마지막으로 보여 준 자리 {row, ci, off}

  const norm = s => String(s).normalize("NFC").toLowerCase();
  const cmp = (a, b) => a.row - b.row || a.ci - b.ci || a.off - b.off;
  const viewOnly = () => document.documentElement.getAttribute("data-view") === "slides";

  function collect(q) { // 줄(슬라이드) 순서 → 언어 칸 순서 → 글 안의 위치 순서로 모두 모음
    const out = [];
    if (!q) return out;
    const order = [...left.querySelectorAll(":scope > .col")].map(c => c.dataset.lang);
    buildRowMap().forEach((r, ri) => order.forEach((code, ci) => {
      const b = r.by[code]; if (!b || !b._ta) return;
      const t = norm(b._ta.value);
      for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + Math.max(1, q.length))) out.push({ row: ri, ci, code, off: i, len: q.length, box: b });
    }));
    return out;
  }
  function clearMarks() {
    left.querySelectorAll(".find-hit,.find-cur").forEach(b => b.classList.remove("find-hit", "find-cur"));
    left.querySelectorAll(".find-mirror").forEach(m => { if (m.parentNode && m.parentNode._fm === m) m.parentNode._fm = null; m.remove(); });
    right.querySelectorAll(":scope > .find-hit,:scope > .find-cur").forEach(b => b.classList.remove("find-hit", "find-cur"));
    if (HL) { CSS.highlights.delete("find-all"); CSS.highlights.delete("find-cur"); }
  }
  // 오른쪽 슬라이드 글자 위에도 찾은 단어만 칠함(브라우저의 글자 강조 기능 사용 — 글자를 선택하지 않고 데이터도 건드리지 않음)
  let curRange = null; // 오른쪽 슬라이드에서 지금 결과 단어의 자리
  const HL = !!(window.CSS && CSS.highlights && window.Highlight);
  function paintSlides(curHit) {
    if (!HL) return;
    const q = norm(inp.value), bs = right.querySelectorAll(":scope > .slide-block");
    if (!q) return;
    const all = new Highlight(), cu = new Highlight(), seen = new Map();
    curRange = null;
    list.forEach(m => { // 같은 조각 안에서 몇 번째 단어인지(순서)로 슬라이드 글자의 같은 단어를 찾음
      const slot = bs[m.row] && bs[m.row].querySelector('.slot[data-lang="' + m.code + '"] .slot-main');
      const node = slot && slot.firstChild;
      if (!node || node.nodeType !== 3) return;
      const k = seen.get(m.box) || 0; seen.set(m.box, k + 1);
      const t = norm(node.data); if (t.length !== node.data.length) return;
      let at = -1; for (let n = 0; n <= k; n++) { at = t.indexOf(q, at < 0 ? 0 : at + Math.max(1, q.length)); if (at < 0) return; }
      const r = new Range(); r.setStart(node, at); r.setEnd(node, at + q.length);
      if (m === curHit) curRange = r;
      (m === curHit ? cu : all).add(r);
    });
    CSS.highlights.set("find-all", all); CSS.highlights.set("find-cur", cu);
  }
  // 찾은 글자 자리에 노란 형광펜(지금 결과는 주황). 글자를 "선택"하지 않도록 글 상자 뒤에 같은 모양의 투명 글을 깔고 그 위에 표시함
  function paintMirror(box, hits, curHit) {
    const ta = box._ta; if (!ta) return;
    const val = ta.value;
    if (norm(val).length !== val.length) return; // 정규화로 글자 수가 달라지는 드문 경우는 상자 테두리만 표시
    let m = box._fm;
    if (!m || !m.isConnected) { m = document.createElement("div"); m.className = "find-mirror"; m.setAttribute("aria-hidden", "true"); box.insertBefore(m, box.firstChild); box._fm = m; }
    const cs = getComputedStyle(ta), st = m.style;
    st.fontFamily = cs.fontFamily; st.fontSize = cs.fontSize; st.fontWeight = cs.fontWeight; st.lineHeight = cs.lineHeight;
    st.letterSpacing = cs.letterSpacing; st.textAlign = cs.textAlign; st.tabSize = cs.tabSize;
    st.padding = cs.paddingTop + " " + cs.paddingRight + " " + cs.paddingBottom + " " + cs.paddingLeft;
    m.textContent = "";
    let p = 0;
    hits.slice().sort((a, b) => a.off - b.off).forEach(h => {
      if (h.off < p) return;
      if (h.off > p) m.appendChild(document.createTextNode(val.slice(p, h.off)));
      const k = document.createElement("mark"); if (h === curHit) k.className = "cur";
      k.textContent = val.slice(h.off, h.off + h.len); m.appendChild(k); p = h.off + h.len;
    });
    if (p < val.length) m.appendChild(document.createTextNode(val.slice(p)));
  }
  function mark() {
    clearMarks();
    const by = new Map();
    list.forEach(m => { m.box.classList.add("find-hit"); if (!by.has(m.box)) by.set(m.box, []); by.get(m.box).push(m); });
    const curHit = cur >= 0 ? list[cur] : null;
    if (curHit) curHit.box.classList.add("find-cur");
    by.forEach((hits, box) => paintMirror(box, hits, curHit));
    const bs = right.querySelectorAll(":scope > .slide-block");
    list.forEach(m => { if (bs[m.row]) bs[m.row].classList.add("find-hit"); });
    if (curHit && bs[curHit.row]) bs[curHit.row].classList.add("find-cur");
    paintSlides(curHit);
  }
  function showCount() {
    if (!inp.value) { cnt.textContent = ""; }
    else if (!list.length) cnt.textContent = "0/0";
    else cnt.textContent = (cur >= 0 ? cur + 1 : "–") + "/" + list.length;
    cnt.classList.toggle("none", !!inp.value && !list.length);
    prevB.disabled = nextB.disabled = !list.length;
  }
  // 이동은 항상 "맨 위 첫째 줄"에 맞춤: 왼쪽은 조각의 맨 위를 칸 제목·번역 미리보기(고정 영역) 바로 아래에, 그 언어 칸을 맨 왼쪽에.
  function reveal(t, smooth) {
    const beh = smooth && typeof smoothBehavior === "function" ? smoothBehavior() : "auto";
    const hit = t.box._fm && t.box._fm.querySelector("mark.cur") || t.box; // 찾은 단어 자리(없으면 조각)
    const col = t.box.closest(".col"), head = col && col.querySelector(".col-head");
    const lr = left.getBoundingClientRect(), topInset = head ? head.getBoundingClientRect().bottom - lr.top + 6 : 6;
    const br = t.box.getBoundingClientRect();
    const target = br; // 조각이 길어도 항상 조각의 맨 위를 번역 칸 바로 아래에 맞춤
    const cr = (col || t.box).getBoundingClientRect();
    const padL = parseFloat(getComputedStyle(left).paddingLeft) || 14;
    const dyL = target.top - (lr.top + topInset); // 먼 이동(화면 한 장 반 넘게)은 곧바로, 가까우면 부드럽게
    left.scrollTo({ top: Math.max(0, Math.round(left.scrollTop + dyL)), left: Math.round(left.scrollLeft + cr.left - lr.left - padL), behavior: Math.abs(dyL) < left.clientHeight * 1.5 ? beh : "auto" });
    const blk = right.querySelectorAll(":scope > .slide-block")[t.row];
    if (blk) {
      const rr = right.getBoundingClientRect(), pad = Math.min(12, parseFloat(getComputedStyle(right).paddingTop) || 8);
      const bt = blk.getBoundingClientRect();
      const top = bt.top; // 오른쪽: 슬라이드 맨 위를 첫째 줄에
      const dyR = top - rr.top - pad;
      right.scrollTo({ top: Math.max(0, Math.round(right.scrollTop + dyR)), behavior: Math.abs(dyR) < right.clientHeight * 1.5 ? beh : "auto" });
    }
    if (smooth && typeof flash === "function") { flash(t.box); if (blk && blk._row) flash(blk._row); }
  }
  // dir: 0 = 글자를 쓰는 중(지금 자리에서 시작), 1 = 다음, -1 = 이전
  function search(dir) {
    const q = norm(inp.value);
    list = collect(q); cur = -1;
    if (!list.length) { mark(); showCount(); return; }
    let i;
    if (!pos) i = dir < 0 ? list.length - 1 : 0;
    else if (dir === 0) { i = list.findIndex(m => cmp(m, pos) >= 0); if (i < 0) i = 0; }
    else if (dir > 0) { i = list.findIndex(m => cmp(m, pos) > 0); if (i < 0) i = 0; }
    else { for (i = list.length - 1; i >= 0 && cmp(list[i], pos) >= 0; i--); if (i < 0) i = list.length - 1; }
    cur = i; pos = { row: list[i].row, ci: list[i].ci, off: list[i].off };
    mark(); showCount(); reveal(list[i], dir !== 0);
  }
  const refreshSoon = (() => { // 찾는 중에 원고를 고치면 결과 표시만 새로 맞춤(화면은 움직이지 않음)
    let t = 0;
    return () => { if (!bar) return; clearTimeout(t); t = setTimeout(() => {
      if (!bar) return;
      list = collect(norm(inp.value));
      cur = pos ? list.findIndex(m => cmp(m, pos) === 0) : -1;
      mark(); showCount();
    }, 300); };
  })();
  left.addEventListener("input", refreshSoon);

  function place() { // [찾기] 버튼 바로 아래(왼쪽 맞춤). 화면 밖으로 나가지 않게 잡음
    const r = btn.getBoundingClientRect(), vw = document.documentElement.clientWidth, w = bar.offsetWidth || 320;
    bar.style.top = Math.round(r.bottom + 8) + "px";
    bar.style.left = Math.max(12, Math.min(Math.round(r.left), vw - w - 12)) + "px";
  }
  const onResize = () => { if (bar) place(); };
  function onKey(e) { if (e.key === "Escape" && bar) { e.stopPropagation(); e.preventDefault(); close(true); } }

  function close(toText) {
    if (!bar) return;
    const t = toText && cur >= 0 ? list[cur] : null;
    bar.remove(); bar = null; clearMarks(); list = []; cur = -1;
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    if (t && t.box.isConnected && !t.box.dataset.ref) { // 찾은 자리에 커서(선택 없이)
      t.box._ta.focus({ preventScroll: true });
      try { const p = Math.min(t.off, t.box._ta.value.length); t.box._ta.setSelectionRange(p, p); } catch (e) { /* 무시 */ }
    } else btn.focus();
  }
  function open() {
    if (appMode !== "slide") return;
    if (viewOnly()) { showToast("편집 화면에서 원고를 찾을 수 있어요.", true); return; }
    if (bar) { inp.focus(); inp.select(); return; }
    let seed = "";
    const ae = document.activeElement;
    if (ae && ae.tagName === "TEXTAREA" && left.contains(ae) && ae.selectionEnd > ae.selectionStart) seed = ae.value.slice(ae.selectionStart, ae.selectionEnd);
    seed = seed.replace(/\s+/g, " ").trim().slice(0, 80);
    bar = document.createElement("div"); bar.className = "find-bar"; bar.setAttribute("role", "dialog"); bar.setAttribute("aria-label", "찾기");
    inp = document.createElement("input"); inp.type = "text"; inp.className = "fb-input"; inp.placeholder = "원고에서 찾기"; inp.setAttribute("aria-label", "원고에서 찾기");
    inp.autocomplete = "off"; inp.spellcheck = false;
    cnt = document.createElement("span"); cnt.className = "fb-count"; cnt.setAttribute("aria-live", "polite");
    const mk = (cls, text, title) => { const b = document.createElement("button"); b.type = "button"; b.className = "fb-btn " + cls; b.textContent = text; b.title = title; b.setAttribute("aria-label", title); return b; };
    prevB = mk("fb-prev", "▲", "이전 결과 (Shift+Enter)"); nextB = mk("fb-next", "▼", "다음 결과 (Enter)");
    const x = mk("fb-x", "✕", "닫기 (Esc)");
    bar.append(inp, cnt, prevB, nextB, x); document.body.appendChild(bar);
    place();
    btn.setAttribute("aria-expanded", "true");
    pos = null; list = []; cur = -1;
    inp.addEventListener("input", e => { if (e.isComposing) return; search(0); }); // 한글 조합 중에는 조합이 끝난 뒤(compositionend)에 찾음
    inp.addEventListener("compositionend", () => search(0));
    inp.addEventListener("keydown", e => { if (e.key === "Enter" && !imeBusy(e)) { e.preventDefault(); search(e.shiftKey ? -1 : 1); } });
    prevB.addEventListener("click", () => { search(-1); inp.focus(); });
    nextB.addEventListener("click", () => { search(1); inp.focus(); });
    x.addEventListener("click", () => close(true));
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    inp.value = seed; showCount();
    inp.focus(); inp.select();
    if (seed) search(0);
  }

  btn.addEventListener("click", () => (bar ? close(true) : open()));
  document.addEventListener("keydown", e => { // Ctrl+F / ⌘+F (편집 화면에서만 가로챔. 슬라이드만 보기·성경 DB·열린 창 위에서는 브라우저 기본 검색)
    if (e.key.toLowerCase() !== "f" || !(e.ctrlKey || e.metaKey) || e.altKey || imeBusy(e)) return;
    if (appMode !== "slide" || viewOnly() || document.querySelector(".patch-overlay.open")) return;
    e.preventDefault();
    open();
  });
})();
;

/* ===== src/20-menus.js ===== */

// 헤더 묶음 메뉴(도움말 ▾ · 데이터 ▾) 동작 + [섞인 언어 자동 삭제] 버튼.
// (예전 20-etc-menu.js 대신. 메뉴 안 버튼은 원래 id 그대로라서 다른 js가 그대로 동작해요.)
//  - 한 번에 하나만 열림 · 바깥 클릭/Esc/항목 선택 시 닫힘
(function initHeaderMenus() {
  const menus = [...document.querySelectorAll("details.hmenu")];
  const closeAll = except => menus.forEach(m => { if (m !== except) m.open = false; });
  menus.forEach(m => {
    m.addEventListener("toggle", () => { if (m.open) closeAll(m); });
    m.addEventListener("click", e => { if (e.target.closest(".hmenu-panel .btn")) m.open = false; });
  });
  document.addEventListener("click", e => { if (!e.target.closest || !e.target.closest("details.hmenu")) closeAll(); });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || imeBusy(e)) return;
    if (menus.some(m => m.open)) { e.stopPropagation(); closeAll(); }
  }, true);
})();

// [섞인 언어 자동 삭제]: 각 언어 칸에서 그 칸 언어(한·중·영·인니)가 아닌 줄(원문 등)을 뺀다(03-slides.js의 filterOtherLanguages).
//  번역문을 통째로 붙여넣은 뒤 원문이 섞여 있을 때 쓴다. 붙여넣을 때 자동으로 하지는 않는다. 되돌리기: Ctrl/⌘+Z
//  버튼을 누르면 곧바로 지우지 않고 아래 미리 보기 창이 먼저 뜬다(초창기라 잘못 지워지는 일이 없도록).
(function initFilterLang() {
  const btn = document.getElementById("filterLangBtn");
  if (!btn) return;
  btn.addEventListener("click", e => {
    if (e.detail > 0) btn.blur();
    if (appMode !== "slide") return;
    if (document.documentElement.getAttribute("data-view") === "slides") { showToast("편집 화면에서 쓸 수 있어요.", true); return; }
    filterOtherLanguages();
  });
  const splitBtn = document.getElementById("autoSplitBtn"); // [슬라이드 자동 나눔]: 글자가 넘치는 슬라이드를 문장 단위로 나눔(03-slides.js의 autoSplitLongSlides)
  if (splitBtn) splitBtn.addEventListener("click", e => {
    if (e.detail > 0) splitBtn.blur();
    if (appMode !== "slide") return;
    if (document.documentElement.getAttribute("data-view") === "slides") { showToast("편집 화면에서 쓸 수 있어요.", true); return; }
    autoSplitLongSlides();
  });
  const lcGroup = document.getElementById("langClearGroup"); // [언어별 전체 조각 삭제]: 고른 언어 칸의 글만 전부 지움(03-slides.js의 clearLanguageAll)
  if (lcGroup) lcGroup.addEventListener("click", e => {
    const b = e.target.closest("button[data-lang]"); if (!b) return;
    if (e.detail > 0) b.blur();
    if (appMode !== "slide") return;
    if (document.documentElement.getAttribute("data-view") === "slides") { showToast("편집 화면에서 쓸 수 있어요.", true); return; }
    clearLanguageAll(b.dataset.lang);
  });
  const logBtn = document.getElementById("filterLogBtn"); // 데이터 ▾ → [섞인 언어 삭제 기록]: 지난번에 지운 글자를 다시 봄
  if (logBtn) logBtn.addEventListener("click", e => { if (e.detail > 0) logBtn.blur(); if (typeof window.openFilterLog === "function") window.openFilterLog(); });
})();

// 미리 보기 창 / 삭제 기록 창: 각 언어 칸과 그 칸의 조각들을 그대로 보여 주고, 지워질(지워진) 글자는 회색으로 표시한다(슬라이드는 보여 주지 않음).
//  - 미리 보기(openFilterPreview): 버튼 줄 왼쪽 작은 토글에 지우는 기준을 적어 두고, [삭제하기]를 눌러야 실제로 지운다. 취소·Esc·바깥 클릭 = 아무것도 지우지 않음
//  - 삭제 기록(openFilterLog): [삭제하기]를 눌렀을 때 남겨 둔 기록을 같은 모양으로 다시 보여 줌(읽기만). 지운 뒤에도 크로스체크용
(function initFilterPreview() {
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const RULES = [ // [제목, 설명] — 작은 토글(지우는 기준)을 누르면 보이는 안내
    { h: "이렇게 판단해요", t: "줄마다 글자 종류(한글·한자·알파벳·일본어 등)를 보고, 같은 언어 줄이 이어진 덩어리 단위로 그 칸의 언어인지 가려요. 영어와 인도네시아어는 대표 낱말로 구분해요." },
    { h: "지우는 것", t: "그 칸 언어가 아닌 덩어리(예: 한국어 칸에 섞인 영어·중국어 원문)와, 일본어·그 밖의 문자 덩어리는 어느 칸에서든 지워요. 한 줄은 통째로 지우거나 남기고, 줄 안의 일부만 지우지는 않아요." },
    { h: "그대로 두는 것", t: "성경 구절 조각, 빈 줄, 숫자·기호뿐인 줄과 아주 짧은 줄(Amen·이름 등)은 앞 덩어리를 따라가요. 영어·인도네시아어를 가를 수 없는 알파벳 줄은 영어·인도네시아어 칸에서 남겨요." },
    { h: "건너뛰는 칸", t: "남는 줄이 10% 미만이면 칸을 잘못 고른 것으로 보고 그 칸은 통째로 건너뛰어요." },
    { h: "글이 다 사라진 조각", t: "칸에 조각이 둘 이상이면 조각째 삭제하고, 하나뿐이면 빈 조각으로 남겨요." },
    { h: "되돌리기", t: "[삭제하기]를 누르기 전에는 아무것도 지워지지 않아요. 누른 뒤에는 Ctrl/⌘+Z로 되돌리고, 지운 글자는 삭제 ▾ → 섞인 언어 삭제 기록에서 볼 수 있어요." },
  ];

  // 창 틀: 겹창 + 닫기 처리(Esc·바깥 클릭 = 닫기, 닫으면 열기 전 자리로 포커스). 반환값 close(ok)를 부르면 닫히고 api.after(ok)가 불림
  function mount(md, focusEl) {
    const prev = document.activeElement;
    const ov = el("div", "patch-overlay fp-overlay"); ov.appendChild(md); document.body.appendChild(ov);
    let done = false;
    const api = { after: null, close(ok) {
      if (done) return; done = true;
      ov.removeEventListener("keydown", onKey, true);
      ov.remove();
      try { if (prev && prev.isConnected && prev !== document.body && prev.focus) prev.focus({ preventScroll: true }); } catch (e) { /* 포커스를 돌려줄 수 없어도 무시 */ }
      if (api.after) api.after(ok);
    } };
    function onKey(e) {
      e.stopPropagation(); // 창이 떠 있는 동안 Ctrl+Z·Delete 같은 단축키가 뒤쪽 화면에 닿지 않게
      if (e.key === "Escape" && !imeBusy(e)) { e.preventDefault(); api.close(false); }
    }
    ov.addEventListener("keydown", onKey, true);
    ov.addEventListener("click", e => { if (e.target === ov) api.close(false); }); // 11-modal-guard가 "바깥에서 눌러 안에서 뗀" 경우를 걸러 줌
    requestAnimationFrame(() => { ov.classList.add("open"); if (focusEl) focusEl.focus(); });
    return api;
  }

  // 언어 칸 4개 + 조각들. past=true면 "이미 지운" 기록 말투
  function board(plan, past) {
    const frag = document.createDocumentFragment();
    const sum = el("div", "fp-sum");
    sum.append(el("span", "fp-line drop fp-sw", "회색 글자"), el("span", "", past ? " = 이때 지운 글자 · 총 " + plan.dropTotal + "줄 삭제됨" : " = 지워질 글자 · 총 " + plan.dropTotal + "줄 삭제 예정"));
    if (plan.skipped.length) sum.appendChild(el("span", "fp-skipnote", " · " + plan.skipped.join("·") + (past ? " 칸은 거의 다른 언어라 건너뛰었어요" : " 칸은 거의 다른 언어라 건너뛰어요")));
    const wrap = el("div", "fp-grid-wrap"), grid = el("div", "fp-grid");
    grid.style.setProperty("--n", String(plan.cols.length || 1));
    // 같은 번호의 조각은 언제나 같은 가로줄에 놓는다: 칸(언어)마다 글 길이가 달라도 줄 높이는 그 줄에서 가장 긴 조각에 맞춰져서 세로로 어긋나지 않음.
    // 한 칸에 그 번호 조각이 없으면(칸마다 조각 수가 다른 경우) 그 자리는 빈 칸으로 둔다.
    const rowsN = Math.max(0, ...plan.cols.map(c => c.pieces.length));
    plan.cols.forEach((c, ci) => { // 맨 윗줄: 언어 이름 + 지울 줄 수(스크롤해도 위에 붙어 있음)
      const head = el("div", "fp-col-head" + (ci ? " fp-sep" : "")); head.style.borderTopColor = "var(--" + c.code + ")";
      head.appendChild(document.createTextNode(c.label));
      head.appendChild(el("small", "", c.skip ? "건너뜀 (거의 다른 언어)" : c.dropped ? c.dropped + (past ? "줄 삭제됨 / 전체 " : "줄 삭제 / 전체 ") + c.total + "줄" : "지울 줄 없음"));
      grid.appendChild(head);
    });
    for (let i = 0; i < rowsN; i++) plan.cols.forEach((c, ci) => {
      const cell = el("div", "fp-cell" + (ci ? " fp-sep" : "")), p = c.pieces[i];
      if (p) {
        const card = el("div", "fp-piece" + (p.fate === "remove" ? " gone" : ""));
        const tag = "조각 " + p.num + (p.ref ? " · 성경 조각(건드리지 않음)" : "") + (p.fate === "remove" ? (past ? " · 조각째 삭제됨" : " · 조각째 삭제") : p.fate === "clear" ? " · 글이 모두 지워져 빈 조각으로 남음" : "");
        card.appendChild(el("div", "fp-piece-tag", tag));
        if (p.blank) card.appendChild(el("div", "fp-line fp-empty", "(비어 있음)"));
        else p.lines.forEach(l => card.appendChild(el("div", "fp-line" + (l.drop ? " drop" : ""), l.text || "\u00a0")));
        cell.appendChild(card);
      } else cell.appendChild(el("div", "fp-piece fp-none", "조각 " + (i + 1) + " 없음"));
      grid.appendChild(cell);
    });
    wrap.appendChild(grid);
    frag.append(sum, wrap);
    return frag;
  }
  const frame = (titleText, subText) => {
    const md = el("div", "patch-modal fp-modal"); md.setAttribute("role", "dialog"); md.setAttribute("aria-modal", "true"); md.setAttribute("aria-labelledby", "fpTitle"); md.tabIndex = -1;
    const h = el("h2", "", titleText); h.id = "fpTitle";
    md.append(h, el("p", "patch-sub", subText));
    return md;
  };

  window.openFilterPreview = function (plan, onConfirm) {
    const none = !plan.dropTotal;
    const md = frame("섞인 언어 자동 삭제 · 미리 보기", none ? "지울 글자가 없어요. 다른 언어로 보이는 줄이 없어서 아무것도 지워지지 않아요." : "아직 아무것도 지워지지 않았어요. 회색으로 표시된 글자가 [삭제하기]를 누르면 지워질 글자예요. 조각과 글자를 확인한 뒤 눌러 주세요.");
    const act = el("div", "copy-actions");
    const no = el("button", "btn" + (none ? " primary" : ""), none ? "닫기" : "취소"); no.type = "button";
    const yes = el("button", "btn mc-danger", "삭제하기"); yes.type = "button";
    if (none) act.append(no); else act.append(no, yes);
    { // 지우는 기준: 버튼 줄 맨 왼쪽의 작은 토글 하나(누르면 위로 안내 카드가 펼쳐짐)
      const wrap = el("span", "fp-info-wrap"), tg = el("button", "fp-info", "지우는 기준"), pop = el("div", "fp-pop");
      tg.type = "button"; tg.setAttribute("aria-expanded", "false"); pop.hidden = true;
      RULES.forEach(r => { const it = el("div", "fp-pop-i"); it.append(el("b", "", r.h), el("span", "", r.t)); pop.appendChild(it); });
      const setOpen = on => {
        if (on) pop.style.maxHeight = Math.max(140, md.clientHeight - act.offsetHeight - 28) + "px"; // 창 위로 삐져나가지 않게
        pop.hidden = !on; tg.setAttribute("aria-expanded", on ? "true" : "false");
      };
      tg.addEventListener("click", () => setOpen(pop.hidden));
      md.addEventListener("click", e => { if (!pop.hidden && !wrap.contains(e.target)) setOpen(false); });
      wrap.append(tg, pop); act.prepend(wrap);
    }
    md.append(board(plan, false), act);
    const sheet = mount(md, no); // 처음 포커스는 취소(Enter로 실수로 지우는 일을 막음)
    sheet.after = ok => { if (ok && typeof onConfirm === "function") onConfirm(); };
    no.addEventListener("click", () => sheet.close(false));
    yes.addEventListener("click", () => sheet.close(true));
  };

  const fmt = t => { const d = new Date(t), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()); };
  window.openFilterLog = function () {
    const recs = typeof window.readFilterLog === "function" ? window.readFilterLog() : [];
    if (!recs.length) { showToast("아직 섞인 언어 삭제 기록이 없어요."); return; }
    const md = frame("섞인 언어 삭제 기록", "[삭제하기]를 누른 때 남겨 둔 기록이에요. 그때 지운 글자를 회색으로 그대로 보여 줘요(지금 원고에는 없어요). 이 브라우저에만 저장되고, 최근 5번까지 보관해요.");
    const bar = el("div", "fp-bar"); bar.appendChild(el("span", "", "기록 선택"));
    const sel = el("select", "fp-pick"); sel.setAttribute("aria-label", "삭제 기록 선택");
    recs.forEach((r, i) => { const o = el("option", "", fmt(r.t) + " · " + r.dropTotal + "줄 삭제"); o.value = String(i); sel.appendChild(o); });
    bar.appendChild(sel);
    const holder = el("div"); holder.appendChild(board(recs[0], true));
    sel.addEventListener("change", () => { holder.textContent = ""; holder.appendChild(board(recs[+sel.value] || recs[0], true)); });
    const act = el("div", "copy-actions");
    const clr = el("button", "btn quiet danger fp-clear", "기록 모두 지우기"); clr.type = "button";
    const ok = el("button", "btn primary", "닫기"); ok.type = "button";
    act.append(clr, ok);
    md.append(bar, holder, act);
    const sheet = mount(md, ok);
    ok.addEventListener("click", () => sheet.close(false));
    clr.addEventListener("click", () => {
      macConfirm("저장해 둔 삭제 기록 " + recs.length + "개를 모두 지울까요? 원고에는 영향이 없지만, 지운 글자를 다시 확인할 수 없게 돼요.", { title: "삭제 기록 지우기", ok: "기록 지우기", danger: true }).then(yes => {
        if (!yes) return;
        if (typeof window.clearFilterLog === "function") window.clearFilterLog();
        sheet.close(false);
        showToast("삭제 기록을 지웠어요.");
      });
    });
  };

  // [슬라이드 자동 나눔] 창: 나눌 언어를 고르면(고른 언어끼리 문장 수가 같은 슬라이드만 나뉨) 슬라이드별 문장 수와 결과를 미리 보여 준다. [나누기]를 눌러야 실제로 나뉜다.
  //  ctx = app.js의 prepareAutoSplit()이 준 { rows, langs, analyze(sel), run(sel) }
  window.openAutoSplitDialog = function (ctx) {
    const md = frame("슬라이드 자동 나눔", "");
    md.classList.add("as-modal");
    { const sp = md.querySelector(":scope > .patch-sub"); if (sp) sp.remove(); } // 설명 문단 없음
    // 처음 체크: 글이 있는 모든 언어(슬라이드 설정과 상관없이 똑같이 나눠야 언어끼리 줄이 맞음). 빼고 싶은 언어만 직접 체크 해제
    const sel = new Set(ctx.langs.map(l => l.code));
    const pick = el("div", "as-pick"); pick.appendChild(el("span", "as-pick-label", "나눌 언어"));
    const langSeg = el("span", "as-seg"); pick.appendChild(langSeg); // 문장 수 토글과 같은 모양의 트랙
    ctx.langs.forEach(l => {
      const lab = el("label", "as-lang as-opt"); lab.dataset.lang = l.code;
      const cb = el("input"); cb.type = "checkbox"; cb.checked = sel.has(l.code);
      cb.addEventListener("change", () => { if (cb.checked) sel.add(l.code); else sel.delete(l.code); render(); });
      lab.append(cb, el("span", "as-dot"), el("span", "", l.label));
      if (l.mode === "hid" || l.mode === "paren") { lab.append(el("span", "as-mode", l.mode === "hid" ? "제외" : "( ) 복사")); lab.title = "슬라이드 설정에서 " + (l.mode === "hid" ? "제외" : "( ) 복사") + "로 둔 언어예요. 다른 언어와 똑같이 나눠요"; }
      langSeg.appendChild(lab);
    });
    let per = 2; // 한 슬라이드에 넣을 문장 수: 2문장씩(기본) / 1문장씩(2문장씩 나눠도 글자가 너무 클 때)
    const perBox = el("div", "as-per"); perBox.appendChild(el("span", "as-pick-label", "슬라이드당 문장"));
    const perSeg = el("span", "as-seg"); perSeg.setAttribute("role", "group"); perSeg.setAttribute("aria-label", "한 슬라이드에 넣을 문장 수");
    [[2, "2문장씩"], [1, "1문장씩"]].forEach(([v, text]) => { // 앱의 다른 곳(.seg)과 같은 토글 모양
      const bt = el("button", "as-peropt as-opt" + (v === per ? " active" : ""), text); bt.type = "button"; bt.setAttribute("aria-pressed", v === per ? "true" : "false");
      bt.addEventListener("click", () => {
        if (per === v) return; per = v;
        perSeg.querySelectorAll("button").forEach(x => { const on = x === bt; x.classList.toggle("active", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
        render();
      });
      perSeg.appendChild(bt);
    });
    perBox.appendChild(perSeg);
    const stop = true; // 문장 수가 다른 슬라이드를 만나면 항상 거기서 멈춤(끄는 선택지 없음): 고친 뒤 다시 누르면 이어서 나눔. 직접 맞춘 슬라이드는 표의 [건너뛰고 계속]
    const wrap = el("div", "as-wrap"), table = el("table", "as-table"), thead = el("thead"), hr = el("tr"), tbody = el("tbody");
    hr.appendChild(el("th", "as-num", "슬라이드"));
    hr.appendChild(el("th", "as-fit", "글자 크기")); // 안 넘치면 그대로(초록), 넘치면 줄여야 하는 크기(빨강)를 맨 앞에 보여 줌
    ctx.langs.forEach(l => { const th = el("th", "as-th", l.label); th.dataset.lang = l.code; hr.appendChild(th); });
    hr.appendChild(el("th", "as-res", "결과"));
    thead.appendChild(hr); table.append(thead, tbody); wrap.appendChild(table);
    const sum = el("div", "fp-sum as-sum");
    const act = el("div", "copy-actions");
    const no = el("button", "btn", "취소"); no.type = "button";
    const yes = el("button", "btn primary", "나누기"); yes.type = "button";
    act.append(no, yes);

    function render() { // 고른 언어가 바뀔 때마다 슬라이드별 결과를 다시 계산(원고는 안 건드림)
      tbody.textContent = "";
      let n = 0, made = 0;
      ctx.analyze(sel, per, stop).forEach(r => {
        const tr = el("tr", "as-" + r.state);
        tr.appendChild(el("td", "as-num", String(r.row.num)));
        const fit = el("td", "as-fit"), badge = el("span", "as-fitb " + (r.row.shrunk ? "shrunk" : "roomy"), r.row.shrunk ? r.row.basePt + " → " + r.row.fitPt + "pt" : r.row.basePt + "pt");
        badge.title = r.row.shrunk ? "글자가 넘쳐요. " + r.row.fitPt + "pt로 줄이면 들어가요" : "글자가 넘치지 않아요. " + r.row.basePt + "pt 그대로예요";
        fit.appendChild(badge);
        tr.appendChild(fit);
        ctx.langs.forEach(l => {
          const c = r.row.per[l.code], on = sel.has(l.code);
          tr.appendChild(el("td", "as-cnt" + (on ? "" : " off") + (on && c && r.state === "mismatch" ? " diff" : ""), c ? String(c.length) : "–"));
        });
        const res = el("td", "as-res", r.state === "split" ? r.plan.join("+") : r.state === "mismatch" ? (stop ? "문장 수가 달라 여기서 멈춤" : "문장 수가 달라 건너뜀") : r.state === "skipped" ? "직접 맞춤 · 건너뜀" : r.state === "wait" ? "멈춘 뒤라 대기" : r.state === "none" ? "고른 언어에 글이 없음" : "–");
        if (r.state === "mismatch" || r.state === "skipped") { // 직접 맞춰 둔 슬라이드는 \"건너뛰고 계속\"으로 표시 → 거기서 멈추지 않고 뒤 슬라이드를 이어서 나눔(다시 누르면 표시 해제)
          const sb = el("button", "as-skipbtn", r.state === "skipped" ? "건너뛰기 취소" : "건너뛰고 계속"); sb.type = "button";
          sb.title = r.state === "skipped" ? "이 슬라이드에서 다시 멈추게 해요" : "직접 맞춰 둔 슬라이드예요. 이 슬라이드는 그대로 두고 뒤 슬라이드를 계속 나눠요";
          sb.addEventListener("click", () => { if (ctx.skipSigs.has(r.row.sig)) ctx.skipSigs.delete(r.row.sig); else ctx.skipSigs.add(r.row.sig); render(); });
          res.append(" ", sb);
        }
        tr.appendChild(res);
        tbody.appendChild(tr);
        if (r.state === "split") { n++; made += r.plan.length; }
      });
      const waitN = tbody.querySelectorAll(".as-wait").length;
      sum.textContent = (n ? "슬라이드 " + n + "장을 " + made + "장으로 나눠요" : "나눌 수 있는 슬라이드가 없어요.") + (waitN ? " (멈춘 뒤 " + waitN + "장은 고친 다음에 이어서)" : "");
      yes.disabled = !n;
    }
    render();
    md.append(pick, perBox, wrap, sum, act);
    const sheet = mount(md, yes.disabled ? no : yes);
    sheet.after = ok => { if (ok) ctx.run(new Set(sel), per, stop); };
    no.addEventListener("click", () => sheet.close(false));
    yes.addEventListener("click", () => sheet.close(true));
  };
})();
;

/* ===== src/22-tooltip.js ===== */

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
  let pending = false;   // 말풍선을 띄우려고 기다리는 중
  function hide() { clearTimeout(timer); pending = false; if (tip) tip.classList.remove("on"); }
  function leave() { hide(); restore(cur); cur = null; }
  // 클릭·키 입력·스크롤: 말풍선만 숨기고 title은 계속 보관한다.
  // (여기서 title을 바로 돌려놓으면, 마우스가 아직 버튼 위에 있을 때 브라우저 기본 설명창이 뜸 → 마우스가 실제로 벗어날 때 돌려놓음)
  function mute() { hide(); }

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
    pending = false;
    requestAnimationFrame(() => { if (cur === el) t.classList.add("on"); });
  }
  function enter(el, now) {
    if (el && el === cur) {
      if (pending || (tip && tip.classList.contains("on"))) return; // 이미 떠 있거나 곧 뜰 예정
      const t0 = stash(el);                                           // 숨겨진 상태였으면 다시 띄움
      if (t0) { pending = true; if (now) show(el, t0); else timer = setTimeout(() => show(el, t0), DELAY); }
      return;
    }
    leave();
    if (!el) return;
    const text = stash(el);
    if (!text) { restore(el); return; }
    cur = el;
    pending = true;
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
  ["mousedown", "wheel", "keydown", "scroll"].forEach(n => document.addEventListener(n, () => { if (cur) mute(); }, true));
  document.addEventListener("touchstart", () => { if (cur) leave(); }, true);
  document.addEventListener("toggle", e => { if (cur && !cur.offsetParent) leave(); }, true); // 접힌 메뉴 안 버튼이 사라지면 title을 돌려놓음
  window.addEventListener("blur", leave);
  window.addEventListener("resize", leave);
})();
;

/* ===== src/23-resume-view.js ===== */

// F5(새로고침) 이어보기: 새로고침해도 보던 자리 그대로 다시 열린다.
//  - 기억하는 것: 모드(슬라이드 만들기 / 성경 DB) · 왼쪽·오른쪽 스크롤 자리 · 커서가 있던 조각과 커서 위치 · 슬라이드만 보기 중 고른 슬라이드
//    (글자 크기·줌·슬라이드만 보기 켬/끔·불러온 구절 모음은 각자 따로 기억하고 있어서 그대로 이어짐)
//  - 이 탭에만 기억(sessionStorage): 탭을 닫았다가 새로 열면 처음부터 시작해요. 원고·슬라이드 데이터에는 아무 영향이 없고 화면 위치만 다뤄요.
//  - [모든 데이터 삭제]·백업 복구처럼 저장을 잠그고 새로 여는 경우에는 기억을 지우고 처음 화면으로 열어요.
//  - 새로 열린 직후 글꼴·높이가 늦게 잡히며 위치가 밀리면 몇 번 다시 맞추되, 사용자가 직접 스크롤·클릭·키 입력을 하면 바로 멈춰요.
//  - PPTgenerator.html에서 22-tooltip.js 뒤에 <script> 한 줄을 넣어 주세요(06-bible-db.js의 captureView·restoreView·setMode를 쓰기 때문에 06 뒤면 어디든 돼요).
(function initResumeView() {
  const KEY = "subtitleResumeView_v1";
  const store = {
    get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { return null; } },
    set(o) { try { sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* 못 남기면 처음 자리로 열릴 뿐 */ } },
    del() { try { sessionStorage.removeItem(KEY); } catch (e) { /* 무시 */ } },
  };

  // ── 저장: 창을 닫거나 새로고침하거나 탭을 숨길 때 ──
  function save() {
    try {
      if (typeof stateReady === "undefined" || !stateReady || localWiped) { store.del(); return; } // 데이터를 지웠거나 복구하느라 저장을 잠근 때는 처음 화면으로
      if (typeof captureView !== "function") return;
      const cur = right.querySelector(":scope > .slide-block.vo-cur");
      store.set({ mode: appMode, view: captureView(), vo: cur ? [...right.querySelectorAll(":scope > .slide-block")].indexOf(cur) : -1 });
    } catch (e) { /* 저장하지 못해도 동작에는 영향 없음 */ }
  }
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });

  // ── 복원 ──
  const o = store.get();
  if (!o || !o.view) return;
  const v = o.view;
  let touched = false; // 직접 만지기 시작하면 더 이상 자리를 되돌리지 않음
  ["wheel", "keydown", "mousedown", "pointerdown", "touchstart"].forEach(n => document.addEventListener(n, () => { touched = true; }, { capture: true, passive: true, once: true }));
  const reapply = () => {
    if (touched) return;
    left.scrollTop = v.lt; left.scrollLeft = v.ll; right.scrollTop = v.rt; right.scrollLeft = v.rl;
  };

  try {
    if (o.mode === "db" && appMode !== "db" && window.BibleDB && typeof setMode === "function" && typeof viewSnap !== "undefined") {
      viewSnap.db = v;      // setMode가 구절을 다 불러온 뒤 이 자리로 복원함
      setMode("db");
    } else if (typeof restoreView === "function") {
      restoreView(v);
    }
    if (o.vo >= 0 && typeof window.viewOnlySetCur === "function") requestAnimationFrame(() => { if (!touched) window.viewOnlySetCur(o.vo); });
  } catch (e) { console.warn("[이어보기] 복원하지 못했어요", e); return; }

  // 글꼴·높이·슬라이드 글자 맞춤이 늦게 끝나며 자리가 밀리면 다시 맞춤
  [500, 1200, 2500].forEach(ms => setTimeout(reapply, ms));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(reapply, 50)).catch(() => {});
  window.addEventListener("load", () => setTimeout(reapply, 100), { once: true });
})();
;