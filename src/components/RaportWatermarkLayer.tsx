import React, { useId } from 'react';
import { PaperSize, RaportBackgroundConfig, SchoolInfo } from '../types';
import { DEFAULT_RAPORT_BG, DEFAULT_RAPORT_BG_IMAGE } from '../data/seedData';

export interface PaperDimension {
  label: string;
  widthMm: number;
  heightMm: number;
  cssPageSize: string;
  previewClass: string;
  printMinHeightMm: number;
}

export const PAPER_DIMENSIONS: Record<PaperSize, PaperDimension> = {
  A4: {
    label: 'A4 (210 × 297 mm)',
    widthMm: 210,
    heightMm: 297,
    cssPageSize: 'A4 portrait',
    previewClass: 'w-[210mm] min-h-[297mm]',
    printMinHeightMm: 274
  },
  F4: {
    label: 'F4 / Folio (215 × 330 mm)',
    widthMm: 215,
    heightMm: 330,
    cssPageSize: '215mm 330mm',
    previewClass: 'w-[215mm] min-h-[330mm]',
    printMinHeightMm: 306
  },
  Letter: {
    label: 'Letter (216 × 279 mm)',
    widthMm: 215.9,
    heightMm: 279.4,
    cssPageSize: 'letter portrait',
    previewClass: 'w-[216mm] min-h-[279mm]',
    printMinHeightMm: 256
  }
};

export function resolveRaportBg(school: SchoolInfo): RaportBackgroundConfig {
  return {
    ...DEFAULT_RAPORT_BG,
    text: school.nama || DEFAULT_RAPORT_BG.text,
    ...(school.raportBg || {})
  };
}

interface RaportWatermarkLayerProps {
  school: SchoolInfo;
  scale?: number;
}

export const RaportWatermarkLayer: React.FC<RaportWatermarkLayerProps> = ({
  school,
  scale = 1
}) => {
  const patternId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bg = resolveRaportBg(school);

  if (!bg.enabled) return null;

  if (bg.mode === 'image') {
    const imgSrc = bg.bgImage || DEFAULT_RAPORT_BG_IMAGE;
    if (!imgSrc) return null;
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none"
      >
        <img
          src={imgSrc}
          alt=""
          className="w-full h-full object-cover"
          style={{ opacity: Math.max(0.05, Math.min(1, bg.bgImageOpacity ?? 0.45)) }}
        />
      </div>
    );
  }

  // Generated mode: repeating diagonal text + centered watermark logo
  const watermarkText = (bg.text || school.nama || 'MI SYURIYAH').trim();
  const fontSize = Math.max(8, (bg.textSize || 15) * scale);
  const angle = bg.textAngle ?? -35;
  const textOpacity = Math.max(0.03, Math.min(0.8, bg.textOpacity ?? 0.3));
  const textColor = bg.textColor || '#7cb342';

  // Estimate tile spacing based on text length so repeating words look crisp & balanced
  const charCount = Math.max(8, watermarkText.length);
  const tileW = Math.round((charCount * fontSize * 0.72 + 56 * scale));
  const tileH = Math.round(fontSize * 4.4);

  const logoSrc = bg.logoSrc || school.logoL || '';
  const logoOpacity = Math.max(0.03, Math.min(1, bg.logoOpacity ?? 0.28));
  const logoSizePct = Math.max(15, Math.min(80, bg.logoSize ?? 42));
  const isLogoAboveText = (bg.logoLayer ?? 'above-text') === 'above-text';
  const useLogoBackdrop = isLogoAboveText && (bg.logoBackdrop ?? true);

  const textLayer = bg.showText && watermarkText ? (
    <svg
      key="wm-text"
      className={`absolute inset-0 w-full h-full ${isLogoAboveText ? 'z-0' : 'z-10'}`}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern
          id={`wm-${patternId}`}
          width={tileW}
          height={tileH}
          patternUnits="userSpaceOnUse"
          patternTransform={`rotate(${angle})`}
        >
          <text
            x={tileW * 0.25}
            y={tileH * 0.35}
            fill={textColor}
            fillOpacity={textOpacity}
            fontFamily="'Source Serif 4', Georgia, 'Times New Roman', serif"
            fontSize={fontSize}
            fontWeight="500"
            letterSpacing="0.06em"
            textAnchor="middle"
          >
            {watermarkText}
          </text>
          <text
            x={tileW * 0.75}
            y={tileH * 0.85}
            fill={textColor}
            fillOpacity={textOpacity}
            fontFamily="'Source Serif 4', Georgia, 'Times New Roman', serif"
            fontSize={fontSize}
            fontWeight="500"
            letterSpacing="0.06em"
            textAnchor="middle"
          >
            {watermarkText}
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#wm-${patternId})`} />
    </svg>
  ) : null;

  const logoLayerEl = bg.showLogo && logoSrc ? (
    <div
      key="wm-logo"
      className={`absolute inset-0 flex items-center justify-center p-6 ${isLogoAboveText ? 'z-10' : 'z-0'}`}
    >
      <div
        className={`relative inline-flex items-center justify-center ${useLogoBackdrop ? 'rounded-full bg-white' : ''}`}
        style={{ width: `${logoSizePct}%` }}
      >
        <img
          src={logoSrc}
          alt=""
          className="w-full h-auto object-contain"
          style={{ opacity: logoOpacity }}
        />
      </div>
    </div>
  ) : null;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {isLogoAboveText ? (
        <>
          {textLayer}
          {logoLayerEl}
        </>
      ) : (
        <>
          {logoLayerEl}
          {textLayer}
        </>
      )}
    </div>
  );
};
