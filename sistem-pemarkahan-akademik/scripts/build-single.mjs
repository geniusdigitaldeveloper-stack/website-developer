// Hasilkan SATU fail lengkap: satu-fail/index.html (JS & CSS dalam fail yang sama).
// Salin fail itu ke mana-mana repo GitHub dan hidupkan GitHub Pages — terus boleh dibuka.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = resolve(root, 'satu-fail-build');
execSync('npx vite build --config vite.single.config.js', { cwd: root, stdio: 'inherit' });

let html = readFileSync(resolve(tmp, 'index.html'), 'utf8');
html = html.replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/, (_, f) => {
  const js = readFileSync(resolve(tmp, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/, (_, f) => `<style>${readFileSync(resolve(tmp, f), 'utf8')}</style>`);
if (/src="\.\/assets|href="\.\/assets/.test(html)) throw new Error('Masih ada rujukan ke folder assets.');
mkdirSync(resolve(root, 'satu-fail'), { recursive: true });
writeFileSync(resolve(root, 'satu-fail/index.html'), html);
rmSync(tmp, { recursive: true, force: true });
console.log(`satu-fail/index.html: ${(html.length / 1024).toFixed(0)} KB`);
