// Cetak terus (HTML → tetingkap cetakan). Peperiksaan & TP dicetak sebagai bahagian berasingan.
import { classTables, comparisonTable, examTable, tpTable, verdictText, headerInfo, infoLines, chartSeries } from './common.js';
import { trendChartPNG } from './chartImage.js';
import { fmt, fmtSigned } from '../text.js';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function tableHtml(head, rows, cls = '') {
  return `<table class="${cls}"><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr${String(r[0]).startsWith('PURATA') ? ' class="total"' : ''}>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
}

const CSS = `
@page { size: A4 PORTRAIT_OR_LANDSCAPE; margin: 12mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f1417; margin: 0; font-size: 10.5pt; }
.hdr { display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #7d1f46; padding-bottom: 8px; margin-bottom: 12px; }
.hdr img { height: 46px; max-width: 110px; object-fit: contain; }
.hdr h1 { margin: 0; font-size: 15pt; } .hdr p { margin: 2px 0 0; color: #7b6a6f; font-size: 9pt; }
h2 { color: #7d1f46; font-size: 11pt; margin: 14px 0 6px; text-transform: uppercase; letter-spacing: .03em; }
table { width: 100%; border-collapse: collapse; margin-bottom: 6px; page-break-inside: auto; }
th { background: #7d1f46; color: #fff; font-size: 8.5pt; padding: 4px 5px; border: 1px solid #e1cdd4; }
td { font-size: 8.8pt; padding: 3.5px 5px; border: 1px solid #e1cdd4; text-align: center; }
td:nth-child(2), td:first-child { text-align: left; }
tbody tr:nth-child(even) td { background: #fcf5f7; }
tr { page-break-inside: avoid; }
tr.total td { font-weight: 700; background: #f3e3e9 !important; }
.student { page-break-after: always; } .student:last-child { page-break-after: auto; }
.name { font-size: 15pt; font-weight: 800; margin: 2px 0; } .info { color: #7b6a6f; font-size: 9pt; margin-bottom: 10px; }
.boxes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 6px; }
.box { border-radius: 10px; padding: 8px 10px; color: #fff; } .box small { display:block; font-size: 7.5pt; font-weight: 700; letter-spacing: .04em; opacity: .9 }
.box b { display:block; font-size: 17pt; margin: 2px 0; } .box span { font-size: 8pt; opacity: .9 }
.exam { background: #7d1f46; } .tp { background: #5b6ee1; } .up { background: #15803d; } .down { background: #b91c1c; } .flat, .none { background: #57534e; }
.chart { width: 100%; border: 1px solid #eee; border-radius: 8px; margin: 4px 0 6px; }
.focus { border-left: 3px solid #7d1f46; padding: 4px 10px; margin: 6px 0; background: #fcf5f7; border-radius: 0 8px 8px 0; }
.focus b { font-size: 10pt; } .focus p { margin: 2px 0; color: #4a3a3e; font-size: 9pt; } .focus ul { margin: 3px 0 0 16px; padding: 0; font-size: 9pt; }
.muted { color: #7b6a6f; font-size: 8.5pt; } .foot { margin-top: 10px; color: #7b6a6f; font-size: 8pt; text-align: right; }
`;

export function buildPrintHtml({ items, grading, teacher, app, cls, filter, kind = 'class' }) {
  const h = headerInfo({ teacher, app, cls, filter });
  const hdr = (sub) => `<div class="hdr">${h.logo ? `<img src="${esc(h.logo)}" alt="">` : ''}<div><h1>${esc(h.school || h.appName)}</h1><p>${esc(sub)}</p></div></div>`;
  let body = '';
  if (kind === 'class') {
    const t = classTables(items);
    body += hdr(`${h.appName} · ${cls ? `Kelas ${cls.name}` : 'Senarai murid'} · ${h.filterText}${h.teacherName ? ` · Guru: ${h.teacherName}` : ''}`);
    body += `<h2>Bahagian 1: Peperiksaan (markah & gred)</h2>${tableHtml(t.exam.head, t.exam.rows)}`;
    body += `<h2>Bahagian 2: Tahap Penguasaan (TP) — berasingan daripada markah</h2>${tableHtml(t.tp.head, t.tp.rows)}`;
    body += `<h2>Keputusan akhir & subjek fokus</h2>${tableHtml(
      ['Bil', 'Nama Murid', 'Sebelum', 'Terkini', 'Beza', 'Keputusan Akhir', 'Subjek Fokus'],
      items.map((it, i) => {
        const cmp = it.sug.comparison;
        return [i + 1, it.student.name, cmp.prev ? `${cmp.prev.label}: ${fmt(cmp.prev.avg)}%` : '–', cmp.last ? `${cmp.last.label}: ${fmt(cmp.last.avg)}%` : '–', cmp.verdict === 'tiada' ? '–' : fmtSigned(cmp.overallDelta), verdictText(it).title, it.sug.focus.slice(0, 3).map((f) => f.name).join(', ') || '–'];
      })
    )}`;
  } else {
    for (const it of items) {
      const v = verdictText(it);
      const ex = it.summary?.exam;
      const tp = it.summary?.tp;
      let s = hdr(`${h.appName} · Laporan Prestasi Murid · ${h.filterText}`);
      s += `<div class="name">${esc(it.student.name)}</div><div class="info">${esc(infoLines(it, { teacher }).filter(([k]) => k !== 'Nama').map(([k, val]) => `${k}: ${val}`).join('  ·  '))}</div>`;
      s += `<div class="boxes"><div class="box exam"><small>PERATUS PEPERIKSAAN</small><b>${ex?.avgPct !== null && ex?.avgPct !== undefined ? `${fmt(ex.avgPct)}%` : '–'}</b><span>${ex?.avgGrade ? `Gred purata ${esc(ex.avgGrade)} (${esc(ex.avgGradeLabel)})` : 'Tiada markah'}</span></div>`;
      s += `<div class="box tp"><small>PERATUS TAHAP PENGUASAAN (TP)</small><b>${tp?.pct !== null && tp?.pct !== undefined ? `${fmt(tp.pct)}%` : '–'}</b><span>${tp?.avg !== null && tp?.avg !== undefined ? `Purata TP${fmt(tp.avg, 2)} · berasingan` : 'Tiada data TP'}</span></div>`;
      s += `<div class="box ${v.tone}"><small>KEPUTUSAN AKHIR</small><b>${esc(v.title)}</b><span>${it.sug.comparison.verdict === 'tiada' ? 'Perlu 2 tempoh untuk banding' : `Perubahan ${fmtSigned(it.sug.comparison.overallDelta)} mata peratus`}</span></div></div>`;
      const e = examTable(it);
      s += `<h2>Bahagian 1: Peperiksaan</h2>${tableHtml(e.head, e.rows.length ? e.rows : [['Tiada markah', '', '', '', '']])}`;
      const tpt = tpTable(it, grading);
      s += `<h2>Bahagian 2: Tahap Penguasaan (TP)</h2>${tableHtml(tpt.head, tpt.rows.length ? tpt.rows : [['Tiada data TP', '', '', '']])}`;
      if (it.sug.timeline.periods.length) {
        const cs = chartSeries(it, 'exam');
        s += `<h2>Graf peningkatan tahun ke tahun</h2><img class="chart" src="${trendChartPNG({ labels: cs.labels, series: cs.series, yMax: 100 })}" alt="Graf">`;
        const c = comparisonTable(it);
        s += `<h2>Perbezaan tahun ke tahun (naik / menurun)</h2>${tableHtml(c.head, c.rows)}`;
      }
      s += `<h2>Cadangan penambahbaikan untuk ${it.sug.nextYear}</h2>`;
      if (it.sug.focus.length) {
        for (const f of it.sug.focus) {
          const tg = it.sug.targets.find((x) => x.key === f.key);
          s += `<div class="focus"><b>${esc(f.name)}</b>${tg ? ` <span class="muted">— sasaran ${tg.target}% (${esc(tg.targetGrade)})</span>` : ''}<p>${esc(f.reasons.join(' '))}</p><ul>${f.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
        }
      } else s += '<p>Tiada subjek kritikal — kekalkan momentum.</p>';
      s += `<p class="muted"><b>Ringkasan:</b> ${esc(v.summary)}</p>`;
      body += `<section class="student">${s}</section>`;
    }
  }
  body += `<div class="foot">${esc(h.appName)} · Dijana ${esc(h.generatedAt)}</div>`;
  const css = CSS.replace('PORTRAIT_OR_LANDSCAPE', kind === 'class' ? 'landscape' : 'portrait');
  return `<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(h.appName)} — Cetak</title><style>${css}</style></head><body>${body}</body></html>`;
}

/**
 * Buka tetingkap cetakan. MESTI dipanggil terus daripada klik (elak sekatan pop-up).
 * Jika pop-up disekat, guna iframe tersembunyi.
 */
export function printReport(opts) {
  const html = buildPrintHtml(opts);
  const w = window.open('', '_blank');
  const done = (win) => {
    const go = () => {
      try {
        win.focus();
        win.print();
      } catch {
        /* abaikan */
      }
    };
    const imgs = [...win.document.images];
    if (!imgs.length) return setTimeout(go, 250);
    let left = imgs.length;
    const tick = () => {
      left -= 1;
      if (left <= 0) setTimeout(go, 150);
    };
    imgs.forEach((im) => (im.complete ? tick() : im.addEventListener('load', tick) || im.addEventListener('error', tick)));
    return undefined;
  };
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    done(w);
    return 'window';
  }
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  done(iframe.contentWindow);
  setTimeout(() => iframe.remove(), 60000);
  return 'iframe';
}
