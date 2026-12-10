import React, { useState, useEffect, useRef } from 'react';
import { AppState, Student, SchoolInfo, JournalEntry, AttendanceDay, ClassTarget } from './types';
import { loadAppState, saveAppState, ParsedImportStudent } from './utils/storage';
import { SEED_DATA, DEFAULT_CLASS_TARGETS } from './data/seedData';
import { initAuth, googleSignIn, logout } from './utils/googleAuth';
import { loadUserStateFromCloud, saveUserStateToCloud } from './utils/cloudStorage';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { RekapView } from './components/RekapView';
import { NilaiView } from './components/NilaiView';
import { JurnalView } from './components/JurnalView';
import { AbsensiView } from './components/AbsensiView';
import { SiswaView } from './components/SiswaView';
import { RaportView } from './components/RaportView';
import { SetelanView } from './components/SetelanView';
import { RaportDocument } from './components/RaportDocument';
import { LegerPrintDocument } from './components/LegerPrintDocument';
import { RekapNilaiPrintDocument } from './components/RekapNilaiPrintDocument';
import { NilaiInputClassPrintDocument } from './components/NilaiInputClassPrintDocument';
import { NilaiInputStudentPrintDocument } from './components/NilaiInputStudentPrintDocument';
import { JurnalPrintDocument } from './components/JurnalPrintDocument';
import { AbsensiPrintDocument } from './components/AbsensiPrintDocument';
import { AbsensiMingguanPrintDocument } from './components/AbsensiMingguanPrintDocument';
import { AbsensiBulananPrintDocument } from './components/AbsensiBulananPrintDocument';
import { JurnalPrintConfig } from './components/JurnalView';
import { AbsensiPrintConfig } from './components/AbsensiView';

