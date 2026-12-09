import { describe, it, expect } from 'vitest';
import { DEFAULT_GRADING, gradeFor, schemeForStage, summarizeResult, toPercent, tpPercent, validateScheme, normalizeGrading } from './kpm.js';

const uasa = DEFAULT_GRADING.schemes.uasa;
const spm = DEFAULT_GRADING.schemes.spm;

describe('skala UASA (perkara 11.3)', () => {
  const cases = [[100, 'A'], [82, 'A'], [81, 'B'], [66, 'B'], [65, 'C'], [50, 'C'], [49, 'D'], [35, 'D'], [34, 'E'], [20, 'E'], [19, 'F'], [0, 'F']];
  it.each(cases)('%s%% → %s', (p, g) => expect(gradeFor(p, uasa).grade).toBe(g));
  it('markah dibundarkan ke integer terdekat', () => {
    expect(gradeFor(81.5, uasa).grade).toBe('A');
    expect(gradeFor(81.4, uasa).grade).toBe('B');
  });
  it('meliputi 0–100 tanpa lubang', () => expect(validateScheme(uasa.bands)).toEqual([]));
});

describe('skala SPM', () => {
  const cases = [[90, 'A+'], [89, 'A'], [80, 'A'], [79, 'A-'], [70, 'A-'], [69, 'B+'], [65, 'B+'], [64, 'B'], [60, 'B'], [59, 'C+'], [55, 'C+'], [54, 'C'], [50, 'C'], [49, 'D'], [45, 'D'], [44, 'E'], [40, 'E'], [39, 'G'], [0, 'G']];
  it.each(cases)('%s%% → %s', (p, g) => expect(gradeFor(p, spm).grade).toBe(g));
  it('meliputi 0–100 tanpa lubang', () => expect(validateScheme(spm.bands)).toEqual([]));
});

describe('pemilihan skim ikut peringkat', () => {
  it('Tahun 1–6 & Tingkatan 1–3 guna UASA; Tingkatan 4–5 guna SPM', () => {
    for (const s of ['Y1', 'Y4', 'Y6', 'F1', 'F3']) expect(schemeForStage(s).id).toBe('uasa');
    for (const s of ['F4', 'F5']) expect(schemeForStage(s).id).toBe('spm');
  });
});

describe('peratus', () => {
  it('markah penuh selain 100', () => expect(toPercent(41, 50)).toBe(82));
  it('TP/6', () => {
    expect(tpPercent(3)).toBe(50);
    expect(tpPercent(6)).toBe(100);
  });
});

describe('summarizeResult — peperiksaan & TP berasingan', () => {
  const r = {
    stage: 'Y5',
    subjects: {
      bm: { name: 'Bahasa Melayu', mark: 85, tp: 5 },
      bi: { name: 'Bahasa Inggeris', mark: 60, tp: 3 },
      mt: { name: 'Matematik', mark: 33, tp: 2 },
      sn: { name: 'Sains', mark: null, tp: 4 }
    }
  };
  const s = summarizeResult(r);
  it('purata peperiksaan hanya daripada markah', () => {
    expect(s.exam.count).toBe(3);
    expect(s.exam.avgPct).toBe(59.3);
    expect(s.exam.avgGrade).toBe('C');
  });
  it('TP dikira sendiri (tidak bercampur markah)', () => {
    expect(s.tp.count).toBe(4);
    expect(s.tp.avg).toBe(3.5);
    expect(s.tp.pct).toBe(58.3);
    expect(s.tp.belowMin).toBe(1);
  });
  it('gred setiap subjek', () => {
    const g = Object.fromEntries(s.subjects.map((x) => [x.key, x.grade]));
    expect(g).toMatchObject({ bm: 'A', bi: 'C', mt: 'E', sn: null });
  });
  it('GP UASA A=1 … F=6', () => expect(s.exam.gp).toBe(3));
});

describe('normalizeGrading', () => {
  it('abaikan skim rosak dan kekalkan lalai', () => {
    const g = normalizeGrading({ schemes: { uasa: { bands: [{ grade: 'A' }] } } });
    expect(g.schemes.uasa.bands.length).toBe(6);
  });
  it('terima kemas kini skim sah daripada admin (masa nyata)', () => {
    const g = normalizeGrading({ version: '2027.1', schemes: { uasa: { ...uasa, bands: uasa.bands.map((b) => (b.grade === 'A' ? { ...b, min: 80 } : b.grade === 'B' ? { ...b, max: 79 } : b)) } } });
    expect(g.version).toBe('2027.1');
    expect(gradeFor(80, g.schemes.uasa).grade).toBe('A');
  });
});
