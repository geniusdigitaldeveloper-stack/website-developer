// Katalog mata pelajaran KSSR & KSSM + alias untuk pengesanan automatik
import { norm, slug } from './text.js';

// cat: kategori untuk cadangan penambahbaikan
export const SUBJECTS = [
  { key: 'bm', name: 'Bahasa Melayu', short: 'BM', cat: 'bahasa', aliases: ['bm', 'bahasa melayu', 'b melayu', 'bahasa malaysia', 'bhs melayu', 'bhs malaysia', 'malay', 'bmelayu', 'b malaysia', 'bm pemahaman', 'bm penulisan'] },
  { key: 'bi', name: 'Bahasa Inggeris', short: 'BI', cat: 'bahasa', aliases: ['bi', 'english', 'bahasa inggeris', 'b inggeris', 'bhs inggeris', 'eng', 'english language', 'binggeris', 'bi paper'] },
  { key: 'mt', name: 'Matematik', short: 'MT', cat: 'matematik', aliases: ['mt', 'math', 'maths', 'mathematics', 'matematik', 'mm', 'mate', 'mat', 'matematik moden', 'modern math', 'mth'] },
  { key: 'sn', name: 'Sains', short: 'SN', cat: 'sains', aliases: ['sn', 'sains', 'science', 'sc', 'sci', 'sains am', 'general science'] },
  { key: 'sej', name: 'Sejarah', short: 'SEJ', cat: 'kemanusiaan', aliases: ['sej', 'sejarah', 'history', 'sj', 'hist'] },
  { key: 'pi', name: 'Pendidikan Islam', short: 'PI', cat: 'agama', aliases: ['pi', 'pendidikan islam', 'pend islam', 'p islam', 'agama islam', 'pai', 'islam', 'pendidikan agama islam'] },
  { key: 'pm', name: 'Pendidikan Moral', short: 'PM', cat: 'agama', aliases: ['pm', 'pendidikan moral', 'pend moral', 'p moral', 'moral'] },
  { key: 'geo', name: 'Geografi', short: 'GEO', cat: 'kemanusiaan', aliases: ['geo', 'geografi', 'geography', 'geog'] },
  { key: 'rbt', name: 'Reka Bentuk dan Teknologi', short: 'RBT', cat: 'teknikal', aliases: ['rbt', 'reka bentuk dan teknologi', 'reka bentuk teknologi', 'reka bentuk', 'design and technology', 'kh', 'kemahiran hidup', 'kh bersepadu'] },
  { key: 'ask', name: 'Asas Sains Komputer', short: 'ASK', cat: 'teknikal', aliases: ['ask', 'asas sains komputer', 'basic computer science'] },
  { key: 'tmk', name: 'Teknologi Maklumat dan Komunikasi', short: 'TMK', cat: 'teknikal', aliases: ['tmk', 'teknologi maklumat dan komunikasi', 'teknologi maklumat', 'ict'] },
  { key: 'pjk', name: 'Pendidikan Jasmani dan Kesihatan', short: 'PJK', cat: 'jasmani', aliases: ['pjk', 'pendidikan jasmani dan kesihatan', 'pendidikan jasmani', 'pj', 'pk', 'pendidikan kesihatan', 'pend jasmani', 'physical education', 'pe'] },
  { key: 'psv', name: 'Pendidikan Seni Visual', short: 'PSV', cat: 'seni', aliases: ['psv', 'pendidikan seni visual', 'seni visual', 'pend seni', 'seni', 'pendidikan seni', 'art', 'pss'] },
  { key: 'muzik', name: 'Pendidikan Muzik', short: 'MZ', cat: 'seni', aliases: ['muzik', 'pendidikan muzik', 'mz', 'music', 'pend muzik'] },
  { key: 'ba', name: 'Bahasa Arab', short: 'BA', cat: 'bahasa', aliases: ['ba', 'bahasa arab', 'b arab', 'bhs arab', 'arab', 'arabic'] },
  { key: 'bc', name: 'Bahasa Cina', short: 'BC', cat: 'bahasa', aliases: ['bc', 'bahasa cina', 'b cina', 'mandarin', 'chinese', 'bhs cina'] },
  { key: 'bt', name: 'Bahasa Tamil', short: 'BT', cat: 'bahasa', aliases: ['bt', 'bahasa tamil', 'b tamil', 'tamil', 'bhs tamil'] },
  { key: 'biban', name: 'Bahasa Iban', short: 'BIB', cat: 'bahasa', aliases: ['bahasa iban', 'iban'] },
  { key: 'bkd', name: 'Bahasa Kadazandusun', short: 'BKD', cat: 'bahasa', aliases: ['bahasa kadazandusun', 'kadazandusun', 'bkd'] },
  { key: 'am', name: 'Matematik Tambahan', short: 'AM', cat: 'matematik', aliases: ['am', 'addmath', 'add math', 'add maths', 'additional mathematics', 'matematik tambahan', 'mt tambahan', 'mtt', 'mte tambahan', 'mate tambahan', 'mat tambahan', 'math tambahan'] },
  { key: 'fiz', name: 'Fizik', short: 'FIZ', cat: 'sains', aliases: ['fiz', 'fizik', 'physics', 'phy'] },
  { key: 'kim', name: 'Kimia', short: 'KIM', cat: 'sains', aliases: ['kim', 'kimia', 'chemistry', 'chem'] },
  { key: 'bio', name: 'Biologi', short: 'BIO', cat: 'sains', aliases: ['bio', 'biologi', 'biology'] },
  { key: 'skom', name: 'Sains Komputer', short: 'SK', cat: 'teknikal', aliases: ['sains komputer', 'computer science', 'cs', 'skom'] },
  { key: 'eko', name: 'Ekonomi', short: 'EKO', cat: 'kemanusiaan', aliases: ['eko', 'ekonomi', 'economics', 'econ'] },
  { key: 'pern', name: 'Perniagaan', short: 'PERN', cat: 'kemanusiaan', aliases: ['pern', 'perniagaan', 'business', 'business studies'] },
  { key: 'pp', name: 'Prinsip Perakaunan', short: 'PP', cat: 'akaun', aliases: ['prinsip perakaunan', 'perakaunan', 'akaun', 'accounting', 'principles of accounting'] },
  { key: 'psi', name: 'Pendidikan Syariah Islamiah', short: 'PSI', cat: 'agama', aliases: ['psi', 'pendidikan syariah islamiah', 'syariah islamiah', 'syariah'] },
  { key: 'pqs', name: 'Pendidikan Al-Quran dan As-Sunnah', short: 'PQS', cat: 'agama', aliases: ['pqs', 'pendidikan al quran dan as sunnah', 'al quran dan as sunnah', 'quran sunnah', 'pendidikan al quran'] },
  { key: 'ti', name: 'Tasawwur Islam', short: 'TI', cat: 'agama', aliases: ['tasawwur islam', 'tasawur islam', 'ti'] },
  { key: 'kmk', name: 'Kesusasteraan Melayu Komunikatif', short: 'KMK', cat: 'bahasa', aliases: ['kmk', 'kesusasteraan melayu komunikatif', 'kesusasteraan melayu', 'sastera', 'kesusasteraan'] },
  { key: 'lit', name: 'Literature in English', short: 'LIT', cat: 'bahasa', aliases: ['literature in english', 'literature', 'lit', 'english literature'] },
  { key: 'gkt', name: 'Grafik Komunikasi Teknikal', short: 'GKT', cat: 'teknikal', aliases: ['gkt', 'grafik komunikasi teknikal', 'lukisan kejuruteraan', 'lk'] },
  { key: 'srt', name: 'Sains Rumah Tangga', short: 'SRT', cat: 'teknikal', aliases: ['srt', 'sains rumah tangga', 'home science'] },
  { key: 'spt', name: 'Sains Pertanian', short: 'SPT', cat: 'sains', aliases: ['sains pertanian', 'pertanian', 'agriculture', 'spt'] },
  { key: 'ssk', name: 'Sains Sukan', short: 'SSK', cat: 'jasmani', aliases: ['sains sukan', 'sports science', 'ssk'] },
  { key: 'rc', name: 'Reka Cipta', short: 'RC', cat: 'teknikal', aliases: ['reka cipta', 'rekacipta', 'invention'] },
  { key: 'pmk', name: 'Pendidikan Muzik (KSSM)', short: 'PMK', cat: 'seni', aliases: ['pmk'] },
  { key: 'jawi', name: 'Jawi', short: 'JW', cat: 'bahasa', aliases: ['jawi', 'jw', 'khat'] },
  { key: 'tilawah', name: 'Tilawah Al-Quran', short: 'TQ', cat: 'agama', aliases: ['tilawah', 'tilawah al quran', 'hafazan', 'tasmik'] }
];

