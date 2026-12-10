import React from 'react';
import { KopSuratConfig, SchoolInfo } from '../types';
import { DEFAULT_KOP_CONFIG } from '../data/seedData';

export function resolveKopConfig(school: SchoolInfo): KopSuratConfig {
  return {
    ...DEFAULT_KOP_CONFIG,
    ...(school.kopConfig || {})
  };
}

interface KopSuratHeaderProps {
  school: SchoolInfo;
  scale?: number;
  showPlaceholder?: boolean;
  singleLineAddress?: boolean;
  className?: string;
}

export const KopSuratHeader: React.FC<KopSuratHeaderProps> = ({
  school,
  scale = 1,
  showPlaceholder = false,
  singleLineAddress = false,
  className = 'border-b border-stone-400 pb-3 mb-4'
}) => {
  const kop = resolveKopConfig(school);
  const logoL = Math.max(24, Math.round(kop.logoLSize * scale));
  const logoR = Math.max(24, Math.round(kop.logoRSize * scale));
  const colW = Math.max(logoL, logoR, Math.round(52 * scale));
  const yayasanPx = Math.max(7, Math.round(kop.yayasanSize * scale * 10) / 10);
  const namaPx = Math.max(10, Math.round(kop.namaSize * scale * 10) / 10);
  const alamatPx = Math.max(7, Math.round(kop.alamatSize * scale * 10) / 10);

  const addressLine = `${school.alamat}${school.desa ? ' ' + school.desa : ''}`;

  return (
    <div
      className={`grid items-center gap-3 text-center ${className}`}
      style={{ gridTemplateColumns: `${colW}px 1fr ${colW}px` }}
    >
      {/* Logo Kiri */}
      <div className="flex items-center justify-center mx-auto" style={{ width: `${colW}px`, minHeight: `${logoL}px` }}>
        {school.logoL ? (
          <img
            src={school.logoL}
            alt="Logo Madrasah"
            className="object-contain"
            style={{ maxWidth: `${logoL}px`, maxHeight: `${logoL}px`, width: `${logoL}px`, height: `${logoL}px` }}
          />
        ) : showPlaceholder ? (
          <div
            className="border border-dashed border-stone-300 rounded flex items-center justify-center text-xs text-stone-400"
            style={{ width: `${Math.min(logoL, 64)}px`, height: `${Math.min(logoL, 64)}px` }}
          >
            Logo
          </div>
        ) : null}
      </div>

      {/* Identitas Madrasah */}
      <div className="min-w-0">
        <div
          className="uppercase font-bold tracking-wider text-stone-700 leading-tight"
          style={{ fontSize: `${yayasanPx}px` }}
        >
          {school.yayasan}
        </div>
        <h2
          className="font-bold tracking-tight text-stone-900 uppercase my-0.5 leading-tight"
          style={{ fontSize: `${namaPx}px` }}
        >
          {school.nama}
        </h2>
        <div
          className="text-stone-600 leading-snug"
          style={{ fontSize: `${alamatPx}px` }}
        >
          {singleLineAddress ? (
            <>
              NSM: {school.nsm} · NPSN: {school.npsn} · {addressLine}, Kec. {school.kec}, Kab. {school.kab} – {school.prov}
            </>
          ) : (
            <>
              NSM: {school.nsm} · NPSN: {school.npsn}
              <br />
              {addressLine}, Kec. {school.kec}, Kab. {school.kab} – {school.prov}
            </>
          )}
        </div>
      </div>

      {/* Logo Kanan */}
      <div className="flex items-center justify-center mx-auto" style={{ width: `${colW}px`, minHeight: `${logoR}px` }}>
        {school.logoR ? (
          <img
            src={school.logoR}
            alt="Logo Kemenag"
            className="object-contain"
            style={{ maxWidth: `${logoR}px`, maxHeight: `${logoR}px`, width: `${logoR}px`, height: `${logoR}px` }}
          />
        ) : showPlaceholder ? (
          <div
            className="border border-dashed border-stone-300 rounded flex items-center justify-center text-xs text-stone-400"
            style={{ width: `${Math.min(logoR, 64)}px`, height: `${Math.min(logoR, 64)}px` }}
          >
            Logo
          </div>
        ) : null}
      </div>
    </div>
  );
};
