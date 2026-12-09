# Sistem Pemarkahan Akademik

Sistem pemarkahan murid untuk guru Sekolah Rendah & Sekolah Menengah, mengikut skim gred KPM
terkini (UASA & Matriks Pembelajaran, SPM, Tahap Penguasaan TP1–TP6). Dibina dengan React + Vite +
Tailwind + framer-motion (gaya kaca/glassmorphism, tema wain). **Tiada Firebase dan tiada log masuk** —
aplikasi terus dibuka dari pautan GitHub Pages, dan data disimpan dalam peranti guru.

## Ciri utama

- **Tanpa log masuk**: buka pautan dan terus guna. Data kelas & murid disimpan dalam pelayar peranti
  (IndexedDB). **Tetapan → Data & sandaran**: muat turun fail sandaran (.json) dan pulihkan pada peranti lain.
- **Tambah murid (4 cara + manual)**: Fail Excel (XLSX/XLS/CSV/ODS), Fail dari Peranti (PDF, Word, teks,
  HTML, JSON, gambar…), Kamera, Galeri Gambar. Nama murid, markah peperiksaan, gred & TP dikesan
  automatik; tajuk fail (cth. "Kelas: 4 Bestari", "UASA 2026", "Tingkatan 2") mengisi kelas, tahun &
  peperiksaan secara automatik. Semua data disemak & boleh diedit sebelum disimpan.
- **Peperiksaan & TP berasingan** — tidak pernah digabungkan. Bahagian Sekolah Rendah & Sekolah Menengah.
- **Butiran murid**: peratus peperiksaan & peratus TP di atas, graf garis tahun ke tahun (tahun di bawah,
  subjek di kiri), keputusan akhir **MENINGKAT / MENURUN / KEKAL**, cadangan bagi subjek menurun & untuk
  tahun hadapan, jadual perbezaan tahun ke tahun.
- **Eksport / cetak**: Excel, PDF, Word dan cetak — pilih murid yang hendak dicetak.
- **Tetapan guru**: nama sekolah, logo sekolah & nama kelas boleh ditulis / diedit bila-bila masa
  (tidak wajib — sistem hanya memberi peringatan).
- **Panel Admin** (`#/admin`): logo & nama sistem, skim gred KPM dan pemantau KPM. Admin urus melalui GitHub:
  simpan dalam Panel Admin → **Muat turun tetapan.json** → muat naik ke folder `docs/` dalam repo.
  Semua guru menerima tetapan baharu apabila membuka aplikasi.
- **Luar talian**: PWA boleh dipasang; semua tab yang terbuka dikemas kini serentak.
- **Responsif**: telefon (iPhone/Android), tablet/iPad, laptop, PC dan TV (antara muka diskalakan pada 2K/4K).

## Menjalankan

```bash
npm install
npm run dev        # pelayan pembangunan
npm test           # ujian unit
npm run build:pages  # bina ke ../docs untuk GitHub Pages
```

## Data & tetapan

| Apa | Di mana |
| --- | --- |
| Kelas, murid, markah, profil guru | Pelayar peranti guru (IndexedDB). Sandaran: Tetapan → Data & sandaran |
| Nama sistem, slogan, logo, skim gred KPM | `docs/tetapan.json` di GitHub (diurus admin) |
| Laporan pemantau KPM | `public/kpm-watch.json` (ditulis oleh aliran kerja GitHub) |

Tiada data murid dihantar ke mana-mana pelayan.

## Hosting: GitHub Pages

- Binaan siap terbit berada dalam folder `docs/` di akar repositori. Bina semula selepas perubahan kod:
  `npm run build:pages` (dalam folder ini), kemudian commit folder `docs/`. Fail `docs/tetapan.json` dikekalkan.
- Tetapan sekali sahaja: GitHub → **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
  pilih cabang yang mengandungi `docs/` dan folder **/docs**, klik **Save**.
- Link: `https://geniusdigitaldeveloper-stack.github.io/website-developer/` (Panel Admin: tambah `#/admin`).
- Aplikasi menggunakan penghala hash (`#/…`) dan laluan relatif, jadi berfungsi dalam subfolder tanpa tetapan khas.

## Skim gred KPM & pemantau

- Lalai: UASA & Matriks Pembelajaran A 82–100, B 66–81, C 50–65, D 35–49, E 20–34, F 0–19;
  SPM mengikut amalan sekolah (julat rasmi SPM tidak diterbitkan KPM). Admin boleh mengedit skim dalam
  Panel Admin, kemudian muat naik `tetapan.json` ke GitHub supaya semua guru menerimanya.
- **Pemantau KPM** (`.github/workflows/kpm-watch.yml`) menyemak sumber KPM setiap Isnin dan menulis
  `public/kpm-watch.json`; Panel Admin memaparkan perubahan yang dikesan untuk disemak & diterbitkan admin.
  Aliran kerja berjadual GitHub hanya berjalan dari cabang lalai (`main`), jadi ia aktif selepas digabungkan.
  Sumber: moe.gov.my (Panduan Pengurusan & Pentadbiran UASA), pendidikan360.my (gred UASA, matriks pembelajaran).

## Had diketahui

- OCR (gambar/kamera) memuat turun data bahasa kali pertama digunakan — perlukan internet sekali.
- Fon PDF eksport menyokong huruf Latin; aksara lain (cth. Jawi/Cina) dipaparkan dengan betul dalam Excel & Word.
- Data disimpan per peranti/pelayar. Memadam data pelayar memadam data murid — simpan sandaran selalu.
