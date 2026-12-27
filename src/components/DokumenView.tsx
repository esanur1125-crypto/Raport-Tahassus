import React, { useState, useMemo } from 'react';
import { SavedDocument, SavedDocumentType, Student, SchoolInfo, ClassTarget } from '../types';
import { calculateStudent, calculateClassStats, formatScore, getPredikatBadgeClass, normalizeSemester, formatSemesterLabel } from '../utils/calculations';
import { ROMAN_CLASS } from '../data/seedData';
import { RaportDocument } from './RaportDocument';
import { NilaiInputStudentPrintDocument } from './NilaiInputStudentPrintDocument';
import { NilaiInputClassPrintDocument } from './NilaiInputClassPrintDocument';
import { RekapNilaiPrintDocument } from './RekapNilaiPrintDocument';
import { generateAndDownloadPdf } from '../utils/pdfGenerator';
import { useBackOverlay } from '../hooks/useHistoryBack';
import {
  FolderArchive,
  Search,
  FileText,
  PenLine,
  LayoutGrid,
  Eye,
  Printer,
  Download,
  Trash2,
  X,
  BookmarkPlus,
  Calendar
} from 'lucide-react';

interface DokumenViewProps {
  documents: SavedDocument[];
  students: Student[];
  school: SchoolInfo;
  surahList: string[];
  activeClass: string;
  target?: ClassTarget;
  onSaveDocument: (doc: SavedDocument) => void;
  onSaveDocumentsBatch: (docs: SavedDocument[]) => void;
  onDeleteDocument: (id: string) => void;
  onPrintSavedDocument: (doc: SavedDocument) => void;
}

