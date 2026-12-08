import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FileSpreadsheet, FolderOpen, Camera, Images, UserPlus, Sparkles } from 'lucide-react';
import ImportFlow from './ImportFlow.jsx';
import CameraCapture from './CameraCapture.jsx';
import { ACCEPT_EXCEL, ACCEPT_ANY } from '../../lib/parse/sources.js';
import { item } from '../ui/motion.js';

const isTouch = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

const BUTTONS = [
  { id: 'excel', label: 'Fail Excel', sub: 'XLS, XLSX, CSV, ODS', icon: FileSpreadsheet, tone: 'from-emerald-500 to-emerald-700' },
  { id: 'device', label: 'Fail dari Peranti', sub: 'PDF, Word, gambar, teks…', icon: FolderOpen, tone: 'from-sky-500 to-indigo-600' },
  { id: 'camera', label: 'Kamera', sub: 'Imbas kertas markah', icon: Camera, tone: 'from-wine-500 to-wine-800' },
  { id: 'gallery', label: 'Galeri Gambar', sub: 'Pilih satu atau banyak', icon: Images, tone: 'from-amber-500 to-orange-600' }
];

/**
 * Bahagian "Tambah Murid" — SENTIASA ada. 4 butang + tambah manual.
 * Tidak wajib ada kelas/logo terlebih dahulu.
 */
export default function AddStudentsPanel({ preset = {}, onDone, title = 'Tambah Murid & Markah', compact = false }) {
  const excelRef = useRef(null);
  const deviceRef = useRef(null);
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const [files, setFiles] = useState(null);
  const [manual, setManual] = useState(false);
  const [open, setOpen] = useState(false);
  const [camOpen, setCamOpen] = useState(false);

  const start = (list) => {
    const arr = [...(list || [])].filter(Boolean);
    if (!arr.length) return;
    setManual(false);
    setFiles(arr);
    setOpen(true);
  };

  const click = (id) => {
    if (id === 'excel') excelRef.current?.click();
    else if (id === 'device') deviceRef.current?.click();
    else if (id === 'gallery') galleryRef.current?.click();
    else if (id === 'camera') {
      if (!isTouch() && navigator.mediaDevices?.getUserMedia) setCamOpen(true);
      else cameraRef.current?.click();
    }
  };

  const onPick = (e) => {
    start(e.target.files);
    e.target.value = '';
  };

  return (
    <motion.section variants={item} className={`glass-card rounded-3xl ${compact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'}`} aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Sparkles size={16} className="text-wine-600" /> {title}
          </h2>
          <p className="text-xs text-ink-mute">Auto-kesan nama murid, markah peperiksaan, gred & Tahap Penguasaan (TP). Semua format diterima.</p>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={() => {
            setFiles(null);
            setManual(true);
            setOpen(true);
          }}
        >
          <UserPlus size={15} /> Tambah manual
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {BUTTONS.map((b) => {
          const Icon = b.icon;
          return (
            <motion.button
              key={b.id}
              type="button"
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => click(b.id)}
              className="group flex items-center gap-3 rounded-2xl border border-white/70 bg-white/55 p-3 text-left shadow-sm transition-colors hover:bg-white/85 sm:p-3.5"
            >
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${b.tone} text-white shadow-md transition-transform group-hover:scale-105`}>
                <Icon size={20} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-tight text-ink">{b.label}</span>
                <span className="mt-0.5 block truncate text-[0.7rem] text-ink-mute">{b.sub}</span>
              </span>
            </motion.button>
          );
        })}
      </div>

      <input ref={excelRef} type="file" accept={ACCEPT_EXCEL} multiple hidden onChange={onPick} />
      <input ref={deviceRef} type="file" accept={ACCEPT_ANY} multiple hidden onChange={onPick} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
      <input ref={galleryRef} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={onPick} />

      <CameraCapture
        open={camOpen}
        onClose={() => setCamOpen(false)}
        onDone={(list) => {
          setCamOpen(false);
          start(list);
        }}
        onFallback={() => {
          setCamOpen(false);
          cameraRef.current?.click();
        }}
      />
      <ImportFlow open={open} onClose={() => setOpen(false)} files={files} manual={manual} preset={preset} onDone={onDone} />
    </motion.section>
  );
}
