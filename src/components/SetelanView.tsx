import React, { useState, useRef, useEffect } from 'react';
import { SchoolInfo, AppState, ClassTarget, PaperSize, RaportBackgroundConfig, KopSuratConfig } from '../types';
import {
  DEFAULT_LOGO_MADRASAH,
  DEFAULT_RAPORT_BG,
  DEFAULT_RAPORT_BG_IMAGE,
  DEFAULT_KOP_CONFIG,
  JILID_OPTIONS,
  ROMAN_CLASS
} from '../data/seedData';
import { PAPER_DIMENSIONS, RaportWatermarkLayer, resolveRaportBg } from './RaportWatermarkLayer';
import { KopSuratHeader, resolveKopConfig } from './KopSuratHeader';
import { downloadJsonBackup } from '../utils/storage';
import { getSurahTargetCount } from '../utils/calculations';
import { googleSignIn, initAuth, getAccessToken } from '../utils/googleAuth';
import { exportStateToGoogleSheets, importStateFromGoogleSheets } from '../utils/sheetsService';
import {
  Building2,
  Image as ImageIcon,
  Copy,
  Check,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Target,
  BookOpen,
  Sparkles,
  FileSpreadsheet,
  FileText,
  Layers
} from 'lucide-react';

interface SetelanViewProps {
  school: SchoolInfo;
  onUpdateSchool: (updated: SchoolInfo) => void;
  fullState: AppState;
  onRestoreState: (restored: AppState) => void;
  onResetSeedData: () => void;
  targets: Record<string, ClassTarget>;
  onUpdateTarget: (className: string, updatedTarget: ClassTarget) => void;
  onResetTargets: () => void;
  surahList: string[];
}

