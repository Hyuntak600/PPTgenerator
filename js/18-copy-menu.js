"use strict";

// 전체 텍스트 창의 [Docs 파일로 저장]: 창 안의 글을 .docx로 저장해요(Word·구글 문서·Pages에서 열려요).
//  - 저장 위치를 고르는 창이 떠요. 처음 위치는 바탕화면. (크롬·엣지처럼 "다른 이름으로 저장" 창을 지원하는 브라우저에서만.
//    사파리·파이어폭스는 지원하지 않아서 브라우저의 다운로드 폴더로 바로 내려받아요.)
//  - 글은 [클립보드로 복사]와 똑같은 줄 구조로 담아요(줄 하나=문단 하나, 슬라이드 사이=빈 문단). 별도 라이브러리 없이 이 파일 안에서 만들어요.
//  - app.js는 고치지 않았어요.
(function initCopyDocs() {
  const docsBtn = document.getElementById("copyDocsBtn"), area = document.getElementById("copyText");
  if (!docsBtn || !area) return;
  const toast = (m, bad) => { if (typeof showToast === "function") showToast(m, bad); };
  const MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  function fileName() {
    const d = new Date(), p = n => String(n).padStart(2, "0");
    return (typeof appMode !== "undefined" && appMode === "db" ? "성경구절_" : "예배슬라이드_") + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".docx";
  }
  function download(blob, name) {
    const a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }

  docsBtn.addEventListener("click", async () => {
    const text = area.value;
    if (!text.trim()) { toast("내보낼 내용이 없어요.", true); return; }
    let blob, name = fileName();
    try { blob = makeDocx(text); } catch (err) { toast("파일을 만들지 못했어요.", true); try { console.error(err); } catch (x) { /* 무시 */ } return; }
    if (typeof window.showSaveFilePicker === "function") { // 저장 위치 고르는 창(바탕화면에서 시작)
      try {
        const h = await window.showSaveFilePicker({ suggestedName: name, startIn: "desktop", types: [{ description: "Word·Docs 문서 (.docx)", accept: { [MIME]: [".docx"] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close();
        toast("저장했어요: " + h.name); return;
      } catch (err) {
        if (err && err.name === "AbortError") return;            // 창에서 취소함
        try { console.warn("[Docs 저장] 저장 위치 창을 쓰지 못해 다운로드로 대신해요:", err); } catch (x) { /* 무시 */ }
      }
    }
    download(blob, name);
    toast("이 브라우저는 저장 위치를 고르는 창을 지원하지 않아서 다운로드 폴더로 내려받았어요: " + name);
  });

  // ---- 최소한의 .docx 만들기 (zip 저장 방식, 압축 없음) ----
  const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  // 창의 글을 그대로 옮겨요: 줄 하나 = 문단 하나, 빈 줄 = 빈 문단. 그래서 이 파일에서 복사해 붙여 넣으면
  // [클립보드로 복사]한 글과 똑같이(슬라이드 안은 줄바꿈 1번, 슬라이드 사이는 빈 줄) 프로프레젠터에 들어가요.
  function documentXml(text) {
    const lines = text.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "").split("\n");
    const paras = lines.map(l => l === "" ? "<w:p/>" : '<w:p><w:r><w:t xml:space="preserve">' + esc(l) + "</w:t></w:r></w:p>").join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + paras +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
  }
  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Malgun Gothic" w:cs="Arial"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
  const FILES = text => [
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ["word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ["word/styles.xml", STYLES],
    ["word/document.xml", documentXml(text)],
  ];
  let crcTable = null;
  function crc32(b) {
    if (!crcTable) { crcTable = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function makeDocx(text) {
    const enc = new TextEncoder(), parts = [], central = [];
    const now = new Date(), dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let offset = 0;
    FILES(text).forEach(([name, content]) => {
      const nb = enc.encode(name), data = enc.encode(content), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nb, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nb);
      offset += 30 + nb.length + data.length;
    });
    const cdSize = central.reduce((n, a) => n + a.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, FILES("").length, true); end.setUint16(10, FILES("").length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(end.buffer)]), { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  window.__makeDocx = makeDocx; // 시험용
})();