const BY_KEY = new Map(SUBJECTS.map((s) => [s.key, s]));

// Indeks alias → subjek (alias panjang diutamakan)
const ALIAS_INDEX = (() => {
  const list = [];
  for (const s of SUBJECTS) for (const a of s.aliases) list.push({ alias: norm(a), subject: s });
  list.sort((a, b) => b.alias.length - a.alias.length);
  return list;
})();

// Kata kelayakan (qualifier) yang dibuang sebelum padanan subjek
const QUALIFIERS = ['markah', 'mark', 'marks', 'skor', 'score', 'peratus', 'percent', 'tp', 'gred', 'grade', 'tahap penguasaan', 'tahap', 'penguasaan', 'pbd', 'uasa', 'ppt', 'pat', 'k1', 'k2', 'kertas 1', 'kertas 2', 'kertas', 'paper', 'jumlah', 'total', 'm', 'g', 'pct', 'mp', 'subjek', 'mata pelajaran'];

export function stripQualifiers(text) {
  let t = ` ${norm(text)} `;
  for (const q of QUALIFIERS) t = t.replace(new RegExp(`\\s${q.replace(/ /g, '\\s')}(?=\\s)`, 'g'), ' ');
  t = t.replace(/\s\d{2,3}\s/g, ' '); // contoh "BM 100"
  return t.replace(/\s+/g, ' ').trim();
}

