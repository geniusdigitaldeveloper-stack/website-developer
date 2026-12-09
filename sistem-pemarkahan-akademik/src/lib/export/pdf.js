// Eksport PDF (jsPDF + autoTable): senarai kelas (landskap) & laporan individu (potret)
import { classTables, comparisonTable, examTable, tpTable, verdictText, headerInfo, infoLines, chartSeries, downloadBlob, safeFileName } from './common.js';
import { trendChartPNG } from './chartImage.js';
import { fmt, fmtSigned } from '../text.js';

const WINE = [125, 31, 70];
const INK = [31, 20, 23];
const MUTE = [123, 106, 111];

/** Fon standard PDF (WinAnsi): tukar aksara di luar julat supaya tidak rosak. */
export function pdfText(v) {
  return String(v ?? '')
    .replace(/−/g, '-')
    .replace(/[→⇒⟶]/g, '->')
    .replace(/[←⇐]/g, '<-')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/≈/g, '~')
    .replace(/[✓✔]/g, 'v')
    .replace(/[\u2000-\u200B\u202F\u205F\u3000]/g, ' ')
    .replace(/▲/g, '+')
    .replace(/▼/g, '-')
    .replace(/[‐-―]/g, (c) => (c === '—' ? '—' : '-'))
    .replace(/[^\x20-\x7E\xA0-\xFF\n€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, '?');
}

export async function toPngDataUrl(src, max = 256) {
  if (!src) return null;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = src;
    });
    const s = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * s));
    c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return { url: c.toDataURL('image/png'), w: c.width, h: c.height };
  } catch {
    return null;
  }
}

function header(doc, h, logo, subtitle) {
  const W = doc.internal.pageSize.getWidth();
  let x = 14;
  if (logo) {
    const hh = 14;
    const ww = (logo.w / logo.h) * hh;
    try {
      doc.addImage(logo.url, 'PNG', 14, 10, Math.min(ww, 30), hh, 'logo', 'FAST');
      x = 14 + Math.min(ww, 30) + 4;
    } catch {
      /* abaikan logo rosak */
    }
  }
  doc.setTextColor(...INK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(pdfText(h.school || h.appName), x, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTE);
  doc.text(pdfText(subtitle), x, 20.5);
  doc.setDrawColor(...WINE);
  doc.setLineWidth(0.6);
  doc.line(14, 27, W - 14, 27);
  return 32;
}

function footer(doc, h) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTE);
    doc.text(pdfText(`${h.appName} · Dijana ${h.generatedAt}`), 14, H - 7);
    doc.text(`Halaman ${i} / ${n}`, W - 14, H - 7, { align: 'right' });
  }
}

function sectionTitle(doc, text, y) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...WINE);
  doc.text(pdfText(text), 14, y);
  doc.setTextColor(...INK);
  return y + 3;
}

