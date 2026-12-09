import { useState } from 'react';
import { useResetOnOpen } from '../../lib/useResetOnOpen.js';
import { UserCog, Save } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { TextField, SelectField, TextArea } from '../ui/Field.jsx';
import { Spinner } from '../ui/Misc.jsx';
import { useToast } from '../ui/Toast.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useData } from '../../context/DataContext.jsx';
import { updateStudentInfo } from '../../lib/store.js';
import { stageLabel } from '../../lib/kpm.js';

export default function StudentInfoModal({ open, onClose, student }) {
  const { uid } = useAuth();
  const { classes } = useData();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', ic: '', gender: '', classId: '', notes: '' });
  const [busy, setBusy] = useState(false);
  useResetOnOpen(open && !!student, student?.id, () => setForm({ name: student.name || '', ic: student.ic || '', gender: student.gender || '', classId: student.classId || '', notes: student.notes || '' }));
  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const status = await updateStudentInfo(uid, student.id, form);
      toast.saved(status, 'Maklumat murid dikemas kini');
      onClose();
    } catch (err) {
      toast.error(`Gagal menyimpan: ${err?.message || err}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Maklumat murid" icon={UserCog} size="sm">
      <form onSubmit={save} className="space-y-3">
        <TextField label="Nama penuh" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={!form.name.trim() ? 'Nama diperlukan' : undefined} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="No. KP / MyKid" value={form.ic} onChange={(e) => setForm({ ...form, ic: e.target.value })} inputMode="numeric" />
          <SelectField label="Jantina" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
            <option value="">—</option>
            <option value="L">Lelaki</option>
            <option value="P">Perempuan</option>
          </SelectField>
        </div>
        <SelectField label="Kelas" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
          <option value="">Tanpa kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {stageLabel(c.stage)} · {c.year}
            </option>
          ))}
        </SelectField>
        <TextArea label="Catatan guru (pilihan)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-wine" disabled={busy || !form.name.trim()}>
            {busy ? <Spinner size={16} /> : <Save size={16} />} Simpan
          </button>
        </div>
      </form>
    </Modal>
  );
}
