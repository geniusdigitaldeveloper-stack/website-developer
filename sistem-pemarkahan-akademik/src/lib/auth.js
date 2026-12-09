// Pengesahan guru & admin
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  EmailAuthProvider,
  linkWithCredential,
  updatePassword,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  updateProfile,
  signOut
} from 'firebase/auth';
import { doc, getDoc, getDocFromServer, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, COL } from '../firebase.js';

const MSG = {
  'auth/invalid-email': 'Format e-mel tidak sah.',
  'auth/user-not-found': 'Akaun tidak dijumpai. Sila daftar dahulu.',
  'auth/wrong-password': 'Kata laluan salah.',
  'auth/invalid-credential': 'E-mel atau kata laluan salah.',
  'auth/invalid-login-credentials': 'E-mel atau kata laluan salah.',
  'auth/email-already-in-use': 'E-mel ini sudah didaftarkan. Sila log masuk (atau guna "Log masuk dengan Google").',
  'auth/weak-password': 'Kata laluan terlalu lemah (sekurang-kurangnya 8 aksara, huruf dan nombor).',
  'auth/password-does-not-meet-requirements': 'Kata laluan tidak memenuhi syarat keselamatan projek (guna huruf besar, kecil, nombor & simbol).',
  'auth/too-many-requests': 'Terlalu banyak percubaan. Sila cuba sebentar lagi.',
  'auth/network-request-failed': 'Tiada sambungan internet. Sila semak rangkaian anda.',
  'auth/popup-closed-by-user': 'Tetingkap Google ditutup sebelum selesai.',
  'auth/cancelled-popup-request': 'Permintaan log masuk dibatalkan.',
  'auth/popup-blocked': 'Pop-up disekat pelayar. Sila benarkan pop-up atau cuba lagi.',
  'auth/unauthorized-domain': 'Domain ini belum dibenarkan untuk log masuk Google. Admin perlu menambahnya di Firebase Console → Authentication → Settings → Authorized domains.',
  'auth/operation-not-allowed': 'Kaedah log masuk ini belum diaktifkan dalam Firebase Console (Authentication → Sign-in method).',
  'auth/requires-recent-login': 'Sila log masuk semula untuk meneruskan tindakan ini.',
  'auth/credential-already-in-use': 'Kelayakan ini sudah digunakan oleh akaun lain.',
  'auth/account-exists-with-different-credential': 'E-mel ini didaftar dengan kaedah lain. Log masuk menggunakan kaedah asal dahulu.',
  'auth/user-disabled': 'Akaun ini telah dinyahaktifkan.',
  'auth/missing-password': 'Sila masukkan kata laluan.',
  'permission-denied': 'Akses ditolak oleh peraturan keselamatan.',
  unavailable: 'Pelayan tidak dapat dicapai. Data akan disegerak apabila talian pulih.'
};

export function authMessage(err) {
  const code = err?.code || '';
  return MSG[code] || (err?.message ? `Ralat: ${err.message.replace(/^Firebase:\s*/i, '')}` : 'Ralat tidak diketahui.');
}

export function passwordProblems(pw) {
  const p = String(pw || '');
  const out = [];
  if (p.length < 8) out.push('Sekurang-kurangnya 8 aksara');
  if (!/[A-Za-z]/.test(p)) out.push('Mengandungi huruf');
  if (!/\d/.test(p)) out.push('Mengandungi nombor');
  return out;
}

export function passwordStrength(pw) {
  const p = String(pw || '');
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(4, s);
}

export function hasPasswordProvider(user) {
  return !!user?.providerData?.some((p) => p.providerId === 'password');
}

export function teacherRef(uid) {
  return doc(db, COL.teachers, uid);
}

// Panggilan serentak (pendaftaran + onAuthStateChanged) disusun satu demi satu supaya profil tidak
// dicipta dua kali (cipta kedua = "update" penuh yang ditolak oleh rules).
const inflight = new Map();
let registering = null;

/** Cipta profil guru jika belum ada; kemas kini masa log masuk jika sudah ada. */
export async function ensureTeacherProfile(user, extra = {}) {
  // Semasa pendaftaran e-mel, tunggu profil (dengan nama penuh) dicipta oleh pendaftaran itu sendiri
  if (registering && !extra.fromRegister) await registering.catch(() => {});
  const key = user.uid;
  const prev = inflight.get(key) || Promise.resolve();
  const p = prev.catch(() => {}).then(() => ensureTeacherProfileOnce(user, extra));
  inflight.set(key, p);
  p.catch(() => {}).finally(() => {
    if (inflight.get(key) === p) inflight.delete(key);
  });
  return p;
}