const tableStyles = (fontSize = 8) => ({
  theme: 'grid',
  styles: { font: 'helvetica', fontSize, cellPadding: 1.6, textColor: INK, lineColor: [225, 205, 212], lineWidth: 0.15, overflow: 'linebreak' },
  headStyles: { fillColor: WINE, textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle' },
  alternateRowStyles: { fillColor: [252, 245, 247] },
  margin: { left: 14, right: 14 }
});

function clean(rows) {
  return rows.map((r) => r.map((c) => pdfText(c)));
}

export async function exportPdf({ items, grading, teacher, app, cls, filter, kind = 'class', returnBlob = false }) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const h = headerInfo({ teacher, app, cls, filter });
  const logo = await toPngDataUrl(h.logo);
  let doc;

  if (kind === 'class') {
    doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    const t = classTables(items);
    let y = header(doc, h, logo, `${h.appName} · ${cls ? `Kelas ${cls.name}` : 'Senarai murid'} · ${h.filterText}${h.teacherName ? ` · Guru: ${h.teacherName}` : ''}`);
    y = sectionTitle(doc, 'BAHAGIAN 1: PEPERIKSAAN (markah & gred)', y + 2);
    autoTable(doc, { ...tableStyles(t.subjects.length > 8 ? 6.5 : 7.5), startY: y + 1, head: [clean([t.exam.head])[0]], body: clean(t.exam.rows), columnStyles: { 1: { halign: 'left', cellWidth: 48 } }, bodyStyles: { halign: 'center' } });
    y = doc.lastAutoTable.finalY + 9;
    if (y > doc.internal.pageSize.getHeight() - 40) {
      doc.addPage();
      y = header(doc, h, logo, `${h.appName} · ${h.filterText}`);
    }
    y = sectionTitle(doc, 'BAHAGIAN 2: TAHAP PENGUASAAN (TP) — berasingan daripada markah', y);
    autoTable(doc, { ...tableStyles(7.5), startY: y + 1, head: [clean([t.tp.head])[0]], body: clean(t.tp.rows), columnStyles: { 1: { halign: 'left', cellWidth: 48 } }, bodyStyles: { halign: 'center' } });
    y = doc.lastAutoTable.finalY + 9;
    if (y > doc.internal.pageSize.getHeight() - 40) {
      doc.addPage();
      y = header(doc, h, logo, `${h.appName} · ${h.filterText}`);
    }
    y = sectionTitle(doc, 'KEPUTUSAN AKHIR & SUBJEK FOKUS', y);
    const body = items.map((it, i) => {
      const v = verdictText(it);
      const cmp = it.sug.comparison;
      return [i + 1, it.student.name, cmp.prev ? `${cmp.prev.label}: ${fmt(cmp.prev.avg)}%` : '–', cmp.last ? `${cmp.last.label}: ${fmt(cmp.last.avg)}%` : '–', cmp.verdict === 'tiada' ? '–' : fmtSigned(cmp.overallDelta), v.title, it.sug.focus.slice(0, 3).map((f) => f.name).join(', ') || '–'];
    });
    autoTable(doc, { ...tableStyles(7.5), startY: y + 1, head: [['Bil', 'Nama Murid', 'Sebelum', 'Terkini', 'Beza', 'Keputusan Akhir', 'Subjek Fokus Tahun Depan']], body: clean(body), columnStyles: { 1: { cellWidth: 55 }, 6: { cellWidth: 70 } } });
  } else {
    doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    items.forEach((it, idx) => {
      if (idx > 0) doc.addPage();
      const W = doc.internal.pageSize.getWidth();
      let y = header(doc, h, logo, `${h.appName} · Laporan Prestasi Murid · ${h.filterText}`);
      // maklumat murid
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(...INK);
      doc.text(pdfText(it.student.name), 14, y + 4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTE);
      const info = infoLines(it, { teacher }).filter(([k]) => k !== 'Nama');
      doc.text(pdfText(info.map(([k, v]) => `${k}: ${v}`).join('   ·   ')), 14, y + 10, { maxWidth: W - 28 });
      y += 16;
      // dua kotak ringkasan BERASINGAN + keputusan akhir
      const boxW = (W - 28 - 8) / 3;
      const box = (x, title, big, small, fill) => {
        doc.setFillColor(...fill);
        doc.roundedRect(x, y, boxW, 24, 3, 3, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'bold');
        doc.text(pdfText(title), x + 4, y + 6);
        doc.setFontSize(16);
        doc.text(pdfText(big), x + 4, y + 15);
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.text(pdfText(small), x + 4, y + 21, { maxWidth: boxW - 8 });
      };
      const ex = it.summary?.exam;
      const tp = it.summary?.tp;
      const v = verdictText(it);
      box(14, 'PERATUS PEPERIKSAAN', ex?.avgPct !== null && ex?.avgPct !== undefined ? `${fmt(ex.avgPct)}%` : '–', ex?.avgGrade ? `Gred purata ${ex.avgGrade} (${ex.avgGradeLabel})` : 'Tiada markah', [125, 31, 70]);
      box(14 + boxW + 4, 'PERATUS TAHAP PENGUASAAN (TP)', tp?.pct !== null && tp?.pct !== undefined ? `${fmt(tp.pct)}%` : '–', tp?.avg !== null && tp?.avg !== undefined ? `Purata TP${fmt(tp.avg, 2)} · dikira berasingan` : 'Tiada data TP', [91, 110, 225]);
      box(14 + (boxW + 4) * 2, 'KEPUTUSAN AKHIR', v.title, it.sug.comparison.verdict === 'tiada' ? 'Perlu 2 tempoh untuk banding' : `Perubahan ${fmtSigned(it.sug.comparison.overallDelta)} mata peratus`, v.tone === 'up' ? [21, 128, 61] : v.tone === 'down' ? [185, 28, 28] : [87, 83, 78]);
      y += 31;
      // Bahagian 1
      y = sectionTitle(doc, 'BAHAGIAN 1: PEPERIKSAAN', y);
      const e = examTable(it);
      autoTable(doc, { ...tableStyles(8), startY: y + 1, head: [e.head], body: clean(e.rows.length ? e.rows : [['Tiada markah peperiksaan', '', '', '', '']]), columnStyles: { 0: { cellWidth: 60 } } });
      y = doc.lastAutoTable.finalY + 7;
      // Bahagian 2
      y = sectionTitle(doc, 'BAHAGIAN 2: TAHAP PENGUASAAN (TP)', y);
      const tpt = tpTable(it, grading);
      autoTable(doc, { ...tableStyles(8), startY: y + 1, head: [tpt.head], body: clean(tpt.rows.length ? tpt.rows : [['Tiada data TP', '', '', '']]), columnStyles: { 0: { cellWidth: 60 } } });
      y = doc.lastAutoTable.finalY + 7;
      // Graf & perbandingan
      if (it.sug.timeline.periods.length) {
        if (y > 190) {
          doc.addPage();
          y = header(doc, h, logo, `${it.student.name} · sambungan`);
        }
        y = sectionTitle(doc, 'GRAF PENINGKATAN TAHUN KE TAHUN (Peperiksaan %)', y);
        const cs = chartSeries(it, 'exam');
        const png = trendChartPNG({ labels: cs.labels, series: cs.series, yMax: 100 });
        const imgW = W - 28;
        const imgH = imgW * (460 / 1100);
        // Mampat (Flate) — tanpa ini setiap graf ≈6 MB dalam PDF
        doc.addImage(png, 'PNG', 14, y + 1, imgW, imgH, undefined, 'FAST');
        y += imgH + 6;
        const c = comparisonTable(it);
        if (y > 230) {
          doc.addPage();
          y = header(doc, h, logo, `${it.student.name} · sambungan`);
        }
        y = sectionTitle(doc, 'PERBEZAAN TAHUN KE TAHUN (Naik / Menurun)', y);
        autoTable(doc, { ...tableStyles(7.5), startY: y + 1, head: [c.head], body: clean(c.rows), columnStyles: { 0: { cellWidth: 42 } } });
        y = doc.lastAutoTable.finalY + 7;
      }
      // Cadangan
      if (y > 235) {
        doc.addPage();
        y = header(doc, h, logo, `${it.student.name} · sambungan`);
      }
      y = sectionTitle(doc, `CADANGAN PENAMBAHBAIKAN UNTUK ${it.sug.nextYear}`, y);
      const sugRows = it.sug.focus.length
        ? it.sug.focus.map((f) => {
            const tg = it.sug.targets.find((x) => x.key === f.key);
            return [f.name, f.reasons.join(' '), f.tips.map((x) => `• ${x}`).join('\n'), tg ? `${fmt(tg.current)}% -> ${tg.target}% (${tg.targetGrade})` : '–'];
          })
        : [['Tiada subjek kritikal', 'Prestasi stabil / meningkat', it.sug.plan.slice(0, 3).map((x) => `• ${x}`).join('\n'), '–']];
      autoTable(doc, { ...tableStyles(7.5), startY: y + 1, head: [['Subjek Fokus', 'Sebab', 'Apa perlu dibuat', 'Sasaran']], body: clean(sugRows), columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 45 }, 3: { cellWidth: 28 } } });
      y = doc.lastAutoTable.finalY + 5;
      doc.setFontSize(8);
      doc.setTextColor(...MUTE);
      doc.text(pdfText(`Ringkasan: ${v.summary}`), 14, Math.min(y + 2, doc.internal.pageSize.getHeight() - 14), { maxWidth: W - 28 });
    });
  }
  footer(doc, h);
  const blob = doc.output('blob');
  if (returnBlob) return blob;
  const name = `${safeFileName(kind === 'class' ? cls?.name || 'Senarai_Kelas' : items.length === 1 ? items[0].student.name : 'Laporan_Individu')}_${safeFileName(h.filterText)}.pdf`;
  downloadBlob(blob, name);
  return name;
}
