import { useState } from 'react';
import { useResetOnOpen } from '../../lib/useResetOnOpen.js';
import { School, Save } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { TextField } from '../ui/Field.jsx';
import { Spinner } from '../ui/Misc.jsx';
import { useToast } from '../ui/Toast.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useData } from '../../context/DataContext.jsx';
import { updateTeacher } from '../../lib/store.js';

/** Edit nama guru & nama sekolah (boleh dilangkau — tidak wajib). */
export default function ProfileModal({ open, onClose }) {
  const { uid } = useAuth();
  const { teacher } = useData();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', schoolName: '' });
  const [busy, setBusy] = useState(false);
  useResetOnOpen(open, 'profil', () => setForm({ name: teacher?.name || '', schoolName: teacher?.schoolName || '' }));
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const status = await updateTeacher(uid, { name: form.name.trim(), schoolName: form.schoolName.trim() });
      toast.saved(status, 'Profil dikemas kini');
      onClose();
    } catch (err) {
      toast.error(`Gagal menyimpan: ${err?.message || err}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Maklumat guru & sekolah" subtitle="Dipaparkan pada laporan & cetakan. Boleh diubah bila-bila masa." icon={School} size="sm">
      <form onSubmit={save} className="space-y-3">
        <TextField label="Nama guru" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
        <TextField label="Nama sekolah" value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} placeholder="cth. SK Taman Melati" data-autofocus />
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Nanti
          </button>
          <button type="submit" className="btn btn-wine" disabled={busy}>
            {busy ? <Spinner size={16} /> : <Save size={16} />} Simpan
          </button>
        </div>
      </form>
    </Modal>
  );
}