/** Cari subjek katalog daripada teks pengepala. Pulangkan subjek atau null. */
export function matchSubject(text) {
  const raw = norm(text);
  if (!raw) return null;
  const t = stripQualifiers(raw) || raw;
  // 1) padanan tepat
  for (const { alias, subject } of ALIAS_INDEX) if (t === alias) return subject;
  // 2) alias berbilang perkataan terkandung dalam teks
  for (const { alias, subject } of ALIAS_INDEX) {
    if (alias.length >= 5 && (` ${t} `).includes(` ${alias} `)) return subject;
  }
  // 3) teks bermula dengan alias pendek (cth. "BM1", "MT-UASA")
  const compact = t.replace(/\s+/g, '').replace(/\d+$/, '');
  for (const { alias, subject } of ALIAS_INDEX) {
    const a = alias.replace(/\s+/g, '');
    if (a.length >= 2 && a.length <= 5 && compact === a) return subject;
  }
  return null;
}

export function subjectByKey(key) {
  return BY_KEY.get(key) || null;
}

/** Kunci subjek: kunci katalog jika dikenali, jika tidak slug "x_<nama>". */
export function subjectKeyFor(name) {
  const s = matchSubject(name);
  if (s) return s.key;
  return `x_${slug(name, 36)}`;
}

export function subjectDisplayName(name) {
  const s = matchSubject(name);
  return s ? s.name : String(name || '').trim();
}

export function subjectCategory(keyOrName) {
  const s = BY_KEY.get(keyOrName) || matchSubject(keyOrName);
  return s ? s.cat : 'umum';
}

export function subjectShort(keyOrName, fallbackName) {
  const s = BY_KEY.get(keyOrName) || matchSubject(keyOrName || fallbackName);
  if (s) return s.short;
  const n = String(fallbackName || keyOrName || '').trim();
  const words = n.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return words.map((w) => w[0]).join('').slice(0, 4).toUpperCase();
  return n.slice(0, 4).toUpperCase();
}

// Senarai cadangan subjek untuk borang (ikut peringkat)
export const SUBJECT_SUGGESTIONS = {
  rendah: ['bm', 'bi', 'mt', 'sn', 'sej', 'pi', 'pm', 'rbt', 'tmk', 'pjk', 'psv', 'muzik', 'ba', 'bc', 'bt', 'jawi'],
  menengah: ['bm', 'bi', 'mt', 'sn', 'sej', 'pi', 'pm', 'geo', 'rbt', 'ask', 'psv', 'pjk', 'ba', 'bc', 'bt', 'am', 'fiz', 'kim', 'bio', 'skom', 'eko', 'pern', 'pp', 'psi', 'pqs', 'ti', 'kmk', 'lit', 'gkt']
};
