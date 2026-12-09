// Lapisan data DALAM PERANTI — tiada pelayan, tiada log masuk, tiada Firebase.
// Data murid/kelas disimpan dalam IndexedDB pelayar (sandaran: localStorage).
// Tetapan umum (nama, logo, skim gred) dibaca dari fail tetapan.json di GitHub;
// admin boleh menyunting dalam aplikasi dan memuat naik fail itu ke GitHub.
import { nameKey, slug, uid as makeId, isBlank } from './text.js';
import { subjectKeyFor, subjectDisplayName } from './subjects.js';
import { DEFAULT_GRADING } from './kpm.js';

export const LOCAL_UID = 'local';
const DB_NAME = 'spa-local';
const STORE = 'kv';
const KEY = 'data';
const LS_KEY = 'spa-local-data';

const emptyState = () => ({
  v: 1,
  teacher: { id: LOCAL_UID, name: '', schoolName: '', schoolLogo: '', phone: '' },
  classes: {},
  students: {},
  settings: { app: null, grading: null, watch: null }
});

let state = emptyState();
let loaded = false;
let loadPromise = null;
let remote = { app: null, grading: null, loaded: false };
const subs = new Set();
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('spa-local') : null;

// ------------------------------------------------------------ IndexedDB kecil
let dbPromise = null;
function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('no-idb'));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbPromise;
}
async function kvGet() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}
async function kvSet(value) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(LS_KEY, JSON.stringify(value));
  }
}

function normalize(d) {
  const base = emptyState();
  if (!d || typeof d !== 'object') return base;
  return {
    v: 1,
    teacher: { ...base.teacher, ...(d.teacher || {}), id: LOCAL_UID },
    classes: d.classes && typeof d.classes === 'object' ? d.classes : {},
    students: d.students && typeof d.students === 'object' ? d.students : {},
    settings: { ...base.settings, ...(d.settings || {}) }
  };
}

function emit() {
  for (const fn of subs) {
    try {
      fn();
    } catch {
      /* abaikan pendengar yang rosak */
    }
  }
}

async function reloadFromDisk() {
  const d = await kvGet();
  state = normalize(d);
  loaded = true;
  emit();
}

function ensureLoaded() {
  if (!loadPromise) {
    loadPromise = (async () => {
      await reloadFromDisk();
      try {
        navigator.storage?.persist?.();
      } catch {
        /* tidak disokong */
      }
      loadRemote();
    })();
    channel?.addEventListener('message', (e) => {
      if (e.data === 'changed') reloadFromDisk();
    });
  }
  return loadPromise;
}

