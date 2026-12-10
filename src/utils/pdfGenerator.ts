import { Student, SchoolInfo, ClassTarget } from '../types';
import { calculateStudent, formatScore, getPredikat, getSurahAverage, checkTargetAchievement } from './calculations';
import { ROMAN_CLASS, PREDICATE_COMMENTS, DEFAULT_RAPORT_BG, DEFAULT_RAPORT_BG_IMAGE } from '../data/seedData';
import { PAPER_DIMENSIONS } from '../components/RaportWatermarkLayer';
import { resolveKopConfig } from '../components/KopSuratHeader';

const WR = [250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278]
  .concat(Array(10).fill(500), [278, 278, 564, 564, 564, 444, 921],
    [722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611],
    [333, 278, 333, 469, 500, 333],
    [444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444],
    [480, 200, 480, 541]);

const WB = [250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278]
  .concat(Array(10).fill(500), [333, 333, 570, 570, 570, 500, 930],
    [722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667],
    [333, 278, 333, 581, 500, 333],
    [500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444],
    [394, 220, 394, 520]);

const PT = 72 / 25.4;

function tw(s: string, bold?: boolean): number {
  let w = 0;
  for (const ch of String(s)) {
    const c = ch.charCodeAt(0);
    w += (c >= 32 && c <= 126) ? (bold ? WB : WR)[c - 32] : 500;
  }
  return w / 1000;
}

function pdfEnc(s: string | number | undefined | null): string {
  if (s === undefined || s === null) return '';
  return String(s)
    .replace(/[^\x20-\x7e]/g, (c) => (c === '–' ? '\x96' : (c.charCodeAt(0) > 159 && c.charCodeAt(0) < 256 ? c : '?')))
    .replace(/([\\()])/g, '\\$1');
}

function wrapText(s: string, maxMm: number, size: number, bold?: boolean): string[] {
  const words = String(s || '').split(/\s+/);
  const lines: string[] = [];
  let current = '';
  words.forEach((w) => {
    const t = current ? current + ' ' + w : w;
    if ((tw(t, bold) * size) / PT > maxMm && current) {
      lines.push(current);
      current = w;
    } else {
      current = t;
    }
  });
  if (current) lines.push(current);
  return lines;
}

interface ImageObj {
  w: number;
  h: number;
  bytes: Uint8Array;
}

