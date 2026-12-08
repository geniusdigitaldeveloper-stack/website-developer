import { useEffect, useState } from 'react';
import { Layers, Save } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { TextField, SelectField } from '../ui/Field.jsx';
import { Segmented, Spinner } from '../ui/Misc.jsx';
import { useToast } from '../ui/Toast.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useData } from '../../context/DataContext.jsx';
import { createClass, updateClass } from '../../lib/store.js';
import { STAGES } from '../../lib/kpm.js';
import { navigate } from '../../lib/router.js';

/** Cipta / edit kelas. Nama kelas boleh dibiarkan kosong (diberi peringatan). */
export default function ClassFormModal({ open, onClose, cls = null, defaultLevel = 'rendah', goToNew = true }) {
  const { uid } = useAuth();
  const { teacher } = useData();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', level: defaultLevel, stage: 'Y1', year: new Date().getFullYear(), schoolName: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    if (cls) setForm({ name: cls.name || '', level: cls.level || 'rendah', stage: cls.stage || 'Y1', year: cls.year || new Date().getFullYear(), schoolName: cls.schoolName || '' });
    else setForm({ name: '', level: defaultLevel, stage: STAGES[defaultLevel][0].id, year: new Date().getFullYear(), schoolName: teacher?.schoolName || '' });
  }, [open, cls, defaultLevel, teacher]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (cls) {
        const status = await updateClass(uid, cls.id, form);
        toast.saved(status, 'Kelas dikemas kini');
        onClose();
      } else {
        const res = await createClass(uid, form);
        toast.saved(res.status, 'Kelas dicipta');
        onClose();
        if (goToNew) navigate(`/kelas/${res.id}`);
      }
    } catch (err) {
      toast.error(`Gagal menyimpan kelas: ${err?.message || err}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={cls ? 'Edit kelas' : 'Kelas baharu'} subtitle="Pilih peringkat & tahap supaya gred dikira dengan skim KPM yang betul." icon={Layers} size="sm">
      <form onSubmit={save} className="space-y-3">
        <Segmented
          value={form.level}
          onChange={(lv) => setForm({ ...form, level: lv, stage: STAGES[lv].some((s) => s.id === form.stage) ? form.stage : STAGES[lv][0].id })}
          options={[
            { value: 'rendah', label: 'Sekolah Rendah' },
            { value: 'menengah', label: 'Sekolah Menengah' }
          ]}
          size="sm"
        />
        <TextField label="Nama kelas" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={form.level === 'menengah' ? 'cth. 4 Sains 1' : 'cth. 5 Bestari'} hint="Boleh diisi kemudian." data-autofocus />
        <div className="grid grid-cols-2 gap-3">
          <SelectField label={form.level === 'menengah' ? 'Tingkatan' : 'Tahun'} value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
            {STAGES[form.level].map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </SelectField>
          <TextField label="Tahun akademik" type="number" inputMode="numeric" min="2000" max="2100" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
        </div>
        <TextField label="Nama sekolah (pilihan)" value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} placeholder="Ikut profil guru jika kosong" />
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-wine" disabled={busy}>
            {busy ? <Spinner size={16} /> : <Save size={16} />} Simpan
          </button>
        </div>
      </form>
    </Modal>
  );
}
