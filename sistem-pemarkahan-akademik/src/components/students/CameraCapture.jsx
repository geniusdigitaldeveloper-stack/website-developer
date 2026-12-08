import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, SwitchCamera, Trash2, Check, ImagePlus, AlertTriangle } from 'lucide-react';
import Modal from '../ui/Modal.jsx';

/**
 * Kamera dalam pelayar (getUserMedia) untuk laptop/PC/tablet.
 * Pada telefon, input fail dengan capture="environment" digunakan (kamera asli, lebih tajam).
 */
export default function CameraCapture({ open, onClose, onDone, onFallback }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facing, setFacing] = useState('environment');
  const [error, setError] = useState('');
  const [shots, setShots] = useState([]);
  const [flash, setFlash] = useState(false);
  const [ready, setReady] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stop();
      return undefined;
    }
    let cancelled = false;
    (async () => {
      setError('');
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
        stop();
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setReady(true);
        }
      } catch (e) {
        setError(e?.name === 'NotAllowedError' ? 'Akses kamera ditolak. Benarkan kamera dalam tetapan pelayar, atau pilih gambar daripada galeri.' : 'Kamera tidak tersedia pada peranti/pelayar ini.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, facing, stop]);

  useEffect(() => () => stop(), [stop]);

  const snap = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    c.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `kamera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setShots((s) => [...s, { file, url: URL.createObjectURL(blob) }]);
      },
      'image/jpeg',
      0.92
    );
  };

  const finish = () => {
    const files = shots.map((s) => s.file);
    stop();
    onDone(files);
    setShots([]);
  };

  const close = () => {
    stop();
    shots.forEach((s) => URL.revokeObjectURL(s.url));
    setShots([]);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Imbas dengan Kamera"
      subtitle="Letakkan senarai markah rata, cukup cahaya dan penuhi bingkai. Boleh ambil beberapa gambar (setiap muka surat)."
      icon={Camera}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={close}>
            Batal
          </button>
          <button type="button" className="btn btn-wine" disabled={!shots.length} onClick={finish}>
            <Check size={16} /> Proses {shots.length ? `(${shots.length})` : ''}
          </button>
        </>
      }
    >
      {error ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-amber-50/90 p-6 text-center text-sm text-amber-900">
          <AlertTriangle size={26} />
          <p>{error}</p>
          {onFallback && (
            <button type="button" className="btn btn-wine btn-sm" onClick={onFallback}>
              <ImagePlus size={15} /> Pilih / ambil gambar
            </button>
          )}
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={videoRef} playsInline muted autoPlay className="aspect-[4/3] w-full object-cover" />
          {/* panduan bingkai */}
          <div className="pointer-events-none absolute inset-5 rounded-xl border-2 border-dashed border-white/60" />
          <AnimatePresence>{flash && <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />}</AnimatePresence>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-6 bg-gradient-to-t from-black/60 to-transparent p-4">
            <button type="button" className="btn btn-icon btn-ghost text-white" onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))} aria-label="Tukar kamera">
              <SwitchCamera size={20} />
            </button>
            <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={snap} disabled={!ready} className="grid h-16 w-16 place-items-center rounded-full border-4 border-white bg-white/30 disabled:opacity-50" aria-label="Ambil gambar">
              <span className="h-11 w-11 rounded-full bg-white" />
            </motion.button>
            <span className="w-10" />
          </div>
        </div>
      )}
      {shots.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {shots.map((s, i) => (
            <div key={s.url} className="relative shrink-0">
              <img src={s.url} alt={`Gambar ${i + 1}`} className="h-20 w-28 rounded-xl object-cover" />
              <button
                type="button"
                className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"
                onClick={() => {
                  URL.revokeObjectURL(s.url);
                  setShots((x) => x.filter((y) => y !== s));
                }}
                aria-label="Buang gambar"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