async function jpegOf(src: string): Promise<ImageObj | null> {
  return new Promise((resolve) => {
    if (!src || src.length < 10) return resolve(null);
    let resolved = false;
    const finish = (result: ImageObj | null) => {
      if (!resolved) {
        resolved = true;
        resolve(result);
      }
    };
    // 2500ms safety timeout to prevent hanging UI during PDF generation
    const timer = setTimeout(() => finish(null), 2500);

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      img.onload = () => {
        clearTimeout(timer);
        try {
          const w = img.width || 100;
          const h = img.height || 100;
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext('2d');
          if (!ctx) return finish(null);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const b64 = cv.toDataURL('image/jpeg', 0.92).split(',')[1];
          if (!b64) return finish(null);
          const bin = atob(b64);
          const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          finish({ w, h, bytes: u });
        } catch {
          finish(null);
        }
      };
      img.src = src;
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

async function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || src.length < 4) return resolve(null);
    let done = false;
    const finish = (res: HTMLImageElement | null) => {
      if (!done) {
        done = true;
        resolve(res);
      }
    };
    const timer = setTimeout(() => finish(null), 2500);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        clearTimeout(timer);
        finish(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      img.src = src;
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

async function renderRaportBgJpeg(
  school: SchoolInfo,
  pageWmm: number,
  pageHmm: number
): Promise<ImageObj | null> {
  const bg = {
    ...DEFAULT_RAPORT_BG,
    text: school.nama || DEFAULT_RAPORT_BG.text,
    ...(school.raportBg || {})
  };
  if (!bg.enabled) return null;

  const scale = 5.5; // ~1155px wide for A4, crisp & compact
  const cw = Math.round(pageWmm * scale);
  const ch = Math.round(pageHmm * scale);
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);

  if (bg.mode === 'image') {
    const img = await loadHtmlImage(bg.bgImage || DEFAULT_RAPORT_BG_IMAGE);
    if (!img) return null;
    ctx.save();
    ctx.globalAlpha = Math.max(0.05, Math.min(1, bg.bgImageOpacity ?? 0.45));
    // Cover-fit image
    const imgRatio = img.width / (img.height || 1);
    const cvRatio = cw / ch;
    let dw = cw;
    let dh = ch;
    let dx = 0;
    let dy = 0;
    if (imgRatio > cvRatio) {
      dw = ch * imgRatio;
      dx = (cw - dw) / 2;
    } else {
      dh = cw / imgRatio;
      dy = (ch - dh) / 2;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  } else {
    // Generated mode: repeating diagonal text + centered logo with configurable layer order
    const isLogoAboveText = (bg.logoLayer ?? 'above-text') === 'above-text';
    const useLogoBackdrop = isLogoAboveText && (bg.logoBackdrop ?? true);

    const drawDiagonalText = () => {
      if (!bg.showText || !(bg.text || school.nama)) return;
      const txt = (bg.text || school.nama || 'MI SYURIYAH').trim();
      const fontSizePx = Math.round((bg.textSize || 15) * (cw / 794));
      const angleRad = ((bg.textAngle ?? -35) * Math.PI) / 180;
      const charCount = Math.max(8, txt.length);
      const stepX = Math.round(charCount * fontSizePx * 0.72 + 56 * (cw / 794));
      const stepY = Math.round(fontSizePx * 2.3);

      ctx.save();
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate(angleRad);
      ctx.fillStyle = bg.textColor || '#7cb342';
      ctx.globalAlpha = Math.max(0.03, Math.min(0.8, bg.textOpacity ?? 0.3));
      ctx.font = `500 ${fontSizePx}px Georgia, "Times New Roman", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const diag = Math.hypot(cw, ch);
      let rowIndex = 0;
      for (let yy = -diag; yy <= diag; yy += stepY) {
        const offsetX = rowIndex % 2 === 0 ? 0 : stepX / 2;
        for (let xx = -diag; xx <= diag; xx += stepX) {
          ctx.fillText(txt, xx + offsetX, yy);
        }
        rowIndex++;
      }
      ctx.restore();
    };

    const drawCenterLogo = async () => {
      if (!bg.showLogo) return;
      const logoImg = await loadHtmlImage(bg.logoSrc || school.logoL || '');
      if (!logoImg) return;
      const maxLogoW = cw * (Math.max(15, Math.min(80, bg.logoSize ?? 42)) / 100);
      const maxLogoH = ch * 0.65;
      const r = Math.min(maxLogoW / (logoImg.width || 1), maxLogoH / (logoImg.height || 1));
      const lw = logoImg.width * r;
      const lh = logoImg.height * r;

      if (useLogoBackdrop) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.ellipse(cw / 2, ch / 2, lw / 2, lh / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0.03, Math.min(1, bg.logoOpacity ?? 0.28));
      ctx.drawImage(logoImg, (cw - lw) / 2, (ch - lh) / 2, lw, lh);
      ctx.restore();
    };

    if (isLogoAboveText) {
      drawDiagonalText();
      await drawCenterLogo();
    } else {
      await drawCenterLogo();
      drawDiagonalText();
    }
  }

  try {
    const b64 = cv.toDataURL('image/jpeg', 0.85).split(',')[1];
    if (!b64) return null;
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return { w: cw, h: ch, bytes: u };
  } catch {
    return null;
  }
}

function drawPage(
  st: Student,
  sc: SchoolInfo,
  surahList: string[],
  className: string,
  imgs: Record<string, ImageObj>,
  pageWmm: number,
  pageHmm: number,
  target?: ClassTarget
): string {
  let o = '';
  const PH = pageHmm * PT;
  const px = (v: number) => (v * PT).toFixed(2);
  const py = (v: number) => (PH - v * PT).toFixed(2);
  const d = (v: number) => (v * PT).toFixed(2);

  // Draw full-page background watermark first if available
  if (imgs.raportBg) {
    o += `q ${d(pageWmm)} 0 0 ${d(pageHmm)} 0 0 cm /raportBg Do Q\n`;
  }

  const T = (
    s: string,
    x: number,
    y: number,
    op: { s?: number; b?: number | boolean; a?: 'center' | 'right' | 'left'; g?: number } = {}
  ): number => {
    s = String(s);
    const sz = op.s || 10;
    const isBold = Boolean(op.b);
    const w = ((tw(s, isBold) * sz) / PT);
    const xx = op.a === 'center' ? x - w / 2 : op.a === 'right' ? x - w : x;
    o += `BT /${isBold ? 'F2' : 'F1'} ${sz} Tf ${op.g !== undefined ? op.g : 0.08} g ${px(xx)} ${py(y)} Td (${pdfEnc(s)}) Tj ET\n`;
    return w;
  };

  const LN = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    o += `${w} w 0.65 G ${px(x1)} ${py(y1)} m ${px(x2)} ${py(y2)} l S\n`;
  };

  const RC = (x: number, y: number, w: number, h: number, fill?: boolean) => {
    o += `0.45 w 0.72 G ${fill ? '0.95 g ' : ''}${px(x)} ${py(y + h)} ${d(w)} ${d(h)} re ${fill ? 'B' : 'S'}\n`;
  };

  const IMG = (k: string, x: number, y: number, box: number) => {
    const im = imgs[k];
    if (!im) return;
    const r = Math.min(box / im.w, box / im.h);
    const w = im.w * r;
    const h = im.h * r;
    o += `q ${d(w)} 0 0 ${d(h)} ${px(x + (box - w) / 2)} ${py(y + box - (box - h) / 2)} cm /${k} Do Q\n`;
  };

  interface ColDef {
    w: number;
    a?: 'center' | 'right' | 'left';
  }

  const table = (
    x: number,
    y0: number,
    cols: ColDef[],
    head: string[],
    rows: (string[] | { cells: string[]; bold?: boolean })[],
    rh: number,
    fs: number
  ): number => {
    let y = y0;
    const row = (cells: string[], bold?: boolean, fill?: boolean) => {
      let cx = x;
      cells.forEach((c, i) => {
        const colDef = cols[i] || { w: 20, a: 'left' };
        RC(cx, y, colDef.w, rh, fill);
        const al = colDef.a || 'left';
        T(c ?? '', al === 'center' ? cx + colDef.w / 2 : cx + 1.8, y + rh * 0.68, { b: bold, s: fs, a: al });
        cx += colDef.w;
      });
      y += rh;
    };
    row(head, true, true);
    rows.forEach((r) => {
      if (!r) return;
      const isObj = typeof r === 'object' && r !== null && 'cells' in r && Array.isArray((r as any).cells);
      row(isObj ? (r as any).cells : (Array.isArray(r) ? r : []), isObj ? (r as any).bold : false);
    });
    return y;
  };

  const X0 = (pageWmm - 174) / 2;
  const CX = pageWmm / 2;
  const W = 174;
  const k = calculateStudent(st);
  const kop = resolveKopConfig(sc);
  let y = 14;

  const logoLmm = Math.max(10, Math.min(34, (kop.logoLSize / 76) * 22));
  const logoRmm = Math.max(10, Math.min(34, (kop.logoRSize / 76) * 22));
  const yayasanPt = Math.max(6.5, Math.min(18, (kop.yayasanSize / 12) * 9.5));
  const namaPt = Math.max(10, Math.min(26, (kop.namaSize / 22) * 15));
  const alamatPt = Math.max(6, Math.min(14, (kop.alamatSize / 11) * 8.5));

  const yYayasan = y + Math.max(4.5, yayasanPt * 0.48);
  const yNama = yYayasan + Math.max(5.5, namaPt * 0.44);
  const yAlamat1 = yNama + Math.max(4.5, alamatPt * 0.56);
  const yAlamat2 = yAlamat1 + Math.max(3.6, alamatPt * 0.47);
  const textBlockH = yAlamat2 - y + 2;
  const headerH = Math.max(logoLmm, logoRmm, textBlockH, 23);

  IMG('logoL', X0, y + (headerH - logoLmm) / 2, logoLmm);
  IMG('logoR', X0 + W - logoRmm, y + (headerH - logoRmm) / 2, logoRmm);

  const textOffsetY = Math.max(0, (headerH - textBlockH) / 2);
  T(sc.yayasan, CX, yYayasan + textOffsetY, { b: 1, s: yayasanPt, a: 'center' });
  T(sc.nama, CX, yNama + textOffsetY, { b: 1, s: namaPt, a: 'center' });
  T(`${sc.alamat}${sc.desa ? ' ' + sc.desa : ''}`, CX, yAlamat1 + textOffsetY, { s: alamatPt, g: 0.3, a: 'center' });
  T(`Kecamatan ${sc.kec}, Kabupaten ${sc.kab} – ${sc.prov}`, CX, yAlamat2 + textOffsetY, { s: alamatPt, g: 0.3, a: 'center' });

  y += headerH + 3;
  LN(X0, y, X0 + W, y, 0.7);

  y += 9;
  T('CAPAIAN HASIL BELAJAR', CX, y, { b: 1, s: 12, a: 'center' });
  y += 8;

  const id = (l: string, v: string, x: number, yy: number) => {
    T(l, x, yy, { s: 10 });
    T(': ' + v, x + 20, yy, { s: 10 });
  };

  id('Nama', st.nama, X0, y);
  id('Kelas', ROMAN_CLASS[className] || className, X0 + 108, y);
  id('NISN', st.nisn, X0, y + 5);
  id('Semester', sc.semester, X0 + 108, y + 5);
  id('Sekolah', sc.nama, X0, y + 10);
  id('Tahun', sc.tahun, X0 + 108, y + 10);

  y += 17;
  T('1. Materi Tahassus', X0, y, { b: 1, s: 10.5 });
  const ach = checkTargetAchievement(st, target, surahList);
  const targetHafalan = target?.targetHafalanSurah
    ? `${target.targetHafalanSurah} (Min. ${target.targetSurahCount} Surat)`
    : '–';
  const targetJilid = target?.targetJilid || '–';

  y = table(
    X0,
    y + 2,
    [{ w: 10, a: 'center' }, { w: 56 }, { w: 46 }, { w: 42 }, { w: 20, a: 'center' }],
    ['No', 'Materi Tahassus', 'Target Kelas', 'Capaian Siswa', 'Status'],
    [
      ['1', 'Hafalan Surat', targetHafalan, st.hafalan || '–', !st.hafalan || st.hafalan.trim() === '-' || st.hafalan.trim() === '–' ? '–' : (ach.hafalanAchieved ? 'Tuntas' : 'Proses')],
      ['2', 'Fashohati/Qiroati', targetJilid, st.jilid || '–', !st.jilid || st.jilid.trim() === '-' || st.jilid.trim() === '–' ? '–' : (ach.jilidAchieved ? 'Tuntas' : 'Proses')]
    ],
    5.4,
    9.5
  ) + 6;

  T('2. Penilaian Tahfidz', X0, y, { b: 1, s: 10.5 });
  const cols2: ColDef[] = [{ w: 12, a: 'center' }, { w: 110 }, { w: 26, a: 'center' }, { w: 26, a: 'center' }];
  y = table(
    X0,
    y + 2,
    cols2,
    ['No', 'Penilaian Tahfidz', 'Nilai', 'Predikat'],
    [
      ['1', 'Tajwid', formatScore(k.t, 0), getPredikat(k.t) || '–'],
      ['2', 'Makhroj', formatScore(k.m, 0), getPredikat(k.m) || '–'],
      ['3', 'Kelancaran', formatScore(k.l, 0), getPredikat(k.l) || '–'],
      { cells: ['4', 'Nilai', formatScore(k.f, 1), k.g || '–'], bold: true }
    ],
    5.4,
    9.5
  ) + 6;

  T('3. Materi Hafalan', X0, y, { b: 1, s: 10.5 });
  const done = Object.keys(st.s || {})
    .map(Number)
    .sort((a, b) => a - b);
  const half = Math.ceil(done.length / 2);
  const rh = half > 16 ? 4.6 : 5.2;
  const cols3: ColDef[] = [{ w: 10, a: 'center' }, { w: 41 }, { w: 17, a: 'center' }, { w: 17, a: 'center' }];
  const rws = (a: number[]) =>
    a.map((i) => {
      const v = getSurahAverage(st.s?.[i]);
      return [String(i + 1), surahList[i] || `Surat ${i + 1}`, formatScore(v), getPredikat(v) || '–'];
    });
  const hd = ['No', 'Surat', 'Nilai', 'Predikat'];
  let ye = y + 2;

  if (done.length) {
    const e1 = table(X0, y + 2, cols3, hd, rws(done.slice(0, half)), rh, 9);
    const e2 = half < done.length ? table(X0 + 89, y + 2, cols3, hd, rws(done.slice(half)), rh, 9) : y + 2;
    ye = Math.max(e1, e2);
  } else {
    T('Belum ada surat yang dinilai.', X0, y + 7, { s: 9.5 });
    ye = y + 10;
  }

  y = ye + 5;
  const cm = k.g ? PREDICATE_COMMENTS[k.g] : '–';
  const cl = wrapText(cm, W - 6, 9.5);
  const bh = 6.5 + cl.length * 4.3;

  RC(X0, y, W, bh);
  T('Catatan', X0 + 2, y + 4.6, { b: 1, s: 9.5 });
  cl.forEach((l, i) => T(l, X0 + 2, y + 9 + i * 4.3, { s: 9.5 }));

  y += bh + 8;
  const cx = [X0 + 29, CX, X0 + W - 29];
  T('Orang Tua/Wali', cx[0], y + 4.5, { s: 10, a: 'center' });
  T('Kepala Madrasah', cx[1], y + 4.5, { s: 10, a: 'center' });
  T(sc.tanggal, cx[2], y, { s: 10, a: 'center' });
  T('Guru Pengampu', cx[2], y + 4.5, { s: 10, a: 'center' });

  const ny = y + 4.5 + 20;
  T('(................................)', cx[0], ny, { s: 10, a: 'center' });
  const signatures: [string, number][] = [
    [sc.kepala, cx[1]],
    [sc.guru, cx[2]]
  ];
  signatures.forEach(([n, x]) => {
    T(n, x, ny, { b: 1, s: 10, a: 'center' });
  });

  // Footer teks aplikasi di kanan bawah setiap halaman PDF
  T('E_Rapor_MI_Syuriyah_App', pageWmm - 14, pageHmm - 7, { s: 8, a: 'right', g: 0.45 });

  return o;
}

function assemblePdf(pages: string[], imgs: Record<string, ImageObj>, pageWpt: number, pageHpt: number): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  let off = 0;
  const offs: number[] = [];

  const put = (b: string | Uint8Array) => {
    const u = typeof b === 'string' ? Uint8Array.from(b, (c) => c.charCodeAt(0) & 255) : b;
    chunks.push(u);
    off += u.length;
  };

  const ik = Object.keys(imgs);
  const io: Record<string, number> = {};
  let n = 5;
  ik.forEach((k) => {
    io[k] = n++;
  });

  const po = pages.map(() => {
    const p = n;
    n += 2;
    return p;
  });
  const total = n - 1;

  const obj = (id: number, fn: () => void) => {
    offs[id] = off;
    put(id + ' 0 obj\n');
    fn();
    put('\nendobj\n');
  };

  put('%PDF-1.4\n');
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => put('<</Type/Pages/Count ' + pages.length + '/Kids[' + po.map((p) => p + ' 0 R').join(' ') + ']>>'));
  obj(3, () => put('<</Type/Font/Subtype/Type1/BaseFont/Times-Roman/Encoding/WinAnsiEncoding>>'));
  obj(4, () => put('<</Type/Font/Subtype/Type1/BaseFont/Times-Bold/Encoding/WinAnsiEncoding>>'));

  ik.forEach((k) => {
    const im = imgs[k];
    obj(io[k], () => {
      put(
        `<</Type/XObject/Subtype/Image/Width ${im.w}/Height ${im.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${im.bytes.length}>>\nstream\n`
      );
      put(im.bytes);
      put('\nendstream');
    });
  });

  const xo = ik.map((k) => `/${k} ${io[k]} 0 R`).join(' ');

  pages.forEach((ops, i) => {
    const p = po[i];
    obj(p, () =>
      put(
        `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pageWpt.toFixed(2)} ${pageHpt.toFixed(2)}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<<${xo}>>>>/Contents ${
          p + 1
        } 0 R>>`
      )
    );
    obj(p + 1, () => {
      put(`<</Length ${ops.length}>>\nstream\n`);
      put(ops);
      put('\nendstream');
    });
  });

  const xr = off;
  let x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
  for (let i = 1; i <= total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  put(x + `trailer\n<</Size ${total + 1}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);

  const out = new Uint8Array(off);
  let p = 0;
  chunks.forEach((c) => {
    out.set(c, p);
    p += c.length;
  });

  return out.buffer;
}

export async function generateAndDownloadPdf(
  students: Student[],
  school: SchoolInfo,
  surahList: string[],
  className: string,
  filename?: string,
  target?: ClassTarget
): Promise<void> {
  const paperKey = school.raportBg?.paperSize || 'A4';
  const paper = PAPER_DIMENSIONS[paperKey] || PAPER_DIMENSIONS.A4;
  const pageWmm = paper.widthMm;
  const pageHmm = paper.heightMm;

  const imgs: Record<string, ImageObj> = {};
  const bgImg = await renderRaportBgJpeg(school, pageWmm, pageHmm);
  if (bgImg) imgs.raportBg = bgImg;

  if (school.logoL) {
    const im = await jpegOf(school.logoL);
    if (im) imgs.logoL = im;
  }
  if (school.logoR) {
    const im = await jpegOf(school.logoR);
    if (im) imgs.logoR = im;
  }

  const pages = students.map((st) => drawPage(st, school, surahList, className, imgs, pageWmm, pageHmm, target));
  const buffer = assemblePdf(pages, imgs, pageWmm * PT, pageHmm * PT);

  const blob = new Blob([buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download =
    filename ||
    (students.length === 1
      ? `Raport_${(students[0]?.nama || 'Siswa').replace(/[^A-Za-z0-9]+/g, '_')}.pdf`
      : `Raport_Tahassus_Kelas_${className}.pdf`);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
