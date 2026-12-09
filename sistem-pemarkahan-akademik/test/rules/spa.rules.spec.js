// Ujian rules Firestore bahagian spa_ — dijalankan dalam emulator:
//   npm run test:rules
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, writeBatch, serverTimestamp, getCountFromServer, collectionGroup, deleteField } from 'firebase/firestore';
import { composeTest } from '../../scripts/compose-rules.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
let env;

const teacherProfile = (uid, email) => ({
  uid,
  email,
  name: 'Cikgu Ujian',
  schoolName: '',
  schoolLogo: '',
  phone: '',
  passwordSet: true,
  provider: 'password',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  lastLoginAt: serverTimestamp()
});
const student = (uid, extra = {}) => ({ ownerUid: uid, name: 'Ali bin Abu', nameKey: 'ali abu', ic: '', gender: 'L', classId: 'k1', results: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });
const klass = (uid, extra = {}) => ({ ownerUid: uid, name: '4 Bestari', level: 'rendah', stage: 'Y4', year: 2026, schoolName: '', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });

const as = (uid, token = {}) => env.authenticatedContext(uid, { email: `${uid}@sekolah.test`, ...token }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const adminDb = () => as('admin1', { admin: true });
const ownerDb = () => as('owner1', { email: 'owner@example.test' });

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({ projectId: 'demo-spa', firestore: { rules: composeTest(), host, port: Number(port) } });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'spa_settings/app'), { appName: 'SPA', tagline: '', logo: '' });
    await setDoc(doc(db, 'spa_settings/grading'), { version: '2026.12', schemes: { uasa: {} }, stageScheme: {}, tp: {} });
    await setDoc(doc(db, 'spa_teachers/guruA'), { ...teacherProfile('guruA', 'guruA@sekolah.test'), createdAt: new Date() , updatedAt: new Date(), lastLoginAt: new Date() });
    await setDoc(doc(db, 'spa_teachers/guruB'), { ...teacherProfile('guruB', 'guruB@sekolah.test'), createdAt: new Date(), updatedAt: new Date(), lastLoginAt: new Date() });
    await setDoc(doc(db, 'spa_teachers/guruA/spa_students/m1'), { ...student('guruA'), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, 'spa_teachers/guruX'), { ...teacherProfile('guruX', 'guruX@sekolah.test'), disabled: true, createdAt: new Date(), updatedAt: new Date(), lastLoginAt: new Date() });
    await setDoc(doc(db, 'spa_teachers/guruX/spa_students/m9'), { ...student('guruX'), createdAt: new Date(), updatedAt: new Date() });
    // Data aplikasi lain — mesti kekal tidak boleh diakses melalui rules spa_
    await setDoc(doc(db, 'products/p1'), { name: 'x' });
  });
});

