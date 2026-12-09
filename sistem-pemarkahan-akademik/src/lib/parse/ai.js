// Imbasan AI (pilihan) melalui Firebase AI Logic — Gemini Developer API.
// Diaktifkan oleh admin (spa_settings/ai). Jika gagal, sistem guna OCR biasa.
// NOTA PRIVASI: data imej dihantar ke Google Gemini. Admin perlu menilai
// polisi data sekolah/PDPA sebelum mengaktifkan.
import { app } from '../../firebase.js';
import { detectTable } from './detect.js';

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

const PROMPT = `Anda pembantu guru di Malaysia. Ekstrak SEMUA baris murid daripada jadual markah dalam imej/dokumen ini.
Untuk setiap murid pulangkan: nama penuh (eja tepat seperti dalam imej), No. KP jika ada, dan bagi setiap mata pelajaran: markah peperiksaan (nombor), gred (huruf) dan Tahap Penguasaan TP (integer 1-6) jika ada.
Jangan reka data. Jika tiada nilai, tinggalkan kosong. Jangan masukkan baris jumlah/purata.`;

export async function aiExtractFromFile(file, opts = {}) {
  const { getAI, getGenerativeModel, GoogleAIBackend, Schema } = await import('firebase/ai');
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const schema = Schema.object({
    properties: {
      students: Schema.array({
        items: Schema.object({
          properties: {
            name: Schema.string(),
            ic: Schema.string(),
            subjects: Schema.array({
              items: Schema.object({
                properties: { subject: Schema.string(), mark: Schema.number(), grade: Schema.string(), tp: Schema.integer() },
                optionalProperties: ['mark', 'grade', 'tp']
              })
            })
          },
          optionalProperties: ['ic']
        })
      })
    }
  });
  const model = getGenerativeModel(ai, {
    model: opts.ai?.model || 'gemini-2.5-flash',
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 }
  });
  const data = await fileToBase64(file);
  const res = await model.generateContent([PROMPT, { type: 'inlineData', inlineData: { data, mimeType: file.type || 'image/jpeg' } }]);
  const json = JSON.parse(res.response.text());
  const students = Array.isArray(json?.students) ? json.students : [];
  if (!students.length) return null;
  // Tukar kepada grid: Nama | No KP | <Subjek> Markah | <Subjek> Gred | <Subjek> TP
  const subjects = [];
  for (const s of students) for (const x of s.subjects || []) if (x?.subject && !subjects.includes(x.subject)) subjects.push(x.subject);
  const header = ['Nama', 'No KP'];
  for (const s of subjects) header.push(`${s} Markah`, `${s} Gred`, `${s} TP`);
  const rows = [header];
  for (const st of students) {
    const row = [st.name || '', st.ic || ''];
    for (const s of subjects) {
      const v = (st.subjects || []).find((x) => x.subject === s) || {};
      row.push(v.mark ?? '', v.grade ?? '', v.tp ?? '');
    }
    rows.push(row);
  }
  const d = detectTable(rows, { defaultSubjectName: opts.defaultSubjectName, sourceLabel: `${file.name} (AI)` });
  d.warnings = [...(d.warnings || []), 'Diekstrak oleh AI (Gemini). Sila semak setiap nama & markah sebelum menyimpan.'];
  return d;
}