const formatDateTime = (iso: string) => {
  try {
    const d = new Date(iso);
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
};

export const DokumenView: React.FC<DokumenViewProps> = ({
  documents,
  students,
  school,
  surahList,
  activeClass,
  target,
  onSaveDocument,
  onSaveDocumentsBatch,
  onDeleteDocument,
  onPrintSavedDocument
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | SavedDocumentType>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [previewDoc, setPreviewDoc] = useState<SavedDocument | null>(null);
  useBackOverlay(Boolean(previewDoc), () => setPreviewDoc(null), 'dokumen-preview-modal');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const raportCount = useMemo(() => documents.filter((d) => d.type === 'raport').length, [documents]);
  const nilaiCount = useMemo(
    () => documents.filter((d) => d.type === 'nilai' || d.type === 'nilai-kelas').length,
    [documents]
  );
  const rekapCount = useMemo(() => documents.filter((d) => d.type === 'rekap-kelas').length, [documents]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents
      .filter((doc) => {
        if (filterType !== 'all' && doc.type !== filterType) return false;
        if (filterClass !== 'all' && doc.className !== filterClass) return false;
        if (!q) return true;
        return (
          doc.title.toLowerCase().includes(q) ||
          (doc.studentName || '').toLowerCase().includes(q) ||
          (doc.nisn || '').toLowerCase().includes(q) ||
          formatSemesterLabel(doc.semester).toLowerCase().includes(q) ||
          (doc.tahun || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [documents, searchQuery, filterType, filterClass]);

  const handleQuickSaveClassRekap = () => {
    if (!students.length) return;
    const stats = calculateClassStats(students);
    const doc: SavedDocument = {
      id: `doc_rekap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'rekap-kelas',
      title: `Rekap Nilai Kelas ${ROMAN_CLASS[activeClass] || activeClass} – ${formatSemesterLabel(school.semester)}`,
      createdAt: new Date().toISOString(),
      className: activeClass,
      semester: normalizeSemester(school.semester),
      tahun: school.tahun,
      studentCount: students.length,
      classAvg: stats.avg,
      studentsSnapshot: JSON.parse(JSON.stringify(students)),
      schoolSnapshot: JSON.parse(JSON.stringify(school)),
      targetSnapshot: target ? JSON.parse(JSON.stringify(target)) : undefined,
      surahListSnapshot: [...surahList]
    };
    onSaveDocument(doc);
    showToast(`Rekap Nilai Kelas ${activeClass} berhasil disimpan ke Dokumen.`);
  };

  const handleQuickSaveClassNilai = () => {
    if (!students.length) return;
    const stats = calculateClassStats(students);
    const doc: SavedDocument = {
      id: `doc_nilai_kelas_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'nilai-kelas',
      title: `Input Nilai Kelas ${ROMAN_CLASS[activeClass] || activeClass} – ${formatSemesterLabel(school.semester)}`,
      createdAt: new Date().toISOString(),
      className: activeClass,
      semester: normalizeSemester(school.semester),
      tahun: school.tahun,
      studentCount: students.length,
      classAvg: stats.avg,
      studentsSnapshot: JSON.parse(JSON.stringify(students)),
      schoolSnapshot: JSON.parse(JSON.stringify(school)),
      targetSnapshot: target ? JSON.parse(JSON.stringify(target)) : undefined,
      surahListSnapshot: [...surahList]
    };
    onSaveDocument(doc);
    showToast(`Input Nilai Kelas ${activeClass} (${students.length} siswa) berhasil disimpan ke Dokumen.`);
  };

  const handleQuickSaveClassRaports = () => {
    if (!students.length) return;
    const now = new Date().toISOString();
    const schoolSnap = JSON.parse(JSON.stringify(school)) as SchoolInfo;
    const targetSnap = target ? (JSON.parse(JSON.stringify(target)) as ClassTarget) : undefined;
    const surahSnap = [...surahList];

    const batch: SavedDocument[] = students.map((st, idx) => {
      const calc = calculateStudent(st);
      return {
        id: `doc_raport_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        type: 'raport',
        title: `Raport ${st.nama}`,
        createdAt: now,
        className: activeClass,
        semester: normalizeSemester(school.semester),
        tahun: school.tahun,
        studentId: st.id,
        studentName: st.nama,
        nisn: st.nisn,
        finalScore: calc.f,
        predikat: calc.g,
        surahCount: calc.n,
        studentSnapshot: JSON.parse(JSON.stringify(st)),
        schoolSnapshot: schoolSnap,
        targetSnapshot: targetSnap,
        surahListSnapshot: surahSnap
      };
    });

    onSaveDocumentsBatch(batch);
    showToast(`${batch.length} raport siswa Kelas ${activeClass} disimpan ke Dokumen.`);
  };

  const handleDownloadPdf = async (doc: SavedDocument) => {
    if (doc.type !== 'raport' || !doc.studentSnapshot) return;
    try {
      setIsDownloadingPdf(true);
      await generateAndDownloadPdf(
        [doc.studentSnapshot],
        doc.schoolSnapshot,
        doc.surahListSnapshot,
        doc.className,
        `Arsip_Raport_${(doc.studentName || 'Siswa').replace(/[^A-Za-z0-9]+/g, '_')}.pdf`,
        doc.targetSnapshot
      );
      showToast('PDF arsip raport berhasil diunduh.');
    } catch (err) {
      console.error(err);
      showToast('Gagal mengunduh PDF. Gunakan tombol Cetak.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleDelete = (id: string) => {
    if (confirmDeleteId === id) {
      onDeleteDocument(id);
      if (previewDoc?.id === id) setPreviewDoc(null);
      setConfirmDeleteId(null);
      showToast('Dokumen berhasil dihapus.');
    } else {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId((cur) => (cur === id ? null : cur)), 3500);
    }
  };

  const renderTypeBadge = (type: SavedDocumentType) => {
    if (type === 'raport') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          <FileText className="w-3 h-3" />
          Raport
        </span>
      );
    }
    if (type === 'nilai') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
          <PenLine className="w-3 h-3" />
          Nilai Siswa
        </span>
      );
    }
    if (type === 'nilai-kelas') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
          <PenLine className="w-3 h-3" />
          Nilai Kelas
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        <LayoutGrid className="w-3 h-3" />
        Rekap Kelas
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Save Bar */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <FolderArchive className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
              Arsip Dokumen Nilai &amp; Raport
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Semua nilai siswa, rekap kelas, dan raport resmi yang telah disimpan ke dalam aplikasi. Data arsip tetap aman meski nilai berubah.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!students.length}
            onClick={handleQuickSaveClassNilai}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-900 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Simpan Nilai Kelas {activeClass}</span>
          </button>

          <button
            type="button"
            disabled={!students.length}
            onClick={handleQuickSaveClassRekap}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Simpan Rekap Kelas {activeClass}</span>
          </button>

          <button
            type="button"
            disabled={!students.length}
            onClick={handleQuickSaveClassRaports}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-xl transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Simpan Semua Raport Kelas {activeClass}</span>
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 px-4 py-2.5 rounded-xl text-xs font-semibold">
          {toast}
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Total Dokumen
          </div>
          <div className="text-2xl font-display font-bold text-stone-900 dark:text-stone-100 mt-1 tabular-nums">
            {documents.length}
          </div>
        </div>
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Raport Tersimpan
          </div>
          <div className="text-2xl font-display font-bold text-stone-900 dark:text-stone-100 mt-1 tabular-nums">
            {raportCount}
          </div>
        </div>
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
            Arsip Nilai
          </div>
          <div className="text-2xl font-display font-bold text-stone-900 dark:text-stone-100 mt-1 tabular-nums">
            {nilaiCount}
          </div>
        </div>
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Rekap Nilai Kelas
          </div>
          <div className="text-2xl font-display font-bold text-stone-900 dark:text-stone-100 mt-1 tabular-nums">
            {rekapCount}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'raport', label: 'Raport' },
              { id: 'nilai', label: 'Nilai Siswa' },
              { id: 'nilai-kelas', label: 'Nilai Kelas' },
              { id: 'rekap-kelas', label: 'Rekap Kelas' }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                filterType === tab.id
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="py-1.5 px-2.5 text-xs font-semibold bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-700 dark:text-stone-200 focus:outline-emerald-700 cursor-pointer"
          >
            <option value="all">Semua Kelas</option>
            {['1', '2', '3', '4', '5', '6'].map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama siswa, judul, NISN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 rounded-lg focus:outline-emerald-700 w-full md:w-64"
          />
        </div>
      </div>

      {/* Document List / Table */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs overflow-hidden">
        {filteredDocs.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FolderArchive className="w-10 h-10 text-stone-300 dark:text-stone-600 mx-auto" />
            <div className="font-display font-bold text-sm text-stone-700 dark:text-stone-200">
              {documents.length === 0 ? 'Belum ada dokumen tersimpan' : 'Tidak ada dokumen yang cocok'}
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
              {documents.length === 0
                ? 'Simpan nilai dari menu Input Nilai, arsip raport dari menu Raport Resmi, atau klik tombol "Simpan Rekap Kelas" di atas.'
                : 'Ubah kata kunci pencarian atau filter jenis/kelas untuk melihat dokumen lainnya.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800">
              {filteredDocs.map((doc) => (
                <div key={doc.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-stone-900 dark:text-stone-100 break-words">
                        {doc.title}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        Kelas {doc.className} ({ROMAN_CLASS[doc.className] || doc.className}) · {formatSemesterLabel(doc.semester)} · TA {doc.tahun}
                      </div>
                    </div>
                    <div className="shrink-0">{renderTypeBadge(doc.type)}</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 dark:bg-stone-800/60 rounded-xl px-3 py-2 border border-stone-100 dark:border-stone-800 text-xs">
                    <div>
                      {doc.type === 'rekap-kelas' || doc.type === 'nilai-kelas' ? (
                        <span className="font-bold tabular-nums text-stone-800 dark:text-stone-100">
                          Rata2 {formatScore(doc.classAvg ?? null)} ({doc.studentCount || 0} siswa)
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-bold tabular-nums text-stone-900 dark:text-stone-100">
                            {formatScore(doc.finalScore ?? null)}
                          </span>
                          {doc.predikat && (
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getPredikatBadgeClass(doc.predikat)}`}>
                              {doc.predikat}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400">
                      <Calendar className="w-3 h-3" />
                      {formatDateTime(doc.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 border border-amber-400/40 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Lihat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintSavedDocument(doc)}
                      aria-label="Cetak dokumen ini"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    {doc.type === 'raport' && (
                      <button
                        type="button"
                        disabled={isDownloadingPdf}
                        onClick={() => handleDownloadPdf(doc)}
                        aria-label="Unduh PDF raport ini"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-emerald-800 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id)}
                      aria-label="Hapus arsip dokumen"
                      className={`min-w-[44px] min-h-[44px] px-2.5 flex items-center justify-center rounded-xl text-xs font-semibold cursor-pointer ${
                        confirmDeleteId === doc.id
                          ? 'bg-rose-600 text-white'
                          : 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/50'
                      }`}
                    >
                      {confirmDeleteId === doc.id ? 'Yakin?' : <Trash2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto max-w-full">
              <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 dark:bg-stone-800/80 text-stone-600 dark:text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-200 dark:border-stone-800 font-semibold">
                  <th className="py-3 px-4">Dokumen</th>
                  <th className="py-3 px-3">Jenis</th>
                  <th className="py-3 px-3">Kelas / Periode</th>
                  <th className="py-3 px-3 text-center">Capaian</th>
                  <th className="py-3 px-3">Waktu Simpan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredDocs.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-stone-900 dark:text-stone-100">
                        {doc.title}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {doc.type === 'rekap-kelas'
                          ? `${doc.studentCount || 0} siswa terdaftar`
                          : doc.type === 'nilai-kelas'
                          ? `${doc.studentCount || 0} siswa · Matrix 37 surat`
                          : `NISN: ${doc.nisn || '–'} · ${doc.surahCount ?? 0} surat dinilai`}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{renderTypeBadge(doc.type)}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-stone-800 dark:text-stone-200">
                        Kelas {doc.className} ({ROMAN_CLASS[doc.className] || doc.className})
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">
                        {formatSemesterLabel(doc.semester)} · TA {doc.tahun}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {doc.type === 'rekap-kelas' || doc.type === 'nilai-kelas' ? (
                        <span className="font-bold tabular-nums text-stone-800 dark:text-stone-100">
                          Rata2 {formatScore(doc.classAvg ?? null)}
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-bold tabular-nums text-stone-900 dark:text-stone-100">
                            {formatScore(doc.finalScore ?? null)}
                          </span>
                          {doc.predikat && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getPredikatBadgeClass(
                                doc.predikat
                              )}`}
                            >
                              {doc.predikat}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-stone-500 dark:text-stone-400 text-[11px]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDateTime(doc.createdAt)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                          title="Lihat dokumen tersimpan"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrintSavedDocument(doc)}
                          className="p-1.5 rounded-lg text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 cursor-pointer"
                          title="Cetak dokumen ini"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {doc.type === 'raport' && (
                          <button
                            type="button"
                            disabled={isDownloadingPdf}
                            onClick={() => handleDownloadPdf(doc)}
                            className="p-1.5 rounded-lg text-emerald-800 dark:text-emerald-400 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 cursor-pointer disabled:opacity-50"
                            title="Unduh PDF raport ini"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(doc.id)}
                          className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            confirmDeleteId === doc.id
                              ? 'bg-rose-600 text-white'
                              : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50'
                          }`}
                          title="Hapus arsip dokumen"
                        >
                          {confirmDeleteId === doc.id ? 'Yakin?' : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-stone-950/75 backdrop-blur-[2px] p-3 sm:p-6 no-print"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="max-w-5xl w-full mx-auto bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {renderTypeBadge(previewDoc.type)}
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                    {previewDoc.title}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                    Disimpan {formatDateTime(previewDoc.createdAt)} · Kelas {previewDoc.className} · {formatSemesterLabel(previewDoc.semester)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPrintSavedDocument(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
                {previewDoc.type === 'raport' && (
                  <button
                    type="button"
                    disabled={isDownloadingPdf}
                    onClick={() => handleDownloadPdf(previewDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg cursor-pointer"
                  aria-label="Tutup pratinjau"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Document Viewport */}
            <div className="flex-1 overflow-auto bg-stone-100 dark:bg-stone-950 p-4 sm:p-6">
              <div className={previewDoc.type === 'nilai-kelas' ? 'min-w-[1120px] flex justify-center' : 'min-w-[760px] flex justify-center'}>
                {previewDoc.type === 'raport' && previewDoc.studentSnapshot && (
                  <RaportDocument
                    student={previewDoc.studentSnapshot}
                    school={previewDoc.schoolSnapshot}
                    surahList={previewDoc.surahListSnapshot}
                    className={previewDoc.className}
                    target={previewDoc.targetSnapshot}
                  />
                )}
                {previewDoc.type === 'nilai' && previewDoc.studentSnapshot && (
                  <NilaiInputStudentPrintDocument
                    student={previewDoc.studentSnapshot}
                    school={previewDoc.schoolSnapshot}
                    className={previewDoc.className}
                    surahList={previewDoc.surahListSnapshot}
                    target={previewDoc.targetSnapshot}
                  />
                )}
                {previewDoc.type === 'nilai-kelas' && previewDoc.studentsSnapshot && (
                  <NilaiInputClassPrintDocument
                    students={previewDoc.studentsSnapshot}
                    school={previewDoc.schoolSnapshot}
                    className={previewDoc.className}
                    target={previewDoc.targetSnapshot}
                    surahList={previewDoc.surahListSnapshot}
                  />
                )}
                {previewDoc.type === 'rekap-kelas' && previewDoc.studentsSnapshot && (
                  <RekapNilaiPrintDocument
                    students={previewDoc.studentsSnapshot}
                    school={previewDoc.schoolSnapshot}
                    className={previewDoc.className}
                    target={previewDoc.targetSnapshot}
                    surahList={previewDoc.surahListSnapshot}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