export const SetelanView: React.FC<SetelanViewProps> = ({
  school,
  onUpdateSchool,
  fullState,
  onRestoreState,
  onResetSeedData,
  targets,
  onUpdateTarget,
  onResetTargets,
  surahList
}) => {
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreSuccess, setRestoreSuccess] = useState(false);
  const [armedReset, setArmedReset] = useState(false);
  const [selectedTargetClass, setSelectedTargetClass] = useState<string>('4');
  const [targetToast, setTargetToast] = useState(false);

  const [logoError, setLogoError] = useState<string | null>(null);

  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsMsg, setSheetsMsg] = useState<string | null>(null);
  const [sheetsErr, setSheetsErr] = useState<string | null>(null);
  const [isGoogleAuthed, setIsGoogleAuthed] = useState(false);
  const [manualSheetId, setManualSheetId] = useState(() => localStorage.getItem('raport_tahassus_spreadsheet_id') || '');

  const handleSaveSheetId = () => {
    if (manualSheetId.trim()) {
      localStorage.setItem('raport_tahassus_spreadsheet_id', manualSheetId.trim());
      setSheetsMsg('ID Google Spreadsheet berhasil disimpan!');
      setTimeout(() => setSheetsMsg(null), 3000);
    }
  };

  const [saveSettingsMsg, setSaveSettingsMsg] = useState(false);

  const handleSaveAllSettings = () => {
    onUpdateSchool({ ...school });
    setSaveSettingsMsg(true);
    setTimeout(() => setSaveSettingsMsg(false), 3500);
  };

  const [installPromptEvent, setInstallPromptEvent] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const fileInputFaviconRef = useRef<HTMLInputElement>(null);
  const fileInputAppIconRef = useRef<HTMLInputElement>(null);
  const fileInputBgLogoRef = useRef<HTMLInputElement>(null);
  const fileInputBgImageRef = useRef<HTMLInputElement>(null);
  const [bgUploadError, setBgUploadError] = useState<string | null>(null);

  const raportBg = resolveRaportBg(school);
  const kopConfig = resolveKopConfig(school);

  const updateRaportBg = (partial: Partial<RaportBackgroundConfig>) => {
    onUpdateSchool({
      ...school,
      raportBg: {
        ...raportBg,
        ...partial
      }
    });
  };

  const updateKopConfig = (partial: Partial<KopSuratConfig>) => {
    onUpdateSchool({
      ...school,
      kopConfig: {
        ...kopConfig,
        ...partial
      }
    });
  };

  useEffect(() => {
    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setInstallPromptEvent(null);
    });
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (installPromptEvent) {
      installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        setInstallPromptEvent(null);
      }
    } else {
      alert('Untuk mengunduh / memasang aplikasi ini ke perangkat Anda, gunakan menu browser (titik tiga di kanan atas) lalu pilih "Tambahkan ke Layar Utama" (Add to Home Screen) atau "Instal Aplikasi".');
    }
  };

  const compressAndUploadImage = async (file: File, maxDim = 128): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
          } else {
            resolve(e.target?.result as string || '');
          }
        };
        img.onerror = () => resolve('');
        img.src = e.target?.result as string;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  };

  const handleFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressedUrl = await compressAndUploadImage(file, 96);
    onUpdateSchool({
      ...school,
      favicon: compressedUrl
    });
    let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
    if (!link) {
      link = document.createElement('link');
      link.type = 'image/x-icon';
      link.rel = 'shortcut icon';
      document.getElementsByTagName('head')[0].appendChild(link);
    }
    link.href = compressedUrl;
  };

  const handleAppIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressedUrl = await compressAndUploadImage(file, 192);
    onUpdateSchool({
      ...school,
      appIcon: compressedUrl
    });
  };

  const handleBgLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBgUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setBgUploadError('File logo background harus berupa gambar (PNG atau JPG).');
      setTimeout(() => setBgUploadError(null), 4000);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 320;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/png');
          updateRaportBg({ logoSrc: dataUrl, showLogo: true });
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleBgImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBgUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setBgUploadError('File background kertas harus berupa gambar (PNG atau JPG).');
      setTimeout(() => setBgUploadError(null), 4000);
      return;
    }
    const compressedUrl = await compressAndUploadImage(file, 1000);
    if (compressedUrl) {
      updateRaportBg({ bgImage: compressedUrl, mode: 'image', enabled: true });
    }
    e.target.value = '';
  };

  useEffect(() => {
    const unsub = initAuth(
      () => setIsGoogleAuthed(true),
      () => setIsGoogleAuthed(false)
    );
    return () => unsub?.();
  }, []);

  const handleGoogleAuthLogin = async () => {
    setSheetsErr(null);
    setSheetsLoading(true);
    try {
      await googleSignIn();
      setIsGoogleAuthed(true);
      setSheetsMsg('Berhasil masuk dengan akun Google.');
      setTimeout(() => setSheetsMsg(null), 3000);
    } catch (err: any) {
      setSheetsErr(err?.message || 'Gagal masuk dengan Google.');
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSyncToSheets = async () => {
    setSheetsErr(null);
    setSheetsMsg(null);
    setSheetsLoading(true);
    try {
      let token = await getAccessToken();
      if (!token) {
        const res = await googleSignIn();
        if (!res) throw new Error('Autentikasi Google diperlukan.');
        token = res.accessToken;
      }
      const spreadsheetId = await exportStateToGoogleSheets(fullState, token);
      setSheetsMsg(`Berhasil menyinkronkan data ke Google Sheets! ID: ${spreadsheetId}`);
    } catch (err: any) {
      setSheetsErr(err?.message || 'Gagal menyinkronkan ke Google Sheets.');
    } finally {
      setSheetsLoading(false);
    }
  };

  const handlePullFromSheets = async () => {
    setSheetsErr(null);
    setSheetsMsg(null);
    if (!window.confirm('Tarik data dari Google Sheets akan menimpa data lokal saat ini. Lanjutkan?')) return;
    setSheetsLoading(true);
    try {
      let token = await getAccessToken();
      if (!token) {
        const res = await googleSignIn();
        if (!res) throw new Error('Autentikasi Google diperlukan.');
        token = res.accessToken;
      }
      const restored = await importStateFromGoogleSheets(token);
      onRestoreState(restored);
      setSheetsMsg('Berhasil menarik data terbaru dari Google Sheets!');
    } catch (err: any) {
      setSheetsErr(err?.message || 'Gagal menarik data dari Google Sheets.');
    } finally {
      setSheetsLoading(false);
    }
  };

  const fileInputLRef = useRef<HTMLInputElement>(null);
  const fileInputRRef = useRef<HTMLInputElement>(null);

  const activeClassTarget: ClassTarget = targets[selectedTargetClass] || {
    targetJilid: 'Jilid Dasar',
    targetHafalanSurah: 'Al-Fiil',
    targetSurahCount: 10,
    kkmNilai: 75,
    keterangan: ''
  };

  const autoSurahCount = getSurahTargetCount(activeClassTarget.targetHafalanSurah, surahList);

  const handleTargetChange = (field: keyof ClassTarget, value: string | number) => {
    const updated: ClassTarget = {
      ...activeClassTarget,
      [field]: value
    };

    // Otomatis isi target minimal jumlah surat mengikuti surat hafalan yang diinput
    if (field === 'targetHafalanSurah' && typeof value === 'string') {
      const computedCount = getSurahTargetCount(value, surahList);
      if (computedCount !== null) {
        updated.targetSurahCount = computedCount;
      }
    }

    onUpdateTarget(selectedTargetClass, updated);
    setTargetToast(true);
    setTimeout(() => setTargetToast(false), 2000);
  };

  const handleFieldChange = (field: keyof SchoolInfo, val: string) => {
    onUpdateSchool({
      ...school,
      [field]: val
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>, side: 'logoL' | 'logoR') => {
    setLogoError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLogoError('File harus berupa gambar (PNG atau JPG)');
      setTimeout(() => setLogoError(null), 4000);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 240;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/png');
          onUpdateSchool({
            ...school,
            [side]: dataUrl
          });
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleCopyBackup = () => {
    const text = JSON.stringify(fullState, null, 2);
    const markCopied = () => {
      setCopiedBackup(true);
      setTimeout(() => setCopiedBackup(false), 2500);
    };

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(() => {
        fallbackCopyText(text);
        markCopied();
      });
    } else {
      fallbackCopyText(text);
      markCopied();
    }
  };

  const fallbackCopyText = (text: string) => {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      textArea.remove();
    } catch {
      // ignore
    }
  };

  const handleRestoreSubmit = () => {
    setRestoreError(null);
    setRestoreSuccess(false);
    try {
      const parsed = JSON.parse(restoreText.trim()) as AppState;
      if (!parsed || !parsed.school || !parsed.classes || !Array.isArray(parsed.surah)) {
        throw new Error('Format cadangan tidak sesuai');
      }
      onRestoreState(parsed);
      setRestoreSuccess(true);
      setRestoreText('');
      setTimeout(() => setRestoreSuccess(false), 3000);
    } catch {
      setRestoreError('Format teks JSON cadangan tidak valid. Pastikan menyalin seluruh teks cadangan.');
    }
  };

  const handleResetClick = () => {
    if (armedReset) {
      onResetSeedData();
      setArmedReset(false);
    } else {
      setArmedReset(true);
      setTimeout(() => setArmedReset(false), 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* GLOBAL SAVE SETTINGS BAR */}
      <div className="bg-emerald-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
        <div>
          <div className="font-display font-bold text-sm">Pengaturan Madrasah, Ikon & Favicon</div>
          <div className="text-xs text-emerald-200">Klik tombol Simpan untuk menerapkan perubahan identitas madrasah, ikon aplikasi, dan favicon ke seluruh halaman.</div>
        </div>
        <div className="flex items-center gap-3">
          {saveSettingsMsg && (
            <span className="text-xs font-bold text-emerald-300 bg-emerald-950 px-3 py-1.5 rounded-xl border border-emerald-700 animate-bounce">
              ✓ Berhasil Disimpan!
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveAllSettings}
            className="px-5 py-2.5 bg-white text-emerald-950 hover:bg-emerald-50 rounded-xl text-xs font-bold shadow transition-colors cursor-pointer whitespace-nowrap"
          >
            Simpan Perubahan
          </button>
        </div>
      </div>
      {/* KOP RAPORT & DUAL LOGO */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs">
        <div className="mb-4">
          <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
            Logo Kop Raport
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Logo akan muncul pada kop surat resmi raport (kiri dan kanan). Disarankan gambar format PNG atau JPG.
          </p>
          {logoError && (
            <div className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900 animate-in fade-in">
              {logoError}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Logo Kiri */}
          <div className="flex items-start gap-4 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
            <div className="w-20 h-20 rounded-xl bg-white border border-stone-300 dark:border-stone-700 flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
              {school.logoL ? (
                <img src={school.logoL} alt="Logo Kiri" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-xs text-stone-400">Tidak ada</span>
              )}
            </div>
            <div className="space-y-2">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 block">Logo Kiri (Madrasah / Yayasan)</span>
              <input
                ref={fileInputLRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleLogoUpload(e, 'logoL')}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputLRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg cursor-pointer"
                >
                  Unggah Logo
                </button>
                {school.logoL && (
                  <button
                    type="button"
                    onClick={() => handleFieldChange('logoL', '')}
                    className="px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleFieldChange('logoL', DEFAULT_LOGO_MADRASAH)}
                  className="px-2.5 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-700/60 rounded-lg cursor-pointer"
                >
                  Logo Default
                </button>
              </div>
            </div>
          </div>

          {/* Logo Kanan */}
          <div className="flex items-start gap-4 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
            <div className="w-20 h-20 rounded-xl bg-white border border-stone-300 dark:border-stone-700 flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
              {school.logoR ? (
                <img src={school.logoR} alt="Logo Kanan" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-xs text-stone-400">Tidak ada</span>
              )}
            </div>
            <div className="space-y-2">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 block">Logo Kanan (Kemenag / Instansi)</span>
              <input
                ref={fileInputRRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleLogoUpload(e, 'logoR')}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg cursor-pointer"
                >
                  Unggah Logo
                </button>
                {school.logoR && (
                  <button
                    type="button"
                    onClick={() => handleFieldChange('logoR', '')}
                    className="px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleFieldChange('logoR', DEFAULT_LOGO_MADRASAH)}
                  className="px-2.5 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-700/60 rounded-lg cursor-pointer"
                >
                  Logo Default
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Pengaturan Ukuran Isi Kop (Logo & Tulisan) */}
        <div className="mt-6 pt-5 border-t border-stone-200 dark:border-stone-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-stone-800 dark:text-stone-200 block">
                Pengaturan Ukuran Isi Kop Surat (Logo &amp; Tulisan)
              </span>
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                Sesuaikan ukuran logo kiri/kanan serta besar huruf yayasan, nama madrasah, dan alamat pada seluruh dokumen cetak &amp; PDF.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSchool({ ...school, kopConfig: { ...DEFAULT_KOP_CONFIG } })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Ukuran Kop</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40">
            <div>
              <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                <span>Logo Kiri</span>
                <span className="tabular-nums">{kopConfig.logoLSize}px</span>
              </div>
              <input
                type="range"
                min={36}
                max={120}
                value={kopConfig.logoLSize}
                onChange={(e) => updateKopConfig({ logoLSize: Number(e.target.value) })}
                className="w-full accent-emerald-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                <span>Logo Kanan</span>
                <span className="tabular-nums">{kopConfig.logoRSize}px</span>
              </div>
              <input
                type="range"
                min={36}
                max={120}
                value={kopConfig.logoRSize}
                onChange={(e) => updateKopConfig({ logoRSize: Number(e.target.value) })}
                className="w-full accent-emerald-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                <span>Teks Yayasan</span>
                <span className="tabular-nums">{kopConfig.yayasanSize}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={22}
                value={kopConfig.yayasanSize}
                onChange={(e) => updateKopConfig({ yayasanSize: Number(e.target.value) })}
                className="w-full accent-emerald-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                <span>Nama Madrasah</span>
                <span className="tabular-nums">{kopConfig.namaSize}px</span>
              </div>
              <input
                type="range"
                min={14}
                max={36}
                value={kopConfig.namaSize}
                onChange={(e) => updateKopConfig({ namaSize: Number(e.target.value) })}
                className="w-full accent-emerald-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                <span>Teks Alamat/NSM</span>
                <span className="tabular-nums">{kopConfig.alamatSize}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={18}
                value={kopConfig.alamatSize}
                onChange={(e) => updateKopConfig({ alamatSize: Number(e.target.value) })}
                className="w-full accent-emerald-700 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Live Kop Surat Preview (Explicitly white paper) */}
        <div className="mt-5">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block mb-2">
            Pratinjau Kop Surat (Skala Asli)
          </span>
          <div className="border border-stone-300 dark:border-stone-700 rounded-xl p-5 bg-white text-stone-900 font-doc overflow-x-auto">
            <KopSuratHeader
              school={school}
              scale={1}
              className="border-b-[2px] border-double border-stone-900 pb-3"
            />
          </div>
        </div>
      </div>

      {/* PENGATURAN KERTAS & BACKGROUND RAPORT (TEKS & LOGO) */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
              Pengaturan Kertas &amp; Background Raport (Teks &amp; Logo)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Atur ukuran kertas cetak/PDF serta watermark teks diagonal dan logo tengah pada lembar raport.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => updateRaportBg({ enabled: !raportBg.enabled })}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                raportBg.enabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700'
              }`}
            >
              Background: {raportBg.enabled ? 'Aktif' : 'Nonaktif'}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSchool({
                  ...school,
                  raportBg: {
                    ...DEFAULT_RAPORT_BG,
                    text: school.nama || DEFAULT_RAPORT_BG.text
                  }
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>

        {bgUploadError && (
          <div className="mb-4 text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900">
            {bgUploadError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls Column */}
          <div className="lg:col-span-7 space-y-5">
            {/* 1. Ukuran Kertas */}
            <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-2.5">
              <div className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Ukuran Kertas Cetak &amp; PDF</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(['A4', 'F4', 'Letter'] as PaperSize[]).map((sizeKey) => {
                  const dim = PAPER_DIMENSIONS[sizeKey];
                  const isActive = raportBg.paperSize === sizeKey;
                  return (
                    <button
                      key={sizeKey}
                      type="button"
                      onClick={() => updateRaportBg({ paperSize: sizeKey })}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/20'
                          : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <div className={`text-xs font-bold ${isActive ? 'text-emerald-900 dark:text-emerald-300' : 'text-stone-800 dark:text-stone-200'}`}>
                        {sizeKey === 'F4' ? 'F4 / Folio' : sizeKey}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                        {dim.widthMm} × {dim.heightMm} mm
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Mode Background */}
            <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-3">
              <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
                Jenis Background Kertas Raport
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateRaportBg({ mode: 'generated', enabled: true })}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                    raportBg.mode === 'generated'
                      ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                      : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div>Teks Diagonal &amp; Logo</div>
                  <div className={`text-[10px] font-normal mt-0.5 ${raportBg.mode === 'generated' ? 'text-emerald-100' : 'text-stone-400'}`}>
                    Atur teks, warna, sudut &amp; logo bebas
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => updateRaportBg({ mode: 'image', enabled: true })}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                    raportBg.mode === 'image'
                      ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                      : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div>Gambar Background Utuh</div>
                  <div className={`text-[10px] font-normal mt-0.5 ${raportBg.mode === 'image' ? 'text-emerald-100' : 'text-stone-400'}`}>
                    Template bawaan / unggah PNG-JPG
                  </div>
                </button>
              </div>
            </div>

            {/* 3A. Controls for Generated Mode */}
            {raportBg.mode === 'generated' && (
              <div className="space-y-4">
                {/* Teks Diagonal Settings */}
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={raportBg.showText}
                        onChange={(e) => updateRaportBg({ showText: e.target.checked })}
                        className="rounded accent-emerald-700 w-4 h-4"
                      />
                      <span>Tampilkan Teks Background Berulang</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => updateRaportBg({ text: school.nama || 'MI SYURIYAH' })}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Ikuti Nama Madrasah
                    </button>
                  </div>

                  {raportBg.showText && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">
                          Teks Watermark
                        </label>
                        <input
                          type="text"
                          value={raportBg.text}
                          onChange={(e) => updateRaportBg({ text: e.target.value })}
                          placeholder="Contoh: MI SYURIYAH"
                          className="w-full py-2 px-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 font-semibold"
                        />
                      </div>

                      {/* Warna Teks */}
                      <div>
                        <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1.5">
                          Warna Teks
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="color"
                            value={raportBg.textColor}
                            onChange={(e) => updateRaportBg({ textColor: e.target.value })}
                            className="w-9 h-8 rounded-lg border border-stone-300 dark:border-stone-600 cursor-pointer bg-transparent p-0.5"
                            title="Pilih warna kustom"
                          />
                          {[
                            { label: 'Hijau Lembut', hex: '#7cb342' },
                            { label: 'Hijau Madrasah', hex: '#15803d' },
                            { label: 'Abu Klasik', hex: '#64748b' },
                            { label: 'Biru Teduh', hex: '#0284c7' },
                            { label: 'Emas Hangat', hex: '#b45309' }
                          ].map((swatch) => (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => updateRaportBg({ textColor: swatch.hex })}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                                raportBg.textColor.toLowerCase() === swatch.hex
                                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                                  : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-100'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: swatch.hex }}
                              />
                              <span>{swatch.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Sliders: Opacity, Size, Angle */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        <div>
                          <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                            <span>Transparansi</span>
                            <span className="tabular-nums">{Math.round(raportBg.textOpacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={65}
                            value={Math.round(raportBg.textOpacity * 100)}
                            onChange={(e) => updateRaportBg({ textOpacity: Number(e.target.value) / 100 })}
                            className="w-full accent-emerald-700 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                            <span>Ukuran Teks</span>
                            <span className="tabular-nums">{raportBg.textSize}px</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={26}
                            value={raportBg.textSize}
                            onChange={(e) => updateRaportBg({ textSize: Number(e.target.value) })}
                            className="w-full accent-emerald-700 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                            <span>Kemiringan</span>
                            <span className="tabular-nums">{raportBg.textAngle}°</span>
                          </div>
                          <input
                            type="range"
                            min={-60}
                            max={60}
                            step={5}
                            value={raportBg.textAngle}
                            onChange={(e) => updateRaportBg({ textAngle: Number(e.target.value) })}
                            className="w-full accent-emerald-700 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Urutan Lapisan Logo & Teks */}
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-3 text-xs">
                  <div className="font-bold text-stone-800 dark:text-stone-200">
                    Urutan Lapisan Logo &amp; Teks Background
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateRaportBg({ logoLayer: 'above-text' })}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                        (raportBg.logoLayer ?? 'above-text') === 'above-text'
                          ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                          : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <div>Logo di Atas Teks</div>
                      <div
                        className={`text-[10px] font-normal mt-0.5 ${
                          (raportBg.logoLayer ?? 'above-text') === 'above-text' ? 'text-emerald-100' : 'text-stone-400'
                        }`}
                      >
                        Logo tampil di depan teks miring
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateRaportBg({ logoLayer: 'below-text' })}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                        raportBg.logoLayer === 'below-text'
                          ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                          : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <div>Teks di Atas Logo</div>
                      <div
                        className={`text-[10px] font-normal mt-0.5 ${
                          raportBg.logoLayer === 'below-text' ? 'text-emerald-100' : 'text-stone-400'
                        }`}
                      >
                        Teks miring melintasi bagian logo
                      </div>
                    </button>
                  </div>

                  {(raportBg.logoLayer ?? 'above-text') === 'above-text' && (
                    <label className="flex items-center gap-2 pt-1 text-[11px] font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={raportBg.logoBackdrop ?? true}
                        onChange={(e) => updateRaportBg({ logoBackdrop: e.target.checked })}
                        className="rounded accent-emerald-700 w-4 h-4"
                      />
                      <span>Tutup teks di belakang logo dengan alas putih bersih</span>
                    </label>
                  )}
                </div>

                {/* Logo Tengah Settings */}
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-3.5 text-xs">
                  <label className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={raportBg.showLogo}
                      onChange={(e) => updateRaportBg({ showLogo: e.target.checked })}
                      className="rounded accent-emerald-700 w-4 h-4"
                    />
                    <span>Tampilkan Logo Tengah (Watermark)</span>
                  </label>

                  {raportBg.showLogo && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 rounded-xl bg-white border border-stone-300 dark:border-stone-700 flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                          {raportBg.logoSrc || school.logoL ? (
                            <img
                              src={raportBg.logoSrc || school.logoL}
                              alt="Logo Background"
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-[10px] text-stone-400 text-center">Belum ada</span>
                          )}
                        </div>
                        <div className="space-y-2">
                          <div className="text-[11px] text-stone-500 dark:text-stone-400">
                            {raportBg.logoSrc
                              ? 'Menggunakan logo background khusus.'
                              : 'Otomatis mengikuti Logo Kop Kiri Madrasah.'}
                          </div>
                          <input
                            ref={fileInputBgLogoRef}
                            type="file"
                            accept="image/*"
                            onChange={handleBgLogoUpload}
                            className="hidden"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => fileInputBgLogoRef.current?.click()}
                              className="px-3 py-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg cursor-pointer"
                            >
                              Unggah Logo Khusus
                            </button>
                            {raportBg.logoSrc && (
                              <button
                                type="button"
                                onClick={() => updateRaportBg({ logoSrc: '' })}
                                className="px-2.5 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-700 rounded-lg cursor-pointer"
                              >
                                Ikuti Logo Kop Kiri
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                            <span>Ukuran Logo</span>
                            <span className="tabular-nums">{raportBg.logoSize}%</span>
                          </div>
                          <input
                            type="range"
                            min={20}
                            max={70}
                            value={raportBg.logoSize}
                            onChange={(e) => updateRaportBg({ logoSize: Number(e.target.value) })}
                            className="w-full accent-emerald-700 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                            <span>Transparansi Logo</span>
                            <span className="tabular-nums">{Math.round(raportBg.logoOpacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={100}
                            value={Math.round(raportBg.logoOpacity * 100)}
                            onChange={(e) => updateRaportBg({ logoOpacity: Number(e.target.value) / 100 })}
                            className="w-full accent-emerald-700 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3B. Controls for Full Image Mode */}
            {raportBg.mode === 'image' && (
              <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-4 text-xs">
                <div className="flex items-start gap-4">
                  <div className="w-20 h-28 rounded-xl bg-white border border-stone-300 dark:border-stone-700 overflow-hidden shrink-0 flex items-center justify-center shadow-2xs">
                    {raportBg.bgImage || DEFAULT_RAPORT_BG_IMAGE ? (
                      <img
                        src={raportBg.bgImage || DEFAULT_RAPORT_BG_IMAGE}
                        alt="Background Raport"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] text-stone-400 text-center px-1">Belum ada</span>
                    )}
                  </div>
                  <div className="space-y-2.5 flex-1">
                    <div>
                      <div className="font-bold text-stone-800 dark:text-stone-200">
                        Gambar Background Kertas Raport
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        Gunakan template resmi MI Syuriyah (teks diagonal &amp; logo) atau unggah gambar desain kertas sendiri.
                      </p>
                    </div>
                    <input
                      ref={fileInputBgImageRef}
                      type="file"
                      accept="image/*"
                      onChange={handleBgImageUpload}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputBgImageRef.current?.click()}
                        className="px-3 py-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg cursor-pointer"
                      >
                        Unggah Gambar Background
                      </button>
                      <button
                        type="button"
                        onClick={() => updateRaportBg({ bgImage: DEFAULT_RAPORT_BG_IMAGE })}
                        className="px-2.5 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg cursor-pointer"
                      >
                        Template Bawaan MI Syuriyah
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                    <span>Transparansi Gambar Background</span>
                    <span className="tabular-nums">{Math.round((raportBg.bgImageOpacity ?? 0.45) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round((raportBg.bgImageOpacity ?? 0.45) * 100)}
                    onChange={(e) => updateRaportBg({ bgImageOpacity: Number(e.target.value) / 100 })}
                    className="w-full accent-emerald-700 cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Live Paper Preview Column */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-full max-w-[300px]">
              <div className="flex items-center justify-between text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">
                <span>Pratinjau Kertas Raport</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400">
                  {PAPER_DIMENSIONS[raportBg.paperSize]?.label.split(' ')[0] || 'A4'}
                </span>
              </div>

              <div
                className="relative w-full bg-white text-stone-900 rounded-xl border border-stone-300 dark:border-stone-700 shadow-md overflow-hidden p-4 select-none"
                style={{
                  aspectRatio: `${PAPER_DIMENSIONS[raportBg.paperSize]?.widthMm || 210} / ${
                    PAPER_DIMENSIONS[raportBg.paperSize]?.heightMm || 297
                  }`
                }}
              >
                <RaportWatermarkLayer school={school} scale={0.42} />

                {/* Miniature Raport Content Skeleton */}
                <div className="relative z-10 h-full flex flex-col justify-between font-doc">
                  <div>
                    {/* Mini Kop */}
                    <div className="grid grid-cols-[24px_1fr_24px] items-center gap-1 border-b border-stone-800 pb-1.5 mb-2">
                      <div className="w-6 h-6 flex items-center justify-center">
                        {school.logoL && <img src={school.logoL} alt="" className="max-h-6 max-w-6 object-contain" />}
                      </div>
                      <div className="text-center leading-tight">
                        <div className="text-[6px] uppercase font-bold text-stone-700 truncate">{school.yayasan}</div>
                        <div className="text-[8px] uppercase font-bold text-stone-900 truncate">{school.nama}</div>
                      </div>
                      <div className="w-6 h-6 flex items-center justify-center">
                        {school.logoR && <img src={school.logoR} alt="" className="max-h-6 max-w-6 object-contain" />}
                      </div>
                    </div>

                    <div className="text-center text-[7px] font-bold uppercase tracking-wide text-stone-900 mb-2">
                      Laporan Capaian Pembelajaran Tahassus
                    </div>

                    {/* Mini Table */}
                    <div className="border border-stone-400/80 text-[6px] bg-white/35">
                      <div className="grid grid-cols-4 bg-stone-100/75 border-b border-stone-400/80 font-bold px-1.5 py-1">
                        <span className="col-span-2">Materi / Aspek</span>
                        <span className="text-center">Nilai</span>
                        <span className="text-center">Status</span>
                      </div>
                      {[1, 2, 3, 4].map((row) => (
                        <div
                          key={row}
                          className="grid grid-cols-4 border-b last:border-b-0 border-stone-300/80 px-1.5 py-1 text-stone-700"
                        >
                          <span className="col-span-2 h-1.5 bg-stone-300/70 rounded-xs w-4/5 my-0.5" />
                          <span className="h-1.5 bg-stone-300/70 rounded-xs w-1/2 mx-auto my-0.5" />
                          <span className="h-1.5 bg-emerald-500/40 rounded-xs w-3/5 mx-auto my-0.5" />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mini Signatures */}
                  <div className="grid grid-cols-2 gap-4 pt-2 text-[6px] text-center text-stone-700">
                    <div>
                      <div>Kepala Madrasah</div>
                      <div className="h-5" />
                      <div className="font-bold truncate">{school.kepala}</div>
                    </div>
                    <div>
                      <div>Guru Pengampu</div>
                      <div className="h-5" />
                      <div className="font-bold truncate">{school.guru}</div>
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 text-center mt-2">
                Diterapkan otomatis saat pratinjau, cetak browser, dan unduh PDF.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* PENGATURAN APP ICON, FAVICON & DOWNLOAD APLIKASI (PWA) */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs">
        <div className="mb-4">
          <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <Download className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
            Unduh Aplikasi & Pengaturan Icon / Favicon
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Pasang aplikasi ini di perangkat Anda (PWA) serta unggah ikon khusus aplikasi dan favicon browser.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* App Icon Upload */}
          <div className="flex items-start gap-4 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
            <div className="w-16 h-16 rounded-xl bg-white border border-stone-300 dark:border-stone-700 flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
              {school.appIcon ? (
                <img src={school.appIcon} alt="App Icon" className="max-h-full max-w-full object-contain rounded-lg" />
              ) : (
                <span className="text-[10px] text-stone-400 text-center">Ikon App</span>
              )}
            </div>
            <div className="space-y-2">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 block">Ikon Aplikasi (Home Screen)</span>
              <input
                ref={fileInputAppIconRef}
                type="file"
                accept="image/*"
                onChange={handleAppIconUpload}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputAppIconRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg cursor-pointer"
                >
                  Unggah Ikon
                </button>
                {school.appIcon && (
                  <button
                    type="button"
                    onClick={() => onUpdateSchool({ ...school, appIcon: '' })}
                    className="px-2 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Favicon Upload */}
          <div className="flex items-start gap-4 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
            <div className="w-16 h-16 rounded-xl bg-white border border-stone-300 dark:border-stone-700 flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
              {school.favicon ? (
                <img src={school.favicon} alt="Favicon" className="max-h-full max-w-full object-contain rounded" />
              ) : (
                <span className="text-[10px] text-stone-400 text-center">Favicon</span>
              )}
            </div>
            <div className="space-y-2">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 block">Favicon (Tab Browser)</span>
              <input
                ref={fileInputFaviconRef}
                type="file"
                accept="image/*"
                onChange={handleFaviconUpload}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputFaviconRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg cursor-pointer"
                >
                  Unggah Favicon
                </button>
                {school.favicon && (
                  <button
                    type="button"
                    onClick={() => onUpdateSchool({ ...school, favicon: '' })}
                    className="px-2 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* PWA Install Button */}
        <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
              Unduh & Pasang Aplikasi ke Perangkat (PWA)
            </div>
            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Jalankan aplikasi secara offline seperti aplikasi desktop/mobile asli tanpa perlu koneksi browser.
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{isInstalled ? 'Aplikasi Sudah Terpasang' : 'Unduh / Install Aplikasi'}</span>
          </button>
        </div>
      </div>

      {/* IDENTITAS MADRASAH */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs">
        <div className="mb-4">
          <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
            Identitas Madrasah & Pengesahan
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Data ini akan tercetak otomatis pada kop dan lembar pengesahan tanda tangan raport.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Nama Madrasah</label>
            <input
              type="text"
              value={school.nama}
              onChange={(e) => handleFieldChange('nama', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500 font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Nama Yayasan</label>
            <input
              type="text"
              value={school.yayasan}
              onChange={(e) => handleFieldChange('yayasan', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">NPSN</label>
            <input
              type="text"
              value={school.npsn}
              onChange={(e) => handleFieldChange('npsn', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">NSM</label>
            <input
              type="text"
              value={school.nsm}
              onChange={(e) => handleFieldChange('nsm', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Alamat Jalan</label>
            <input
              type="text"
              value={school.alamat}
              onChange={(e) => handleFieldChange('alamat', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Desa / Kelurahan</label>
            <input
              type="text"
              value={school.desa}
              onChange={(e) => handleFieldChange('desa', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Kecamatan</label>
            <input
              type="text"
              value={school.kec}
              onChange={(e) => handleFieldChange('kec', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Kabupaten</label>
            <input
              type="text"
              value={school.kab}
              onChange={(e) => handleFieldChange('kab', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Provinsi</label>
            <input
              type="text"
              value={school.prov}
              onChange={(e) => handleFieldChange('prov', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Kepala Madrasah</label>
            <input
              type="text"
              value={school.kepala}
              onChange={(e) => handleFieldChange('kepala', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500 font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Guru Pengampu</label>
            <input
              type="text"
              value={school.guru}
              onChange={(e) => handleFieldChange('guru', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500 font-semibold"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold text-stone-600 dark:text-stone-400">Semester</label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleFieldChange('semester', 'I (Satu) / Ganjil')}
                  className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded hover:bg-emerald-100 cursor-pointer"
                >
                  Smt I (Ganjil)
                </button>
                <button
                  type="button"
                  onClick={() => handleFieldChange('semester', 'II (Dua) / Genap')}
                  className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded hover:bg-emerald-100 cursor-pointer"
                >
                  Smt II (Genap)
                </button>
              </div>
            </div>
            <input
              type="text"
              value={school.semester}
              onChange={(e) => handleFieldChange('semester', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500 font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Tahun Pelajaran</label>
            <input
              type="text"
              value={school.tahun}
              onChange={(e) => handleFieldChange('tahun', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-600 dark:text-stone-400 mb-1">Tempat & Tanggal Raport</label>
            <input
              type="text"
              value={school.tanggal}
              onChange={(e) => handleFieldChange('tanggal', e.target.value)}
              className="w-full py-2 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* PENGATURAN TARGET KURIKULUM PER KELAS (KELAS 1 - 6) */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
              Target Kurikulum Per Kelas (Hafalan & Jilid)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Tentukan target capaian Jilid Fashohati/Qiroati, surat hafalan Juz 30, target jumlah surat, dan batas KKM kelulusan untuk Kelas 1 s.d. 6.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {targetToast && (
              <span className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 font-medium animate-pulse">
                Target diperbarui
              </span>
            )}
            <button
              type="button"
              onClick={onResetTargets}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-xl transition-colors cursor-pointer"
              title="Kembalikan semua target kelas ke standar kurikulum MI Syuriyah"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Standar Madrasah</span>
            </button>
          </div>
        </div>

        {/* Class Selection Tabs (1 - 6) */}
        <div className="flex flex-wrap gap-2 mb-6 border-b border-stone-100 dark:border-stone-800 pb-4">
          {(['1', '2', '3', '4', '5', '6'] as const).map((cls) => {
            const isSelected = selectedTargetClass === cls;
            const t = targets[cls] || { targetJilid: '-', targetHafalanSurah: '-' };
            return (
              <button
                key={cls}
                type="button"
                onClick={() => setSelectedTargetClass(cls)}
                className={`flex-1 min-w-[130px] p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/50 border-emerald-500 dark:border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'bg-stone-50 dark:bg-stone-800/70 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold ${isSelected ? 'text-emerald-950 dark:text-emerald-300' : 'text-stone-800 dark:text-stone-200'}`}>
                    Kelas {cls} ({ROMAN_CLASS[cls] || cls})
                  </span>
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  )}
                </div>
                <div className="text-[11px] text-stone-600 dark:text-stone-300 truncate">
                  {t.targetJilid || '–'}
                </div>
                <div className="text-[10px] text-stone-400 dark:text-stone-500 truncate">
                  {t.targetHafalanSurah || '–'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Class Target Form */}
        <div className="bg-stone-50/70 dark:bg-stone-800/40 rounded-xl p-5 border border-stone-200 dark:border-stone-800 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400" />
              Konfigurasi Target Kelas {selectedTargetClass} ({ROMAN_CLASS[selectedTargetClass] || selectedTargetClass})
            </h3>
            <span className="text-[11px] text-stone-500 dark:text-stone-400 font-mono">
              Otomatis diterapkan di Raport & Rekap
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {/* Target Jilid */}
            <div>
              <label htmlFor="target-jilid-select" className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Target Jilid Fashohati / Qiroati
              </label>
              <select
                id="target-jilid-select"
                value={activeClassTarget.targetJilid || ''}
                onChange={(e) => handleTargetChange('targetJilid', e.target.value)}
                className="w-full py-2 px-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl font-medium text-stone-900 dark:text-stone-100 focus:outline-emerald-700 dark:focus:outline-emerald-500"
              >
                {JILID_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j || '– Belum Ada Target –'}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-1">
                Standar jilid minimal yang harus dituntaskan
              </p>
            </div>

            {/* Target Hafalan Surat */}
            <div className="space-y-1">
              <label htmlFor="target-hafalan-select" className="block font-semibold text-stone-700 dark:text-stone-300">
                Target Surat Hafalan (Juz 30)
              </label>

              {/* Quick Dropdown Picker */}
              <select
                id="target-hafalan-select"
                value={activeClassTarget.targetHafalanSurah || ''}
                onChange={(e) => handleTargetChange('targetHafalanSurah', e.target.value)}
                className="w-full py-2 px-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl font-medium text-stone-900 dark:text-stone-100 focus:outline-emerald-700 dark:focus:outline-emerald-500"
              >
                <option value="">-- Pilih Surat Target --</option>
                {surahList.map((s, idx) => (
                  <option key={s} value={s}>
                    {idx + 1}. {s} ({idx + 1} Surat)
                  </option>
                ))}
              </select>

              {/* Manual Input with datalist fallback */}
              <input
                id="target-hafalan-input"
                type="text"
                list="target-surah-list"
                value={activeClassTarget.targetHafalanSurah || ''}
                onChange={(e) => handleTargetChange('targetHafalanSurah', e.target.value)}
                placeholder="Atau ketik nama surat..."
                className="w-full py-1.5 px-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-stone-700 dark:text-stone-200 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-emerald-700 dark:focus:outline-emerald-500 mt-1"
              />
              <datalist id="target-surah-list">
                {surahList.map((s, idx) => (
                  <option key={s} value={s}>
                    Surat ke-{idx + 1} ({idx + 1} Surat)
                  </option>
                ))}
              </datalist>
              <p className="text-[10px] text-stone-400 dark:text-stone-500">
                Pilih dari daftar atau ketik nama surat
              </p>
            </div>

            {/* Target Minimal Jumlah Surat */}
            <div className="space-y-1">
              <label htmlFor="target-count-input" className="block font-semibold text-stone-700 dark:text-stone-300">
                Target Minimal Jumlah Surat
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="target-count-input"
                  type="number"
                  min="1"
                  max="37"
                  value={activeClassTarget.targetSurahCount || 0}
                  onChange={(e) => handleTargetChange('targetSurahCount', parseInt(e.target.value) || 0)}
                  className="w-full py-2 px-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl font-medium text-stone-900 dark:text-stone-100 focus:outline-emerald-700 dark:focus:outline-emerald-500 tabular-nums"
                />
                <span className="text-xs text-stone-500 dark:text-stone-400 font-semibold whitespace-nowrap">/ 37</span>
              </div>

              {autoSurahCount !== null ? (
                <div className="space-y-0.5 mt-1">
                  <div className="flex items-center gap-1 text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">
                      Otomatis: {autoSurahCount} Surat (An-Nas s.d. {activeClassTarget.targetHafalanSurah})
                    </span>
                  </div>
                  {activeClassTarget.targetSurahCount !== autoSurahCount && (
                    <button
                      type="button"
                      onClick={() => handleTargetChange('targetSurahCount', autoSurahCount)}
                      className="text-[10px] text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 underline text-left block cursor-pointer"
                    >
                      Kembalikan ke {autoSurahCount} surat otomatis
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[10px] text-stone-400 dark:text-stone-500">
                  Otomatis terisi mengikuti surat yang dipilih
                </p>
              )}
            </div>

            {/* KKM Nilai */}
            <div>
              <label htmlFor="target-kkm-input" className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                KKM Nilai Minimal (Skala 0-100)
              </label>
              <input
                id="target-kkm-input"
                type="number"
                min="60"
                max="100"
                value={activeClassTarget.kkmNilai || 75}
                onChange={(e) => handleTargetChange('kkmNilai', parseInt(e.target.value) || 75)}
                className="w-full py-2 px-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl font-medium text-stone-900 dark:text-stone-100 focus:outline-emerald-700 dark:focus:outline-emerald-500 tabular-nums"
              />
              <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-1">
                Batas kriteria ketuntasan minimal nilai akhir
              </p>
            </div>

            {/* Catatan / Keterangan Kurikulum */}
            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="target-desc-input" className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Keterangan / Fokus Kurikulum Kelas {selectedTargetClass}
              </label>
              <input
                id="target-desc-input"
                type="text"
                value={activeClassTarget.keterangan || ''}
                onChange={(e) => handleTargetChange('keterangan', e.target.value)}
                placeholder="mis. Pengenalan makhraj huruf hijaiyah dan hafalan surat pendek dasar"
                className="w-full py-2 px-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-800 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-emerald-700 dark:focus:outline-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Matrix Overview Table across all classes 1-6 */}
        <div>
          <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 block mb-2">
            Matriks Target Kurikulum Kelas 1 s.d. 6:
          </span>
          <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 uppercase text-[10px] tracking-wider border-b border-stone-200 dark:border-stone-700 font-semibold">
                  <th className="py-2 px-3 text-center w-14">Kelas</th>
                  <th className="py-2 px-3">Target Jilid</th>
                  <th className="py-2 px-3">Target Hafalan Surat</th>
                  <th className="py-2 px-3 text-center">Jumlah Surat</th>
                  <th className="py-2 px-3 text-center">KKM</th>
                  <th className="py-2 px-3">Fokus Kurikulum</th>
                  <th className="py-2 px-3 text-center w-16">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {(['1', '2', '3', '4', '5', '6'] as const).map((cls) => {
                  const t = targets[cls] || {
                    targetJilid: '–',
                    targetHafalanSurah: '–',
                    targetSurahCount: 0,
                    kkmNilai: 75,
                    keterangan: '–'
                  };
                  const isCurrent = selectedTargetClass === cls;
                  return (
                    <tr
                      key={cls}
                      onClick={() => setSelectedTargetClass(cls)}
                      className={`cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/40 font-semibold text-stone-900 dark:text-stone-100'
                          : 'hover:bg-stone-50 dark:hover:bg-stone-800/50 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      <td className="py-2 px-3 text-center font-bold">
                        Kelas {cls}
                      </td>
                      <td className="py-2 px-3 font-medium">
                        {t.targetJilid || '–'}
                      </td>
                      <td className="py-2 px-3">
                        {t.targetHafalanSurah || '–'}
                      </td>
                      <td className="py-2 px-3 text-center tabular-nums">
                        {t.targetSurahCount} Surat
                      </td>
                      <td className="py-2 px-3 text-center tabular-nums font-bold text-emerald-900 dark:text-emerald-400">
                        {t.kkmNilai}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-stone-500 dark:text-stone-400 max-w-xs truncate">
                        {t.keterangan || '–'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTargetClass(cls);
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                            isCurrent
                              ? 'bg-emerald-800 dark:bg-emerald-700 text-white border-emerald-800 dark:border-emerald-700'
                              : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                          }`}
                        >
                          {isCurrent ? 'Aktif' : 'Edit'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* GOOGLE SHEETS DATABASE SYNC */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-emerald-200 dark:border-emerald-800 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              Database Google Spreadsheet
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Hubungkan aplikasi dengan Google Sheets untuk menyimpan, menyinkronkan, dan mencadangkan data raport, siswa, jurnal, dan absensi di cloud.
            </p>
          </div>
          <div>
            {isGoogleAuthed ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-xs font-semibold">
                <Check className="w-3.5 h-3.5" /> Terhubung Google
              </span>
            ) : (
              <button
                type="button"
                onClick={handleGoogleAuthLogin}
                disabled={sheetsLoading}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 cursor-pointer shadow-2xs"
              >
                <span>Masuk dengan Google</span>
              </button>
            )}
          </div>
        </div>

        {sheetsMsg && (
          <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 font-medium">
            {sheetsMsg}
          </div>
        )}

        {sheetsErr && (
          <div className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 font-medium">
            {sheetsErr}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSyncToSheets}
            disabled={sheetsLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
          >
            <Upload className="w-4 h-4" />
            <span>{sheetsLoading ? 'Memproses...' : 'Sinkronkan Data ke Spreadsheet (Export)'}</span>
          </button>

          <button
            type="button"
            onClick={handlePullFromSheets}
            disabled={sheetsLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{sheetsLoading ? 'Memproses...' : 'Tarik Data dari Spreadsheet (Import)'}</span>
          </button>

          {localStorage.getItem('raport_tahassus_spreadsheet_id') && (
            <a
              href={`https://docs.google.com/spreadsheets/d/${localStorage.getItem('raport_tahassus_spreadsheet_id')}/edit`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 rounded-xl transition-colors"
            >
              <span>Buka Google Spreadsheet ↗</span>
            </a>
          )}
        </div>

        <div className="mt-4 pt-4 border-t border-emerald-100 dark:border-emerald-900/50">
          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
            Atau Masukkan ID Google Spreadsheet secara Manual:
          </label>
          <div className="flex items-center gap-2 max-w-xl">
            <input
              type="text"
              placeholder="Contoh: 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
              value={manualSheetId}
              onChange={(e) => setManualSheetId(e.target.value)}
              className="flex-1 py-1.5 px-3 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-mono text-stone-900 dark:text-stone-100"
            />
            <button
              type="button"
              onClick={handleSaveSheetId}
              className="px-3 py-1.5 bg-emerald-800 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
            >
              Simpan ID
            </button>
          </div>
          <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1">
            Buat spreadsheet kosong baru di Google Drive Anda, lalu salin ID dari URL (bagian antara /d/ dan /edit). Pastikan Google Sheets API telah diaktifkan di Google Cloud Console.
          </p>
        </div>
      </div>

      {/* CADANGAN & PEMULIHAN DATA */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs">
        <div className="mb-4">
          <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
            Cadangan & Pemulihan Data
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Seluruh data tersimpan aman di browser Anda. Anda dapat mengunduh berkas cadangan JSON agar tidak hilang ketika berpindah perangkat.
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer"
            >
              {copiedBackup ? <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedBackup ? 'Teks Cadangan Tersalin!' : 'Salin Teks Cadangan'}</span>
            </button>

            <button
              type="button"
              onClick={() => downloadJsonBackup(fullState)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-xl transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Berkas JSON (.json)</span>
            </button>
          </div>

          {/* Restore Box */}
          <div className="pt-4 border-t border-stone-100 dark:border-stone-800">
            <label htmlFor="restore-textarea" className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
              Pulihkan Data dari Teks Cadangan
            </label>
            <textarea
              id="restore-textarea"
              rows={3}
              placeholder="Tempel teks JSON cadangan di sini..."
              value={restoreText}
              onChange={(e) => setRestoreText(e.target.value)}
              className="w-full p-3 font-mono text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 rounded-xl focus:outline-emerald-700 dark:focus:outline-emerald-500"
            />
            {restoreError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium">{restoreError}</p>
            )}
            {restoreSuccess && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 font-medium">Data berhasil dipulihkan!</p>
            )}
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={handleRestoreSubmit}
                disabled={!restoreText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Terapkan Pemulihan</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RESET KE DATA AWAL */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-rose-200 dark:border-rose-900/70 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-base text-rose-900 dark:text-rose-400 flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-rose-700 dark:text-rose-400" />
              Kembalikan Data Awal (Reset)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Mengembalikan semua nilai dan data siswa ke versi awal MI Syuriyah (Kelas 4, 5, dan 6).
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetClick}
            className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-2xs ${
              armedReset
                ? 'bg-rose-700 text-white animate-pulse'
                : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800'
            }`}
          >
            {armedReset ? 'Yakin? Klik Sekali Lagi' : 'Kembalikan Data Awal'}
          </button>
        </div>
      </div>
    </div>
  );
};
