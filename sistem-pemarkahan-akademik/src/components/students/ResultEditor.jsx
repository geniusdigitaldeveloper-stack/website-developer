import { useEffect, useMemo, useState } from 'react';
import { ClipboardEdit, Plus, Trash2, Save } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { GradeBadge, Spinner } from '../ui/Misc.jsx';
import { useToast } from '../ui/Toast.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useData } from '../../context/DataContext.jsx';
import { buildResult, resultIdFor, saveResult, deleteResult } from '../../lib/store.js';
import { STAGES, EXAM_PRESETS, LEVELS, schemeForStage, gradeFor, toPercent, levelOfStage } from '../../lib/kpm.js';
import { SUBJECTS, SUBJECT_SUGGESTIONS, subjectKeyFor, subjectDisplayName, subjectByKey } from '../../lib/subjects.js';
import { parseNumber, uid as makeId } from '../../lib/text.js';

function rowsFromResult(result) {
  return Object.entries(result?.subjects || {})
    .map(([key, s]) => ({ id: makeId('r'), key, name: s.name || key, mark: s.mark ?? null, markText: s.mark ?? '', full: s.full || 100, tp: s.tp ?? null, grade: s.grade || null, order: s.order ?? 999 }))
    .sort((a, b) => a.order - b.order);
}

