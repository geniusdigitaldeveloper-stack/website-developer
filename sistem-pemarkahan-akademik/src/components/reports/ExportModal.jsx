import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { FileSpreadsheet, FileText, FileType2, Printer, Download, Table2, UserSquare2 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { Segmented, Spinner } from '../ui/Misc.jsx';
import { useToast } from '../ui/Toast.jsx';
import { useData } from '../../context/DataContext.jsx';
import { buildReportData } from '../../lib/export/common.js';
import { printReport } from '../../lib/export/print.js';
import { sortedResults } from '../../lib/analysis.js';

const FORMATS = [
  { id: 'xlsx', label: 'Excel', sub: '.xlsx', icon: FileSpreadsheet, tone: 'from-emerald-500 to-emerald-700' },
  { id: 'pdf', label: 'PDF', sub: '.pdf', icon: FileText, tone: 'from-red-500 to-rose-700' },
  { id: 'docx', label: 'Word', sub: '.docx', icon: FileType2, tone: 'from-sky-500 to-blue-700' },
  { id: 'print', label: 'Cetak', sub: 'Pencetak / Simpan PDF', icon: Printer, tone: 'from-wine-500 to-wine-800' }
];

export function examOptions(students) {
  const set = new Map();
  for (const s of students) for (const r of sortedResults(s)) set.set(`${r.year}|${r.exam}`, { year: Number(r.year), exam: r.exam });
  return [...set.values()].sort((a, b) => b.year - a.year || String(a.exam).localeCompare(String(b.exam)));
}

/** Pilih format & jenis laporan untuk murid terpilih, kemudian eksport/cetak. */
export default function ExportModal({ open, onClose, students = [], cls = null, defaultKind }) {
  const { grading, classById, teacher, app } = useData();
  const toast = useToast();
  const [kind, setKind] = useState(defaultKind || (students.length === 1 ? 'individual' : 'class'));
  const [examKey, setExamKey] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => {
    if (open) {
      setKind(defaultKind || (students.length === 1 ? 'individual' : 'class'));
      setExamKey('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const options = useMemo(() => examOptions(students), [students]);
  const filter = useMemo(() => {
    if (!examKey) return {};
    const [year, ...rest] = examKey.split('|');
    return { year: Number(year), exam: rest.join('|') };
  }, [examKey]);

  const run = async (fmt) => {
    if (!students.length) return;
    const items = buildReportData({ students, grading, classById, filter });
    const ctx = { items, grading, teacher, app, cls, filter, kind };
    if (fmt === 'print') {
      // mesti segerak dalam klik supaya tetingkap cetakan tidak disekat
      try {
        printReport(ctx);
      } catch (e) {
        toast.error(`Gagal mencetak: ${e?.message || e}`);
      }
      return;
    }
    setBusy(fmt);
    try {
      let name;
      if (fmt === 'xlsx') name = await (await import('../../lib/export/excel.js')).exportExcel(ctx);
      else if (fmt === 'pdf') name = await (await import('../../lib/export/pdf.js')).exportPdf(ctx);
      else if (fmt === 'docx') name = await (await import('../../lib/export/word.js')).exportWord(ctx);
      toast.success(`Fail dimuat turun: ${name}`);
    } catch (e) {
      console.error(e);
      toast.error(`Gagal mengeksport: ${e?.message || e}`);
    } finally {
      setBusy('');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Eksport & Cetak" subtitle={`${students.length} murid dipilih${cls ? ` · ${cls.name}` : ''}`} icon={Download} size="md">
      <div className="space-y-4">
        <div>
          <span className="label">Jenis laporan</span>
          <Segmented
            value={kind}
            onChange={setKind}
            size="sm"
            options={[
              { value: 'class', label: 'Senarai kelas (jadual)', icon: Table2 },
              { value: 'individual', label: 'Laporan individu', icon: UserSquare2 }
            ]}
          />
          <p className="mt-1.5 text-xs text-ink-mute">
            {kind === 'class' ? 'Satu jadual untuk semua murid terpilih: Bahagian 1 Peperiksaan & Bahagian 2 TP (berasingan), keputusan akhir & subjek fokus.' : 'Satu halaman setiap murid: % peperiksaan, % TP, graf tahun ke tahun, perbezaan naik/menurun & cadangan.'}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="exp-exam">
            Keputusan
          </label>
          <select id="exp-exam" className="field" value={examKey} onChange={(e) => setExamKey(e.target.value)}>
            <option value="">Terkini bagi setiap murid</option>
            {options.map((o) => (
              <option key={`${o.year}|${o.exam}`} value={`${o.year}|${o.exam}`}>
                {o.exam} {o.year}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {FORMATS.map((f) => (
            <motion.button key={f.id} type="button" whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} disabled={!!busy || !students.length} onClick={() => run(f.id)} className="flex flex-col items-center gap-2 rounded-2xl border border-white/70 bg-white/60 p-3 text-center shadow-sm hover:bg-white/90 disabled:opacity-50">
              <span className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br ${f.tone} text-white shadow-md`}>{busy === f.id ? <Spinner size={18} /> : <f.icon size={20} />}</span>
              <span className="text-sm font-bold text-ink">{f.label}</span>
              <span className="-mt-1.5 text-[0.65rem] text-ink-mute">{f.sub}</span>
            </motion.button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
