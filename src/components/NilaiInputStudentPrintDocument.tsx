import React from 'react';
import { Student, SchoolInfo, ClassTarget } from '../types';
import { calculateStudent, formatScore, getSurahAverage, getPredikat, checkTargetAchievement } from '../utils/calculations';
import { ROMAN_CLASS } from '../data/seedData';

interface NilaiInputStudentPrintDocumentProps {
  student: Student;
  school: SchoolInfo;
  className: string;
  surahList: string[];
  target?: ClassTarget;
}

export const NilaiInputStudentPrintDocument: React.FC<NilaiInputStudentPrintDocumentProps> = ({
  student,
  school,
  className,
  surahList,
  target
}) => {
  const calc = calculateStudent(student);
  const addressLine = `${school.alamat}${school.desa ? ' ' + school.desa : ''}`;
  const ach = checkTargetAchievement(student, target, surahList);

  return (
    <article className="print-page w-[210mm] mx-auto bg-white text-stone-900 p-8 sm:p-12 font-doc text-xs leading-normal box-border">
      {/* KOP SURAT */}
      <div className="grid grid-cols-[70px_1fr_70px] items-center gap-3 text-center border-b border-stone-400 pb-3 mb-4">
        <div className="flex items-center justify-center h-16 w-16">
          {school.logoL && (
            <img src={school.logoL} alt="Logo" className="max-h-16 max-w-16 object-contain" />
          )}
        </div>
        <div>
          <div className="text-[11px] uppercase font-bold tracking-wider text-stone-600">
            {school.yayasan}
          </div>
          <h2 className="text-xl font-bold tracking-tight text-stone-900 uppercase my-0.5">
            {school.nama}
          </h2>
          <div className="text-[10px] text-stone-600 leading-tight">
            NSM: {school.nsm} · NPSN: {school.npsn}
            <br />
            {addressLine}, Kec. {school.kec}, Kab. {school.kab} – {school.prov}
          </div>
        </div>
        <div className="flex items-center justify-center h-16 w-16">
          {school.logoR && (
            <img src={school.logoR} alt="Logo" className="max-h-16 max-w-16 object-contain" />
          )}
        </div>
      </div>

      {/* JUDUL */}
      <div className="text-center my-2.5">
        <h3 className="font-bold text-sm tracking-wider uppercase text-stone-900">
          LEMBAR RINCIAN & INPUT NILAI TAHASSUS PER SISWA
        </h3>
      </div>

      {/* BIODATA SISWA */}
      <div className="border border-stone-300 p-3 mb-4 rounded bg-stone-50/60 grid grid-cols-2 gap-x-6 gap-y-1 text-[11px]">
        <div>
          <span className="font-semibold text-stone-600">Nama Lengkap:</span> <strong className="text-stone-900">{student.nama}</strong>
        </div>
        <div>
          <span className="font-semibold text-stone-600">Kelas:</span> {ROMAN_CLASS[className] || className}
        </div>
        <div>
          <span className="font-semibold text-stone-600">NISN / NIS:</span> {student.nisn || '–'}
        </div>
        <div>
          <span className="font-semibold text-stone-600">Semester / Tgl:</span> {school.semester} ({school.tahun})
        </div>
        <div>
          <span className="font-semibold text-stone-600">Jilid Saat Ini:</span> <strong className="text-emerald-800">{student.jilid || '–'}</strong> {ach.jilidAchieved && ' (Tuntas Target)'}
        </div>
        <div>
          <span className="font-semibold text-stone-600">Hafalan Terakhir:</span> <strong className="text-emerald-800">{student.hafalan || '–'}</strong>
        </div>
      </div>

      {/* RINGKASAN NILAI */}
      <div className="grid grid-cols-4 gap-2 mb-4 text-center">
        <div className="border border-stone-300 rounded p-2 bg-stone-50/70">
          <div className="text-[10px] text-stone-500 uppercase font-bold">Tajwid</div>
          <div className="text-base font-bold text-stone-900">{formatScore(calc.t)}</div>
        </div>
        <div className="border border-stone-300 rounded p-2 bg-stone-50/70">
          <div className="text-[10px] text-stone-500 uppercase font-bold">Makhroj</div>
          <div className="text-base font-bold text-stone-900">{formatScore(calc.m)}</div>
        </div>
        <div className="border border-stone-300 rounded p-2 bg-stone-50/70">
          <div className="text-[10px] text-stone-500 uppercase font-bold">Kelancaran</div>
          <div className="text-base font-bold text-stone-900">{formatScore(calc.l)}</div>
        </div>
        <div className="border border-emerald-300 rounded p-2 bg-emerald-50/70">
          <div className="text-[10px] text-emerald-800 uppercase font-bold">Nilai Akhir</div>
          <div className="text-base font-bold text-emerald-900">{formatScore(calc.f)} ({calc.g || '–'})</div>
        </div>
      </div>

      {/* TABEL 37 SURAH */}
      <table className="w-full border border-stone-300 border-collapse text-[10px] mb-4">
        <thead>
          <tr className="bg-stone-100 border-b border-stone-400 font-bold text-stone-800">
            <th className="py-1.5 px-1 text-center border-r border-stone-300 w-8">No</th>
            <th className="py-1.5 px-3 text-left border-r border-stone-300 min-w-[150px]">Nama Surat (Juz 30)</th>
            <th className="py-1.5 px-2 text-center border-r border-stone-300 w-16">Tajwid</th>
            <th className="py-1.5 px-2 text-center border-r border-stone-300 w-16">Makhroj</th>
            <th className="py-1.5 px-2 text-center border-r border-stone-300 w-16">Kelancaran</th>
            <th className="py-1.5 px-2 text-center border-r border-stone-300 w-16 font-bold">Rata2</th>
            <th className="py-1.5 px-2 text-center w-14">Pred.</th>
          </tr>
        </thead>
        <tbody>
          {surahList.map((surahName, idx) => {
            const tuple = student.s[idx] || [null, null, null];
            const avg = getSurahAverage(tuple);
            const pred = getPredikat(avg);
            const hasScore = tuple.some((v) => v !== null);

            return (
              <tr key={idx} className={`border-b border-stone-200 ${hasScore ? '' : 'text-stone-400 bg-stone-50/30'}`}>
                <td className="py-1 px-1 text-center border-r border-stone-200 font-mono">{idx + 1}</td>
                <td className="py-1 px-3 text-left border-r border-stone-200 font-medium">{surahName}</td>
                <td className="py-1 px-2 text-center border-r border-stone-200 tabular-nums">{tuple[0] !== null ? tuple[0] : '–'}</td>
                <td className="py-1 px-2 text-center border-r border-stone-200 tabular-nums">{tuple[1] !== null ? tuple[1] : '–'}</td>
                <td className="py-1 px-2 text-center border-r border-stone-200 tabular-nums">{tuple[2] !== null ? tuple[2] : '–'}</td>
                <td className="py-1 px-2 text-center border-r border-stone-200 tabular-nums font-bold">{formatScore(avg)}</td>
                <td className="py-1 px-2 text-center font-bold">{pred || '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* TANDA TANGAN */}
      <div className="grid grid-cols-2 gap-4 mt-6 text-center text-xs break-inside-avoid page-break-inside-avoid">
        <div>
          <div className="text-stone-600">Mengetahui,</div>
          <div className="text-stone-700">Kepala Madrasah</div>
          <div className="h-14" />
          <div className="font-bold text-stone-900">{school.kepala}</div>
        </div>

        <div>
          <div className="text-stone-600">{school.tanggal}</div>
          <div className="text-stone-700">Guru Pengampu Tahassus</div>
          <div className="h-14" />
          <div className="font-bold text-stone-900">{school.guru}</div>
        </div>
      </div>

      {/* FOOTER APLIKASI */}
      <div className="mt-5 pt-2 border-t border-stone-200 text-right text-[9.5px] font-mono text-stone-400 tracking-wide">
        E_Rapor_MI_Syuriyah_App
      </div>
    </article>
  );
};
