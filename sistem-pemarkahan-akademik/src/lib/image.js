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
      reject(new Error('Gambar tidak dapat dibaca. Gunakan PNG, JPG, WEBP atau SVG (HEIC iPhone: tukar ke JPG dahulu).'));
    };
    img.src = url;
  });
}

/**
 * @returns {Promise<string>} data URL (PNG jika ada lutsinar, jika tidak WEBP/JPEG) ≤ ~250 KB
 */
export async function resizeImageFile(file, max = 512) {
  if (!file) throw new Error('Tiada fail dipilih.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Fail terlalu besar (maks 15 MB).');
  const img = await loadImage(file);
  const w0 = img.naturalWidth || img.width || max;
  const h0 = img.naturalHeight || img.height || max;
  const s = Math.min(1, max / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * s));
  const h = Math.max(1, Math.round(h0 * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  let out = c.toDataURL('image/png');
  if (out.length > 260000) {
    const webp = c.toDataURL('image/webp', 0.9);
    out = webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.9);
  }
  if (out.length > 290000) out = c.toDataURL('image/jpeg', 0.75);
  return out;
}
