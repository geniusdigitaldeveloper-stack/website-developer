import { describe, it, expect } from 'vitest';
import { detectTable, mergeDrafts } from './detect.js';
import { rowsFromText, smartSplitLine } from './rowsFromText.js';

const val = (draft, rowIdx, subjKey) => {
  const s = draft.subjects.find((x) => x.key === subjKey);
  return draft.rows[rowIdx].values[s.id];
};

describe('jadual ringkas (Excel)', () => {
  const rows = [
    ['SENARAI MARKAH UASA 2026', '', '', '', '', ''],
    ['Kelas: 5 Bestari'],
    ['Bil', 'Nama Murid', 'No. KP', 'BM', 'BI', 'Matematik', 'Sains', 'Jumlah'],
    [1, 'AHMAD BIN ALI', '150101-10-1234', 85, 72, 64, 'TH', 221],
    [2, 'SITI NUR AISYAH BINTI OMAR', '150202-14-5678', 90, 88, 79, 81, 338],
    ['', '', '', '', '', '', '', ''],
    ['', 'Purata', '', 87.5, 80, 71.5, 81, '']
  ];
  const d = detectTable(rows);
  it('kesan subjek & murid', () => {
    expect(d.subjects.map((s) => s.key)).toEqual(['bm', 'bi', 'mt', 'sn']);
    expect(d.rows.map((r) => r.name)).toEqual(['AHMAD BIN ALI', 'SITI NUR AISYAH BINTI OMAR']);
    expect(d.rows[0].ic).toBe('150101-10-1234');
  });
  it('markah & tidak hadir', () => {
    expect(val(d, 0, 'bm').mark).toBe(85);
    expect(val(d, 0, 'sn').mark).toBe(null);
    expect(val(d, 1, 'mt').mark).toBe(79);
  });
});

describe('pengepala berlapis Markah / TP / Gred', () => {
  const rows = [
    ['Bil', 'Nama', 'Bahasa Melayu', '', '', 'Matematik', '', ''],
    ['', '', 'Markah', 'Gred', 'TP', 'Markah', 'Gred', 'TP'],
    [1, 'Ali bin Abu', 78, 'B', 4, 45, 'D', 'TP3'],
    [2, 'Mei Ling a/p Tan', 92, 'A', 6, 88, 'A', 'TP5']
  ];
  const d = detectTable(rows);
  it('markah, gred dan TP diasingkan', () => {
    expect(d.subjects.map((s) => [s.key, s.hasMark, s.hasGrade, s.hasTp])).toEqual([
      ['bm', true, true, true],
      ['mt', true, true, true]
    ]);
    expect(val(d, 0, 'bm')).toEqual({ mark: 78, tp: 4, grade: 'B' });
    expect(val(d, 0, 'mt')).toEqual({ mark: 45, tp: 3, grade: 'D' });
    expect(val(d, 1, 'bm').tp).toBe(6);
  });
});

describe('pengepala bercampur', () => {
  const rows = [
    ['NAMA', 'BM (M)', 'BM (TP)', 'Matematik Markah', 'TP Matematik', 'Sejarah', 'Pendidikan Kesenian'],
    ['Amir Hakim', 66, 3, 81, 5, 70, 75],
    ['Nurul Iman', 55, 2, 49, 2, 64, 80],
    ['Daniel Lee', 91, 6, 99, 6, 88, 90]
  ];
  const d = detectTable(rows);
  it('subjek dikenal & tidak dikenal', () => {
    const keys = d.subjects.map((s) => s.key);
    expect(keys).toEqual(['bm', 'mt', 'sej', 'x_pendidikan_kesenian']);
    expect(d.subjects.find((s) => s.key === 'x_pendidikan_kesenian').matched).toBe(false);
    expect(val(d, 1, 'bm')).toEqual({ mark: 55, tp: 2, grade: null });
    expect(val(d, 2, 'mt')).toEqual({ mark: 99, tp: 6, grade: null });
  });
});

describe('helaian satu subjek', () => {
  const rows = [
    ['Nama', 'Markah', 'Gred', 'TP'],
    ['Aiman Hakimi', 77, 'B', 4],
    ['Batrisyia Sofea', 35, 'D', 2]
  ];
  it('guna nama subjek lalai (nama helaian)', () => {
    const d = detectTable(rows, { defaultSubjectName: 'Matematik' });
    expect(d.subjects).toHaveLength(1);
    expect(d.subjects[0].key).toBe('mt');
    expect(val(d, 1, 'mt')).toEqual({ mark: 35, tp: 2, grade: 'D' });
  });
});

describe('markah penuh 50 & kertas 1/2', () => {
  it('markah penuh daripada pengepala', () => {
    const d = detectTable([
      ['Nama', 'BM (50)', 'BI (50)'],
      ['Ahmad Faris', 41, 30],
      ['Lim Wei', 45, 48]
    ]);
    expect(d.subjects[0].full).toBe(50);
    expect(val(d, 0, 'bm').mark).toBe(41);
  });
  it('K1 + K2 dijumlahkan', () => {
    const d = detectTable([
      ['Nama', 'BM K1 (40)', 'BM K2 (60)'],
      ['Ahmad Faris', 30, 45]
    ]);
    expect(d.subjects[0].full).toBe(100);
    expect(val(d, 0, 'bm').mark).toBe(75);
  });
});

