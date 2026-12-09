// Eksport Microsoft Word (.docx) — boleh disunting semula oleh guru
import { classTables, comparisonTable, examTable, tpTable, verdictText, headerInfo, infoLines, chartSeries, downloadBlob, safeFileName, dataUrlToBytes } from './common.js';
import { trendChartPNG } from './chartImage.js';
import { toPngDataUrl } from './pdf.js';
import { fmt, fmtSigned } from '../text.js';

export async function exportWord({ items, grading, teacher, app, cls, filter, kind = 'class' }) {
  const d = await import('docx');
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, ImageRun, PageOrientation, ShadingType, HeadingLevel, Footer, PageNumber, BorderStyle } = d;
  const h = headerInfo({ teacher, app, cls, filter });
  const logo = await toPngDataUrl(h.logo, 200);

  const WINE = '7D1F46';
  const txt = (t, o = {}) => new TextRun({ text: String(t ?? ''), font: 'Calibri', size: o.size || 20, bold: o.bold, color: o.color, italics: o.italics });
  const para = (t, o = {}) => new Paragraph({ children: [txt(t, o)], alignment: o.align, spacing: { after: o.after ?? 80, before: o.before ?? 0 }, heading: o.heading });
  const border = { style: BorderStyle.SINGLE, size: 2, color: 'E1CDD4' };
  const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
  // Lebar lajur (twip): lajur nama lebih lebar supaya nama murid tidak berbalut; "Bil" sempit.
  const weightOf = (h) => (/^bil\.?$/i.test(h) ? 0.55 : /nama/i.test(h) ? 3.2 : /subjek fokus|tafsiran|apa perlu|sebab/i.test(h) ? 2.4 : /^subjek$/i.test(h) ? 1.8 : 1);
  const table = (head, rows, { fontSize = 17, firstWide = true, total = 10306 } = {}) => {
    const wts = head.map((h) => weightOf(String(h || '')));
    const sum = wts.reduce((a, b) => a + b, 0) || 1;
    const cols = wts.map((w) => Math.max(400, Math.floor((total * w) / sum)));
    return new Table({
      width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA },
      columnWidths: cols,
      borders,
      rows: [
        new TableRow({
          tableHeader: true,
          children: head.map((c, ci) => new TableCell({ width: { size: cols[ci], type: WidthType.DXA }, shading: { fill: WINE, type: ShadingType.CLEAR, color: 'auto' }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [txt(c, { bold: true, color: 'FFFFFF', size: fontSize })] })] }))
        }),
        ...rows.map(
          (r, ri) =>
            new TableRow({
              children: r.map(
                (c, ci) =>
                  new TableCell({
                    width: { size: cols[ci] || cols[cols.length - 1], type: WidthType.DXA },
                    shading: ri % 2 ? { fill: 'FCF5F7', type: ShadingType.CLEAR, color: 'auto' } : undefined,
                    children: [new Paragraph({ alignment: ci === 0 || (firstWide && ci === 1) ? AlignmentType.LEFT : AlignmentType.CENTER, children: [txt(c, { size: fontSize, bold: String(r[0]).startsWith('PURATA') })] })]
                  })
              )
            })
        )
      ]
    });
  };
  const headerBlock = (subtitle) => {
    const out = [];
    if (logo) out.push(new Paragraph({ children: [new ImageRun({ type: 'png', data: dataUrlToBytes(logo.url), transformation: { width: Math.round((logo.w / logo.h) * 48), height: 48 } })] }));
    out.push(para(h.school || h.appName, { bold: true, size: 28, after: 40 }));
    out.push(para(subtitle, { size: 18, color: '7B6A6F', after: 200 }));
    return out;
  };
  const section = (title) => para(title, { bold: true, size: 22, color: WINE, before: 200, after: 100 });
  const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [txt(`${h.appName} · Dijana ${h.generatedAt} · Halaman `, { size: 14, color: '7B6A6F' }), new TextRun({ children: [PageNumber.CURRENT], size: 14, color: '7B6A6F' })] })] });

  const sections = [];
  if (kind === 'class') {
    const t = classTables(items);
    const children = [
      ...headerBlock(`${h.appName} · ${cls ? `Kelas ${cls.name}` : 'Senarai murid'} · ${h.filterText}${h.teacherName ? ` · Guru: ${h.teacherName}` : ''}`),
      section('BAHAGIAN 1: PEPERIKSAAN (markah & gred)'),
      table(t.exam.head, t.exam.rows, { fontSize: t.subjects.length > 8 ? 13 : 15, total: 15398 }),
      section('BAHAGIAN 2: TAHAP PENGUASAAN (TP) — berasingan daripada markah'),
      table(t.tp.head, t.tp.rows, { fontSize: 15, total: 15398 }),
      section('KEPUTUSAN AKHIR & SUBJEK FOKUS'),
      table(
        ['Bil', 'Nama Murid', 'Sebelum', 'Terkini', 'Beza', 'Keputusan Akhir', 'Subjek Fokus'],
        items.map((it, i) => {
          const cmp = it.sug.comparison;
          return [i + 1, it.student.name, cmp.prev ? `${cmp.prev.label}: ${fmt(cmp.prev.avg)}%` : '–', cmp.last ? `${cmp.last.label}: ${fmt(cmp.last.avg)}%` : '–', cmp.verdict === 'tiada' ? '–' : fmtSigned(cmp.overallDelta), verdictText(it).title, it.sug.focus.slice(0, 3).map((f) => f.name).join(', ') || '–'];
        }),
        { fontSize: 15, total: 15398 }
      )
    ];
    sections.push({ properties: { page: { size: { orientation: PageOrientation.LANDSCAPE }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, footers: { default: footer }, children });
  } else {
    items.forEach((it) => {
      const v = verdictText(it);
      const ex = it.summary?.exam;
      const tp = it.summary?.tp;
      const children = [...headerBlock(`${h.appName} · Laporan Prestasi Murid · ${h.filterText}`)];
      children.push(para(it.student.name, { bold: true, size: 30, after: 60 }));
      children.push(para(infoLines(it, { teacher }).filter(([k]) => k !== 'Nama').map(([k, val]) => `${k}: ${val}`).join('   ·   '), { size: 17, color: '7B6A6F', after: 160 }));
      children.push(
        table(
          ['Peratus Peperiksaan', 'Peratus Tahap Penguasaan (TP)', 'Keputusan Akhir'],
          [[ex?.avgPct !== null && ex?.avgPct !== undefined ? `${fmt(ex.avgPct)}% (Gred ${ex.avgGrade || '–'})` : '–', tp?.pct !== null && tp?.pct !== undefined ? `${fmt(tp.pct)}% (TP${fmt(tp.avg, 2)})` : '–', `${v.title}${it.sug.comparison.verdict !== 'tiada' ? ` (${fmtSigned(it.sug.comparison.overallDelta)})` : ''}`]],
          { fontSize: 22, firstWide: false }
        )
      );
      const e = examTable(it);
      children.push(section('BAHAGIAN 1: PEPERIKSAAN'), table(e.head, e.rows.length ? e.rows : [['Tiada markah', '', '', '', '']]));
      const tpt = tpTable(it, grading);
      children.push(section('BAHAGIAN 2: TAHAP PENGUASAAN (TP)'), table(tpt.head, tpt.rows.length ? tpt.rows : [['Tiada data TP', '', '', '']]));
      if (it.sug.timeline.periods.length) {
        const cs = chartSeries(it, 'exam');
        const png = trendChartPNG({ labels: cs.labels, series: cs.series, yMax: 100 });
        children.push(section('GRAF PENINGKATAN TAHUN KE TAHUN'));
        children.push(new Paragraph({ children: [new ImageRun({ type: 'png', data: dataUrlToBytes(png), transformation: { width: 620, height: 259 } })] }));
        const c = comparisonTable(it);
        children.push(section('PERBEZAAN TAHUN KE TAHUN (Naik / Menurun)'), table(c.head, c.rows, { fontSize: 15 }));
      }
      children.push(section(`CADANGAN PENAMBAHBAIKAN UNTUK ${it.sug.nextYear}`));
      if (it.sug.focus.length) {
        for (const f of it.sug.focus) {
          const tg = it.sug.targets.find((x) => x.key === f.key);
          children.push(para(`${f.name}${tg ? ` — sasaran ${tg.target}% (${tg.targetGrade})` : ''}`, { bold: true, size: 20, after: 40 }));
          children.push(para(f.reasons.join(' '), { size: 18, color: '7B6A6F', after: 40 }));
          for (const tip of f.tips) children.push(new Paragraph({ bullet: { level: 0 }, children: [txt(tip, { size: 18 })], spacing: { after: 30 } }));
        }
      } else children.push(para('Tiada subjek kritikal — kekalkan momentum.', { size: 18 }));
      children.push(para('Pelan tindakan umum:', { bold: true, size: 19, before: 120, after: 40 }));
      for (const p of it.sug.plan) children.push(new Paragraph({ bullet: { level: 0 }, children: [txt(p, { size: 18 })], spacing: { after: 30 } }));
      children.push(para(`Ringkasan: ${v.summary}`, { size: 17, italics: true, color: '7B6A6F', before: 120 }));
      sections.push({ properties: { page: { margin: { top: 720, bottom: 720, left: 800, right: 800 } } }, footers: { default: footer }, children });
    });
  }

  const doc = new Document({ creator: h.appName, title: `Laporan ${h.filterText}`, styles: { default: { document: { run: { font: 'Calibri' } } } }, sections });
  const blob = await Packer.toBlob(doc);
  const name = `${safeFileName(kind === 'class' ? cls?.name || 'Senarai_Kelas' : items.length === 1 ? items[0].student.name : 'Laporan_Individu')}_${safeFileName(h.filterText)}.docx`;
  downloadBlob(blob, name);
  return name;
}
