import { useState } from 'react';

/**
 * Isi semula borang TEPAT ketika modal dibuka (semasa render — tiada tetingkap nilai lalai),
 * dan JANGAN isi semula apabila data langsung (snapshot Firestore) berubah semasa guru menaip.
 * `key` berubah (cth. id kelas lain) juga mengisi semula.
 */
export function useResetOnOpen(open, key, reset) {
  const [prev, setPrev] = useState({ open: false, key: undefined });
  if (open && (!prev.open || prev.key !== key)) {
    setPrev({ open: true, key });
    reset();
  } else if (!open && prev.open) {
    setPrev({ open: false, key: undefined });
  }
}
