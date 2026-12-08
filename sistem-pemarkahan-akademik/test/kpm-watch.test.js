import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { htmlToText, detectSchemes, lineCandidates } from '../scripts/kpm-watch-lib.mjs';
import { runWatch } from '../scripts/kpm-watch.mjs';
import { DEFAULT_GRADING, normalizeGrading } from '../src/lib/kpm.js';
import { diffBands, mergeDetectedBands, compareReport } from '../src/lib/kpmCompare.js';

const UASA_ROWS = [
  ['82 - 100', 'A', 'Cemerlang'],
  ['66 - 81', 'B', 'Kepujian'],
  ['50 - 65', 'C', 'Baik'],
  ['35 - 49', 'D', 'Memuaskan'],
  ['20 - 34', 'E', 'Mencapai Tahap Minimum'],
  ['0 - 19', 'F', 'Belum Mencapai Tahap Minimum']
];
const table = (rows) => `<html><head><title>Gred A hingga F</title><style>.x{}</style></head><body><p>Jadual 2026-2027</p><table><tr><th>Peratus</th><th>Gred</th></tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table><script>var a="82-100 A";</script></body></html>`;

describe('pengesan jadual gred KPM', () => {
  it('membaca jadual HTML UASA (julat dahulu)', () => {
    const { found } = detectSchemes(htmlToText(table(UASA_ROWS)));
    expect(found.uasa).toEqual(DEFAULT_GRADING.schemes.uasa.bands.map(({ grade, min, max }) => ({ grade, min, max })));
  });

  it('membaca format gred dahulu & tertib menaik', () => {
    const text = ['Gred F: 0–19%', 'Gred E: 20–34%', 'Gred D: 35–49%', 'Gred C: 50–65%', 'Gred B: 66–81%', 'Gred A: 82–100%'].join('\n');
    const { found } = detectSchemes(text);
    expect(found.uasa?.[0]).toEqual({ grade: 'A', min: 82, max: 100 });
    expect(found.uasa).toHaveLength(6);
  });

  it('mengesan jadual gaya SPM', () => {
    const rows = DEFAULT_GRADING.schemes.spm.bands.map((b) => `${b.grade} | ${b.min} hingga ${b.max} | ${b.label}`);
    const { found } = detectSchemes(rows.join('\n'));
    expect(found.spm).toHaveLength(10);
    expect(found.spm[0]).toEqual({ grade: 'A+', min: 90, max: 100 });
  });

  it('tidak tertipu oleh tahun & tarikh', () => {
    expect(lineCandidates('Peperiksaan 6-8 Oktober 2026-2027')).toEqual([]);
    const { found } = detectSchemes('Gred A hingga F\nTahun 2025-2026\nA 82-100');
    expect(found).toEqual({});
  });
});

describe('perbandingan skim', () => {
  it('diffBands & mergeDetectedBands', () => {
    const det = [{ grade: 'A', min: 80, max: 100 }, ...DEFAULT_GRADING.schemes.uasa.bands.slice(1)];
    det[1] = { grade: 'B', min: 66, max: 79 };
    const d = diffBands(DEFAULT_GRADING.schemes.uasa.bands, det);
    expect(d).toEqual([
      { grade: 'A', from: '82–100', to: '80–100' },
      { grade: 'B', from: '66–81', to: '66–79' }
    ]);
    const merged = mergeDetectedBands(DEFAULT_GRADING.schemes.uasa, det);
    expect(merged[0]).toEqual({ grade: 'A', min: 80, max: 100, label: 'Cemerlang', point: 1 });
  });

  it('compareReport membandingkan dengan skim AKTIF', () => {
    const grading = normalizeGrading(DEFAULT_GRADING);
    const report = { detected: { uasa: DEFAULT_GRADING.schemes.uasa.bands } };
    expect(compareReport(report, grading).changes).toEqual([]);
    const changed = { detected: { uasa: [{ grade: 'A', min: 85, max: 100 }, ...DEFAULT_GRADING.schemes.uasa.bands.slice(1)] } };
    expect(compareReport(changed, grading).changes.map((c) => c.grade)).toContain('A');
  });
});

describe('runWatch (fixture tempatan)', () => {
  const sources = [
    { id: 'rasmi', name: 'Rasmi', url: 'https://contoh.invalid/a', type: 'html', official: true, expects: ['uasa'] },
    { id: 'kedua', name: 'Kedua', url: 'https://contoh.invalid/b', type: 'html', official: false, expects: ['uasa'] }
  ];
  const mk = (rowsA, rowsB) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpmw-'));
    if (rowsA) fs.writeFileSync(path.join(dir, 'rasmi.html'), table(rowsA));
    if (rowsB) fs.writeFileSync(path.join(dir, 'kedua.html'), table(rowsB));
    return dir;
  };

  it('status ok apabila sepadan', async () => {
    const r = await runWatch({ fixtures: mk(UASA_ROWS, UASA_ROWS), sources });
    expect(r.status).toBe('ok');
    expect(r.changes).toEqual([]);
    expect(r.sources.every((s) => s.ok)).toBe(true);
  });

  it('status changed apabila julat rasmi berubah (rasmi diutamakan)', async () => {
    const changed = UASA_ROWS.map((r) => [...r]);
    changed[0][0] = '80 - 100';
    changed[1][0] = '66 - 79';
    const r = await runWatch({ fixtures: mk(changed, UASA_ROWS), sources });
    expect(r.status).toBe('changed');
    expect(r.changes.map((c) => c.grade)).toEqual(['A', 'B']);
    expect(r.notes.join(' ')).toMatch(/tidak sepakat/);
  });

  it('status error apabila semua sumber gagal; hash stabil', async () => {
    const r = await runWatch({ fixtures: mk(null, null), sources });
    expect(r.status).toBe('error');
    const a = await runWatch({ fixtures: mk(UASA_ROWS, UASA_ROWS), sources });
    const b = await runWatch({ fixtures: mk(UASA_ROWS, null), sources, previous: a });
    expect(b.hash).toBe(a.hash);
  });
});
