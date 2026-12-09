# Sistem Pemarkahan Akademik

Sistem pemarkahan murid untuk guru Sekolah Rendah & Sekolah Menengah, mengikut skim gred KPM
terkini (UASA & Matriks Pembelajaran, SPM, Tahap Penguasaan TP1–TP6). Dibina dengan React + Vite +
Tailwind + framer-motion (gaya kaca/glassmorphism, tema wain). Tiada log masuk — sistem terus dibuka,
dan data disimpan dalam peranti guru.

## Ciri utama

- **Tanpa log masuk**: data kelas & murid disimpan dalam pelayar peranti (IndexedDB).
  **Tetapan → Data & sandaran**: muat turun fail sandaran (.json) dan pulihkan pada peranti lain.
- **Tambah murid (4 cara + manual)**: Fail Excel (XLSX/XLS/CSV/ODS), Fail dari Peranti (PDF, Word, teks,
  HTML, JSON, gambar…), Kamera, Galeri Gambar. Nama murid, markah peperiksaan, gred & TP dikesan
  automatik; tajuk fail (cth. "Kelas: 4 Bestari", "UASA 2026", "Tingkatan 2") mengisi kelas, tahun &
  peperiksaan secara automatik. Semua data disemak & boleh diedit sebelum disimpan.
- **Peperiksaan & TP berasingan** — tidak pernah digabungkan. Bahagian Sekolah Rendah & Sekolah Menengah.
- **Butiran murid**: peratus peperiksaan & peratus TP di atas, graf garis tahun ke tahun, keputusan akhir
  **MENINGKAT / MENURUN / KEKAL**, cadangan bagi subjek menurun & untuk tahun hadapan, jadual perbezaan.
- **Eksport / cetak**: Excel, PDF, Word dan cetak — pilih murid yang hendak dicetak.
- **Tetapan guru**: nama guru, nama sekolah, logo sekolah & nama kelas boleh diedit bila-bila masa (tidak wajib).
- **Panel Admin** (`#/admin`): logo, nama & slogan sistem, dan skim gred KPM (edit, semak, simpan).
- **Responsif**: telefon, tablet/iPad, laptop, PC dan TV (antara muka diskalakan pada 2K/4K). PWA boleh dipasang.

## Menjalankan

```bash
npm install
npm run dev      # pelayan pembangunan
npm test         # ujian unit
npm run build    # binaan produksi ke dist/
```

## Struktur

| Folder / fail | Kandungan |
| --- | --- |
| `src/pages/` | Halaman: Papan Pemuka, Kelas, Butiran Kelas, Butiran Murid, Analitik, Laporan, Tetapan, Admin |
| `src/components/` | Komponen UI (kaca), import murid, kamera, eksport, susun atur |
| `src/lib/store.js` | Simpanan data dalam peranti (IndexedDB) + sandaran |
| `src/lib/kpm.js` | Skim gred KPM & Tahap Penguasaan |
| `src/lib/analysis.js` | Peratus, trend tahun ke tahun, keputusan & cadangan |
| `src/lib/parse/` | Pengesanan nama, markah, gred & TP daripada fail/gambar |
| `src/lib/export/` | Eksport Excel, PDF, Word & cetak |

## Skim gred KPM

- Lalai: UASA & Matriks Pembelajaran A 82–100, B 66–81, C 50–65, D 35–49, E 20–34, F 0–19;
  SPM mengikut amalan sekolah (julat rasmi SPM tidak diterbitkan KPM). Admin boleh mengedit skim
  dalam Panel Admin; semua gred dikira semula serta-merta, markah asal tidak berubah.

## Had diketahui

- OCR (gambar/kamera) memuat turun data bahasa kali pertama digunakan — perlukan internet sekali.
- Fon PDF eksport menyokong huruf Latin; aksara lain (cth. Jawi/Cina) dipaparkan dengan betul dalam Excel & Word.
- Data disimpan per peranti/pelayar. Memadam data pelayar memadam data murid — simpan sandaran selalu.
