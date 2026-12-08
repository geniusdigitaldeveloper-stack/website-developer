// Pembaca fail dalam pelayar: Excel/CSV/ODS/Numbers, PDF, Word, teks, JSON, gambar (OCR)
// Perpustakaan berat dimuat hanya apabila diperlukan (dynamic import).
import { rowsFromText, rowsFromPositionedWords } from './rowsFromText.js';
import { detectTable, mergeDrafts } from './detect.js';
import { matchSubject } from '../subjects.js';

export const ACCEPT_EXCEL = '.xlsx,.xls,.xlsm,.xlsb,.ods,.csv,.tsv,.numbers,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
export const ACCEPT_ANY = `${ACCEPT_EXCEL},.pdf,.docx,.doc,.odt,.rtf,.txt,.json,.html,.htm,image/*,.heic,.heif,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document`;

export function fileKind(file) {
  const name = String(file?.name || '').toLowerCase();
  const ext = name.includes('.') ? name.split('.').pop() : '';
  const type = String(file?.type || '').toLowerCase();
  if (['xlsx', 'xls', 'xlsm', 'xlsb', 'ods', 'numbers', 'fods'].includes(ext) || type.includes('spreadsheet') || type.includes('excel')) return 'sheet';
  if (['csv', 'tsv'].includes(ext) || type === 'text/csv') return 'sheet';
  if (ext === 'pdf' || type === 'application/pdf') return 'pdf';
  if (ext === 'docx' || type.includes('wordprocessingml')) return 'docx';
  if (ext === 'doc' || type === 'application/msword') return 'doc';
  if (ext === 'odt') return 'odt';
  if (['heic', 'heif'].includes(ext) || type.includes('heic') || type.includes('heif')) return 'image';
  if (type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff'].includes(ext)) return 'image';
  if (ext === 'json' || type === 'application/json') return 'json';
  if (['html', 'htm'].includes(ext) || type === 'text/html') return 'html';
  if (ext === 'rtf' || type.includes('rtf')) return 'rtf';
  if (['txt', 'text', 'md'].includes(ext) || type.startsWith('text/')) return 'text';
  return 'unknown';
}

function baseName(file) {
  return String(file?.name || '').replace(/\.[^.]+$/, '');
}

function subjectHint(label) {
  return matchSubject(label) ? label : '';
}

function scoreDraft(d) {
  if (!d || !d.rows?.length) return 0;
  const cells = d.rows.length * Math.max(1, d.subjects.length);
  let filled = 0;
  for (const r of d.rows) for (const v of Object.values(r.values || {})) if (v && (v.mark !== null || v.tp !== null || v.grade)) filled++;
  const issues = d.rows.reduce((a, r) => a + (r.issues?.length || 0), 0);
  return d.rows.length * 2 + filled + (d.meta?.method === 'header' ? 5 : 0) - issues * 0.5 + (cells ? filled / cells : 0);
}

export function bestDraft(cands) {
  return cands.filter(Boolean).sort((a, b) => scoreDraft(b) - scoreDraft(a))[0] || null;
}

// ------------------------------------------------------------- Excel/CSV
async function readSheet(file, opts) {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true, cellNF: false, cellText: false, dense: false });
  const parts = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
    if (!rows.some((r) => r.some((c) => c !== '' && c !== null))) continue;
    const hint = subjectHint(name) || opts.defaultSubjectName || subjectHint(baseName(file));
    const draft = detectTable(rows, { defaultSubjectName: hint || name, sourceLabel: `${file.name} › ${name}` });
    draft.meta.sheet = name;
    if (draft.rows.length) parts.push({ label: wb.SheetNames.length > 1 ? `Helaian: ${name}` : file.name, draft });
  }
  return parts;
}

// ------------------------------------------------------------------ PDF
async function loadPdf(buf) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const workerUrl = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true }).promise;
}

