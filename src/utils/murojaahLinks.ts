import QRCode from 'qrcode';
import { MurojaahClassLink, SchoolInfo } from '../types';
import { ROMAN_CLASS } from '../data/seedData';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const INITIAL_SUFFIX: Record<string, string> = {
  '1': '8N4P',
  '2': '5R7W',
  '3': '3T9K',
  '4': '6M2V',
  '5': '9H4X',
  '6': '2J8Z'
};

export function generateRandomSuffix(length = 4): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return result;
}

export function generateClassMurojaahCode(className: string): string {
  return `MRJ-K${className}-${generateRandomSuffix(4)}`;
}

export function getDefaultMurojaahLinks(): Record<string, MurojaahClassLink> {
  const now = new Date().toISOString();
  const links: Record<string, MurojaahClassLink> = {};
  ['1', '2', '3', '4', '5', '6'].forEach((cls) => {
    links[cls] = {
      className: cls,
      code: `MRJ-K${cls}-${INITIAL_SUFFIX[cls] || generateRandomSuffix(4)}`,
      active: true,
      title: `Muroja'ah Kelas ${ROMAN_CLASS[cls] || cls}`,
      updatedAt: now
    };
  });
  return links;
}

export function normalizeMurojaahLinks(
  existing?: Record<string, MurojaahClassLink>
): Record<string, MurojaahClassLink> {
  const defaults = getDefaultMurojaahLinks();
  const merged: Record<string, MurojaahClassLink> = {};
  ['1', '2', '3', '4', '5', '6'].forEach((cls) => {
    const item = existing?.[cls];
    if (item && item.code) {
      merged[cls] = {
        ...defaults[cls],
        ...item,
        className: cls
      };
    } else {
      merged[cls] = defaults[cls];
    }
  });
  return merged;
}

export function buildMurojaahUrl(code: string): string {
  if (typeof window === 'undefined') {
    return `/?murojaah=${encodeURIComponent(code)}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`.replace(/\/+$/, '');
  return `${base || window.location.origin}/?murojaah=${encodeURIComponent(code)}`;
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function generateQrDataUrl(url: string, size = 512): Promise<string> {
  return QRCode.toDataURL(url, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#064e3b',
      light: '#ffffff'
    }
  });
}

export async function downloadRawQrPng(
  code: string,
  className: string,
  url: string
): Promise<void> {
  const dataUrl = await generateQrDataUrl(url, 800);
  const safeCode = code.replace(/[^A-Za-z0-9_-]/g, '');
  triggerDataUrlDownload(dataUrl, `QR_Murojaah_Kelas_${className}_${safeCode}.png`);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function downloadQrCardPng(
  link: MurojaahClassLink,
  school: SchoolInfo,
  url: string
): Promise<void> {
  const W = 900;
  const H = 1140;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#f5f5f4';
  ctx.fillRect(0, 0, W, H);

  // Outer card
  ctx.save();
  roundRect(ctx, 44, 44, W - 88, H - 88, 36);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#d6d3d1';
  ctx.stroke();
  ctx.clip();

  // Header band
  ctx.fillStyle = '#065f46';
  ctx.fillRect(44, 44, W - 88, 200);

  // Subtle gold accent strip
  ctx.fillStyle = '#d97706';
  ctx.fillRect(44, 240, W - 88, 8);

  // School name
  ctx.fillStyle = '#a7f3d0';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((school.nama || 'MI SYURIYAH').toUpperCase(), W / 2, 106);

  // Main title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(`MUROJA'AH KELAS ${ROMAN_CLASS[link.className] || link.className}`, W / 2, 168);

  // Subtitle
  ctx.fillStyle = '#ecfdf5';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Scan QR Code untuk Setoran Hafalan & Muroja'ah · Semester ${school.semester}`, W / 2, 212);

  // QR Frame
  const qrSize = 520;
  const qrX = (W - qrSize) / 2;
  const qrY = 300;
  roundRect(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#065f46';
  ctx.stroke();

  // Render QR directly onto canvas
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: qrSize,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#064e3b',
      light: '#ffffff'
    }
  });
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Unique code pill
  const pillW = 420;
  const pillH = 68;
  const pillX = (W - pillW) / 2;
  const pillY = 884;
  roundRect(ctx, pillX, pillY, pillW, pillH, 16);
  ctx.fillStyle = '#ecfdf5';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#a7f3d0';
  ctx.stroke();

  ctx.fillStyle = '#065f46';
  ctx.font = '700 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('KODE UNIK KELAS', W / 2, pillY + 24);

  ctx.fillStyle = '#064e3b';
  ctx.font = '800 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(link.code, W / 2, pillY + 56);

  // URL caption
  ctx.fillStyle = '#57534e';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  const shortUrl = url.length > 62 ? `${url.slice(0, 59)}...` : url;
  ctx.fillText(shortUrl, W / 2, 996);

  // Helper caption
  ctx.fillStyle = '#78716c';
  ctx.font = '500 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Guru Pengampu: ${school.guru || '-'}  ·  TA ${school.tahun || '-'}`, W / 2, 1028);

  // Footer
  ctx.fillStyle = '#a8a29e';
  ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('E_Rapor_MI_Syuriyah_App', W - 76, 1072);

  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  const safeCode = link.code.replace(/[^A-Za-z0-9_-]/g, '');
  triggerDataUrlDownload(dataUrl, `Kartu_QR_Murojaah_Kelas_${link.className}_${safeCode}.png`);
}
