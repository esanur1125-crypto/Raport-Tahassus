import React, { useEffect, useState } from 'react';
import { MurojaahClassLink, SchoolInfo, Student } from '../types';
import { ROMAN_CLASS } from '../data/seedData';
import {
  buildMurojaahUrl,
  generateQrDataUrl,
  downloadRawQrPng,
  downloadQrCardPng,
  generateClassMurojaahCode
} from '../utils/murojaahLinks';
import {
  QrCode,
  Copy,
  Check,
  Download,
  RefreshCw,
  ExternalLink,
  Printer,
  Share2,
  Image as ImageIcon,
  Power
} from 'lucide-react';

interface MurojaahLinksViewProps {
  links: Record<string, MurojaahClassLink>;
  classes: Record<string, Student[]>;
  school: SchoolInfo;
  activeClass: string;
  onUpdateClassLink: (className: string, updated: MurojaahClassLink) => void;
  onOpenPublicForm: (code: string) => void;
  onPrintAllQr: () => void;
}

export const MurojaahLinksView: React.FC<MurojaahLinksViewProps> = ({
  links,
  classes,
  school,
  activeClass,
  onUpdateClassLink,
  onOpenPublicForm,
  onPrintAllQr
}) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmRegenCls, setConfirmRegenCls] = useState<string | null>(null);
  const [busyDownload, setBusyDownload] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const cls of ['1', '2', '3', '4', '5', '6']) {
        const item = links[cls];
        if (!item) continue;
        try {
          next[cls] = await generateQrDataUrl(buildMurojaahUrl(item.code), 360);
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

  const handleCopy = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    showToast(`${label} berhasil disalin.`);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
  };

  const handleRegenerate = (cls: string) => {
    if (confirmRegenCls !== cls) {
      setConfirmRegenCls(cls);
      setTimeout(() => setConfirmRegenCls((cur) => (cur === cls ? null : cur)), 3500);
      return;
    }
    const current = links[cls];
    const newCode = generateClassMurojaahCode(cls);
    onUpdateClassLink(cls, {
      ...current,
      className: cls,
      code: newCode,
      updatedAt: new Date().toISOString()
    });
    setConfirmRegenCls(null);
    showToast(`Kode unik Kelas ${cls} diperbarui menjadi ${newCode}.`);
  };

  const handleToggleActive = (cls: string) => {
    const current = links[cls];
    const nextActive = !current.active;
    onUpdateClassLink(cls, {
      ...current,
      active: nextActive,
      updatedAt: new Date().toISOString()
    });
    showToast(`Link Muroja'ah Kelas ${cls} ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
  };

  const handleDownloadQr = async (cls: string) => {
    const item = links[cls];
    if (!item) return;
    try {
      setBusyDownload(`qr-${cls}`);
      await downloadRawQrPng(item.code, cls, buildMurojaahUrl(item.code));
      showToast(`QR Code Kelas ${cls} berhasil diunduh.`);
    } catch {
      showToast('Gagal mengunduh QR Code.');
    } finally {
      setBusyDownload(null);
    }
  };

  const handleDownloadCard = async (cls: string) => {
    const item = links[cls];
    if (!item) return;
    try {
      setBusyDownload(`card-${cls}`);
      await downloadQrCardPng(item, school, buildMurojaahUrl(item.code));
      showToast(`Kartu QR Muroja'ah Kelas ${cls} berhasil diunduh.`);
    } catch {
      showToast('Gagal membuat gambar Kartu QR.');
    } finally {
      setBusyDownload(null);
    }
  };

  const handleDownloadAllCards = async () => {
    setBusyDownload('all');
    try {
      for (const cls of ['1', '2', '3', '4', '5', '6']) {
        const item = links[cls];
        if (item) {
          await downloadQrCardPng(item, school, buildMurojaahUrl(item.code));
          await new Promise((r) => setTimeout(r, 250));
        }
      }
      showToast('Seluruh 6 Kartu QR Kelas berhasil diunduh.');
    } catch {
      showToast('Sebagian gambar gagal diunduh.');
    } finally {
      setBusyDownload(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-6 border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
              Link Unik &amp; QR Code Muroja'ah per Kelas
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 max-w-2xl">
              Setiap kelas memiliki kode dan link unik tersendiri agar siswa atau orang tua dapat langsung mengirim setoran muroja'ah ke kelas yang tepat. QR code dapat diunduh sebagai gambar PNG atau dicetak langsung.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busyDownload === 'all'}
            onClick={handleDownloadAllCards}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{busyDownload === 'all' ? 'Mengunduh...' : 'Download Semua Kartu'}</span>
          </button>
          <button
            type="button"
            onClick={onPrintAllQr}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-xl transition-colors cursor-pointer shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Semua QR (A4)</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* 6 Class Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {['1', '2', '3', '4', '5', '6'].map((cls) => {
          const item = links[cls];
          if (!item) return null;
          const url = buildMurojaahUrl(item.code);
          const studentCount = (classes[cls] || []).length;
          const isCurrent = cls === activeClass;
          const waText = encodeURIComponent(
            `Assalamu'alaikum Wr. Wb.\nBerikut link & kode unik setoran Muroja'ah Kelas ${cls} (${ROMAN_CLASS[cls] || cls}) ${school.nama}:\n\nKode Unik: ${item.code}\nLink Setoran: ${url}\n\nTerima kasih.`
          );

          return (
            <div
              key={cls}
              className={`bg-white dark:bg-stone-900 rounded-2xl border shadow-xs flex flex-col overflow-hidden transition-colors ${
                isCurrent
                  ? 'border-emerald-400 dark:border-emerald-600 ring-1 ring-emerald-300 dark:ring-emerald-700'
                  : 'border-stone-200 dark:border-stone-800'
              }`}
            >
              {/* Card Header */}
              <div className="px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2 bg-stone-50/70 dark:bg-stone-800/40">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm shrink-0 ${
                      item.active
                        ? 'bg-emerald-800 text-white'
                        : 'bg-stone-200 dark:bg-stone-700 text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    {ROMAN_CLASS[cls] || cls}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      <span>Kelas {cls}</span>
                      {isCurrent && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                          Aktif
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      {studentCount} siswa · {item.active ? 'Link Terbuka' : 'Link Ditutup'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleActive(cls)}
                  title={item.active ? 'Nonaktifkan link kelas ini' : 'Aktifkan link kelas ini'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    item.active
                      ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700 hover:bg-stone-200'
                  }`}
                >
                  <Power className="w-3 h-3" />
                  <span>{item.active ? 'Aktif' : 'Nonaktif'}</span>
                </button>
              </div>

              {/* QR & Code Body */}
              <div className="p-5 flex-1 flex flex-col gap-4">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-44 h-44 bg-white border border-stone-200 dark:border-stone-700 rounded-2xl p-2.5 flex items-center justify-center shadow-2xs ${
                      !item.active ? 'opacity-45 grayscale' : ''
                    }`}
                  >
                    {qrMap[cls] ? (
                      <img
                        src={qrMap[cls]}
                        alt={`QR Code Muroja'ah Kelas ${cls}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="w-10 h-10 text-stone-300 animate-pulse" />
                    )}
                  </div>

                  {/* Download QR Actions */}
                  <div className="grid grid-cols-2 gap-2 w-full mt-3">
                    <button
                      type="button"
                      disabled={busyDownload === `qr-${cls}`}
                      onClick={() => handleDownloadQr(cls)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-[11px] font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100 cursor-pointer disabled:opacity-50"
                      title="Unduh gambar QR Code polos (PNG)"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>Download QR</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyDownload === `card-${cls}`}
                      onClick={() => handleDownloadCard(cls)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-[11px] font-semibold bg-emerald-800 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                      title="Unduh kartu poster QR Code lengkap siap bagikan (PNG)"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Kartu QR</span>
                    </button>
                  </div>
                </div>

                {/* Unique Code Field */}
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Kode Unik Kelas {cls}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 font-mono font-bold text-sm tracking-wide text-emerald-900 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 rounded-lg px-3 py-1.5 truncate">
                      {item.code}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.code, `code-${cls}`, `Kode unik Kelas ${cls}`)}
                      className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 cursor-pointer"
                      title="Salin kode unik"
                    >
                      {copiedKey === `code-${cls}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRegenerate(cls)}
                      className={`px-2 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                        confirmRegenCls === cls
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300'
                      }`}
                      title="Buat ulang kode unik kelas ini"
                    >
                      {confirmRegenCls === cls ? 'Yakin?' : <RefreshCw className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Unique URL Field */}
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Link Unik Muroja'ah
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={url}
                      className="flex-1 text-[11px] font-mono bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-stone-700 dark:text-stone-300 focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(url, `url-${cls}`, `Link Kelas ${cls}`)}
                      className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 cursor-pointer"
                      title="Salin link unik"
                    >
                      {copiedKey === `url-${cls}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Share & Open Form Actions */}
                <div className="pt-2 mt-auto border-t border-stone-100 dark:border-stone-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenPublicForm(item.code)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Form</span>
                  </button>
                  <a
                    href={`https://wa.me/?text=${waText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 cursor-pointer"
                    title="Bagikan link & kode ke WhatsApp"
                  >
                    <Share2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