type PrintType =
  | 'raport-single'
  | 'raport-batch'
  | 'leger'
  | 'rekap-nilai'
  | 'nilai-input-class'
  | 'nilai-input-student'
  | 'jurnal'
  | 'absensi-harian'
  | 'absensi-mingguan'
  | 'absensi-bulanan';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeClass, setActiveClass] = useState<string>('4');
  const [activeTab, setActiveTab] = useState<string>('rekap');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Record<string, string>>({});
  const [savedIndicator, setSavedIndicator] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Auth states
  const [authUser, setAuthUser] = useState<any>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => localStorage.getItem('raport_tahassus_guest') === 'true');
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = initAuth(
      async (user) => {
        setAuthUser(user);
        setAuthChecking(false);
        try {
          const cloudState = await loadUserStateFromCloud(user.uid);
          if (cloudState) {
            setState(cloudState);
          }
        } catch (err) {
          console.error('Failed to load cloud state:', err);
        }
      },
      () => {
        setAuthUser(null);
        setAuthChecking(false);
      }
    );
    return () => unsub?.();
  }, []);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem('raport-tahassus-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  // Sync dark class and persist theme preference
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('raport-tahassus-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Sync custom favicon & app icon / manifest
  useEffect(() => {
    const iconToUse = state.school.favicon || state.school.appIcon;
    if (iconToUse) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.type = 'image/x-icon';
        link.rel = 'shortcut icon';
        document.getElementsByTagName('head')[0].appendChild(link);
      }
      link.href = iconToUse;

      let appleLink: HTMLLinkElement | null = document.querySelector("link[rel='apple-touch-icon']");
      if (!appleLink) {
        appleLink = document.createElement('link');
        appleLink.rel = 'apple-touch-icon';
        document.getElementsByTagName('head')[0].appendChild(appleLink);
      }
      appleLink.href = iconToUse;

      const manifestData = {
        name: state.school.nama || "Aplikasi Raport & Jurnal Tahassus Al-Qur'an",
        short_name: "Raport Tahassus",
        description: "Aplikasi Pengelolaan Nilai Raport, Jurnal Mutaba'ah, dan Absensi Tahassus Al-Qur'an",
        start_url: "/",
        display: "standalone",
        background_color: "#09090b",
        theme_color: "#065f46",
        icons: [
          {
            src: iconToUse,
            sizes: "192x192 512x512",
            type: "image/png",
            purpose: "any maskable"
          }
        ]
      };
      const stringManifest = JSON.stringify(manifestData);
      const blob = new Blob([stringManifest], { type: 'application/json' });
      const manifestURL = URL.createObjectURL(blob);
      let manifestTag = document.querySelector('link[rel="manifest"]');
      if (!manifestTag) {
        manifestTag = document.createElement('link');
        manifestTag.setAttribute('rel', 'manifest');
        document.head.appendChild(manifestTag);
      }
      manifestTag.setAttribute('href', manifestURL);
    }
  }, [state.school.favicon, state.school.appIcon, state.school.nama]);

  // Print states
  const [printType, setPrintType] = useState<PrintType>('raport-single');
  const [jurnalPrintConfig, setJurnalPrintConfig] = useState<JurnalPrintConfig>({
    entries: [],
    periodType: 'harian',
    periodLabel: ''
  });
  const [absensiPrintConfig, setAbsensiPrintConfig] = useState<AbsensiPrintConfig>({
    periodType: 'harian'
  });

  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-save whenever state changes (localStorage + cloud sync if authed)
  useEffect(() => {
    saveAppState(state);
    setSavedIndicator(true);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      setSavedIndicator(false);
      if (authUser?.uid) {
        try {
          await saveUserStateToCloud(authUser.uid, state);
        } catch (err) {
          console.error('Cloud auto-save error:', err);
        }
      }
    }, 1800);
  }, [state, authUser]);

  const handleLoginClick = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setAuthUser(res.user);
        setIsGuest(false);
        localStorage.removeItem('raport_tahassus_guest');
        const cloudState = await loadUserStateFromCloud(res.user.uid);
        if (cloudState) {
          setState(cloudState);
        }
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal masuk dengan Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGuestLogin = () => {
    localStorage.setItem('raport_tahassus_guest', 'true');
    setIsGuest(true);
  };

  const handleLogoutClick = async () => {
    try {
      await logout();
    } catch {
      // ignore
    }
    localStorage.removeItem('raport_tahassus_guest');
    setIsGuest(false);
    setAuthUser(null);
  };

  // Handle window afterprint to restore single raport view mode
  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintType('raport-single');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const currentClassStudents = state.classes[activeClass] || [];

  // Determine currently selected student for active class
  const currentStudentId =
    selectedStudentIds[activeClass] ||
    (currentClassStudents[0] ? currentClassStudents[0].id : '');

  const currentStudent =
    currentClassStudents.find((s) => s.id === currentStudentId) ||
    currentClassStudents[0];

  const activeClassTarget: ClassTarget =
    (state.targets && state.targets[activeClass]) ||
    DEFAULT_CLASS_TARGETS[activeClass];

  const handleSelectStudentId = (id: string) => {
    setSelectedStudentIds((prev) => ({
      ...prev,
      [activeClass]: id
    }));
  };

  const handleSelectStudentAndTab = (studentId: string, targetTab: 'raport' | 'nilai') => {
    handleSelectStudentId(studentId);
    setActiveTab(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateStudent = (updated: Student) => {
    setState((prev) => {
      const classList = (prev.classes[activeClass] || []).map((s) =>
        s.id === updated.id ? updated : s
      );
      return {
        ...prev,
        classes: {
          ...prev.classes,
          [activeClass]: classList
        }
      };
    });
  };

  const handleAddStudent = (newStudentData: Omit<Student, 'id' | 's'>) => {
    const newId = `std_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const studentObj: Student = {
      id: newId,
      ...newStudentData,
      s: {}
    };

    setState((prev) => {
      const updatedClass = [...(prev.classes[activeClass] || []), studentObj];
      return {
        ...prev,
        classes: {
          ...prev.classes,
          [activeClass]: updatedClass
        }
      };
    });

    handleSelectStudentId(newId);
  };

  const handleImportStudents = (imported: ParsedImportStudent[], mode: 'append' | 'replace') => {
    const groupedByClass: Record<string, Student[]> = {};
    const stamp = Date.now();

    imported.forEach((item, idx) => {
      const targetCls =
        item.targetClass && ['1', '2', '3', '4', '5', '6'].includes(item.targetClass)
          ? item.targetClass
          : activeClass;
      const { targetClass: _ignored, ...studentFields } = item;
      if (!groupedByClass[targetCls]) {
        groupedByClass[targetCls] = [];
      }
      groupedByClass[targetCls].push({
        id: `std_imp_${stamp}_${idx}_${Math.random().toString(36).substr(2, 4)}`,
        ...studentFields,
        s: {}
      });
    });

    setState((prev) => {
      const nextClasses = { ...prev.classes };
      Object.entries(groupedByClass).forEach(([cls, list]) => {
        const existing = nextClasses[cls] || [];
        nextClasses[cls] = mode === 'replace' ? list : [...existing, ...list];
      });
      return {
        ...prev,
        classes: nextClasses
      };
    });

    const activeImported = groupedByClass[activeClass];
    if (activeImported && activeImported[0]) {
      handleSelectStudentId(activeImported[0].id);
    } else {
      const importedClassKeys = Object.keys(groupedByClass);
      if (importedClassKeys.length === 1 && groupedByClass[importedClassKeys[0]][0]) {
        setActiveClass(importedClassKeys[0]);
      }
    }
  };

  const handleDeleteStudent = (id: string) => {
    setState((prev) => {
      const updatedClass = (prev.classes[activeClass] || []).filter((s) => s.id !== id);
      return {
        ...prev,
        classes: {
          ...prev.classes,
          [activeClass]: updatedClass
        }
      };
    });
  };

  // Journal handlers
  const handleAddJournalEntry = (newEntry: Omit<JournalEntry, 'id'>) => {
    const entryObj: JournalEntry = {
      id: `j_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      ...newEntry
    };
    setState((prev) => ({
      ...prev,
      journal: [entryObj, ...(prev.journal || [])]
    }));
  };

  const handleDeleteJournalEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      journal: (prev.journal || []).filter((j) => j.id !== id)
    }));
  };

  // Attendance handlers
  const handleSaveAttendanceDay = (day: AttendanceDay) => {
    setState((prev) => {
      const existing = prev.attendance || [];
      const idx = existing.findIndex((a) => a.id === day.id);
      let updated: AttendanceDay[];
      if (idx >= 0) {
        updated = [...existing];
        updated[idx] = day;
      } else {
        updated = [day, ...existing];
      }
      return {
        ...prev,
        attendance: updated
      };
    });
  };

  const handleUpdateSchool = (updatedSchool: SchoolInfo) => {
    setState((prev) => ({
      ...prev,
      school: updatedSchool
    }));
  };

  const handleRestoreState = (restored: AppState) => {
    setState(restored);
  };

  const handleResetSeedData = () => {
    const fresh = JSON.parse(JSON.stringify(SEED_DATA)) as AppState;
    setState(fresh);
    setSelectedStudentIds({});
  };

  const handleUpdateTarget = (className: string, updatedTarget: ClassTarget) => {
    setState((prev) => ({
      ...prev,
      targets: {
        ...(prev.targets || DEFAULT_CLASS_TARGETS),
        [className]: updatedTarget
      }
    }));
  };

  const handleResetTargets = () => {
    setState((prev) => ({
      ...prev,
      targets: JSON.parse(JSON.stringify(DEFAULT_CLASS_TARGETS))
    }));
  };

  // Print triggers
  const handleTriggerSingleRaportPrint = () => {
    setPrintType('raport-single');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleTriggerBatchRaportPrint = () => {
    setPrintType('raport-batch');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handlePrintLeger = () => {
    setPrintType('leger');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handlePrintRekapNilai = () => {
    setPrintType('rekap-nilai');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handlePrintNilaiInputClass = () => {
    setPrintType('nilai-input-class');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handlePrintNilaiInputStudent = () => {
    setPrintType('nilai-input-student');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handlePrintJurnal = (config: JurnalPrintConfig) => {
    setJurnalPrintConfig(config);
    setPrintType('jurnal');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handlePrintAbsensi = (config: AbsensiPrintConfig) => {
    setAbsensiPrintConfig(config);
    if (config.periodType === 'mingguan') {
      setPrintType('absensi-mingguan');
    } else if (config.periodType === 'bulanan') {
      setPrintType('absensi-bulanan');
    } else {
      setPrintType('absensi-harian');
    }
    setTimeout(() => {
      window.print();
    }, 150);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-stone-900 flex items-center justify-center text-stone-100 font-body">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <div className="text-sm font-semibold tracking-wider">Memuat Sesi Aplikasi Raport Tahassus...</div>
        </div>
      </div>
    );
  }

  if (!authUser && !isGuest) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-900 via-stone-950 to-emerald-950 flex items-center justify-center p-4 text-stone-100 font-body">
        <div className="max-w-md w-full bg-stone-900/90 backdrop-blur-xl border border-stone-800 rounded-3xl p-8 shadow-2xl space-y-6 text-center">
          <div className="w-20 h-20 bg-emerald-950/80 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto shadow-inner overflow-hidden">
            {state.school.appIcon || state.school.logoL ? (
              <img src={state.school.appIcon || state.school.logoL} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <span className="text-emerald-400 font-display font-bold text-xl">MADRASAH</span>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-[11px] uppercase tracking-widest text-emerald-400 font-bold block">
              {state.school.yayasan}
            </span>
            <h1 className="font-display font-extrabold text-xl text-stone-100 uppercase tracking-tight">
              {state.school.nama}
            </h1>
            <p className="text-xs text-stone-400 leading-relaxed">
              Silakan masuk menggunakan Akun Google Anda atau lanjutkan dalam mode offline untuk mengakses dan mengelola data raport, nilai siswa, jurnal, dan absensi.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-xs text-rose-300 font-medium">
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleLoginClick}
              disabled={authLoading}
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold rounded-2xl transition-all shadow-lg shadow-emerald-900/50 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50 text-sm"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.4l3.7 2.9C6.5 7.3 9 5 12 5z"/>
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"/>
                <path fill="#FBBC05" d="M5.6 14.7c-.2-.7-.4-1.5-.4-2.7s.2-2 .4-2.7L1.9 6.4C.7 8.8 0 11.3 0 14s.7 5.2 1.9 7.6l3.7-2.9z"/>
                <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.3-6.4-5.3L1.9 15.9C3.7 19.7 7.5 23 12 23z"/>
              </svg>
              <span>{authLoading ? 'Menghubungkan ke Google...' : 'Masuk dengan Akun Google'}</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-stone-800" />
              <span className="flex-shrink mx-3 text-stone-500 text-[10px] uppercase tracking-wider">Atau</span>
              <div className="flex-grow border-t border-stone-800" />
            </div>

            <button
              type="button"
              onClick={handleGuestLogin}
              className="w-full py-3 px-6 bg-stone-800 hover:bg-stone-700 active:bg-stone-900 text-stone-200 font-semibold rounded-2xl transition-all border border-stone-700 flex items-center justify-center gap-2 cursor-pointer text-xs"
            >
              <span>🚀 Lanjutkan Tanpa Login (Mode Offline)</span>
            </button>
          </div>

          <div className="pt-3 border-t border-stone-800 text-[11px] text-stone-500">
            {state.school.kab} · Sistem Raport Tahassus Al-Qur'an
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="print-shell min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col print:bg-white print:text-stone-900 print:min-h-0 print:block">
      {/* Left Slide Navigation Sidebar (Hidden on Print) */}
      <Sidebar
        school={state.school}
        activeClass={activeClass}
        onClassChange={setActiveClass}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        theme={theme}
        onSetTheme={setTheme}
        authUser={authUser || (isGuest ? { email: 'offline.user@madrasah.local', displayName: 'Guru Pengampu (Mode Offline)' } : null)}
        onLogout={handleLogoutClick}
      />

      {/* Content Shell offset when sidebar is open on desktop */}
      <div
        className={`print-shell-inner min-h-screen flex flex-col flex-1 ${
          isSidebarOpen ? 'lg:pl-[264px]' : ''
        } print:pl-0 print:bg-white print:min-h-0 print:block`}
      >
        {/* App Header (Hidden on Print) */}
        <Header
          school={state.school}
          onUpdateSchool={handleUpdateSchool}
          activeClass={activeClass}
          onClassChange={setActiveClass}
          activeTab={activeTab}
          savedIndicator={savedIndicator}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        />

        {/* Main Content Area (Hidden on Print) */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 no-print">
        {activeTab === 'rekap' && (
          <RekapView
            students={currentClassStudents}
            school={state.school}
            surahList={state.surah}
            activeClass={activeClass}
            allClasses={state.classes}
            target={activeClassTarget}
            onSelectStudent={handleSelectStudentAndTab}
            onSwitchClass={setActiveClass}
            onPrintLeger={handlePrintLeger}
            onPrintRekapNilai={handlePrintRekapNilai}
          />
        )}

        {activeTab === 'nilai' && (
          <NilaiView
            students={currentClassStudents}
            currentStudentId={currentStudentId}
            onSelectStudentId={handleSelectStudentId}
            surahList={state.surah}
            activeClass={activeClass}
            target={activeClassTarget}
            onUpdateStudent={handleUpdateStudent}
            onPrintNilaiInputClass={handlePrintNilaiInputClass}
            onPrintNilaiInputStudent={handlePrintNilaiInputStudent}
          />
        )}

        {activeTab === 'jurnal' && (
          <JurnalView
            students={currentClassStudents}
            school={state.school}
            activeClass={activeClass}
            journalEntries={state.journal || []}
            surahList={state.surah}
            onAddJournalEntry={handleAddJournalEntry}
            onDeleteJournalEntry={handleDeleteJournalEntry}
            onPrintJurnal={handlePrintJurnal}
          />
        )}

        {activeTab === 'absensi' && (
          <AbsensiView
            students={currentClassStudents}
            school={state.school}
            activeClass={activeClass}
            attendanceDays={state.attendance || []}
            onSaveAttendanceDay={handleSaveAttendanceDay}
            onPrintAbsensi={handlePrintAbsensi}
          />
        )}

        {activeTab === 'siswa' && (
          <SiswaView
            students={currentClassStudents}
            activeClass={activeClass}
            onAddStudent={handleAddStudent}
            onImportStudents={handleImportStudents}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
          />
        )}

        {activeTab === 'raport' && (
          <RaportView
            students={currentClassStudents}
            currentStudentId={currentStudentId}
            onSelectStudentId={handleSelectStudentId}
            school={state.school}
            surahList={state.surah}
            activeClass={activeClass}
            target={activeClassTarget}
            onTriggerBatchPrint={handleTriggerBatchRaportPrint}
            onTriggerSinglePrint={handleTriggerSingleRaportPrint}
            onUpdateSchool={handleUpdateSchool}
            onOpenSettings={() => {
              setActiveTab('setelan');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'setelan' && (
          <SetelanView
            school={state.school}
            onUpdateSchool={handleUpdateSchool}
            fullState={state}
            onRestoreState={handleRestoreState}
            onResetSeedData={handleResetSeedData}
            targets={state.targets || DEFAULT_CLASS_TARGETS}
            onUpdateTarget={handleUpdateTarget}
            onResetTargets={handleResetTargets}
            surahList={state.surah}
          />
        )}
      </main>

      {/* PRINT-ONLY AREA:
          Renders based on printType:
          - 'raport-batch': all students' report cards
          - 'raport-single': current student report card
          - 'leger': class grade ledger
          - 'jurnal': daily mutaba'ah memorization log
          - 'absensi': daily attendance roster
      */}
      <div className="hidden print-only">
        {printType === 'raport-batch' &&
          currentClassStudents.map((s) => (
            <RaportDocument
              key={s.id}
              student={s}
              school={state.school}
              surahList={state.surah}
              className={activeClass}
              target={activeClassTarget}
            />
          ))}

        {printType === 'raport-single' && currentStudent && (
          <RaportDocument
            student={currentStudent}
            school={state.school}
            surahList={state.surah}
            className={activeClass}
            target={activeClassTarget}
          />
        )}

        {printType === 'leger' && (
          <LegerPrintDocument
            students={currentClassStudents}
            school={state.school}
            className={activeClass}
          />
        )}

        {printType === 'rekap-nilai' && (
          <RekapNilaiPrintDocument
            students={currentClassStudents}
            school={state.school}
            className={activeClass}
            target={activeClassTarget}
            surahList={state.surah}
          />
        )}

        {printType === 'nilai-input-class' && (
          <NilaiInputClassPrintDocument
            students={currentClassStudents}
            school={state.school}
            className={activeClass}
            target={activeClassTarget}
            surahList={state.surah}
          />
        )}

        {printType === 'nilai-input-student' && currentStudent && (
          <NilaiInputStudentPrintDocument
            student={currentStudent}
            school={state.school}
            className={activeClass}
            surahList={state.surah}
            target={activeClassTarget}
          />
        )}

        {printType === 'jurnal' && (
          <JurnalPrintDocument
            entries={jurnalPrintConfig.entries}
            school={state.school}
            className={activeClass}
            periodType={jurnalPrintConfig.periodType}
            periodLabel={jurnalPrintConfig.periodLabel}
            filterDate={jurnalPrintConfig.filterDate}
            selectedStudentName={jurnalPrintConfig.selectedStudentName}
          />
        )}

        {printType === 'absensi-harian' && absensiPrintConfig.day && (
          <AbsensiPrintDocument
            students={currentClassStudents}
            school={state.school}
            className={activeClass}
            attendanceDay={absensiPrintConfig.day}
          />
        )}

        {printType === 'absensi-mingguan' && (
          <AbsensiMingguanPrintDocument
            students={currentClassStudents}
            school={state.school}
            className={activeClass}
            baseDate={absensiPrintConfig.baseDate || new Date().toISOString().slice(0, 10)}
            attendanceDays={state.attendance || []}
          />
        )}

        {printType === 'absensi-bulanan' && (
          <AbsensiBulananPrintDocument
            students={currentClassStudents}
            school={state.school}
            className={activeClass}
            monthStr={absensiPrintConfig.monthStr || new Date().toISOString().slice(0, 7)}
            attendanceDays={state.attendance || []}
          />
        )}
      </div>

      {/* Footer (Hidden on Print) */}
      <footer className="border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 py-4 text-center text-xs text-stone-500 dark:text-stone-400 no-print mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            {state.school.yayasan} · {state.school.nama} (NSM: {state.school.nsm})
          </span>
          <span className="text-stone-400 dark:text-stone-500">
            Aplikasi Raport & Jurnal Tahassus Al-Qur'an & Fashohati · Kelas 1 – 6
          </span>
        </div>
      </footer>
      </div>
    </div>
  );
}