/** Baca tetapan.json (diterbitkan di GitHub Pages bersama aplikasi). */
async function loadRemote() {
  try {
    const res = await fetch(`./tetapan.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const j = await res.json();
      remote = { app: j?.app && typeof j.app === 'object' ? j.app : null, grading: j?.grading && j.grading.schemes ? j.grading : null, loaded: true };
    } else remote = { ...remote, loaded: true };
  } catch {
    remote = { ...remote, loaded: true };
  }
  emit();
}

function subscribe(fn) {
  subs.add(fn);
  ensureLoaded().then(() => subs.has(fn) && fn());
  return () => subs.delete(fn);
}

/** Ubah keadaan secara tak boleh ubah (immutable), simpan ke peranti, dan maklumkan semua paparan/tab. */
async function commit(mutator) {
  await ensureLoaded();
  const next = {
    ...state,
    teacher: { ...state.teacher },
    classes: { ...state.classes },
    students: { ...state.students },
    settings: { ...state.settings }
  };
  mutator(next);
  state = next;
  emit();
  await kvSet(state);
  channel?.postMessage('changed');
  return 'ok';
}

/** Dikekalkan untuk keserasian: semua tulisan dalam peranti selesai serta-merta. */
export async function safeWrite(promise) {
  await promise;
  return 'ok';
}

const now = () => Date.now();
const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'ms');

// ------------------------------------------------------------- langganan
export function watchTeacher(_uid, cb) {
  return subscribe(() => loaded && cb(state.teacher));
}
export function watchClasses(_uid, cb) {
  return subscribe(() => loaded && cb(Object.values(state.classes).sort((a, b) => (b.year || 0) - (a.year || 0) || byName(a, b))));
}
export function watchStudents(_uid, cb) {
  return subscribe(() => loaded && cb(Object.values(state.students).sort(byName), { pending: false, fromCache: false }));
}
/** Tetapan: salinan tempatan (suntingan admin pada peranti ini) mengatasi tetapan.json dari GitHub. */
export function watchSetting(id, cb) {
  return subscribe(() => {
    if (!loaded) return;
    if (id === 'app') {
      const local = state.settings.app;
      cb(remote.app || local ? { ...(remote.app || {}), ...(local || {}) } : null);
    } else if (id === 'grading') cb(state.settings.grading || remote.grading || null);
    else if (id === 'watch') cb(state.settings.watch || null);
    else cb(null);
  });
}

export function settingsSource() {
  return { localApp: !!state.settings.app, localGrading: !!state.settings.grading, remoteLoaded: remote.loaded, remoteApp: !!remote.app, remoteGrading: !!remote.grading };
}

// ------------------------------------------------------------------ guru
const TEACHER_KEYS = ['name', 'schoolName', 'schoolLogo', 'phone'];
export function updateTeacher(_uid, patch) {
  const data = { updatedAt: now() };
  for (const k of TEACHER_KEYS) {
    if (!(k in patch)) continue;
    const v = typeof patch[k] === 'string' ? patch[k] : '';
    if (k === 'schoolLogo') {
      if (v && (v.length > 300000 || !v.startsWith('data:image/'))) return Promise.reject(new Error('Logo terlalu besar atau format tidak sah.'));
      data[k] = v;
    } else data[k] = v.slice(0, 160);
  }
  return commit((s) => {
    s.teacher = { ...s.teacher, ...data };
  });
}

// ----------------------------------------------------------------- kelas
export async function createClass(_uid, data) {
  const id = makeId('k');
  const payload = {
    id,
    name: String(data.name || '').trim().slice(0, 120) || 'Kelas Baharu',
    level: data.level === 'menengah' ? 'menengah' : 'rendah',
    stage: data.stage || (data.level === 'menengah' ? 'F1' : 'Y1'),
    year: Number(data.year) || new Date().getFullYear(),
    schoolName: String(data.schoolName || '').trim().slice(0, 160),
    createdAt: now(),
    updatedAt: now()
  };
  const status = await commit((s) => {
    s.classes[id] = payload;
  });
  return { id, status };
}

export function updateClass(_uid, id, data) {
  const payload = { updatedAt: now() };
  if ('name' in data) payload.name = String(data.name || '').trim().slice(0, 120) || 'Kelas';
  if ('level' in data) payload.level = data.level === 'menengah' ? 'menengah' : 'rendah';
  if ('stage' in data) payload.stage = data.stage;
  if ('year' in data) payload.year = Number(data.year) || new Date().getFullYear();
  if ('schoolName' in data) payload.schoolName = String(data.schoolName || '').trim().slice(0, 160);
  return commit((s) => {
    if (s.classes[id]) s.classes[id] = { ...s.classes[id], ...payload };
  });
}

/** Padam kelas; murid sama ada dipadam bersama atau dipindahkan ke "Tanpa kelas". */
export function deleteClass(_uid, id, students, { deleteStudents = false } = {}) {
  return commit((s) => {
    for (const st of students.filter((x) => x.classId === id)) {
      if (deleteStudents) delete s.students[st.id];
      else if (s.students[st.id]) s.students[st.id] = { ...s.students[st.id], classId: '', updatedAt: now() };
    }
    delete s.classes[id];
  });
}

// ----------------------------------------------------------------- murid
export function resultIdFor(year, exam) {
  return `r_${Number(year) || 0}_${slug(exam || 'peperiksaan', 30)}`;
}

function cleanSubjects(subjects) {
  const out = {};
  let order = 0;
  for (const [key, s] of Object.entries(subjects || {})) {
    if (!s) continue;
    const mark = typeof s.mark === 'number' && Number.isFinite(s.mark) ? Math.round(s.mark * 100) / 100 : null;
    const tp = typeof s.tp === 'number' && s.tp >= 1 && s.tp <= 6 ? Math.round(s.tp) : null;
    const full = typeof s.full === 'number' && s.full > 0 ? s.full : 100;
    const grade = s.grade ? String(s.grade).slice(0, 3) : null;
    if (mark === null && tp === null && !grade) continue;
    out[key.replace(/[^a-z0-9_]/g, '_').slice(0, 40)] = { name: String(s.name || key).slice(0, 80), mark, full, tp, grade: mark === null ? grade : null, order: typeof s.order === 'number' ? s.order : order };
    order += 1;
  }
  return out;
}

export function buildResult({ year, exam, stage, classId, className, subjects, source = 'manual' }) {
  return {
    year: Number(year) || new Date().getFullYear(),
    exam: String(exam || 'Peperiksaan').slice(0, 80),
    stage: stage || 'Y1',
    classId: classId || '',
    className: String(className || '').slice(0, 120),
    subjects: cleanSubjects(subjects),
    source,
    updatedAtMs: Date.now()
  };
}

function newStudent(id, { name, ic = '', gender = '', classId = '', results = {} }) {
  return {
    id,
    name: String(name || '').trim().slice(0, 150),
    nameKey: nameKey(name),
    ic: String(ic || '').trim().slice(0, 30),
    gender: gender === 'L' || gender === 'P' ? gender : '',
    classId: classId || '',
    results,
    createdAt: now(),
    updatedAt: now()
  };
}

export async function createStudent(_uid, data) {
  const id = makeId('m');
  const status = await commit((s) => {
    s.students[id] = newStudent(id, data);
  });
  return { id, status };
}

function patchStudent(s, id, fn) {
  const cur = s.students[id];
  if (!cur) return;
  const next = { ...cur, results: { ...(cur.results || {}) }, updatedAt: now() };
  fn(next);
  s.students[id] = next;
}

export function updateStudentInfo(_uid, id, patch) {
  return commit((s) =>
    patchStudent(s, id, (st) => {
      if ('name' in patch) {
        st.name = String(patch.name || '').trim().slice(0, 150);
        st.nameKey = nameKey(patch.name);
      }
      if ('ic' in patch) st.ic = String(patch.ic || '').trim().slice(0, 30);
      if ('gender' in patch) st.gender = patch.gender === 'L' || patch.gender === 'P' ? patch.gender : '';
      if ('classId' in patch) st.classId = patch.classId || '';
      if ('notes' in patch) st.notes = String(patch.notes || '').slice(0, 2000);
    })
  );
}

export function saveResult(_uid, studentId, resultId, result) {
  return commit((s) =>
    patchStudent(s, studentId, (st) => {
      st.results[resultId] = result;
    })
  );
}

export function deleteResult(_uid, studentId, resultId) {
  return commit((s) =>
    patchStudent(s, studentId, (st) => {
      delete st.results[resultId];
    })
  );
}

export function deleteStudent(_uid, id) {
  return commit((s) => {
    delete s.students[id];
  });
}

export function deleteStudents(_uid, ids) {
  return commit((s) => {
    for (const id of ids) delete s.students[id];
  });
}

/**
 * Rancang import.
 * - Padan murid sedia ada ikut No. KP, kemudian nama (dalam kelas sama dahulu).
 * - Keputusan (tahun + peperiksaan) yang sama digabung — import semula tidak menduplikasi.
 */
export function planImport(draft, { students, classId, year, exam }) {
  const byIc = new Map();
  const byNameClass = new Map();
  const byNameAll = new Map();
  for (const s of students) {
    if (s.ic) byIc.set(String(s.ic).replace(/\D/g, ''), s);
    const k = s.nameKey || nameKey(s.name);
    if (s.classId === classId) byNameClass.set(k, s);
    if (!byNameAll.has(k)) byNameAll.set(k, s);
  }
  const rid = resultIdFor(year, exam);
  const plan = [];
  for (const row of draft.rows) {
    if (row.skip || isBlank(row.name)) continue;
    const icKey = String(row.ic || '').replace(/\D/g, '');
    const k = nameKey(row.name);
    const existing = (icKey && byIc.get(icKey)) || byNameClass.get(k) || byNameAll.get(k) || null;
    const subjects = {};
    draft.subjects.forEach((s, i) => {
      if (s.skip) return;
      const v = row.values?.[s.id];
      if (!v) return;
      const key = s.key || subjectKeyFor(s.name);
      subjects[key] = { name: subjectDisplayName(s.name) || s.name, mark: v.mark, full: s.full || 100, tp: v.tp, grade: v.grade, order: i };
    });
    plan.push({ row, existing, rid, subjects });
  }
  return { plan, rid, newCount: plan.filter((p) => !p.existing).length, updateCount: plan.filter((p) => p.existing).length };
}

export function commitImport(_uid, planned, { classId, className, year, exam, stage }) {
  return commit((s) => {
    for (const p of planned.plan) {
      const result = buildResult({ year, exam, stage, classId, className, subjects: p.subjects, source: 'import' });
      if (p.existing && s.students[p.existing.id]) {
        patchStudent(s, p.existing.id, (st) => {
          const prev = st.results?.[p.rid];
          if (prev?.subjects) {
            // gabung: nilai baharu menggantikan yang lama jika ada
            const merged = { ...prev.subjects };
            for (const [k, v] of Object.entries(result.subjects)) merged[k] = { ...(merged[k] || {}), ...v };
            result.subjects = merged;
          }
          st.results[p.rid] = result;
          if (classId && !st.classId) st.classId = classId;
          if (p.row.ic && !st.ic) st.ic = String(p.row.ic).slice(0, 30);
          if (p.row.gender && !st.gender) st.gender = p.row.gender;
        });
      } else {
        const id = makeId('m');
        s.students[id] = newStudent(id, { name: p.row.name, ic: p.row.ic, gender: p.row.gender, classId, results: { [p.rid]: result } });
      }
    }
  });
}

// ------------------------------------------------------------------ admin
export function saveAppSettings(patch) {
  const data = { updatedAt: now() };
  if ('appName' in patch) data.appName = String(patch.appName || '').slice(0, 80);
  if ('tagline' in patch) data.tagline = String(patch.tagline || '').slice(0, 160);
  if ('logo' in patch) {
    const v = String(patch.logo || '');
    if (v && (v.length > 300000 || !v.startsWith('data:image/'))) return Promise.reject(new Error('Logo terlalu besar atau format tidak sah.'));
    data.logo = v;
  }
  return commit((s) => {
    s.settings.app = { ...(s.settings.app || {}), ...data };
  });
}

export function saveGrading(grading) {
  const data = {
    version: String(grading.version || DEFAULT_GRADING.version).slice(0, 30),
    effectiveDate: String(grading.effectiveDate || '').slice(0, 20),
    reviewedAt: new Date().toISOString().slice(0, 10),
    note: String(grading.note || '').slice(0, 1000),
    schemes: grading.schemes,
    stageScheme: grading.stageScheme,
    tp: grading.tp,
    updatedAt: now()
  };
  return commit((s) => {
    s.settings.grading = data;
  });
}

export function saveWatchAck(hash) {
  return commit((s) => {
    s.settings.watch = { ackHash: String(hash || '').slice(0, 80), ackAt: now() };
  });
}

/** Buang suntingan admin pada peranti ini dan kembali guna tetapan.json dari GitHub. */
export function resetLocalSettings(which = ['app', 'grading']) {
  return commit((s) => {
    for (const k of which) s.settings[k] = null;
  });
}

/** Kandungan tetapan.json untuk dimuat naik ke GitHub (berkuat kuasa untuk semua pengguna). */
export function buildSettingsFile() {
  const app = { ...(remote.app || {}), ...(state.settings.app || {}) };
  const grading = state.settings.grading || remote.grading || null;
  const strip = (o) => {
    if (!o) return o;
    const { updatedAt, updatedBy, ...rest } = o;
    return rest;
  };
  return {
    app: { appName: app.appName || '', tagline: app.tagline || '', logo: app.logo || '' },
    grading: strip(grading),
    disimpanPada: new Date().toISOString()
  };
}

// ---------------------------------------------------------------- sandaran
export function exportBackup() {
  return {
    jenis: 'sistem-pemarkahan-akademik',
    versi: 1,
    dieksportPada: new Date().toISOString(),
    teacher: state.teacher,
    classes: state.classes,
    students: state.students
  };
}

/** Pulihkan sandaran. mode 'replace' = ganti semua; 'merge' = tambah/ganti ikut ID. */
export function importBackup(json, { mode = 'merge' } = {}) {
  if (!json || json.jenis !== 'sistem-pemarkahan-akademik' || typeof json.students !== 'object') {
    return Promise.reject(new Error('Fail ini bukan sandaran Sistem Pemarkahan Akademik.'));
  }
  return commit((s) => {
    if (mode === 'replace') {
      s.classes = {};
      s.students = {};
    }
    if (json.teacher && typeof json.teacher === 'object') s.teacher = { ...s.teacher, ...json.teacher, id: LOCAL_UID };
    for (const [id, c] of Object.entries(json.classes || {})) if (c && typeof c === 'object') s.classes[id] = { ...c, id };
    for (const [id, st] of Object.entries(json.students || {})) if (st && typeof st === 'object') s.students[id] = { ...st, id, results: st.results || {} };
  });
}

export function counts() {
  return { classes: Object.keys(state.classes).length, students: Object.keys(state.students).length };
}
