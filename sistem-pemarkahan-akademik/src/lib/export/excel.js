// Eksport Excel (.xlsx) — Peperiksaan & TP pada helaian BERASINGAN
import { classTables, comparisonTable, examTable, tpTable, verdictText, headerInfo, downloadBlob, safeFileName, trendLabel } from './common.js';
import { fmt } from '../text.js';

function sheetFrom(aoa, widths) {
  return import('xlsx').then((XLSX) => {
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    if (widths) ws['!cols'] = widths.map((w) => ({ wch: w }));
    return ws;
  });
}

function titleRows(h, label, cls) {
  return [[h.appName], [h.school || '—', cls ? `Kelas: ${cls.name}` : ''], [label, h.filterText], [`Dijana: ${h.generatedAt}`], []];
}

export async function exportExcel({ items, grading, teacher, app, cls, filter, kind = 'class' }) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const h = headerInfo({ teacher, app, cls, filter });
  const t = classTables(items);

  // 1) Peperiksaan
  const examAoa = [...titleRows(h, 'BAHAGIAN 1: PEPERIKSAAN (markah & gred)', cls), t.exam.head, ...t.exam.rows];
  XLSX.utils.book_append_sheet(wb, await sheetFrom(examAoa, [5, 34, ...t.subjects.flatMap(() => [8, 6]), 10, 7, 16]), 'Peperiksaan');

  // 2) Tahap Penguasaan (berasingan)
  const tpAoa = [...titleRows(h, 'BAHAGIAN 2: TAHAP PENGUASAAN (TP) — berasingan daripada markah', cls), t.tp.head, ...t.tp.rows];
  XLSX.utils.book_append_sheet(wb, await sheetFrom(tpAoa, [5, 34, ...t.subjects.map(() => 8), 10, 8, 16]), 'Tahap Penguasaan');

  // 3) Perbandingan tahun ke tahun (setiap murid)
  const cmpAoa = [...titleRows(h, 'PERBANDINGAN TAHUN KE TAHUN (subjek × tahun)', cls)];
  for (const it of items) {
    const c = comparisonTable(it);
    const v = verdictText(it);
    cmpAoa.push([`${it.student.name}`, `Keputusan akhir: ${v.title}`]);
    cmpAoa.push(c.head);
    cmpAoa.push(...c.rows);
    cmpAoa.push([]);
  }
  XLSX.utils.book_append_sheet(wb, await sheetFrom(cmpAoa, [30, 20, 20, 20, 20, 20, 12, 12]), 'Perbandingan Tahunan');

  // 4) Cadangan
  const sugAoa = [...titleRows(h, 'KEPUTUSAN AKHIR & CADANGAN PENAMBAHBAIKAN', cls), ['Nama Murid', 'Keputusan Akhir', 'Ringkasan', 'Subjek Fokus', 'Sebab', 'Cadangan Tindakan', `Sasaran ${items[0]?.sug.nextYear || ''}`]];
  for (const it of items) {
    const v = verdictText(it);
    const focus = it.sug.focus.length ? it.sug.focus : [null];
    focus.forEach((f, i) => {
      const target = f ? it.sug.targets.find((x) => x.key === f.key) : null;
      sugAoa.push([
        i === 0 ? it.student.name : '',
        i === 0 ? v.title : '',
        i === 0 ? v.summary : '',
        f ? f.name : 'Tiada subjek kritikal',
        f ? f.reasons.join(' ') : '',
        f ? f.tips.join(' • ') : it.sug.plan.slice(0, 2).join(' • '),
        target ? `${fmt(target.current)}% (${target.currentGrade}) → ${target.target}% (${target.targetGrade})` : ''
      ]);
    });
  }
  XLSX.utils.book_append_sheet(wb, await sheetFrom(sugAoa, [30, 14, 50, 22, 40, 60, 26]), 'Cadangan');

  // 5) Laporan individu terperinci (jika dipilih)
  if (kind === 'individual') {
    const indAoa = [...titleRows(h, 'LAPORAN INDIVIDU', cls)];
    for (const it of items) {
      indAoa.push([it.student.name, it.student.ic || '', it.latest ? `${it.latest.exam} ${it.latest.year}` : '']);
      const e = examTable(it);
      indAoa.push(['PEPERIKSAAN'], e.head, ...e.rows);
      indAoa.push(['Purata', '', it.summary?.exam.avgPct !== null && it.summary?.exam.avgPct !== undefined ? `${fmt(it.summary.exam.avgPct)}%` : '–', it.summary?.exam.avgGrade || '–', it.summary?.exam.avgGradeLabel || '']);
      const tp = tpTable(it, grading);
      indAoa.push([], ['TAHAP PENGUASAAN (berasingan)'], tp.head, ...tp.rows);
      indAoa.push(['Purata TP', it.summary?.tp.avg ?? '–', '', it.summary?.tp.pct !== null && it.summary?.tp.pct !== undefined ? `${fmt(it.summary.tp.pct)}%` : '–']);
      indAoa.push(['Keputusan akhir', trendLabel(it.sug.verdict)]);
      indAoa.push([], []);
    }
    XLSX.utils.book_append_sheet(wb, await sheetFrom(indAoa, [30, 16, 14, 10, 40]), 'Laporan Individu');
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
  const name = `${safeFileName(cls?.name || (items.length === 1 ? items[0].student.name : 'Laporan_Markah'))}_${safeFileName(h.filterText)}.xlsx`;
  downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name);
  return name;
}
