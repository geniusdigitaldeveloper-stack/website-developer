// Lapisan data Firestore (masa nyata) — koleksi berawalan spa_
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  deleteField,
  getDocs,
  getCountFromServer,
  collectionGroup
} from 'firebase/firestore';
import { db, COL } from '../firebase.js';
import { nameKey, slug, uid as makeId, isBlank } from './text.js';
import { subjectKeyFor, subjectDisplayName } from './subjects.js';
import { DEFAULT_GRADING } from './kpm.js';

// --------------------------------------------------------------- rujukan
export const teacherDoc = (uid) => doc(db, COL.teachers, uid);
export const classesCol = (uid) => collection(db, COL.teachers, uid, COL.classes);
export const studentsCol = (uid) => collection(db, COL.teachers, uid, COL.students);
export const classDoc = (uid, id) => doc(db, COL.teachers, uid, COL.classes, id);
export const studentDoc = (uid, id) => doc(db, COL.teachers, uid, COL.students, id);
export const settingsDoc = (id) => doc(db, COL.settings, id);

/**
 * Tulis dengan had masa: apabila luar talian, Firestore menyimpan perubahan
 * dalam cache tempatan & menyegerak kemudian — UI tidak tergantung.
 */
export async function safeWrite(promise, ms = 6000) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve('offline'), ms);
  });
  try {
    const r = await Promise.race([promise.then(() => 'ok'), timeout]);
    return r;
  } finally {
    clearTimeout(timer);
  }
}

// ------------------------------------------------------------- langganan
function snapList(snap) {
  return snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
}