describe('teks OCR / PDF (penjajaran ikut urutan)', () => {
  const text = `SK TAMAN MELATI
SENARAI MARKAH PAT 2026
BIL NAMA BM BI MT SN
1. Ahmad bin Ali 85 72 64 70
2 Siti Nur Aisyah 90 TH 55 81
3. Kumar a/l Raju 45 50 TP 3 60
Purata 73 61 60 75`;
  const rows = rowsFromText(text);
  it('pemecah baris pintar', () => {
    expect(smartSplitLine('1. Ahmad bin Ali 85 72 64 70')).toEqual(['1', 'Ahmad bin Ali', '85', '72', '64', '70']);
    expect(smartSplitLine('Ali,Bahasa,85')).toEqual(['Ali', 'Bahasa', '85']);
  });
  const d = detectTable(rows, { align: 'sequence' });
  it('kesan murid daripada teks', () => {
    expect(d.subjects.map((s) => s.key)).toEqual(['bm', 'bi', 'mt', 'sn']);
    expect(d.rows.map((r) => r.name)).toEqual(['Ahmad bin Ali', 'Siti Nur Aisyah', 'Kumar a/l Raju']);
    expect(val(d, 0, 'sn').mark).toBe(70);
    expect(val(d, 1, 'bi').mark).toBe(null);
  });
});

describe('tanpa pengepala', () => {
  const rows = rowsFromText(`Ahmad bin Ali 85 TP4
Siti Aminah 62 TP3
Wong Mei Ling 91 TP6`);
  it('satu subjek + TP', () => {
    const d = detectTable(rows, { defaultSubjectName: 'Sains' });
    expect(d.meta.method).toBe('headerless');
    expect(d.subjects[0].key).toBe('sn');
    expect(d.rows[1].values[d.subjects[0].id]).toEqual({ mark: 62, tp: 3, grade: null });
  });
});

describe('gabung draf (helaian/gambar berbeza)', () => {
  it('padan murid ikut nama', () => {
    const a = detectTable([['Nama', 'Markah', 'TP'], ['Ali Imran', 70, 4], ['Bella Tan', 60, 3]], { defaultSubjectName: 'BM' });
    const b = detectTable([['Nama', 'Markah', 'TP'], ['ALI IMRAN', 55, 3], ['Chong Wei', 80, 5]], { defaultSubjectName: 'Matematik' });
    const m = mergeDrafts([a, b]);
    expect(m.subjects.map((s) => s.key)).toEqual(['bm', 'mt']);
    expect(m.rows).toHaveLength(3);
    const ali = m.rows[0];
    expect(Object.values(ali.values).map((v) => v.mark).sort()).toEqual([55, 70]);
  });
});

describe('teks sebaris "Nama  BM 67  MT 72"', () => {
  const text = 'Senarai markah PAT\n1. Hakim bin Yusof  BM 67  MT 72\n2. Aina binti Musa  BM 81  MT 59\n3. Badrul bin Ali\nDisediakan oleh: Cikgu Nur';
  const d = detectTable(rowsFromText(text));
  it('semua murid dikesan tanpa nombor indeks', () => {
    expect(d.rows.map((r) => r.name)).toEqual(['Hakim bin Yusof', 'Aina binti Musa', 'Badrul bin Ali']);
  });
  it('markah dipadankan dengan subjek', () => {
    expect(d.subjects.map((s) => s.key)).toEqual(['bm', 'mt']);
    expect(val(d, 0, 'bm').mark).toBe(67);
    expect(val(d, 1, 'mt').mark).toBe(59);
  });
  it('gred & TP sebaris diasingkan', () => {
    const d2 = detectTable(rowsFromText('Ahmad bin Ali BM:80 A TP5 Sains 70 B TP4\nSiti binti Abu BM 90 A TP6 Sains 66 B TP4'));
    expect(val(d2, 0, 'bm').mark).toBe(80);
    expect(val(d2, 0, 'bm').tp).toBe(5);
    expect(val(d2, 1, 'sn').tp).toBe(4);
  });
  it('nama "bin Mat" bukan subjek Matematik; jadual biasa tidak terjejas', () => {
    const d3 = detectTable(rowsFromText('Bil Nama BM MT\n1 Ahmad bin Mat 80 70\n2 Siti binti Abu 90 60'));
    expect(d3.rows.map((r) => r.name)).toEqual(['Ahmad bin Mat', 'Siti binti Abu']);
    expect(val(d3, 0, 'mt').mark).toBe(70);
  });
  it('indeks "2. " dibuang daripada nama dalam jadual berpemisah', () => {
    const d4 = detectTable([['Nama', 'BM'], ['1. Ali bin Abu', 70], ['2) Siti binti Omar', 80]]);
    expect(d4.rows.map((r) => r.name)).toEqual(['Ali bin Abu', 'Siti binti Omar']);
  });
});
