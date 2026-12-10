import React from 'react';
import { Student, SchoolInfo, ClassTarget } from '../types';
import { calculateClassStats, formatScore, getSurahAverage } from '../utils/calculations';
import { ROMAN_CLASS } from '../data/seedData';

interface NilaiInputClassPrintDocumentProps {
  students: Student[];
  school: SchoolInfo;
  className: string;
  target?: ClassTarget;
  surahList: string[];
}

export const NilaiInputClassPrintDocument: React.FC<NilaiInputClassPrintDocumentProps> = ({
  students,
  school,
  className,
  target,
  surahList
}) => {
  const stats = calculateClassStats(students);
  const addressLine = `${school.alamat}${school.desa ? ' ' + school.desa : ''}`;

  return (
    <article className="print-page w-[297mm] mx-auto bg-white text-stone-900 p-6 sm:p-8 font-doc text-[10px] leading-tight box-border">
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 6mm 7mm;
          }
          .no-print { display: none !important; }
          .print-page {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>

      {/* KOP SURAT */}
      <div className="grid grid-cols-[56px_1fr_56px] items-center gap-3 text-center border-b border-stone-400 pb-2 mb-2.5">
        <div className="flex items-center justify-center h-13 w-13">
          {school.logoL && (
            <img src={school.logoL} alt="Logo" className="max-h-13 max-w-13 object-contain" />
          )}
        </div>
        <div>
          <div className="text-[9.5px] uppercase font-bold tracking-wider text-stone-600">
            {school.yayasan}
          </div>
          <h2 className="text-base font-bold tracking-tight text-stone-900 uppercase my-0.5">
            {school.nama}
          </h2>
          <div className="text-[8.5px] text-stone-600 leading-tight">
            NSM: {school.nsm} · NPSN: {school.npsn} · {addressLine}, Kec. {school.kec}, Kab. {school.kab} – {school.prov}
          </div>
        </div>
        <div className="flex items-center justify-center h-13 w-13">
          {school.logoR && (
            <img src={school.logoR} alt="Logo" className="max-h-13 max-w-13 object-contain" />
          )}
        </div>
      </div>

      {/* JUDUL */}
      <div className="text-center my-1.5">
        <h3 className="font-bold text-[11px] tracking-wider uppercase text-stone-900">
          MATRIX REKAPITULASI INPUT NILAI & CAPAIAN SURAT TAHASSUS (JUZ 30) KELAS {ROMAN_CLASS[className] || className}
        </h3>
      </div>

      {/* INFO RINGKAS */}
      <div className="flex justify-between items-center text-[9.5px] text-stone-700 mb-2 pb-1.5 border-b border-stone-200">
        <div>
          <span>Tahun Ajaran: <b className="text-stone-900">{school.tahun}</b></span>
          <span className="mx-2 text-stone-300">·</span>
          <span>Semester: <b className="text-stone-900">{school.semester}</b></span>
          <span className="mx-2 text-stone-300">·</span>
          <span>Target Jilid: <b className="text-stone-900">{target?.targetJilid || '–'}</b></span>
        </div>
        <div>
          <span>Jumlah Siswa: <b className="text-stone-900">{students.length} Siswa</b></span>
          <span className="mx-2 text-stone-300">·</span>
          <span>Rata-Rata Kelas: <b className="text-stone-900">{formatScore(stats.avg)}</b></span>
          <span className="mx-2 text-stone-300">·</span>
          <span>Guru Pengampu: <b className="text-stone-900">{school.guru}</b></span>
        </div>
      </div>

      {/* MATRIX TABLE (Students x 37 Surahs) */}
      <div className="mb-2.5 overflow-visible">
        <table className="w-full table-fixed border border-stone-300 border-collapse text-[8px]">
          <thead>
            <tr className="bg-stone-100 border-b border-stone-400 font-bold text-center text-stone-800">
              <th className="py-1 px-0.5 border-r border-stone-300 w-[20px]" rowSpan={2}>No</th>
              <th className="py-1 px-1.5 border-r border-stone-300 text-left w-[98px]" rowSpan={2}>Nama Siswa</th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[52px]" rowSpan={2}>NISN</th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[44px]" rowSpan={2}>Jilid</th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[48px]" rowSpan={2}>Hafalan</th>
              <th className="py-0.5 px-1 border-r border-stone-300 bg-stone-100" colSpan={surahList.length}>
                Nomor Surat Juz 30 (1 s.d. {surahList.length})
              </th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[22px]" rowSpan={2}>Jml</th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[28px]" rowSpan={2}>Tajw</th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[28px]" rowSpan={2}>Makh</th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[28px]" rowSpan={2}>Kelc</th>
              <th className="py-1 px-0.5 border-r border-stone-300 w-[30px] font-bold" rowSpan={2}>Akhir</th>
              <th className="py-1 px-0.5 w-[22px]" rowSpan={2}>Pred</th>
            </tr>
            <tr className="bg-stone-50 border-b border-stone-400 font-bold text-center text-[7px] text-stone-700">
              {surahList.map((_, idx) => (
                <th key={idx} className="py-0.5 px-0 border-r border-stone-300 font-mono" title={surahList[idx]}>
                  {idx + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stats.rows.map(({ student, calc }, idx) => (
              <tr key={student.id} className="border-b border-stone-200 h-4.5">
                <td className="py-0.5 px-0.5 text-center border-r border-stone-200 font-mono text-stone-600">{idx + 1}</td>
                <td className="py-0.5 px-1 text-left border-r border-stone-200 font-semibold truncate">{student.nama}</td>
                <td className="py-0.5 px-0.5 text-center border-r border-stone-200 font-mono text-[7px] truncate">{student.nisn || '–'}</td>
                <td className="py-0.5 px-0.5 text-left border-r border-stone-200 truncate text-[7.5px]">{student.jilid || '–'}</td>
                <td className="py-0.5 px-0.5 text-left border-r border-stone-200 truncate text-[7.5px]">{student.hafalan || '–'}</td>

                {/* 37 Surah Score Cells */}
                {surahList.map((_, sIdx) => {
                  const tuple = student.s[sIdx];
                  const avg = tuple ? getSurahAverage(tuple) : null;
                  return (
                    <td key={sIdx} className="py-0.5 px-0 text-center border-r border-stone-200 font-mono text-[7px] tabular-nums" title={`${surahList[sIdx]}: ${avg !== null ? formatScore(avg) : 'Belum dinilai'}`}>
                      {avg !== null ? Math.round(avg) : ''}
                    </td>
                  );
                })}

                <td className="py-0.5 px-0.5 text-center border-r border-stone-200 font-mono tabular-nums">{calc.n}</td>
                <td className="py-0.5 px-0.5 text-center border-r border-stone-200 tabular-nums">{formatScore(calc.t)}</td>
                <td className="py-0.5 px-0.5 text-center border-r border-stone-200 tabular-nums">{formatScore(calc.m)}</td>
                <td className="py-0.5 px-0.5 text-center border-r border-stone-200 tabular-nums">{formatScore(calc.l)}</td>
                <td className="py-0.5 px-0.5 text-center border-r border-stone-200 tabular-nums font-bold">{formatScore(calc.f)}</td>
                <td className="py-0.5 px-0.5 text-center font-bold">{calc.g || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* SURAH LEGEND KEY */}
      <div className="border border-stone-300 p-1.5 mb-2 text-[8px] bg-stone-50/70 rounded">
        <div className="font-bold text-stone-800 mb-0.5 uppercase tracking-wider">Keterangan Nomor Kolom Surat Juz 30 (1 s.d. 37):</div>
        <div className="grid grid-cols-6 gap-x-2 gap-y-0.5 text-stone-600">
          {surahList.map((sName, sIdx) => (
            <div key={sIdx} className="truncate">
              <span className="font-mono font-bold text-stone-800">{sIdx + 1}.</span> {sName}
            </div>
          ))}
        </div>
      </div>

      {/* TANDA TANGAN */}
      <div className="grid grid-cols-2 gap-4 mt-3 text-center text-[10px] break-inside-avoid page-break-inside-avoid">
        <div>
          <div className="text-stone-600">Mengetahui,</div>
          <div className="text-stone-700">Kepala Madrasah</div>
          <div className="h-11" />
          <div className="font-bold text-stone-900">{school.kepala}</div>
        </div>

        <div>
          <div className="text-stone-600">{school.tanggal}</div>
          <div className="text-stone-700">Guru Pengampu Tahassus</div>
          <div className="h-11" />
          <div className="font-bold text-stone-900">{school.guru}</div>
        </div>
      </div>

      {/* FOOTER APLIKASI */}
      <div className="mt-2 pt-1.5 border-t border-stone-200 text-right text-[8.5px] font-mono text-stone-400 tracking-wide">
        E_Rapor_MI_Syuriyah_App
      </div>
    </article>
  );
};
