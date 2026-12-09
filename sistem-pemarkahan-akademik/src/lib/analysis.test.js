import { describe, it, expect } from 'vitest';
import { buildTimeline, compareTimeline, buildSuggestions, classOverview } from './analysis.js';

const student = {
  name: 'Aisyah binti Ahmad',
  results: {
    r1: { year: 2025, exam: 'UASA', stage: 'Y4', subjects: { bm: { name: 'Bahasa Melayu', mark: 70, tp: 4 }, mt: { name: 'Matematik', mark: 75, tp: 4 }, sn: { name: 'Sains', mark: 50, tp: 3 } } },
    r2: { year: 2026, exam: 'UASA', stage: 'Y5', subjects: { bm: { name: 'Bahasa Melayu', mark: 84, tp: 5 }, mt: { name: 'Matematik', mark: 62, tp: 3 }, sn: { name: 'Sains', mark: 58, tp: 2 } } }
  }
};

describe('garis masa tahun ke tahun', () => {
  const tl = buildTimeline(student);
  it('mod tahun apabila ada ≥ 2 tahun', () => {
    expect(tl.mode).toBe('year');
    expect(tl.periods.map((p) => p.label)).toEqual(['2025', '2026']);
  });
  const cmp = compareTimeline(tl);
  it('perbezaan setiap subjek', () => {
    const d = Object.fromEntries(cmp.subjects.map((s) => [s.key, [s.delta, s.trend]]));
    expect(d.bm).toEqual([14, 'naik']);
    expect(d.mt).toEqual([-13, 'turun']);
    expect(d.sn).toEqual([8, 'naik']);
  });
  it('keputusan akhir keseluruhan', () => {
    expect(cmp.overallDelta).toBe(3);
    expect(cmp.verdict).toBe('naik');
  });
});

describe('cadangan', () => {
  const sug = buildSuggestions(student);
  it('subjek menurun menjadi fokus utama', () => {
    expect(sug.focus[0].key).toBe('mt');
    expect(sug.focus.map((f) => f.key)).toContain('sn'); // TP2 < minimum
  });
  it('sasaran tahun hadapan', () => {
    const t = sug.targets.find((x) => x.key === 'mt');
    expect(t.year).toBe(2027);
    expect(t.target).toBeGreaterThanOrEqual(66); // naik ke gred B
  });
  it('kekuatan', () => expect(sug.strengths[0].key).toBe('bm'));
});

describe('data satu tahun sahaja → banding antara peperiksaan', () => {
  const s = { results: { a: { year: 2026, exam: 'Peperiksaan Pertengahan Tahun (PPT)', stage: 'F4', subjects: { bm: { name: 'BM', mark: 60 } } }, b: { year: 2026, exam: 'Peperiksaan Akhir Tahun (PAT)', stage: 'F4', subjects: { bm: { name: 'BM', mark: 52 } } } } };
  it('mod peperiksaan & menurun', () => {
    const tl = buildTimeline(s);
    expect(tl.mode).toBe('exam');
    expect(tl.periods.map((p) => p.label)).toEqual(['PPT 2026', 'PAT 2026']);
    expect(compareTimeline(tl).verdict).toBe('turun');
  });
  it('tiada data → tiada keputusan', () => {
    expect(compareTimeline(buildTimeline({ results: {} })).verdict).toBe('tiada');
  });
});

describe('ringkasan kelas', () => {
  it('purata & taburan', () => {
    const o = classOverview([student, { results: { x: { year: 2026, exam: 'UASA', stage: 'Y5', subjects: { bm: { name: 'Bahasa Melayu', mark: 40, tp: 3 } } } } }], undefined, { year: 2026 });
    expect(o.count).toBe(2);
    expect(o.subjects.find((s) => s.key === 'bm').avg).toBe(62);
    expect(o.gradeDist.A).toBe(1);
  });
});
