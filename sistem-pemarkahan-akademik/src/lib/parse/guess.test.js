import { describe, it, expect } from 'vitest';
import { guessClassName, guessStage, guessYear, guessExam } from './guess.js';
import { detectTable } from './detect.js';

describe('tekaan tetapan import', () => {
  it('nama kelas daripada tajuk', () => {
    expect(guessClassName('SK TAMAN MELATI\nKelas: 4 Bestari')).toBe('4 Bestari');
    expect(guessClassName('KELAS : 5 AMANAH   GURU KELAS: PUAN ROS')).toBe('5 AMANAH');
    expect(guessClassName('Senarai markah Tingkatan 2 Cempaka 2026')).toBe('2 Cempaka');
    expect(guessClassName('Keputusan UASA 2026')).toBe('');
    expect(guessClassName('Tahun 2026 sesi pertama')).toBe('');
  });
  it('tahap daripada nama kelas & jenis sekolah', () => {
    expect(guessStage('SK Taman Melati', '4 Bestari')).toBe('Y4');
    expect(guessStage('SMK Seri Indah', '4 Bestari')).toBe('F4');
    expect(guessStage('SMK Seri Indah', '6 Atas')).toBe('Y6');
    expect(guessStage('Markah Tingkatan 3 Bestari')).toBe('F3');
    expect(guessStage('Keputusan Tahun 2026')).toBe(null);
  });
  it('tahun & peperiksaan', () => {
    expect(guessYear('uasa-2025.xlsx')).toBe(2025);
    expect(guessExam('KEPUTUSAN UASA 2025')).toBe('UASA');
  });
  it('detectTable menyimpan teks pendahuluan', () => {
    const d = detectTable([
      ['SK TAMAN MELATI — KEPUTUSAN UASA 2025'],
      ['Kelas: 4 Bestari'],
      ['Bil', 'Nama Murid', 'BM', 'Matematik'],
      [1, 'AHMAD BIN ALI', 80, 70]
    ]);
    expect(d.meta.preamble).toContain('Kelas: 4 Bestari');
    expect(guessClassName(d.meta.preamble)).toBe('4 Bestari');
  });
});