async function readPdf(file, opts) {
  const buf = await file.arrayBuffer();
  const pdf = await loadPdf(buf);
  const rows = [];
  let textChars = 0;
  for (let p = 1; p <= pdf.numPages; p++) {
    opts.onProgress?.({ status: `Membaca halaman ${p}/${pdf.numPages}`, progress: p / pdf.numPages });
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const words = [];
    for (const it of tc.items) {
      const str = String(it.str || '');
      if (!str.trim()) continue;
      textChars += str.length;
      const x = it.transform[4];
      const y = it.transform[5];
      const h = Math.abs(it.height || it.transform[3] || 10);
      words.push({ text: str.trim(), x0: x, x1: x + (it.width || str.length * h * 0.5), y0: -y - h + p * 100000, y1: -y + p * 100000 });
    }
    rows.push(...rowsFromPositionedWords(words));
  }
  if (textChars > 20 && rows.length >= 2) {
    const d1 = detectTable(rows, { align: 'grid', defaultSubjectName: opts.defaultSubjectName, sourceLabel: file.name });
    const d2 = detectTable(rows, { align: 'sequence', defaultSubjectName: opts.defaultSubjectName, sourceLabel: file.name });
    return [{ label: file.name, draft: bestDraft([d1, d2]) }];
  }
  // PDF imbasan (tiada lapisan teks) → OCR setiap halaman
  const parts = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 10); p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 2.2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport, canvas }).promise;
    const draft = await ocrCanvas(canvas, { ...opts, pageLabel: `halaman ${p}` });
    if (draft.rows.length) parts.push({ label: `${file.name} (hlm ${p})`, draft });
  }
  return parts;
}

// ----------------------------------------------------------------- Word
function rowsFromHtmlTables(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tables = [...doc.querySelectorAll('table')];
  return tables.map((t) =>
    [...t.querySelectorAll('tr')].map((tr) => {
      const out = [];
      for (const cell of tr.querySelectorAll('td,th')) {
        out.push(cell.textContent.replace(/\s+/g, ' ').trim());
        const span = Number(cell.getAttribute('colspan') || 1);
        for (let k = 1; k < span; k++) out.push('');
      }
      return out;
    })
  );
}

async function loadMammoth() {
  const mod = await import('mammoth/mammoth.browser.js');
  return mod.default || mod;
}

async function readDocx(file, opts) {
  const mammoth = await loadMammoth();
  const arrayBuffer = await file.arrayBuffer();
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer });
  const tables = rowsFromHtmlTables(html);
  const parts = [];
  tables.forEach((rows, i) => {
    const d = detectTable(rows, { defaultSubjectName: opts.defaultSubjectName, sourceLabel: `${file.name} › jadual ${i + 1}` });
    if (d.rows.length) parts.push({ label: tables.length > 1 ? `Jadual ${i + 1}` : file.name, draft: d });
  });
  if (parts.length) return parts;
  const { value: text } = await mammoth.extractRawText({ arrayBuffer });
  return textParts(text, file, opts);
}

/** .doc lama (Word 97-2003): ekstrak teks secara heuristik. */
async function readDoc(file, opts) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const decoders = [];
  try {
    decoders.push(new TextDecoder('utf-16le').decode(buf));
  } catch {
    /* tiada */
  }
  decoders.push(new TextDecoder('latin1').decode(buf));
  const candidates = decoders.map((t) =>
    t
      .replace(/[^\x09\x0A\x0D\x20-\x7E -ɏ]+/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length >= 2 && /[A-Za-z0-9]/.test(l))
      .join('\n')
  );
  const drafts = candidates.map((text) => detectTable(rowsFromText(text), { align: 'sequence', defaultSubjectName: opts.defaultSubjectName, sourceLabel: file.name }));
  const d = bestDraft(drafts);
  if (d) d.warnings = [...(d.warnings || []), 'Format .doc lama dibaca secara anggaran — untuk ketepatan, simpan semula sebagai .docx, .xlsx atau PDF.'];
  return d && d.rows.length ? [{ label: file.name, draft: d }] : [];
}

async function readOdt(file, opts) {
  const XLSX = await import('xlsx');
  // ODT ialah zip; gunakan CFB/zip SheetJS untuk membaca content.xml
  const buf = new Uint8Array(await file.arrayBuffer());
  const cfb = XLSX.CFB.read(buf, { type: 'array' });
  const entry = XLSX.CFB.find(cfb, 'content.xml');
  if (!entry) return [];
  const xml = new TextDecoder('utf-8').decode(entry.content);
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const tables = [...doc.getElementsByTagName('table:table')];
  const parts = [];
  tables.forEach((t, i) => {
    const rows = [...t.getElementsByTagName('table:table-row')].map((tr) => [...tr.getElementsByTagName('table:table-cell')].map((c) => c.textContent.trim()));
    const d = detectTable(rows, { defaultSubjectName: opts.defaultSubjectName, sourceLabel: `${file.name} › jadual ${i + 1}` });
    if (d.rows.length) parts.push({ label: `Jadual ${i + 1}`, draft: d });
  });
  if (parts.length) return parts;
  return textParts(doc.documentElement.textContent || '', file, opts);
}