export function watchTeacher(uid, cb, onErr) {
  return onSnapshot(teacherDoc(uid), (s) => cb(s.exists() ? { id: s.id, ...s.data({ serverTimestamps: 'estimate' }) } : null), onErr);
}
export function watchClasses(uid, cb, onErr) {
  return onSnapshot(classesCol(uid), { includeMetadataChanges: false }, (s) => cb(snapList(s).sort((a, b) => (b.year || 0) - (a.year || 0) || String(a.name).localeCompare(String(b.name), 'ms'))), onErr);
}
export function watchStudents(uid, cb, onErr) {
  return onSnapshot(studentsCol(uid), { includeMetadataChanges: true }, (s) => cb(snapList(s).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ms')), { pending: s.metadata.hasPendingWrites, fromCache: s.metadata.fromCache }), onErr);
}
export function watchSetting(id, cb, onErr) {
  return onSnapshot(settingsDoc(id), (s) => cb(s.exists() ? s.data({ serverTimestamps: 'estimate' }) : null), onErr || (() => cb(null)));
}

// ------------------------------------------------------------------ guru
const TEACHER_KEYS = ['name', 'schoolName', 'schoolLogo', 'phone'];
export function updateTeacher(uid, patch) {
  const data = { updatedAt: serverTimestamp() };
  for (const k of TEACHER_KEYS) {
    if (!(k in patch)) continue;
    const v = typeof patch[k] === 'string' ? patch[k] : '';
    if (k === 'schoolLogo') {
      if (v && (v.length > 120000 || !v.startsWith('data:image/'))) return Promise.reject(new Error('Logo terlalu besar atau format tidak sah.'));
      data[k] = v;
    } else data[k] = v.slice(0, 160);
  }
  return safeWrite(updateDoc(teacherDoc(uid), data));
}

// ----------------------------------------------------------------- kelas
export function createClass(uid, data) {
  const id = makeId('k');
  const payload = {
    ownerUid: uid,
    name: String(data.name || '').trim().slice(0, 120) || 'Kelas Baharu',
    level: data.level === 'menengah' ? 'menengah' : 'rendah',
    stage: data.stage || (data.level === 'menengah' ? 'F1' : 'Y1'),
    year: Number(data.year) || new Date().getFullYear(),
    schoolName: String(data.schoolName || '').trim().slice(0, 160),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  return safeWrite(setDoc(classDoc(uid, id), payload)).then((r) => ({ id, status: r }));
}

export function updateClass(uid, id, data) {
  const payload = { updatedAt: serverTimestamp() };
  if ('name' in data) payload.name = String(data.name || '').trim().slice(0, 120) || 'Kelas';
  if ('level' in data) payload.level = data.level === 'menengah' ? 'menengah' : 'rendah';
  if ('stage' in data) payload.stage = data.stage;
  if ('year' in data) payload.year = Number(data.year) || new Date().getFullYear();
  if ('schoolName' in data) payload.schoolName = String(data.schoolName || '').trim().slice(0, 160);
  return safeWrite(updateDoc(classDoc(uid, id), payload));
}

/** Padam kelas; murid sama ada dipadam bersama atau dipindahkan ke "Tanpa kelas". */
export async function deleteClass(uid, id, students, { deleteStudents = false } = {}) {
  const ops = [];
  for (const s of students.filter((x) => x.classId === id)) {
    ops.push(deleteStudents ? { type: 'delete', ref: studentDoc(uid, s.id) } : { type: 'update', ref: studentDoc(uid, s.id), data: { classId: '', updatedAt: serverTimestamp() } });
  }
  ops.push({ type: 'delete', ref: classDoc(uid, id) });
  return commitOps(ops);
}

async function commitOps(ops) {
  let status = 'ok';
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      if (op.type === 'set') batch.set(op.ref, op.data, op.options || {});
      else if (op.type === 'update') batch.update(op.ref, op.data);
      else if (op.type === 'delete') batch.delete(op.ref);
    }
    const r = await safeWrite(batch.commit(), 8000);
    if (r === 'offline') status = 'offline';
  }
  return status;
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

export async function createStudent(uid, { name, ic = '', gender = '', classId = '' }) {
  const id = makeId('m');
  const payload = {
    ownerUid: uid,
    name: String(name || '').trim().slice(0, 150),
    nameKey: nameKey(name),
    ic: String(ic || '').trim().slice(0, 30),
    gender: gender === 'L' || gender === 'P' ? gender : '',
    classId: classId || '',
    results: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  const status = await safeWrite(setDoc(studentDoc(uid, id), payload));
  return { id, status };
}

export function updateStudentInfo(uid, id, patch) {
  const data = { updatedAt: serverTimestamp() };
  if ('name' in patch) {
    data.name = String(patch.name || '').trim().slice(0, 150);
    data.nameKey = nameKey(patch.name);
  }
  if ('ic' in patch) data.ic = String(patch.ic || '').trim().slice(0, 30);
  if ('gender' in patch) data.gender = patch.gender === 'L' || patch.gender === 'P' ? patch.gender : '';
  if ('classId' in patch) data.classId = patch.classId || '';
  if ('notes' in patch) data.notes = String(patch.notes || '').slice(0, 2000);
  return safeWrite(updateDoc(studentDoc(uid, id), data));
}

export function saveResult(uid, studentId, resultId, result) {
  return safeWrite(updateDoc(studentDoc(uid, studentId), { [`results.${resultId}`]: result, updatedAt: serverTimestamp() }));
}

export function deleteResult(uid, studentId, resultId) {
  return safeWrite(updateDoc(studentDoc(uid, studentId), { [`results.${resultId}`]: deleteField(), updatedAt: serverTimestamp() }));
}

export function deleteStudent(uid, id) {
  return safeWrite(deleteDoc(studentDoc(uid, id)));
}

export function deleteStudents(uid, ids) {
  return commitOps(ids.map((id) => ({ type: 'delete', ref: studentDoc(uid, id) })));
}

/**
 * Simpan draf import ke Firestore.
 * - Padan murid sedia ada ikut No. KP, kemudian nama (dalam kelas sama dahulu).
 * - Keputusan (tahun + peperiksaan) yang sama digabung — import semula tidak menduplikasi.
 */
export function planImport(draft, { students, classId, className, year, exam, stage }) {
  const byIc = new Map();
  const byNameClass = new Map();
  const byName = new Map();
  for (const s of students) {
    if (s.ic) byIc.set(String(s.ic).replace(/\D/g, ''), s);
    const k = s.nameKey || nameKey(s.name);
    if (s.classId === classId) byNameClass.set(k, s);
    if (!byName.has(k)) byName.set(k, s);
  }
  const rid = resultIdFor(year, exam);
  const plan = [];
  for (const row of draft.rows) {
    if (row.skip || isBlank(row.name)) continue;
    const icKey = String(row.ic || '').replace(/\D/g, '');
    const k = nameKey(row.name);
    const existing = (icKey && byIc.get(icKey)) || byNameClass.get(k) || byName.get(k) || null;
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

export async function commitImport(uid, planned, { classId, className, year, exam, stage }) {
  const ops = [];
  for (const p of planned.plan) {
    const result = buildResult({ year, exam, stage, classId, className, subjects: p.subjects, source: 'import' });
    if (p.existing) {
      const prev = p.existing.results?.[p.rid];
      if (prev?.subjects) {
        // gabung: nilai baharu menggantikan yang lama jika ada
        const merged = { ...prev.subjects };
        for (const [k, v] of Object.entries(result.subjects)) merged[k] = { ...(merged[k] || {}), ...v };
        result.subjects = merged;
      }
      const data = { [`results.${p.rid}`]: result, updatedAt: serverTimestamp() };
      if (classId && !p.existing.classId) data.classId = classId;
      if (p.row.ic && !p.existing.ic) data.ic = String(p.row.ic).slice(0, 30);
      if (p.row.gender && !p.existing.gender) data.gender = p.row.gender;
      ops.push({ type: 'update', ref: studentDoc(uid, p.existing.id), data });
    } else {
      const id = makeId('m');
      ops.push({
        type: 'set',
        ref: studentDoc(uid, id),
        data: {
          ownerUid: uid,
          name: String(p.row.name).trim().slice(0, 150),
          nameKey: nameKey(p.row.name),
          ic: String(p.row.ic || '').slice(0, 30),
          gender: p.row.gender === 'L' || p.row.gender === 'P' ? p.row.gender : '',
          classId: classId || '',
          results: { [p.rid]: result },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }
  }
  return commitOps(ops);
}

// ------------------------------------------------------------------ admin
export function saveAppSettings(patch, adminUid) {
  const data = { updatedAt: serverTimestamp(), updatedBy: String(adminUid || "").slice(0, 128) };
  if ('appName' in patch) data.appName = String(patch.appName || '').slice(0, 80);
  if ('tagline' in patch) data.tagline = String(patch.tagline || '').slice(0, 160);
  if ('logo' in patch) {
    const v = String(patch.logo || '');
    if (v && (v.length > 300000 || !v.startsWith('data:image/'))) return Promise.reject(new Error('Logo terlalu besar atau format tidak sah.'));
    data.logo = v;
  }
  return safeWrite(setDoc(settingsDoc('app'), data, { merge: true }));
}

export function saveGrading(grading, adminUid) {
  const data = {
    version: String(grading.version || DEFAULT_GRADING.version).slice(0, 30),
    effectiveDate: String(grading.effectiveDate || '').slice(0, 20),
    reviewedAt: new Date().toISOString().slice(0, 10),
    note: String(grading.note || '').slice(0, 1000),
    schemes: grading.schemes,
    stageScheme: grading.stageScheme,
    tp: grading.tp,
    updatedAt: serverTimestamp(),
    updatedBy: String(adminUid || "").slice(0, 128)
  };
  return safeWrite(setDoc(settingsDoc('grading'), data));
}

export function saveAiSettings(patch, adminUid) {
  return safeWrite(setDoc(settingsDoc('ai'), { enabled: !!patch.enabled, model: String(patch.model || 'gemini-2.5-flash').slice(0, 60), updatedAt: serverTimestamp(), updatedBy: String(adminUid || "").slice(0, 128) }, { merge: true }));
}

export function saveWatchAck(hash, adminUid) {
  return safeWrite(setDoc(settingsDoc('watch'), { ackHash: String(hash || '').slice(0, 80), ackAt: serverTimestamp(), ackBy: String(adminUid || "").slice(0, 128) }, { merge: true }));
}

export async function listTeachers() {
  const snap = await getDocs(collection(db, COL.teachers));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function setTeacherDisabled(uid, disabled) {
  return safeWrite(updateDoc(teacherDoc(uid), { disabled: !!disabled, updatedAt: serverTimestamp() }));
}

export async function adminCounts() {
  const out = { teachers: null, students: null, classes: null };
  try {
    out.teachers = (await getCountFromServer(collection(db, COL.teachers))).data().count;
  } catch {
    /* abaikan */
  }
  try {
    out.students = (await getCountFromServer(collectionGroup(db, COL.students))).data().count;
  } catch {
    /* abaikan */
  }
  try {
    out.classes = (await getCountFromServer(collectionGroup(db, COL.classes))).data().count;
  } catch {
    /* abaikan */
  }
  return out;
}
