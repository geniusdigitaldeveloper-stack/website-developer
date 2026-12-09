// Binaan SATU FAIL: seluruh aplikasi dalam satu index.html (tanpa folder assets).
// Perpustakaan besar (PDF, Excel, Word, OCR) dimuat dari CDN hanya apabila digunakan.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

const ver = (p) => JSON.parse(readFileSync(`node_modules/${p}/package.json`, 'utf8')).version;
const JSD = 'https://cdn.jsdelivr.net/npm';
const ESM = {
  xlsx: `https://cdn.sheetjs.com/xlsx-${ver('xlsx')}/package/xlsx.mjs`,
  'pdfjs-dist/legacy/build/pdf.mjs': `${JSD}/pdfjs-dist@${ver('pdfjs-dist')}/legacy/build/pdf.mjs`,
  jspdf: `${JSD}/jspdf@${ver('jspdf')}/+esm`,
  'jspdf-autotable': `${JSD}/jspdf-autotable@${ver('jspdf-autotable')}/+esm`,
  docx: `${JSD}/docx@${ver('docx')}/+esm`
};
const PDF_WORKER = `${JSD}/pdfjs-dist@${ver('pdfjs-dist')}/legacy/build/pdf.worker.min.mjs`;
const UMD = {
  'mammoth/mammoth.browser.js': { url: `${JSD}/mammoth@${ver('mammoth')}/mammoth.browser.min.js`, global: 'mammoth', fns: ['convertToHtml', 'extractRawText'] },
  'tesseract.js': { url: `${JSD}/tesseract.js@${ver('tesseract.js')}/dist/tesseract.min.js`, global: 'Tesseract', fns: ['createWorker'] }
};
const LOGO = `data:image/svg+xml;base64,${readFileSync('public/icons/logo.svg').toString('base64')}`;

function singleFile() {
  return {
    name: 'spa-satu-fail',
    enforce: 'pre',
    resolveId(id) {
      if (ESM[id]) return { id: ESM[id], external: true };
      if (UMD[id]) return `\0umd:${id}`;
      if (id.startsWith('pdfjs-dist/legacy/build/pdf.worker.min.mjs')) return '\0pdf-worker';
      if (id === 'virtual:pwa-register') return '\0pwa';
      if (id.startsWith('@fontsource/')) return '\0kosong';
      return null;
    },
    load(id) {
      if (id === '\0kosong') return 'export default {};';
      if (id === '\0pwa') return 'export const registerSW = () => () => {};';
      if (id === '\0pdf-worker') return `export default URL.createObjectURL(new Blob(['import ${JSON.stringify(PDF_WORKER)};'], { type: 'text/javascript' }));`;
      if (id.startsWith('\0umd:')) {
        const m = UMD[id.slice(5)];
        return `let p = null;
const load = () => p || (p = new Promise((resolve, reject) => {
  if (window[${JSON.stringify(m.global)}]) return resolve(window[${JSON.stringify(m.global)}]);
  const s = document.createElement('script');
  s.src = ${JSON.stringify(m.url)};
  s.onload = () => resolve(window[${JSON.stringify(m.global)}]);
  s.onerror = () => { p = null; reject(new Error('Gagal memuat pustaka (perlukan internet).')); };
  document.head.appendChild(s);
}));
${m.fns.map((f) => `export const ${f} = (...a) => load().then((m) => m.${f}(...a));`).join('\n')}
export default { ${m.fns.join(', ')} };`;
      }
      return null;
    },
    transform(code, id) {
      if (/\/src\/.*\.jsx$/.test(id) && code.includes('"./icons/logo.svg"')) return code.replaceAll('"./icons/logo.svg"', `{${JSON.stringify(LOGO)}}`);
      return null;
    },
    transformIndexHtml(html) {
      return html
        .replace('href="./icons/logo.svg"', `href="${LOGO}"`)
        .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '')
        .replace('</title>', '</title>\n    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Instrument+Serif:ital@0;1&display=swap" />');
    }
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [singleFile(), react()],
  build: {
    outDir: 'satu-fail-build',
    emptyOutDir: true,
    target: ['es2020', 'chrome87', 'safari14', 'firefox78', 'edge88'],
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 5000,
    rollupOptions: { output: { codeSplitting: false } }
  }
});
