// Bina aplikasi ke folder ../docs (GitHub Pages: cabang ini, folder /docs).
// docs/tetapan.json (tetapan admin yang dimuat naik ke GitHub) dikekalkan semasa bina semula.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const docs = resolve(root, '../docs');
const kept = existsSync(resolve(docs, 'tetapan.json')) ? readFileSync(resolve(docs, 'tetapan.json'), 'utf8') : null;

execSync('npx vite build --outDir ../docs --emptyOutDir', { cwd: root, stdio: 'inherit' });

if (kept) writeFileSync(resolve(docs, 'tetapan.json'), kept);
writeFileSync(resolve(docs, '.nojekyll'), '');
console.log(kept ? 'docs/tetapan.json dikekalkan.' : 'docs/tetapan.json lalai digunakan.');
