# Sistem Pemarkahan Akademik

Sistem pemarkahan murid untuk guru Sekolah Rendah & Sekolah Menengah, mengikut skim gred KPM
terkini (UASA & Matriks Pembelajaran, SPM, Tahap Penguasaan TP1–TP6). Dibina dengan React + Vite +
Tailwind + framer-motion (gaya kaca/glassmorphism, tema wain) dan Firebase projek **Genius Digital**.

## Ciri utama

- **Daftar guru**: e-mel + kata laluan, atau Google. Selepas daftar dengan Google, guru **wajib**
  mencipta kata laluan (dengan pengesahan & ikon mata tunjuk/sembunyi) supaya boleh log masuk dengan e-mel juga.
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
- **Panel Admin** (`#/admin`): logo & nama sistem, skim gred KPM (edit & terbit — semua guru menerima
  perubahan secara masa nyata), pemantau KPM, sekat / aktifkan akaun guru, imbasan AI.
- **Masa nyata & luar talian**: Firestore `onSnapshot` + cache tempatan; PWA boleh dipasang.
- **Responsif**: telefon (iPhone/Android), tablet/iPad, laptop, PC dan TV (antara muka diskalakan pada 2K/4K).

## Pangkalan data (TAMBAHAN sahaja)

Projek Firebase ini dikongsi dengan aplikasi lain. Sistem ini **hanya menambah** koleksi Firestore
berawalan `spa_` dan tidak mengubah data, rules, Realtime Database atau Storage aplikasi lain.

| Koleksi | Kandungan |
|---|---|
| `spa_settings/app` | nama & logo sistem (admin) |
| `spa_settings/grading` | skim gred KPM aktif (admin) |
| `spa_settings/ai`, `spa_settings/watch` | tetapan imbasan AI & pengakuan pemantau (admin) |
| `spa_private/guard` | dokumen pengawal — hanya admin boleh baca (semakan akses Panel Admin) |
| `spa_teachers/{uid}` | profil guru (nama, sekolah, logo sekolah, status disekat) |
| `spa_teachers/{uid}/spa_classes/{id}` | kelas guru |
| `spa_teachers/{uid}/spa_students/{id}` | murid & keputusan (`results.r_{tahun}_{peperiksaan}`) |

Logo disimpan sebagai data URL kecil (≤ 512 px) dalam Firestore — Firebase Storage tidak digunakan.

## Menjalankan

```bash
npm install
npm run dev          # sambung ke Firebase sebenar (genius-digital-40bc9)
npm run build        # binaan produksi ke dist/
npm test             # ujian unit (gred KPM, analisis, pengesan import)
```

### Emulator (ujian tempatan tanpa menyentuh data sebenar)

```bash
npm run emulators       # Auth :9099 + Firestore :8080, rules ujian (fungsi bantu tiruan + fragmen spa_)
npm run dev:emulator    # aplikasi guna emulator (VITE_USE_EMULATOR=1, projek demo-spa)
npm run test:rules      # ujian rules spa_ (jalankan ketika emulator lain TIDAK berjalan)
```

Untuk menguji Panel Admin dalam emulator, beri akaun custom claim `{"admin": true}` melalui
REST emulator Auth (`accounts:update` dengan pengepala `Authorization: Bearer owner`).

## Rules Firestore (projek dikongsi — baca sebelum deploy)

Fail `firebase/firestore.spa.rules` ialah **fragmen** sahaja. Projek ini mempunyai SATU fail rules untuk
semua aplikasi, jadi **jangan sekali-kali deploy fragmen ini bersendirian** (rules aplikasi lain akan hilang).

1. Muat turun rules semasa (Firebase Console → Firestore → Rules) ke `live.rules`.
2. Gabung: `node scripts/compose-rules.mjs --live live.rules --out combined.rules`
   (jika bahagian `spa_` sudah ada, hanya bahagian itu diganti; rules lain kekal sama).
3. Semak `combined.rules`, kemudian deploy dari folder sementara yang `firebase.json`nya menunjuk ke
   `combined.rules`: `firebase deploy --only firestore:rules --project genius-digital-40bc9`.
   (Jika menggunakan alat MCP Firebase, gunakan `only: "firestore"` — `firestore:rules` tidak berkesan di situ.)
4. Pulih semula bila perlu: Firebase Console → Firestore → Rules → sejarah versi.

**Admin** = akaun dengan custom claim `admin: true` **atau** akaun pemilik projek yang sudah dikenal pasti
oleh fungsi `gdIsAdmin()` dalam rules sedia ada. Custom claim boleh diberi melalui Firebase Admin SDK:
`admin.auth().setCustomUserClaims(uid, { admin: true })`.

## Hosting: GitHub Pages

Aplikasi dihoskan di **GitHub Pages** (bukan Firebase Hosting — website utama Genius Digital tidak disentuh).
Firebase hanya digunakan sebagai pangkalan data (Firestore) & log masuk (Authentication).

- Binaan siap terbit berada dalam folder `docs/` di akar repositori. Bina semula selepas sebarang perubahan kod:
  `npm run build:pages` (dalam folder ini), kemudian commit folder `docs/`.
- Tetapan sekali sahaja: GitHub → **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
  pilih cabang yang mengandungi `docs/` dan folder **/docs**, klik **Save**.
- Link: `https://geniusdigitaldeveloper-stack.github.io/website-developer/` (Panel Admin: tambah `#/admin`).
- **Log masuk Google**: tambah `geniusdigitaldeveloper-stack.github.io` dalam **Firebase Console → Authentication →
  Settings → Authorized domains**. Log masuk e-mel/kata laluan berfungsi tanpa langkah ini.
- Aplikasi menggunakan penghala hash (`#/…`) dan laluan relatif, jadi berfungsi dalam subfolder tanpa tetapan khas.

## Skim gred KPM & pemantau

- Lalai: UASA & Matriks Pembelajaran A 82–100, B 66–81, C 50–65, D 35–49, E 20–34, F 0–19;
  SPM mengikut amalan sekolah (julat rasmi SPM tidak diterbitkan KPM). Admin boleh mengedit & menerbitkan
  skim baharu — semua guru menerima perubahan serta-merta.
- **Pemantau KPM** (`.github/workflows/kpm-watch.yml`) menyemak sumber KPM setiap Isnin dan menulis
  `public/kpm-watch.json`; Panel Admin memaparkan perubahan yang dikesan untuk disemak & diterbitkan admin.
  Aliran kerja berjadual GitHub hanya berjalan dari cabang lalai (`main`), jadi ia aktif selepas digabungkan.
  Sumber: moe.gov.my (Panduan Pengurusan & Pentadbiran UASA), pendidikan360.my (gred UASA, matriks pembelajaran).

## Imbasan AI (pilihan)

Dimatikan secara lalai. Jika admin mengaktifkannya, gambar senarai markah dihantar ke Gemini melalui
Firebase AI Logic untuk dibaca; jika tidak tersedia, sistem kembali ke OCR biasa dalam pelayar.
Pastikan penggunaan selaras dengan PDPA dan dasar sekolah sebelum diaktifkan.

## Had diketahui

- OCR (gambar/kamera) memuat turun data bahasa kali pertama digunakan — perlukan internet sekali.
- Fon PDF eksport menyokong huruf Latin; aksara lain (cth. Jawi/Cina) dipaparkan dengan betul dalam Excel & Word.
