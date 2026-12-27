import React, { useState } from 'react';
import { Student, SchoolInfo, ClassTarget, PaperSize } from '../types';
import { RaportDocument } from './RaportDocument';
import { PAPER_DIMENSIONS, resolveRaportBg } from './RaportWatermarkLayer';
import { generateAndDownloadPdf } from '../utils/pdfGenerator';
import {
  Printer,
  Download,
  ChevronLeft,
  ChevronRight,
  Layers,
  FileCheck,
  SlidersHorizontal,
  FileText,
  BookmarkPlus
} from 'lucide-react';

interface RaportViewProps {
  students: Student[];
  currentStudentId: string;
  onSelectStudentId: (id: string) => void;
  school: SchoolInfo;
  surahList: string[];
  activeClass: string;
  target?: ClassTarget;
  onTriggerBatchPrint: () => void;
  onTriggerSinglePrint?: () => void;
  onUpdateSchool?: (updated: SchoolInfo) => void;
  onOpenSettings?: () => void;
  onSaveRaportDoc?: (student: Student) => void;
  onSaveClassRaportsDoc?: (students: Student[]) => void;
}

export const RaportView: React.FC<RaportViewProps> = ({
  students,
  currentStudentId,
  onSelectStudentId,
  school,
  surahList,
  activeClass,
  target,
  onTriggerBatchPrint,
  onTriggerSinglePrint,
  onUpdateSchool,
  onOpenSettings,
  onSaveRaportDoc,
  onSaveClassRaportsDoc
}) => {
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const raportBg = resolveRaportBg(school);

  const updateRaportBg = (partial: Partial<typeof raportBg>) => {
    if (!onUpdateSchool) return;
    onUpdateSchool({
      ...school,
      raportBg: {
        ...raportBg,
        ...partial
      }
    });
  };

  const currentIndex = students.findIndex((s) => s.id === currentStudentId);
  const currentStudent = students[currentIndex] || students[0];

  if (!currentStudent) {
    return (
      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-12 text-center text-stone-500 dark:text-stone-400">
        Kelas {activeClass} belum memiliki siswa.
      </div>
    );
  }

  const handlePrev = () => {
    const prevIdx = (currentIndex - 1 + students.length) % students.length;
    onSelectStudentId(students[prevIdx].id);
  };

  const handleNext = () => {
    const nextIdx = (currentIndex + 1) % students.length;
    onSelectStudentId(students[nextIdx].id);
  };

  const handlePrintSingle = () => {
    if (onTriggerSinglePrint) {
      onTriggerSinglePrint();
    } else {
      window.print();
    }
  };

  const handleDownloadSinglePdf = async () => {
    try {
      setIsGeneratingPdf(true);
      setStatusMessage('Menyiapkan file PDF...');
      await generateAndDownloadPdf(
        [currentStudent],
        school,
        surahList,
        activeClass,
        `Raport_${currentStudent.nama.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`,
        target
      );
      setStatusMessage('PDF berhasil diunduh.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      console.error(err);
      setStatusMessage('Gagal membuat PDF. Silakan gunakan tombol Cetak.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDownloadClassPdf = async () => {
    try {
      setIsGeneratingPdf(true);
      setStatusMessage(`Menyiapkan PDF seluruh Kelas ${activeClass} (${students.length} halaman)...`);
      await generateAndDownloadPdf(
        students,
        school,
        surahList,
        activeClass,
        `Raport_Tahassus_Kelas_${activeClass}_Lengkap.pdf`,
        target
      );
      setStatusMessage(`PDF ${students.length} siswa siap dicetak.`);
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      console.error(err);
      setStatusMessage('Gagal membuat PDF gabungan.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Control bar */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 sm:p-5 border border-stone-200 dark:border-stone-800 shadow-xs space-y-3 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Student picker */}
          <div className="flex items-center gap-2 w-full lg:w-auto min-w-0">
            <button
              type="button"
              onClick={handlePrev}
              title="Siswa Sebelumnya"
              className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 border border-stone-200 dark:border-stone-700 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer text-stone-700 dark:text-stone-300 shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              value={currentStudent.id}
              onChange={(e) => onSelectStudentId(e.target.value)}
              className="flex-1 min-w-0 min-h-[44px] md:min-h-0 w-full sm:max-w-sm py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-semibold text-xs sm:text-sm focus:outline-emerald-700"
            >
              {students.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  {idx + 1}. {s.nama}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleNext}
              title="Siswa Berikutnya"
              className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 border border-stone-200 dark:border-stone-700 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer text-stone-700 dark:text-stone-300 shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Print Single */}
            <button
              type="button"
              onClick={handlePrintSingle}
              className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 border border-amber-400/40 rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Raport Ini</span>
            </button>

            {/* Download Single PDF */}
            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={handleDownloadSinglePdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 rounded-xl transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
              <span>Unduh PDF (.pdf)</span>
            </button>

            {/* Batch Print All */}
            <button
              type="button"
              onClick={onTriggerBatchPrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-xl transition-colors cursor-pointer"
              title="Cetak seluruh siswa kelas ini sekaligus"
            >
              <Layers className="w-4 h-4" />
              <span>Cetak Seluruh Kelas</span>
            </button>

            {/* Download Class PDF */}
            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={handleDownloadClassPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              title="Unduh seluruh raport kelas ini dalam 1 berkas PDF"
            >
              <FileCheck className="w-4 h-4" />
              <span>Unduh PDF Kelas</span>
            </button>

            {/* Save Single Raport to Dokumen */}
            {onSaveRaportDoc && (
              <button
                type="button"
                onClick={() => {
                  onSaveRaportDoc(currentStudent);
                  setStatusMessage(`Raport ${currentStudent.nama} berhasil disimpan ke menu Dokumen.`);
                  setTimeout(() => setStatusMessage(null), 3000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer shadow-2xs"
                title="Simpan arsip raport siswa ini ke menu Dokumen"
              >
                <BookmarkPlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Simpan Raport</span>
              </button>
            )}

            {/* Save All Class Raports to Dokumen */}
            {onSaveClassRaportsDoc && (
              <button
                type="button"
                onClick={() => {
                  onSaveClassRaportsDoc(students);
                  setStatusMessage(`${students.length} raport siswa Kelas ${activeClass} berhasil disimpan ke menu Dokumen.`);
                  setTimeout(() => setStatusMessage(null), 3500);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-white dark:bg-stone-800 hover:bg-emerald-50 dark:hover:bg-stone-700 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer shadow-2xs"
                title="Simpan arsip raport seluruh siswa kelas ini ke menu Dokumen"
              >
                <BookmarkPlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Simpan Semua</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Paper & Background Strip */}
        <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-stone-500 dark:text-stone-400 font-semibold">
              <FileText className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>Kertas:</span>
            </span>
            {onUpdateSchool ? (
              <select
                value={raportBg.paperSize}
                onChange={(e) => updateRaportBg({ paperSize: e.target.value as PaperSize })}
                className="py-1 px-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-stone-800 dark:text-stone-200 font-semibold text-xs focus:outline-emerald-700 cursor-pointer"
              >
                {(['A4', 'F4', 'Letter'] as PaperSize[]).map((sizeKey) => (
                  <option key={sizeKey} value={sizeKey}>
                    {PAPER_DIMENSIONS[sizeKey].label}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-semibold text-stone-700 dark:text-stone-200">
                {PAPER_DIMENSIONS[raportBg.paperSize]?.label || 'A4'}
              </span>
            )}

            {onUpdateSchool && (
              <>
                <button
                  type="button"
                  onClick={() => updateRaportBg({ enabled: !raportBg.enabled })}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    raportBg.enabled
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700'
                  }`}
                >
                  Background: {raportBg.enabled ? 'Aktif' : 'Nonaktif'}
                </button>

                {raportBg.enabled && (
                  <div className="inline-flex rounded-lg border border-stone-200 dark:border-stone-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => updateRaportBg({ mode: 'generated' })}
                      className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                        raportBg.mode === 'generated'
                          ? 'bg-emerald-800 text-white'
                          : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-50'
                      }`}
                    >
                      Teks &amp; Logo
                    </button>
                    <button
                      type="button"
                      onClick={() => updateRaportBg({ mode: 'image' })}
                      className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                        raportBg.mode === 'image'
                          ? 'bg-emerald-800 text-white'
                          : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-50'
                      }`}
                    >
                      Gambar Utuh
                    </button>
                  </div>
                )}

                {raportBg.enabled && raportBg.mode === 'generated' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateRaportBg({
                        logoLayer: (raportBg.logoLayer ?? 'above-text') === 'above-text' ? 'below-text' : 'above-text'
                      })
                    }
                    className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 cursor-pointer transition-colors"
                    title="Ubah urutan lapisan antara logo tengah dan teks diagonal"
                  >
                    {(raportBg.logoLayer ?? 'above-text') === 'above-text' ? 'Logo di Atas Teks' : 'Teks di Atas Logo'}
                  </button>
                )}
              </>
            )}
          </div>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Atur Kertas &amp; Background</span>
            </button>
          )}
        </div>
      </div>

      {/* Status banner */}
      {statusMessage && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 no-print">
          <span className="font-semibold">{statusMessage}</span>
        </div>
      )}

      {/* Document Viewport Wrapper (contained internal scroll only) */}
      <div className="w-full max-w-full overflow-x-auto pb-8 pt-2 rounded-2xl">
        <div className="min-w-[760px] flex justify-center">
          <RaportDocument
            student={currentStudent}
            school={school}
            surahList={surahList}
            className={activeClass}
            target={target}
          />
        </div>
      </div>
    </div>
  );
};
