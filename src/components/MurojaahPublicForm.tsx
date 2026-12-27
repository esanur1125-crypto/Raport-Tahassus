import React, { useState } from 'react';
import {
  MurojaahClassLink,
  SchoolInfo,
  Student,
  JournalEntry,
  JournalType,
  JournalStatus
} from '../types';
import { JILID_OPTIONS, ROMAN_CLASS } from '../data/seedData';
import { CheckCircle2, BookOpenCheck, ArrowLeft, AlertCircle, Send } from 'lucide-react';

interface MurojaahPublicFormProps {
  link: MurojaahClassLink | null;
  code: string;
  school: SchoolInfo;
  students: Student[];
  surahList: string[];
  onSubmitEntry: (entry: Omit<JournalEntry, 'id'>) => void;
  onExit: () => void;
}

export const MurojaahPublicForm: React.FC<MurojaahPublicFormProps> = ({
  link,
  code,
  school,
  students,
  surahList,
  onSubmitEntry,
  onExit
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || 'manual');
  const [manualName, setManualName] = useState('');
  const [tanggal, setTanggal] = useState(todayStr);
  const [tipe, setTipe] = useState<JournalType>('murojaah');
  const [materi, setMateri] = useState(surahList[0] || 'An-Nas');
  const [ayatOrHalaman, setAyatOrHalaman] = useState('Ayat 1 - selesai');
  const [status, setStatus] = useState<JournalStatus>('Lancar');
  const [catatan, setCatatan] = useState('');
  const [submittedInfo, setSubmittedInfo] = useState<{
    nama: string;
    materi: string;
    tanggal: string;
    tipe: JournalType;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!link || !link.active) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex items-center justify-center p-4 font-body">
        <div className="max-w-md w-full bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-lg p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
            {link ? "Link Muroja'ah Nonaktif" : "Kode Link Tidak Ditemukan"}
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
            {link
              ? `Link muroja'ah untuk Kelas ${link.className} (kode ${code}) sedang dinonaktifkan oleh guru pengampu.`
              : `Kode "${code}" tidak cocok dengan kelas mana pun. Periksa kembali link atau QR code dari guru kelas.`}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-xl cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Aplikasi</span>
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    let studentId = '';
    let studentNama = '';

    if (selectedStudentId === 'manual' || !students.length) {
      if (!manualName.trim()) {
        setErrorMsg('Silakan isi nama lengkap siswa terlebih dahulu.');
        return;
      }
      studentId = `murojaah_${Date.now()}`;
      studentNama = manualName.trim().toUpperCase();
    } else {
      const st = students.find((s) => s.id === selectedStudentId);
      if (!st) {
        setErrorMsg('Silakan pilih nama siswa.');
        return;
      }
      studentId = st.id;
      studentNama = st.nama;
    }

    if (!materi.trim()) {
      setErrorMsg('Silakan isi nama surat atau jilid yang disetorkan.');
      return;
    }

    onSubmitEntry({
      studentId,
      studentNama,
      className: link.className,
      tanggal,
      tipe,
      surahOrJilid: materi.trim(),
      ayatOrHalaman: ayatOrHalaman.trim() || '-',
      nilai: null,
      status,
      catatan: catatan.trim() ? `[Via Link ${link.code}] ${catatan.trim()}` : `[Via Link ${link.code}]`,
      guru: school.guru
    });

    setSubmittedInfo({
      nama: studentNama,
      materi: materi.trim(),
      tanggal,
      tipe
    });
    setCatatan('');
    setManualName('');
  };

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 py-8 px-4 font-body">
      <div className="max-w-lg mx-auto space-y-4">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-emerald-800 dark:hover:text-emerald-400 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Aplikasi Utama</span>
        </button>

        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden">
          {/* Header */}
          <div className="bg-emerald-900 text-white p-6 text-center space-y-2">
            <div className="w-14 h-14 mx-auto flex items-center justify-center">
              <img
                src={school.appIcon && school.appIcon.startsWith('data:') ? school.appIcon : '/pwa-192x192.png'}
                alt="Ikon Aplikasi"
                className="w-full h-full object-contain drop-shadow"
              />
            </div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              {school.nama}
            </div>
            <h1 className="font-display font-bold text-xl">
              Setoran Muroja'ah Kelas {link.className} ({ROMAN_CLASS[link.className] || link.className})
            </h1>
            <p className="text-xs text-emerald-100/90">
              Kode Unik: <span className="font-mono font-bold text-white">{link.code}</span> · Semester {school.semester}
            </p>
          </div>

          {/* Body */}
          {submittedInfo ? (
            <div className="p-7 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
                  Setoran Berhasil Dicatat
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Alhamdulillah, laporan muroja'ah telah tersimpan ke Jurnal Hafalan Kelas {link.className}.
                </p>
              </div>

              <div className="bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 rounded-2xl p-4 text-left text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Nama Siswa</span>
                  <span className="font-semibold text-stone-900 dark:text-stone-100">{submittedInfo.nama}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Jenis</span>
                  <span className="font-semibold text-stone-900 dark:text-stone-100 capitalize">{submittedInfo.tipe}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Surat / Jilid</span>
                  <span className="font-semibold text-stone-900 dark:text-stone-100">{submittedInfo.materi}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Tanggal</span>
                  <span className="font-semibold text-stone-900 dark:text-stone-100">{submittedInfo.tanggal}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSubmittedInfo(null)}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-xl cursor-pointer"
                >
                  Kirim Setoran Lain
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-xl cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium rounded-xl">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Nama Siswa Kelas {link.className}
                </label>
                {students.length > 0 && (
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full py-2.5 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700"
                  >
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nama}
                      </option>
                    ))}
                    <option value="manual">Tulis Nama Lain (Manual)</option>
                  </select>
                )}

                {(selectedStudentId === 'manual' || !students.length) && (
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Ketik nama lengkap siswa..."
                    className="mt-2 w-full py-2.5 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    Tanggal Setoran
                  </label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    Jenis Setoran
                  </label>
                  <select
                    value={tipe}
                    onChange={(e) => setTipe(e.target.value as JournalType)}
                    className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700"
                  >
                    <option value="murojaah">Muroja'ah (Mengulang)</option>
                    <option value="ziyadah">Ziyadah (Hafalan Baru)</option>
                    <option value="fashohati">Fashohati / Jilid</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    {tipe === 'fashohati' ? 'Jilid Fashohati' : 'Nama Surat'}
                  </label>
                  <input
                    type="text"
                    list="murojaah-materi-options"
                    value={materi}
                    onChange={(e) => setMateri(e.target.value)}
                    placeholder={tipe === 'fashohati' ? 'mis. Jilid III' : "mis. Al-A'la"}
                    className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700"
                  />
                  <datalist id="murojaah-materi-options">
                    {(tipe === 'fashohati' ? JILID_OPTIONS.filter((j) => j && j !== '-') : surahList).map(
                      (item) => (
                        <option key={item} value={item} />
                      )
                    )}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    Ayat / Halaman
                  </label>
                  <input
                    type="text"
                    value={ayatOrHalaman}
                    onChange={(e) => setAyatOrHalaman(e.target.value)}
                    placeholder="mis. Ayat 1-15"
                    className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Kelancaran
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as JournalStatus)}
                  className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700"
                >
                  <option value="Lancar">Lancar</option>
                  <option value="Kurang Lancar">Kurang Lancar</option>
                  <option value="Belum Lancar">Belum Lancar</option>
                  <option value="Mengulang">Mengulang</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                  Catatan Orang Tua / Siswa (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="mis. Sudah diulang 3x bersama orang tua di rumah."
                  className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-sm text-stone-900 dark:text-stone-100 focus:outline-emerald-700 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                <Send className="w-4 h-4" />
                <span>Kirim Laporan Muroja'ah</span>
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-[11px] text-stone-400 flex items-center justify-center gap-1.5">
          <BookOpenCheck className="w-3.5 h-3.5" />
          <span>{school.nama} · E_Rapor_MI_Syuriyah_App</span>
        </div>
      </div>
    </div>
  );
};
