// Lukis graf garis tahun ke tahun ke kanvas → PNG (untuk PDF, Word & cetakan)
// Susun atur: senarai subjek di SEBELAH KIRI (ikut susunan subjek), tahun di BAWAH.

function niceNum(v, dp = 1) {
  if (v === null || v === undefined || Number.isNaN(v)) return '–';
  const f = Math.pow(10, dp);
  const r = Math.round(v * f) / f;
  return Number.isInteger(r) ? String(r) : r.toFixed(dp);
}

export function trendChartPNG({ labels = [], series = [], yMin = 0, yMax = 100, suffix = '%', title = '', width = 1100, height = 460 }) {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  const font = (w, s) => `${w} ${s}px Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;

  const legendW = 260;
  const padL = legendW + 56;
  const padR = 28;
  const padT = title ? 46 : 22;
  const padB = 48;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const n = labels.length;
  const xOf = (i) => (n <= 1 ? padL + innerW / 2 : padL + (i / (n - 1)) * innerW);
  const yOf = (v) => padT + innerH - ((v - yMin) / (yMax - yMin)) * innerH;

  if (title) {
    ctx.fillStyle = '#1f1417';
    ctx.font = font(700, 17);
    ctx.fillText(title, 18, 28);
  }

  // grid + paksi Y
  const step = yMax <= 6 ? 1 : 20;
  ctx.font = font(500, 12);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let t = yMin; t <= yMax + 0.0001; t += step) {
    const y = yOf(t);
    ctx.strokeStyle = t === yMin ? 'rgba(60,30,40,0.45)' : 'rgba(60,30,40,0.12)';
    ctx.setLineDash(t === yMin ? [] : [4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(width - padR, y);
    ctx.stroke();
    ctx.fillStyle = '#7b6a6f';
    ctx.fillText(yMax <= 6 ? `TP${t}` : `${t}${suffix}`, padL - 10, y);
  }
  ctx.setLineDash([]);

  // paksi X (tahun / peperiksaan) di bawah
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(700, 13);
  ctx.fillStyle = '#4a3a3e';
  labels.forEach((l, i) => ctx.fillText(String(l), xOf(i), height - 18));

  // garis siri
  const drawSeries = (s) => {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.emphasis ? 3.5 : 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (s.dashed) ctx.setLineDash([7, 6]);
    ctx.beginPath();
    let started = false;
    s.values.forEach((v, i) => {
      if (typeof v !== 'number') {
        started = false;
        return;
      }
      if (!started) ctx.moveTo(xOf(i), yOf(v));
      else ctx.lineTo(xOf(i), yOf(v));
      started = true;
    });
    ctx.stroke();
    ctx.setLineDash([]);
    s.values.forEach((v, i) => {
      if (typeof v !== 'number') return;
      ctx.beginPath();
      ctx.fillStyle = s.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.arc(xOf(i), yOf(v), s.emphasis ? 5.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  };
  series.filter((s) => !s.emphasis).forEach(drawSeries);
  series.filter((s) => s.emphasis).forEach(drawSeries);

  // label nilai pada garis penekanan (purata)
  const emph = series.find((s) => s.emphasis);
  if (emph) {
    ctx.font = font(700, 12);
    ctx.fillStyle = '#1f1417';
    ctx.textAlign = 'center';
    emph.values.forEach((v, i) => {
      if (typeof v !== 'number') return;
      ctx.fillText(yMax <= 6 ? `TP${niceNum(v)}` : `${niceNum(v)}${suffix}`, xOf(i), yOf(v) - 12);
    });
  }

  // legenda di kiri (susunan subjek) + nilai terkini & perubahan
  ctx.textAlign = 'left';
  let ly = padT + 6;
  const rowH = Math.min(30, Math.max(20, innerH / Math.max(1, series.length)));
  for (const s of series) {
    const vals = s.values.filter((v) => typeof v === 'number');
    const last = vals[vals.length - 1];
    const prev = vals[vals.length - 2];
    ctx.fillStyle = s.color;
    if (s.emphasis) ctx.fillRect(16, ly - 2, 22, 4);
    else {
      ctx.beginPath();
      ctx.arc(27, ly, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1f1417';
    ctx.font = font(s.emphasis ? 700 : 600, 12.5);
    const name = s.name.length > 22 ? `${s.name.slice(0, 21)}…` : s.name;
    ctx.fillText(name, 46, ly + 4);
    if (typeof last === 'number') {
      const d = typeof prev === 'number' ? last - prev : null;
      ctx.font = font(700, 12);
      ctx.fillStyle = d === null ? '#7b6a6f' : d >= 0.05 ? '#15803d' : d <= -0.05 ? '#b91c1c' : '#57534e';
      const txt = `${yMax <= 6 ? 'TP' : ''}${niceNum(last)}${yMax <= 6 ? '' : suffix}${d === null ? '' : d >= 0.05 ? ` ▲${niceNum(d)}` : d <= -0.05 ? ` ▼${niceNum(Math.abs(d))}` : ' ='}`;
      ctx.textAlign = 'right';
      ctx.fillText(txt, legendW, ly + 4);
      ctx.textAlign = 'left';
    }
    ly += rowH;
  }
  // garis pemisah legenda
  ctx.strokeStyle = 'rgba(60,30,40,0.12)';
  ctx.beginPath();
  ctx.moveTo(legendW + 14, padT - 6);
  ctx.lineTo(legendW + 14, padT + innerH);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}