/** Tambah / edit satu keputusan peperiksaan (markah & TP berasingan). */
export default function ResultEditor({ open, onClose, student, resultId = null }) {
  const { uid } = useAuth();
  const { classById, grading } = useData();
  const toast = useToast();
  const existing = resultId ? student?.results?.[resultId] : null;
  const cls = classById[student?.classId];
  const [meta, setMeta] = useState({ year: new Date().getFullYear(), exam: 'UASA', stage: 'Y1' });
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setMeta({ year: existing.year, exam: existing.exam, stage: existing.stage || cls?.stage || 'Y1' });
      setRows(rowsFromResult(existing));
    } else {
      const stage = cls?.stage || 'Y1';
      const level = levelOfStage(stage) || 'rendah';
      setMeta({ year: cls?.year || new Date().getFullYear(), exam: /^F[45]$/.test(stage) ? 'Peperiksaan Akhir Tahun (PAT)' : 'UASA', stage });
      setRows(SUBJECT_SUGGESTIONS[level].slice(0, 5).map((k, i) => ({ id: makeId('r'), key: k, name: subjectByKey(k).name, mark: null, markText: '', full: 100, tp: null, grade: null, order: i })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resultId]);

  const scheme = useMemo(() => schemeForStage(meta.stage, grading), [meta.stage, grading]);
  const level = levelOfStage(meta.stage) || 'rendah';
  const setRow = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const keys = rows.map((r) => subjectKeyFor(r.name));
  const dup = keys.some((k, i) => keys.indexOf(k) !== i);
  const bad = rows.some((r) => r.mark !== null && (r.mark < 0 || r.mark > (r.full || 100)));
  const validYear = Number(meta.year) >= 2000 && Number(meta.year) <= 2100;

  const save = async () => {
    if (dup || bad || !validYear || !meta.exam.trim()) return;
    setBusy(true);
    try {
      const subjects = {};
      rows.forEach((r, i) => {
        if (!r.name.trim()) return;
        const key = subjectKeyFor(r.name);
        subjects[key] = { name: subjectDisplayName(r.name) || r.name.trim(), mark: r.mark, full: r.full || 100, tp: r.tp, grade: r.mark === null ? r.grade : null, order: i };
      });
      const rid = resultIdFor(meta.year, meta.exam);
      const result = buildResult({ year: meta.year, exam: meta.exam.trim(), stage: meta.stage, classId: student.classId, className: cls?.name || '', subjects, source: 'manual' });
      const status = await saveResult(uid, student.id, rid, result);
      if (resultId && resultId !== rid) await deleteResult(uid, student.id, resultId);
      toast.saved(status, 'Keputusan disimpan');
      onClose();
    } catch (e) {
      toast.error(`Gagal menyimpan: ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Edit keputusan' : 'Tambah keputusan'}
      subtitle={student?.name}
      icon={ClipboardEdit}
      size="lg"
      footer={
        <>
          {(dup || bad) && <span className="mr-auto text-xs font-medium text-red-700">{dup ? 'Subjek berulang. ' : ''}{bad ? 'Ada markah di luar julat.' : ''}</span>}
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="button" className="btn btn-wine" onClick={save} disabled={busy || dup || bad || !validYear || !meta.exam.trim()}>
            {busy ? <Spinner size={16} /> : <Save size={16} />} Simpan
          </button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <span className="label">Peringkat</span>
          <select className="field" value={level} onChange={(e) => setMeta({ ...meta, stage: STAGES[e.target.value][0].id })}>
            {Object.entries(LEVELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="label">Tahun / Tingkatan</span>
          <select className="field" value={meta.stage} onChange={(e) => setMeta({ ...meta, stage: e.target.value })}>
            {STAGES[level].map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="label">Tahun akademik</span>
          <input className="field" type="number" inputMode="numeric" value={meta.year} onChange={(e) => setMeta({ ...meta, year: e.target.value })} />
        </div>
        <div>
          <span className="label">Peperiksaan</span>
          <input className="field" list="re-exams" value={meta.exam} onChange={(e) => setMeta({ ...meta, exam: e.target.value })} />
          <datalist id="re-exams">
            {EXAM_PRESETS.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </div>
      </div>
      <p className="mt-2 text-xs text-ink-mute">
        Skim gred: <b>{scheme.name}</b>. Markah peperiksaan & TP disimpan berasingan — TP tidak mempengaruhi gred peperiksaan.
      </p>
      <div className="scroll-thin mt-3 overflow-x-auto rounded-2xl border border-white/70 bg-white/50">
        <table className="tbl min-w-[36rem]">
          <thead>
            <tr>
              <th>Subjek</th>
              <th className="text-center">Markah</th>
              <th className="text-center">Penuh</th>
              <th className="text-center">Gred</th>
              <th className="text-center">TP</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isBad = r.mark !== null && (r.mark < 0 || r.mark > (r.full || 100));
              const pct = r.mark !== null && !isBad ? toPercent(r.mark, r.full || 100) : null;
              const band = pct !== null ? gradeFor(pct, scheme) : null;
              return (
                <tr key={r.id}>
                  <td>
                    <input className="cell-input !min-w-[11rem] !text-left" list="re-subjects" value={r.name} onChange={(e) => setRow(r.id, { name: e.target.value })} aria-label="Subjek" />
                  </td>
                  <td>
                    <input className={`cell-input ${isBad ? 'bad' : ''}`} inputMode="decimal" value={r.markText} placeholder="–" onChange={(e) => setRow(r.id, { markText: e.target.value, mark: parseNumber(e.target.value) })} aria-label={`Markah ${r.name}`} />
                  </td>
                  <td>
                    <input className="cell-input !w-16 !min-w-0" type="number" inputMode="numeric" value={r.full} onChange={(e) => setRow(r.id, { full: Math.max(1, Number(e.target.value) || 100) })} aria-label="Markah penuh" />
                  </td>
                  <td className="text-center">{band ? <GradeBadge grade={band.grade} scheme={scheme} /> : r.grade ? <span className="text-xs font-bold">{r.grade}</span> : '–'}</td>
                  <td>
                    <select className="cell-input !min-w-[4.5rem]" value={r.tp ?? ''} onChange={(e) => setRow(r.id, { tp: e.target.value ? Number(e.target.value) : null })} aria-label={`TP ${r.name}`}>
                      <option value="">–</option>
                      {[1, 2, 3, 4, 5, 6].map((t) => (
                        <option key={t} value={t}>
                          TP{t}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button type="button" className="btn btn-icon btn-sm !h-8 !min-h-0 !w-8 text-red-600 hover:bg-red-50" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} aria-label={`Buang ${r.name}`}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <datalist id="re-subjects">
          {SUBJECTS.map((s) => (
            <option key={s.key} value={s.name} />
          ))}
        </datalist>
      </div>
      <button type="button" className="btn btn-sm btn-outline mt-3" onClick={() => setRows((rs) => [...rs, { id: makeId('r'), key: '', name: '', mark: null, markText: '', full: 100, tp: null, grade: null, order: rs.length }])}>
        <Plus size={14} /> Tambah subjek
      </button>
    </Modal>
  );
}