// ----------------------------------------------------------------- teks
function textParts(text, file, opts) {
  const rows = rowsFromText(text);
  const d1 = detectTable(rows, { align: 'grid', defaultSubjectName: opts.defaultSubjectName, sourceLabel: file.name });
  const d2 = detectTable(rows, { align: 'sequence', defaultSubjectName: opts.defaultSubjectName, sourceLabel: file.name });
  const d = bestDraft([d1, d2]);
  return d && d.rows.length ? [{ label: file.name, draft: d }] : [];
}

async function readText(file, opts, kind) {
  let text = await file.text();
  if (kind === 'html') {
    const tables = rowsFromHtmlTables(text);
    const parts = [];
    tables.forEach((rows, i) => {
      const d = detectTable(rows, { defaultSubjectName: opts.defaultSubjectName, sourceLabel: `${file.name} › jadual ${i + 1}` });
      if (d.rows.length) parts.push({ label: `Jadual ${i + 1}`, draft: d });
    });
    if (parts.length) return parts;
    text = new DOMParser().parseFromString(text, 'text/html').body.textContent || '';
  }
  if (kind === 'rtf') {
    text = text
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\cell/g, '\t')
      .replace(/\\row/g, '\n')
      .replace(/\{\\\*[^{}]*\}/g, '')
      .replace(/\\'[0-9a-f]{2}/gi, '')
      .replace(/\\[a-z]+-?\d* ?/gi, '')
      .replace(/[{}]/g, '');
  }
  return textParts(text, file, opts);
}

async function readJson(file, opts) {
  const data = JSON.parse(await file.text());
  const arr = Array.isArray(data) ? data : Array.isArray(data?.rows) ? data.rows : Array.isArray(data?.students) ? data.students : null;
  if (!arr || !arr.length) return [];
  if (typeof arr[0] === 'object' && !Array.isArray(arr[0])) {
    const keys = [...new Set(arr.flatMap((o) => Object.keys(o || {})))];
    const rows = [keys, ...arr.map((o) => keys.map((k) => (o?.[k] !== undefined && typeof o[k] !== 'object' ? o[k] : '')))];
    const d = detectTable(rows, { defaultSubjectName: opts.defaultSubjectName, sourceLabel: file.name });
    return d.rows.length ? [{ label: file.name, draft: d }] : [];
  }
  const d = detectTable(arr, { defaultSubjectName: opts.defaultSubjectName, sourceLabel: file.name });
  return d.rows.length ? [{ label: file.name, draft: d }] : [];
}

// ------------------------------------------------------------ gambar/OCR
async function loadImageBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* cuba kaedah <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Gambar tidak dapat dibaca. Jika ini fail HEIC (iPhone), tukar kepada JPG: Tetapan → Kamera → Format → Paling Serasi.'));
      img.src = url;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

/** Pra-proses: skala, kelabu & regangan kontras untuk OCR yang lebih tepat. */
export function preprocessToCanvas(source) {
  const w0 = source.width || source.naturalWidth;
  const h0 = source.height || source.naturalHeight;
  let scale = 1;
  if (w0 < 1400) scale = Math.min(2.5, 1800 / w0);
  else if (w0 > 3200) scale = 3200 / w0;
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  try {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) {
      const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
      d[i] = d[i + 1] = d[i + 2] = g;
      hist[g | 0]++;
    }
    const total = w * h;
    let lo = 0;
    let hi = 255;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc > total * 0.01) {
        lo = i;
        break;
      }
    }
    acc = 0;
    for (let i = 255; i >= 0; i--) {
      acc += hist[i];
      if (acc > total * 0.01) {
        hi = i;
        break;
      }
    }
    const range = Math.max(1, hi - lo);
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / range));
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
  } catch {
    /* kanvas tercemar — guna gambar asal */
  }
  return canvas;
}

let workerPromise = null;
async function getOcrWorker(onProgress) {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const logger = (m) => window.__spaOcrProgress?.(m);
      try {
        return await createWorker(['msa', 'eng'], 1, { logger });
      } catch {
        return createWorker('eng', 1, { logger });
      }
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  window.__spaOcrProgress = (m) => onProgress?.({ status: ocrStatus(m.status), progress: m.progress });
  return workerPromise;
}

