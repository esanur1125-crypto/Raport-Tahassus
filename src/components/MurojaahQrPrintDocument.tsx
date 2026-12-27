import React, { useEffect, useState } from 'react';
import { MurojaahClassLink, SchoolInfo, Student } from '../types';
import { ROMAN_CLASS } from '../data/seedData';
import { buildMurojaahUrl, generateQrDataUrl } from '../utils/murojaahLinks';
import { KopSuratHeader } from './KopSuratHeader';

interface MurojaahQrPrintDocumentProps {
  links: Record<string, MurojaahClassLink>;
  classes: Record<string, Student[]>;
  school: SchoolInfo;
}

export const MurojaahQrPrintDocument: React.FC<MurojaahQrPrintDocumentProps> = ({
  links,
  classes,
  school
}) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const cls of ['1', '2', '3', '4', '5', '6']) {
        const item = links[cls];
        if (!item) continue;
        const url = buildMurojaahUrl(item.code);
        try {
          next[cls] = await generateQrDataUrl(url, 320);
        } catch {
          // ignore
        }
      }
      if (!cancelled) setQrMap(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [links]);

  return (
    <article className="print-page w-[210mm] mx-auto bg-white text-stone-900 p-7 font-doc text-[11px] leading-tight box-border">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 10mm;
          }
          .no-print { display: none !important; }
          .print-page {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>

      <KopSuratHeader
        school={school}
        scale={0.8}
        singleLineAddress
        className="border-b border-stone-400 pb-2.5 mb-3"
      />

      <div className="text-center mb-4">
        <h3 className="font-bold text-sm uppercase tracking-wider text-stone-900">
          KARTU QR CODE &amp; LINK UNIK MUROJA'AH PER KELAS
        </h3>
        <p className="text-[10px] text-stone-600 mt-0.5">
          Semester {school.semester} · Tahun Ajaran {school.tahun} · Scan sesuai kelas masing-masing
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {['1', '2', '3', '4', '5', '6'].map((cls) => {
          const item = links[cls];
          const studentCount = (classes[cls] || []).length;
          if (!item) return null;
          return (
            <div
              key={cls}
              className="border border-stone-300 rounded-xl p-4 text-center break-inside-avoid flex flex-col items-center justify-between"
            >
              <div className="w-full pb-2 mb-2.5 border-b border-stone-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  {school.nama}
                </div>
                <div className="text-sm font-bold text-stone-900 mt-0.5">
                  Kelas {cls} ({ROMAN_CLASS[cls] || cls})
                </div>
                <div className="text-[9.5px] text-stone-500">
                  {studentCount} siswa terdaftar · {item.active ? 'Aktif' : 'Nonaktif'}
                </div>
              </div>

              <div className="w-[44mm] h-[44mm] border border-stone-300 rounded-lg p-1.5 flex items-center justify-center bg-white">
                {qrMap[cls] ? (
                  <img
                    src={qrMap[cls]}
                    alt={`QR Muroja'ah Kelas ${cls}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[9px] text-stone-400">QR...</span>
                )}
              </div>

              <div className="mt-2.5 w-full">
                <div className="text-[8.5px] uppercase font-bold tracking-wider text-stone-500">
                  Kode Unik Kelas
                </div>
                <div className="font-mono font-bold text-xs text-emerald-900 mt-0.5">
                  {item.code}
                </div>
                <div className="text-[8.5px] text-stone-500 break-all mt-1">
                  {buildMurojaahUrl(item.code)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 pt-2 border-t border-stone-200 text-right text-[9px] font-mono text-stone-400 tracking-wide">
        E_Rapor_MI_Syuriyah_App
      </div>
    </article>
  );
};