async function ensureTeacherProfileOnce(user, extra = {}) {
  const ref = teacherRef(user.uid);
  let snap = null;
  try {
    snap = await getDoc(ref);
  } catch {
    snap = null;
  }
  if (!snap || !snap.exists()) {
    const data = {
      uid: user.uid,
      email: user.email || '',
      name: (extra.name || user.displayName || (user.email || '').split('@')[0] || 'Guru').slice(0, 80),
      schoolName: '',
      schoolLogo: '',
      phone: '',
      passwordSet: hasPasswordProvider(user),
      provider: user.providerData?.[0]?.providerId || 'password',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp()
    };
    try {
      await setDoc(ref, data);
    } catch (e) {
      // Profil sebenarnya sudah wujud (cth. semakan awal gagal kerana luar talian): kemas kini masa log masuk sahaja
      if (e?.code !== 'permission-denied') throw e;
      await updateDoc(ref, { lastLoginAt: serverTimestamp() });
    }
    return data;
  }
  const cur = snap.data();
  const patch = { lastLoginAt: serverTimestamp() };
  if (hasPasswordProvider(user) && !cur.passwordSet) patch.passwordSet = true;
  updateDoc(ref, patch).catch(() => {});
  return cur;
}

export async function registerWithEmail({ name, email, password }) {
  let done;
  registering = new Promise((r) => (done = r));
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    try {
      await updateProfile(cred.user, { displayName: name.trim() });
    } catch {
      /* tidak kritikal */
    }
    await ensureTeacherProfile(cred.user, { name: name.trim(), fromRegister: true });
    return cred.user;
  } finally {
    done();
    registering = null;
  }
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

function googleProvider() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  return p;
}

/** Log masuk Google: pilih akaun dalam peranti (pop-up), jatuh balik ke redirect pada peranti yang menyekat pop-up. */
export async function loginWithGoogle() {
  try {
    const cred = await signInWithPopup(auth, googleProvider());
    return cred.user;
  } catch (e) {
    if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment' || e?.code === 'auth/web-storage-unsupported') {
      await signInWithRedirect(auth, googleProvider());
      return null;
    }
    throw e;
  }
}

export async function completeRedirect() {
  try {
    const res = await getRedirectResult(auth);
    return res?.user || null;
  } catch (e) {
    return Promise.reject(e);
  }
}

/** Guru yang log masuk dengan Google WAJIB mencipta kata laluan (dipautkan pada akaun yang sama). */
export async function createPasswordForCurrentUser(password) {
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error('Tiada pengguna log masuk.');
  const cred = EmailAuthProvider.credential(user.email, password);
  try {
    await linkWithCredential(user, cred);
  } catch (e) {
    if (e?.code === 'auth/provider-already-linked') {
      await updatePassword(user, password);
    } else if (e?.code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider());
      await linkWithCredential(user, cred);
    } else if (e?.code === 'auth/email-already-in-use') {
      // E-mel itu milik akaun INI sendiri (log masuk Google): tetapkan kata laluan terus pada akaun semasa.
      try {
        await updatePassword(user, password);
      } catch (e2) {
        if (e2?.code !== 'auth/requires-recent-login') throw e2;
        await reauthenticateWithPopup(user, googleProvider());
        await updatePassword(user, password);
      }
    } else throw e;
  }
  await user.reload();
  if (!hasPasswordProvider(auth.currentUser)) {
    throw Object.assign(new Error('Kata laluan belum dapat dipautkan pada akaun ini. Sila log keluar, log masuk semula dengan Google dan cuba lagi.'), { code: 'spa/password-not-linked' });
  }
  await updateDoc(teacherRef(user.uid), { passwordSet: true, updatedAt: serverTimestamp() }).catch(async () => {
    await ensureTeacherProfile(user);
  });
  return auth.currentUser;
}

export async function changePassword(currentPassword, newPassword) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Tiada pengguna log masuk.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
  await updatePassword(user, newPassword);
}

export function resetPassword(email) {
  return sendPasswordResetEmail(auth, email.trim());
}

export function logout() {
  return signOut(auth);
}

/** Semak status admin (dokumen pengawal spa_private/guard hanya boleh dibaca admin). */
export async function checkIsAdmin() {
  if (!auth.currentUser) return false;
  try {
    await getDocFromServer(doc(db, COL.private, 'guard'));
    return true;
  } catch {
    return false;
  }
}
