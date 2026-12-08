#!/usr/bin/env node
// =====================================================================
// Gabung fragmen rules Firestore spa_ (firebase/firestore.spa.rules)
// ke dalam rules projek Genius Digital yang SEDIA ADA — tambah sahaja.
//
// Projek Firebase ini dikongsi oleh banyak aplikasi dan mempunyai SATU
// fail rules sahaja. JANGAN sekali-kali deploy fragmen ini bersendirian.
//
//   # 1) Muat turun rules semasa (Firebase Console / CLI) ke live.rules
//   node scripts/compose-rules.mjs --live live.rules --out combined.rules
//   # 2) Semak combined.rules, kemudian deploy combined.rules
//
//   node scripts/compose-rules.mjs --test --out firebase/firestore.test.rules
//   (rules ujian emulator: fungsi bantu tiruan + fragmen spa_)
//
// Jika rules semasa sudah mengandungi bahagian spa_, HANYA bahagian itu
// diganti; semua rules aplikasi lain kekal tanpa sebarang perubahan.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const START = '// ===== SISTEM PEMARKAHAN AKADEMIK';
export const END = '// ===== TAMAT SISTEM PEMARKAHAN AKADEMIK =====';

export function readFragment() {
  return fs.readFileSync(path.join(ROOT, 'firebase', 'firestore.spa.rules'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
}

/** Buang bahagian spa_ (untuk semakan bahawa rules lain tidak berubah). */
export function stripSection(rules) {
  const s = rules.replace(/\r\n/g, '\n');
  const i = s.indexOf(START);
  if (i === -1) return s;
  const lineStart = s.lastIndexOf('\n', i) + 1;
  const j = s.indexOf(END, i);
  if (j === -1) throw new Error('Penanda tamat bahagian spa_ tiada dalam rules.');
  const lineEnd = s.indexOf('\n', j);
  return s.slice(0, lineStart) + s.slice(lineEnd === -1 ? s.length : lineEnd + 1);
}

const squash = (s) => s.replace(/\s+/g, ' ').trim();

export function composeLive(live, frag = readFragment()) {
  const s = live.replace(/\r\n/g, '\n');
  if (!/service\s+cloud\.firestore/.test(s)) throw new Error('Bukan fail rules Firestore.');
  let out;
  if (s.includes(START)) {
    const i = s.indexOf(START);
    const lineStart = s.lastIndexOf('\n', i) + 1;
    const j = s.indexOf(END, i);
    if (j === -1) throw new Error('Penanda tamat bahagian spa_ tiada dalam rules.');
    const lineEnd = s.indexOf('\n', j);
    out = s.slice(0, lineStart) + frag + '\n' + s.slice(lineEnd === -1 ? s.length : lineEnd + 1);
  } else {
    // Sisip sebelum '}' penutup "match /databases/{database}/documents" (dua '}' terakhir fail)
    const m = s.match(/\}\s*\}\s*$/);
    if (!m) throw new Error('Struktur rules tidak dikenali (penutup tidak dijumpai).');
    out = s.slice(0, m.index).replace(/\s*$/, '\n\n') + frag + '\n  ' + s.slice(m.index);
  }
  // Semakan keselamatan: selain bahagian spa_, rules mesti sama seperti asal.
  if (squash(stripSection(out)) !== squash(stripSection(s))) throw new Error('Semakan gagal: rules aplikasi lain akan berubah.');
  if (!out.includes(frag)) throw new Error('Semakan gagal: fragmen spa_ tiada dalam hasil.');
  return out;
}

export function composeTest(frag = readFragment()) {
  return `rules_version = '2';
// RULES UJIAN EMULATOR SAHAJA — fungsi bantu tiruan + fragmen spa_. JANGAN deploy.
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() { return request.auth != null; }
    function isAdmin() { return isSignedIn() && request.auth.token.admin == true; }
    function gdIsAdmin() {
      return isSignedIn() && request.auth.token.email is string
        && request.auth.token.email.lower() in ['owner@example.test'];
    }
    match /{document=**} { allow read, write: if false; }

${frag}
  }
}
`;
}

function main() {
  const argv = process.argv.slice(2);
  const get = (k) => {
    const i = argv.indexOf(k);
    return i === -1 ? null : argv[i + 1];
  };
  const out = get('--out');
  if (!out) throw new Error('Guna --out <fail>');
  let text;
  if (argv.includes('--test')) text = composeTest();
  else {
    const live = get('--live');
    if (!live) throw new Error('Guna --live <rules semasa> atau --test');
    text = composeLive(fs.readFileSync(live, 'utf8'));
  }
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, text);
  console.log(`[compose-rules] ditulis: ${out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error(`[compose-rules] ${e.message}`);
    process.exitCode = 1;
  }
}