function ocrStatus(s) {
  const map = {
    'loading tesseract core': 'Memuat enjin OCR',
    'initializing tesseract': 'Memulakan OCR',
    'loading language traineddata': 'Memuat data bahasa',
    'initializing api': 'Menyediakan OCR',
    'recognizing text': 'Mengecam teks'
  };
  return map[s] || s;
}

async function ocrCanvas(canvas, opts) {
  const worker = await getOcrWorker(opts.onProgress);
  await worker.setParameters({ preserve_interword_spaces: '1', tessedit_pageseg_mode: '6' });
  const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
  const words = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) if (w.confidence > 25 || /\d/.test(w.text)) words.push({ text: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1 });
  const cands = [];
  if (words.length) {
    const rows = rowsFromPositionedWords(words);
    cands.push(detectTable(rows, { align: 'sequence', defaultSubjectName: opts.defaultSubjectName, sourceLabel: opts.pageLabel || 'gambar' }));
    cands.push(detectTable(rows, { align: 'grid', defaultSubjectName: opts.defaultSubjectName, sourceLabel: opts.pageLabel || 'gambar' }));
  }
  if (data.text) cands.push(detectTable(rowsFromText(data.text), { align: 'sequence', defaultSubjectName: opts.defaultSubjectName }));
  const d = bestDraft(cands) || { subjects: [], rows: [], warnings: [], meta: {} };
  d.warnings = [...(d.warnings || []), `Dikesan melalui OCR (keyakinan ${Math.round(data.confidence || 0)}%). Sila semak setiap nama & markah sebelum menyimpan.`];
  d.meta = { ...(d.meta || {}), ocrText: data.text || '' };
  return d;
}

async function readImage(file, opts) {
  if (opts.ai?.enabled) {
    try {
      const { aiExtractFromFile } = await import('./ai.js');
      opts.onProgress?.({ status: 'Imbasan AI (Gemini)…', progress: 0.3 });
      const d = await aiExtractFromFile(file, opts);
      if (d && d.rows.length) return [{ label: `${file.name} (AI)`, draft: d }];
    } catch (e) {
      console.warn('AI extraction gagal, guna OCR', e);
    }
  }
  const bmp = await loadImageBitmap(file);
  const canvas = preprocessToCanvas(bmp);
  if (bmp.close) bmp.close();
  const d = await ocrCanvas(canvas, opts);
  return d.rows.length ? [{ label: file.name, draft: d }] : [{ label: file.name, draft: d }];
}

/**
 * Baca satu atau lebih fail → { parts: [{label, draft}], merged, errors }
 */
export async function readFiles(files, opts = {}) {
  const parts = [];
  const errors = [];
  const list = [...files];
  for (let i = 0; i < list.length; i++) {
    const file = list[i];
    const kind = fileKind(file);
    const fopts = { ...opts, onProgress: (p) => opts.onProgress?.({ ...p, file: file.name, index: i, total: list.length }) };
    fopts.onProgress({ status: 'Membaca fail', progress: 0 });
    try {
      let got = [];
      if (kind === 'sheet') got = await readSheet(file, fopts);
      else if (kind === 'pdf') got = await readPdf(file, fopts);
      else if (kind === 'docx') got = await readDocx(file, fopts);
      else if (kind === 'doc') got = await readDoc(file, fopts);
      else if (kind === 'odt') got = await readOdt(file, fopts);
      else if (kind === 'image') got = await readImage(file, fopts);
      else if (kind === 'json') got = await readJson(file, fopts);
      else if (kind === 'html' || kind === 'rtf' || kind === 'text') got = await readText(file, fopts, kind);
      else {
        // format tidak dikenali: cuba sebagai hamparan, kemudian teks
        try {
          got = await readSheet(file, fopts);
        } catch {
          got = [];
        }
        if (!got.length) got = await readText(file, fopts, 'text');
      }
      if (!got.length) errors.push(`${file.name}: tiada senarai murid dikesan.`);
      parts.push(...got);
    } catch (e) {
      errors.push(`${file.name}: ${e?.message || 'gagal dibaca'}`);
    }
  }
  const merged = mergeDrafts(parts.map((p) => p.draft));
  return { parts, merged, errors };
}

export async function terminateOcr() {
  if (workerPromise) {
    try {
      const w = await workerPromise;
      await w.terminate();
    } catch {
      /* abaikan */
    }
    workerPromise = null;
  }
}
