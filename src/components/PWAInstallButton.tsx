import React, { useState } from 'react';
import { Download, X, Smartphone, Share, PlusSquare, Monitor } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useBackOverlay } from '../hooks/useHistoryBack';

interface PWAInstallButtonProps {
  variant?: 'header' | 'full';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  className = ''
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useBackOverlay(showGuide, () => setShowGuide(false), 'pwa-guide-modal');

  if (isInstalled) {
    if (variant === 'full') {
      return (
        <span className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold">
          <Smartphone className="w-4 h-4" />
          <span>Aplikasi Sudah Terpasang</span>
        </span>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'full' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer whitespace-nowrap ${className}`}
        >
          <Download className="w-4 h-4" />
          <span>{isInstallable ? 'Install Aplikasi Sekarang' : 'Cara Install Aplikasi (PWA)'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          title="Install Aplikasi ke Perangkat"
          className={`inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 border border-amber-400/40 rounded-xl md:rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-2xs ${className}`}
        >
          <Download className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
          <span className="hidden lg:inline">Install App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-[2px] p-4 no-print"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                    Install Raport Tahassus (PWA)
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Pasang di layar utama untuk akses cepat &amp; mode offline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan"
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-xs text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-stone-800/60 rounded-xl p-4 border border-stone-200 dark:border-stone-700">
                <div className="font-semibold text-stone-900 dark:text-stone-100">
                  Langkah di iPhone / iPad (Safari):
                </div>
                <ol className="space-y-2 list-decimal list-inside">
                  <li className="flex items-center gap-1.5">
                    <span>1. Ketuk ikon</span>
                    <Share className="w-3.5 h-3.5 text-sky-600 inline shrink-0" />
                    <strong>Bagikan (Share)</strong>
                    <span>di bilah Safari.</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span>2. Gulir dan pilih</span>
                    <PlusSquare className="w-3.5 h-3.5 text-emerald-700 inline shrink-0" />
                    <strong>Tambahkan ke Layar Utama</strong>.
                  </li>
                  <li>3. Ketuk <strong>Tambah</strong> di pojok kanan atas.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-stone-800/60 rounded-xl p-4 border border-stone-200 dark:border-stone-700">
                <div className="flex items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
                  <Monitor className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>Langkah di Android / Desktop (Chrome / Edge):</span>
                </div>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>Buka menu browser (ikon titik tiga <strong>⋮</strong> di kanan atas).</li>
                  <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
                  <li>Konfirmasi dengan menekan <strong>Instal</strong>.</li>
                </ol>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 pt-1">
                  Tip: Di browser desktop, ikon pemasangan juga muncul di sebelah kanan bilah alamat URL.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