describe('spa_settings', () => {
  it('logo/nama dibaca tanpa log masuk; skim gred perlu log masuk', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'spa_settings/app')));
    await assertFails(getDoc(doc(anon(), 'spa_settings/grading')));
    await assertSucceeds(getDoc(doc(as('guruA'), 'spa_settings/grading')));
  });

  it('guru tidak boleh menulis tetapan', async () => {
    await assertFails(setDoc(doc(as('guruA'), 'spa_settings/app'), { appName: 'Hack', updatedBy: 'guruA', updatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(doc(as('guruA'), 'spa_settings/grading'), { version: '1', schemes: { a: {} }, stageScheme: {}, tp: {} }));
  });

  it('admin (claim) & pemilik (e-mel) boleh menulis dengan pengesahan', async () => {
    await assertSucceeds(setDoc(doc(adminDb(), 'spa_settings/app'), { appName: 'Sistem', logo: PNG, updatedBy: 'admin1', updatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(doc(adminDb(), 'spa_settings/app'), { logo: 'javascript:alert(1)' }, { merge: true }));
    await assertFails(setDoc(doc(adminDb(), 'spa_settings/app'), { logo: `data:image/png;base64,${'A'.repeat(300100)}` }, { merge: true }));
    await assertFails(setDoc(doc(adminDb(), 'spa_settings/app'), { hack: true }, { merge: true }));
    await assertSucceeds(setDoc(doc(ownerDb(), 'spa_settings/grading'), { version: '2027.01', effectiveDate: '2027-01-01', reviewedAt: '2027-01-02', note: 'x', schemes: { uasa: { bands: [] } }, stageScheme: { Y1: 'uasa' }, tp: { minimum: 3 }, updatedAt: serverTimestamp(), updatedBy: 'owner1' }));
    await assertSucceeds(setDoc(doc(adminDb(), 'spa_settings/ai'), { enabled: false, model: 'gemini-2.5-flash', updatedAt: serverTimestamp(), updatedBy: 'admin1' }, { merge: true }));
    await assertSucceeds(setDoc(doc(adminDb(), 'spa_settings/watch'), { ackHash: 'abc', ackAt: serverTimestamp(), ackBy: 'admin1' }, { merge: true }));
    await assertFails(setDoc(doc(adminDb(), 'spa_settings/lain'), { x: 1 }));
    await assertFails(deleteDoc(doc(adminDb(), 'spa_settings/app')));
  });

  it('pengawal admin hanya untuk admin', async () => {
    await assertSucceeds(getDoc(doc(adminDb(), 'spa_private/guard')));
    await assertSucceeds(getDoc(doc(ownerDb(), 'spa_private/guard')));
    await assertFails(getDoc(doc(as('guruA'), 'spa_private/guard')));
    await assertFails(getDoc(doc(as('guruA', { email: 'owner@example.test.evil' }), 'spa_private/guard')));
  });
});

describe('spa_teachers', () => {
  it('guru mencipta profil sendiri sahaja (tanpa medan disabled)', async () => {
    await assertSucceeds(setDoc(doc(as('guruC'), 'spa_teachers/guruC'), teacherProfile('guruC', 'guruC@sekolah.test')));
    await assertFails(setDoc(doc(as('guruD'), 'spa_teachers/guruE'), teacherProfile('guruE', 'guruD@sekolah.test')));
    await assertFails(setDoc(doc(as('guruD'), 'spa_teachers/guruD'), { ...teacherProfile('guruD', 'guruD@sekolah.test'), disabled: false }));
    await assertFails(setDoc(doc(as('guruD'), 'spa_teachers/guruD'), teacherProfile('guruD', 'lain@sekolah.test')));
  });

  it('guru kemas kini profil sendiri, tidak boleh nyahsekat diri', async () => {
    await assertSucceeds(updateDoc(doc(as('guruA'), 'spa_teachers/guruA'), { name: 'Cikgu Aminah', schoolName: 'SK Seri', schoolLogo: PNG, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('guruA'), 'spa_teachers/guruA'), { disabled: false }));
    await assertFails(updateDoc(doc(as('guruA'), 'spa_teachers/guruB'), { name: 'x' }));
    await assertFails(updateDoc(doc(as('guruX'), 'spa_teachers/guruX'), { disabled: false }));
    await assertSucceeds(getDoc(doc(as('guruX'), 'spa_teachers/guruX')));
    await assertFails(getDoc(doc(as('guruA'), 'spa_teachers/guruB')));
  });

  it('admin menyenarai guru & menyekat, tetapi tidak mengubah profil', async () => {
    await assertSucceeds(getDocs(collection(adminDb(), 'spa_teachers')));
    await assertFails(getDocs(collection(as('guruA'), 'spa_teachers')));
    await assertSucceeds(updateDoc(doc(adminDb(), 'spa_teachers/guruB'), { disabled: true, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(adminDb(), 'spa_teachers/guruB'), { name: 'Diubah admin' }));
    await assertFails(deleteDoc(doc(adminDb(), 'spa_teachers/guruB')));
  });
});

describe('kelas & murid', () => {
  it('guru mengurus data sendiri sahaja', async () => {
    const db = as('guruA');
    await assertSucceeds(setDoc(doc(db, 'spa_teachers/guruA/spa_classes/k1'), klass('guruA')));
    await assertSucceeds(setDoc(doc(db, 'spa_teachers/guruA/spa_students/m2'), student('guruA')));
    await assertSucceeds(updateDoc(doc(db, 'spa_teachers/guruA/spa_students/m1'), { 'results.r_2026_uasa': { year: 2026, exam: 'UASA', subjects: { bm: { mark: 80, tp: 5 } } }, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db, 'spa_teachers/guruA/spa_students/m1'), { 'results.r_2026_uasa': deleteField(), updatedAt: serverTimestamp() }));
    await assertSucceeds(getDocs(collection(db, 'spa_teachers/guruA/spa_students')));
    await assertSucceeds(deleteDoc(doc(db, 'spa_teachers/guruA/spa_students/m2')));
    await assertFails(getDocs(collection(as('guruB'), 'spa_teachers/guruA/spa_students')));
    await assertFails(setDoc(doc(as('guruB'), 'spa_teachers/guruA/spa_students/m3'), student('guruA')));
    await assertFails(setDoc(doc(db, 'spa_teachers/guruA/spa_students/m4'), student('guruB')));
    await assertFails(setDoc(doc(db, 'spa_teachers/guruA/spa_students/m5'), student('guruA', { hack: 1 })));
    await assertFails(setDoc(doc(db, 'spa_teachers/guruA/spa_classes/k2'), klass('guruA', { level: 'universiti' })));
  });

  it('guru disekat tidak boleh menulis atau membaca murid', async () => {
    const db = as('guruX');
    await assertFails(setDoc(doc(db, 'spa_teachers/guruX/spa_students/m10'), student('guruX')));
    await assertFails(updateDoc(doc(db, 'spa_teachers/guruX/spa_students/m9'), { name: 'Baharu', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(db, 'spa_teachers/guruX/spa_students/m9')));
    await assertFails(getDocs(collection(db, 'spa_teachers/guruX/spa_students')));
    await assertSucceeds(getDocs(collection(adminDb(), 'spa_teachers/guruX/spa_students')));
  });

  it('import besar: 450 murid dalam satu batch', async () => {
    const db = as('guruA');
    const batch = writeBatch(db);
    for (let i = 0; i < 450; i++) batch.set(doc(db, `spa_teachers/guruA/spa_students/b${i}`), student('guruA', { name: `Murid ${i}`, results: { r_2026_uasa: { year: 2026, subjects: { bm: { mark: i % 100, tp: (i % 6) + 1 } } } } }));
    await assertSucceeds(batch.commit());
  });

  it('admin: kiraan collection group; guru: ditolak', async () => {
    await assertSucceeds(getCountFromServer(collectionGroup(adminDb(), 'spa_students')));
    await assertSucceeds(getCountFromServer(collectionGroup(adminDb(), 'spa_classes')));
    await assertFails(getCountFromServer(collectionGroup(as('guruA'), 'spa_students')));
  });

  it('rules spa_ tidak membuka koleksi aplikasi lain', async () => {
    await assertFails(getDoc(doc(adminDb(), 'products/p1')));
    await assertFails(getDoc(doc(as('guruA'), 'products/p1')));
  });
});

describe('fail rules', () => {
  it('fragmen tidak mengandungi e-mel peribadi', () => {
    const frag = fs.readFileSync(path.resolve(__dirname, '../../firebase/firestore.spa.rules'), 'utf8');
    if (/@/.test(frag.replace(/\/\/.*$/gm, ''))) throw new Error('Fragmen mengandungi e-mel');
  });
});
