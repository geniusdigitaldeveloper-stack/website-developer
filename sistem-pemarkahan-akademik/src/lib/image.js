// Kecilkan gambar (logo) sebelum disimpan dalam Firestore (had dokumen 1 MiB)

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gambar tidak dapat dibaca. Gunakan PNG, JPG, WEBP, GIF atau SVG (HEIC iPhone: tukar ke JPG dahulu).'));
    };
    img.src = url;
  });
}

function draw(img, size, background) {
  const w0 = img.naturalWidth || img.width || size;
  const h0 = img.naturalHeight || img.height || size;
  const s = Math.min(1, size / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * s));
  const h = Math.max(1, Math.round(h0 * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return c;
}

/**
 * Kecilkan imej kepada data URL ≤ maxChars aksara (PNG → WEBP → JPEG, kemudian kecilkan saiz).
 * @returns {Promise<string>}
 */
export async function resizeImageFile(file, max = 512, maxChars = 250000) {
  if (!file) throw new Error('Tiada fail dipilih.');
  if (file.type && !file.type.startsWith('image/')) throw new Error('Sila pilih fail gambar.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Fail terlalu besar (maks 20 MB).');
  const img = await loadImage(file);
  let size = max;
  let out = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const c = draw(img, size);
    out = c.toDataURL('image/png');
    if (out.length > maxChars) {
      const webp = c.toDataURL('image/webp', 0.9);
      if (webp.startsWith('data:image/webp')) out = webp;
    }
    if (out.length > maxChars) out = draw(img, size, '#ffffff').toDataURL('image/jpeg', 0.85);
    if (out.length <= maxChars) return out;
    size = Math.max(48, Math.round(size * 0.75));
  }
  return out;
}
