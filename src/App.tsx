import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useBackOverlay, consumeOverlayEntry, consumePopstateForOverlays } from './hooks/useHistoryBack';
import { AppState, Student, SchoolInfo, JournalEntry, AttendanceDay, ClassTarget, SavedDocument, MurojaahClassLink } from './types';
import { loadAppState, saveAppState, ParsedImportStudent } from './utils/storage';
import { normalizeMurojaahLinks } from './utils/murojaahLinks';
import { calculateStudent, calculateClassStats, normalizeSemester, formatSemesterLabel } from './utils/calculations';
import { SEED_DATA, DEFAULT_CLASS_TARGETS, ROMAN_CLASS } from './data/seedData';
import {
  initAuth,
  signInWithEmail,
  signUpWithEmail,
  googleSignIn,
  logout,
  AppAuthUser
} from './utils/supabaseAuth';
import { loadUserStateFromCloud, saveUserStateToCloud } from './utils/cloudStorage';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { RekapView } from './components/RekapView';
import { NilaiView } from './components/NilaiView';
import { JurnalView } from './components/JurnalView';
import { AbsensiView } from './components/AbsensiView';
import { SiswaView } from './components/SiswaView';
import { RaportView } from './components/RaportView';
import { DokumenView } from './components/DokumenView';
import { MurojaahLinksView } from './components/MurojaahLinksView';
import { MurojaahPublicForm } from './components/MurojaahPublicForm';
import { MurojaahQrPrintDocument } from './components/MurojaahQrPrintDocument';
import { SetelanView } from './components/SetelanView';
import { OfflineIndicator } from './components/OfflineIndicator';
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
  | 'absensi-bulanan'
  | 'saved-raport'
  | 'saved-nilai'
  | 'saved-nilai-kelas'
  | 'saved-rekap'
  | 'murojaah-qr';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeClass, setActiveClass] = useState<string>('4');
  const [activeTab, setActiveTab] = useState<string>('rekap');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Record<string, string>>({});
  const [savedIndicator, setSavedIndicator] = useState(false);
  const [activeMurojaahCode, setActiveMurojaahCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('murojaah');
    return code ? code.trim().toUpperCase() : null;
  });
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  // Track mobile/desktop viewport so only the mobile drawer participates in Back history
  useEffect(() => {
    const handleResize = () => {
      setIsMobileViewport(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const closeMobileSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  useBackOverlay(isSidebarOpen && isMobileViewport, closeMobileSidebar, 'mobile-sidebar');

  // Initialize root history entry and listen to browser/hardware Back button (popstate)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const initialCode = params.get('murojaah')?.trim().toUpperCase();

    try {
      if (initialCode) {
        if (window.history.state?.kind !== 'murojaah') {
          window.history.replaceState(
            {
              __appHistory: true,
              kind: 'murojaah',
              code: initialCode,
              tab: 'rekap',
              external: true
            },
            '',
            window.location.href
          );
        }
      } else if (!window.history.state?.__appHistory) {
        window.history.replaceState(
          {
            __appHistory: true,
            kind: 'tab',
            tab: 'rekap',
            root: true
          },
          '',
          window.location.pathname
        );
      }
    } catch {
      // Ignore restricted history environments
    }

    const handlePopState = (event: PopStateEvent) => {
      const overlayOutcome = consumePopstateForOverlays();
      if (overlayOutcome !== 'none') {
        return;
      }

      const nextState = event.state;
      if (nextState && nextState.kind === 'murojaah' && nextState.code) {
        setActiveMurojaahCode(String(nextState.code).trim().toUpperCase());
        return;
      }

      if (nextState && nextState.kind === 'tab' && typeof nextState.tab === 'string') {
        setActiveMurojaahCode(null);
        setActiveTab(nextState.tab);
        window.scrollTo({ top: 0 });
        return;
      }

      // Fallback to Home (rekap)
      setActiveMurojaahCode(null);
      setActiveTab('rekap');
      window.scrollTo({ top: 0 });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleTabChange = useCallback(
    (newTab: string) => {
      if (newTab === activeTab) {
        if (isMobileViewport && isSidebarOpen) {
          setIsSidebarOpen(false);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const replacedSidebar = consumeOverlayEntry('mobile-sidebar');
      if (replacedSidebar) {
        setIsSidebarOpen(false);
      }

      try {
        const nextState = {
          __appHistory: true,
          kind: 'tab',
          tab: newTab,
          root: false
        };
        if (replacedSidebar) {
          window.history.replaceState(nextState, '', window.location.pathname);
        } else {
          window.history.pushState(nextState, '', window.location.pathname);
        }
      } catch {
        // Ignore restricted history environments
      }

      setActiveTab(newTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeTab, isMobileViewport, isSidebarOpen]
  );

  // Auth states (Supabase Auth)
  const [authUser, setAuthUser] = useState<AppAuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [fullNameInput, setFullNameInput] = useState<string>('');

  useEffect(() => {
    const unsub = initAuth(
      async (user) => {
        setAuthUser(user);
        setAuthChecking(false);
        try {
          const cloudState = await loadUserStateFromCloud(user.uid);
          if (cloudState) {
            setState({
              ...cloudState,
              school: {
                ...cloudState.school,
                semester: normalizeSemester(cloudState.school?.semester)
              },
              documents: Array.isArray(cloudState.documents)
                ? cloudState.documents.map((doc) => ({
                    ...doc,
                    semester: normalizeSemester(doc.semester),
                    schoolSnapshot: doc.schoolSnapshot
                      ? { ...doc.schoolSnapshot, semester: normalizeSemester(doc.schoolSnapshot.semester) }
                      : doc.schoolSnapshot
                  }))
                : cloudState.documents
            });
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

  // Sync custom favicon only when user uploaded a data URL (keep static manifest.webmanifest & PNG icons for PWA installability)
  useEffect(() => {
    const iconToUse = state.school.favicon || state.school.appIcon;
    if (iconToUse && iconToUse.startsWith('data:')) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.type = 'image/png';
        link.rel = 'icon';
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
    }
  }, [state.school.favicon, state.school.appIcon]);

  // Print states
  const [printType, setPrintType] = useState<PrintType>('raport-single');
  const [savedPrintDoc, setSavedPrintDoc] = useState<SavedDocument | null>(null);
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
          await saveUserStateToCloud(authUser.uid, state, authUser.email);
        } catch (err) {
          console.error('Cloud auto-save error:', err);
        }
      }
    }, 1800);
  }, [state, authUser]);

  const applyCloudState = (cloudState: AppState) => {
    setState({
      ...cloudState,
      school: {
        ...cloudState.school,
        semester: normalizeSemester(cloudState.school?.semester)
      },
      documents: Array.isArray(cloudState.documents)
        ? cloudState.documents.map((doc) => ({
            ...doc,
            semester: normalizeSemester(doc.semester),
            schoolSnapshot: doc.schoolSnapshot
              ? { ...doc.schoolSnapshot, semester: normalizeSemester(doc.schoolSnapshot.semester) }
              : doc.schoolSnapshot
          }))
        : cloudState.documents
    });
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const res = await signInWithEmail(emailInput, passwordInput);
        setAuthUser(res.user);
        const cloudState = await loadUserStateFromCloud(res.user.uid);
        if (cloudState) applyCloudState(cloudState);
      } else {
        const res = await signUpWithEmail(emailInput, passwordInput, fullNameInput);
        if (res.needsVerification) {
          setAuthNotice('Pendaftaran berhasil! Silakan cek kotak masuk email Anda untuk verifikasi sebelum masuk.');
          setAuthMode('login');
          setPasswordInput('');
        } else if (res.user) {
          setAuthUser(res.user);
        }
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal melakukan autentikasi.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLoginClick = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setAuthUser(res.user);
        const cloudState = await loadUserStateFromCloud(res.user.uid);
        if (cloudState) applyCloudState(cloudState);
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal masuk dengan Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogoutClick = async () => {
    try {
      await logout();
    } catch {
      // ignore
    }
    setAuthUser(null);
  };

  // Handle window afterprint to restore single raport view mode
  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintType('raport-single');
      setSavedPrintDoc(null);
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
    handleTabChange(targetTab);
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
    setState({
      ...restored,
      school: {
        ...restored.school,
        semester: normalizeSemester(restored.school?.semester)
      },
      documents: Array.isArray(restored.documents)
        ? restored.documents.map((doc) => ({
            ...doc,
            semester: normalizeSemester(doc.semester),
            schoolSnapshot: doc.schoolSnapshot
              ? { ...doc.schoolSnapshot, semester: normalizeSemester(doc.schoolSnapshot.semester) }
              : doc.schoolSnapshot
          }))
        : restored.documents
    });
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

  // Saved Document Archive handlers
  const handleSaveDocument = (doc: SavedDocument) => {
    setState((prev) => ({
      ...prev,
      documents: [doc, ...(prev.documents || [])]
    }));
  };

  const handleSaveDocumentsBatch = (docs: SavedDocument[]) => {
    setState((prev) => ({
      ...prev,
      documents: [...docs, ...(prev.documents || [])]
    }));
  };

  const handleDeleteDocument = (id: string) => {
    setState((prev) => ({
      ...prev,
      documents: (prev.documents || []).filter((d) => d.id !== id)
    }));
  };

  const handlePrintSavedDocument = (doc: SavedDocument) => {
    setSavedPrintDoc(doc);
    if (doc.type === 'raport') {
      setPrintType('saved-raport');
    } else if (doc.type === 'nilai') {
      setPrintType('saved-nilai');
    } else if (doc.type === 'nilai-kelas') {
      setPrintType('saved-nilai-kelas');
    } else {
      setPrintType('saved-rekap');
    }
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleSaveNilaiDoc = (student: Student) => {
    const calc = calculateStudent(student);
    const doc: SavedDocument = {
      id: `doc_nilai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'nilai',
      title: `Nilai ${student.nama}`,
      createdAt: new Date().toISOString(),
      className: activeClass,
      semester: state.school.semester,
      tahun: state.school.tahun,
      studentId: student.id,
      studentName: student.nama,
      nisn: student.nisn,
      finalScore: calc.f,
      predikat: calc.g,
      surahCount: calc.n,
      studentSnapshot: JSON.parse(JSON.stringify(student)),
      schoolSnapshot: JSON.parse(JSON.stringify(state.school)),
      targetSnapshot: activeClassTarget ? JSON.parse(JSON.stringify(activeClassTarget)) : undefined,
      surahListSnapshot: [...state.surah]
    };
    handleSaveDocument(doc);
  };

  const handleSaveNilaiClassDoc = () => {
    if (!currentClassStudents.length) return;
    const stats = calculateClassStats(currentClassStudents);
    const doc: SavedDocument = {
      id: `doc_nilai_kelas_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'nilai-kelas',
      title: `Input Nilai Kelas ${ROMAN_CLASS[activeClass] || activeClass} – ${formatSemesterLabel(state.school.semester)}`,
      createdAt: new Date().toISOString(),
      className: activeClass,
      semester: normalizeSemester(state.school.semester),
      tahun: state.school.tahun,
      studentCount: currentClassStudents.length,
      classAvg: stats.avg,
      studentsSnapshot: JSON.parse(JSON.stringify(currentClassStudents)),
      schoolSnapshot: JSON.parse(JSON.stringify(state.school)),
      targetSnapshot: activeClassTarget ? JSON.parse(JSON.stringify(activeClassTarget)) : undefined,
      surahListSnapshot: [...state.surah]
    };
    handleSaveDocument(doc);
  };

  const handleSaveRaportDoc = (student: Student) => {
    const calc = calculateStudent(student);
    const doc: SavedDocument = {
      id: `doc_raport_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'raport',
      title: `Raport ${student.nama}`,
      createdAt: new Date().toISOString(),
      className: activeClass,
      semester: state.school.semester,
      tahun: state.school.tahun,
      studentId: student.id,
      studentName: student.nama,
      nisn: student.nisn,
      finalScore: calc.f,
      predikat: calc.g,
      surahCount: calc.n,
      studentSnapshot: JSON.parse(JSON.stringify(student)),
      schoolSnapshot: JSON.parse(JSON.stringify(state.school)),
      targetSnapshot: activeClassTarget ? JSON.parse(JSON.stringify(activeClassTarget)) : undefined,
      surahListSnapshot: [...state.surah]
    };
    handleSaveDocument(doc);
  };

  const handleSaveClassRaportsDoc = (studentsList: Student[]) => {
    if (!studentsList.length) return;
    const now = new Date().toISOString();
    const schoolSnap = JSON.parse(JSON.stringify(state.school)) as SchoolInfo;
    const targetSnap = activeClassTarget ? (JSON.parse(JSON.stringify(activeClassTarget)) as ClassTarget) : undefined;
    const surahSnap = [...state.surah];
    const batch: SavedDocument[] = studentsList.map((st, idx) => {
      const calc = calculateStudent(st);
      return {
        id: `doc_raport_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        type: 'raport',
        title: `Raport ${st.nama}`,
        createdAt: now,
        className: activeClass,
        semester: state.school.semester,
        tahun: state.school.tahun,
        studentId: st.id,
        studentName: st.nama,
        nisn: st.nisn,
        finalScore: calc.f,
        predikat: calc.g,
        surahCount: calc.n,
        studentSnapshot: JSON.parse(JSON.stringify(st)),
        schoolSnapshot: schoolSnap,
        targetSnapshot: targetSnap,
        surahListSnapshot: surahSnap
      };
    });
    handleSaveDocumentsBatch(batch);
  };

  const handleSaveRekapDoc = () => {
    if (!currentClassStudents.length) return;
    const stats = calculateClassStats(currentClassStudents);
    const doc: SavedDocument = {
      id: `doc_rekap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'rekap-kelas',
      title: `Rekap Nilai Kelas ${ROMAN_CLASS[activeClass] || activeClass} – ${formatSemesterLabel(state.school.semester)}`,
      createdAt: new Date().toISOString(),
      className: activeClass,
      semester: normalizeSemester(state.school.semester),
      tahun: state.school.tahun,
      studentCount: currentClassStudents.length,
      classAvg: stats.avg,
      studentsSnapshot: JSON.parse(JSON.stringify(currentClassStudents)),
      schoolSnapshot: JSON.parse(JSON.stringify(state.school)),
      targetSnapshot: activeClassTarget ? JSON.parse(JSON.stringify(activeClassTarget)) : undefined,
      surahListSnapshot: [...state.surah]
    };
    handleSaveDocument(doc);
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

  // Muroja'ah unique class links handlers
  const murojaahLinks = normalizeMurojaahLinks(state.murojaahLinks);

  const handleUpdateClassMurojaahLink = (className: string, updated: MurojaahClassLink) => {
    setState((prev) => ({
      ...prev,
      murojaahLinks: {
        ...normalizeMurojaahLinks(prev.murojaahLinks),
        [className]: updated
      }
    }));
  };

  const handleOpenMurojaahForm = (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    try {
      const nextUrl = `${window.location.pathname}?murojaah=${encodeURIComponent(cleanCode)}`;
      window.history.pushState(
        {
          __appHistory: true,
          kind: 'murojaah',
          code: cleanCode,
          tab: activeTab,
          external: false
        },
        '',
        nextUrl
      );
    } catch {
      // ignore history restrictions
    }
    setActiveMurojaahCode(cleanCode);
  };

  const handleExitMurojaahForm = () => {
    try {
      if (window.history.state?.kind === 'murojaah' && !window.history.state?.external) {
        window.history.back();
        return;
      }
      window.history.replaceState(
        {
          __appHistory: true,
          kind: 'tab',
          tab: 'rekap',
          root: true
        },
        '',
        window.location.pathname
      );
    } catch {
      // ignore history restrictions
    }
    setActiveMurojaahCode(null);
    setActiveTab('rekap');
  };

  const handlePrintAllMurojaahQr = () => {
    setPrintType('murojaah-qr');
    setTimeout(() => {
      window.print();
    }, 250);
  };

  // Direct student/parent Muroja'ah form route via ?murojaah=CODE (no login required)
  if (activeMurojaahCode) {
    const matchedLink =
      Object.values(murojaahLinks).find(
        (l) => l.code.toUpperCase() === activeMurojaahCode.toUpperCase()
      ) || null;
    const classStudents = matchedLink ? state.classes[matchedLink.className] || [] : [];
    return (
      <MurojaahPublicForm
        link={matchedLink}
        code={activeMurojaahCode}
        school={state.school}
        students={classStudents}
        surahList={state.surah}
        onSubmitEntry={(entry) => {
          handleAddJournalEntry(entry);
        }}
        onExit={handleExitMurojaahForm}
      />
    );
  }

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

  if (!authUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-900 via-stone-950 to-emerald-950 flex items-center justify-center p-4 text-stone-100 font-body">
        <div className="max-w-md w-full bg-stone-900/95 backdrop-blur-xl border border-amber-400/25 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center space-y-3">
            <div className="w-24 h-24 flex items-center justify-center mx-auto">
              <img
                src={state.school.appIcon && state.school.appIcon.startsWith('data:') ? state.school.appIcon : '/pwa-512x512.png'}
                alt="Ikon Aplikasi Raport Tahassus MI Syuriyah"
                className="w-full h-full object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
              />
            </div>

            <div className="space-y-1">
              <span className="text-[11px] uppercase tracking-widest text-amber-300 font-bold block">
                {state.school.yayasan}
              </span>
              <h1 className="font-display font-extrabold text-xl text-stone-100 uppercase tracking-tight">
                {state.school.nama}
              </h1>
              <p className="text-xs text-stone-400 leading-relaxed">
                Masuk dengan akun Supabase Anda untuk mengakses aplikasi.
              </p>
            </div>
          </div>

          {/* Mode Toggle: Masuk / Daftar */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-950/70 rounded-2xl border border-stone-800">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
                setAuthNotice(null);
              }}
              className={`min-h-[44px] text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                authMode === 'login'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
                setAuthNotice(null);
              }}
              className={`min-h-[44px] text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                authMode === 'register'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {authError && (
            <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-xs text-rose-300 font-medium text-left">
              {authError}
            </div>
          )}

          {authNotice && (
            <div className="p-3 bg-emerald-950/70 border border-emerald-700/70 rounded-xl text-xs text-emerald-200 font-medium text-left">
              {authNotice}
            </div>
          )}

          {/* Email & Password Form */}
          <form onSubmit={handleEmailAuthSubmit} className="space-y-3 text-left">
            {authMode === 'register' && (
              <div>
                <label htmlFor="auth-fullname" className="block text-[11px] font-semibold text-stone-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  placeholder="mis. Esa Nursyeh, S.Pd"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-950/70 border border-stone-700 focus:border-emerald-500 rounded-xl text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-[11px] font-semibold text-stone-300 mb-1">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="nama@email.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-950/70 border border-stone-700 focus:border-emerald-500 rounded-xl text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-[11px] font-semibold text-stone-300 mb-1">
                Kata Sandi
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-950/70 border border-stone-700 focus:border-emerald-500 rounded-xl text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[46px] py-3 px-6 bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 border border-amber-400/40 text-white font-bold rounded-2xl transition-all shadow-lg shadow-emerald-950/60 cursor-pointer disabled:opacity-50 text-sm"
            >
              {authLoading
                ? 'Memproses...'
                : authMode === 'login'
                ? 'Masuk ke Aplikasi'
                : 'Daftar Akun Baru'}
            </button>
          </form>

          <div className="relative flex py-0.5 items-center">
            <div className="flex-grow border-t border-stone-800" />
            <span className="flex-shrink mx-3 text-stone-500 text-[10px] uppercase tracking-wider">Atau</span>
            <div className="flex-grow border-t border-stone-800" />
          </div>

          <div>
            <button
              type="button"
              onClick={handleLoginClick}
              disabled={authLoading}
              className="w-full min-h-[44px] py-2.5 px-5 bg-white hover:bg-stone-100 text-stone-800 font-semibold rounded-2xl transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 text-xs sm:text-sm"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.4l3.7 2.9C6.5 7.3 9 5 12 5z"/>
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"/>
                <path fill="#FBBC05" d="M5.6 14.7c-.2-.7-.4-1.5-.4-2.7s.2-2 .4-2.7L1.9 6.4C.7 8.8 0 11.3 0 14s.7 5.2 1.9 7.6l3.7-2.9z"/>
                <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.3-6.4-5.3L1.9 15.9C3.7 19.7 7.5 23 12 23z"/>
              </svg>
              <span>Masuk dengan Google</span>
            </button>
          </div>

          <div className="pt-3 border-t border-stone-800 text-[11px] text-stone-500 text-center">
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
        onTabChange={handleTabChange}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        theme={theme}
        onSetTheme={setTheme}
        authUser={authUser}
        onLogout={handleLogoutClick}
      />

      {/* Content Shell offset when sidebar is open on tablet/desktop */}
      <div
        className={`print-shell-inner min-h-screen w-full max-w-full overflow-x-hidden flex flex-col flex-1 ${
          isSidebarOpen ? 'md:pl-[264px]' : ''
        } print:pl-0 print:bg-white print:min-h-0 print:block print:overflow-visible`}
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
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 md:pb-6 min-w-0 no-print">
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
            onSaveRekapDoc={handleSaveRekapDoc}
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
            onSaveNilaiDoc={handleSaveNilaiDoc}
            onSaveNilaiClassDoc={handleSaveNilaiClassDoc}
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
            onOpenMurojaahLinks={() => handleTabChange('murojaah-links')}
          />
        )}

        {activeTab === 'murojaah-links' && (
          <MurojaahLinksView
            links={murojaahLinks}
            classes={state.classes}
            school={state.school}
            activeClass={activeClass}
            onUpdateClassLink={handleUpdateClassMurojaahLink}
            onOpenPublicForm={handleOpenMurojaahForm}
            onPrintAllQr={handlePrintAllMurojaahQr}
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
            onOpenSettings={() => handleTabChange('setelan')}
            onSaveRaportDoc={handleSaveRaportDoc}
            onSaveClassRaportsDoc={handleSaveClassRaportsDoc}
          />
        )}

        {activeTab === 'dokumen' && (
          <DokumenView
            documents={state.documents || []}
            students={currentClassStudents}
            school={state.school}
            surahList={state.surah}
            activeClass={activeClass}
            target={activeClassTarget}
            onSaveDocument={handleSaveDocument}
            onSaveDocumentsBatch={handleSaveDocumentsBatch}
            onDeleteDocument={handleDeleteDocument}
            onPrintSavedDocument={handlePrintSavedDocument}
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

        {printType === 'saved-raport' && savedPrintDoc?.studentSnapshot && (
          <RaportDocument
            student={savedPrintDoc.studentSnapshot}
            school={savedPrintDoc.schoolSnapshot}
            surahList={savedPrintDoc.surahListSnapshot}
            className={savedPrintDoc.className}
            target={savedPrintDoc.targetSnapshot}
          />
        )}

        {printType === 'saved-nilai' && savedPrintDoc?.studentSnapshot && (
          <NilaiInputStudentPrintDocument
            student={savedPrintDoc.studentSnapshot}
            school={savedPrintDoc.schoolSnapshot}
            className={savedPrintDoc.className}
            surahList={savedPrintDoc.surahListSnapshot}
            target={savedPrintDoc.targetSnapshot}
          />
        )}

        {printType === 'saved-nilai-kelas' && savedPrintDoc?.studentsSnapshot && (
          <NilaiInputClassPrintDocument
            students={savedPrintDoc.studentsSnapshot}
            school={savedPrintDoc.schoolSnapshot}
            className={savedPrintDoc.className}
            target={savedPrintDoc.targetSnapshot}
            surahList={savedPrintDoc.surahListSnapshot}
          />
        )}

        {printType === 'saved-rekap' && savedPrintDoc?.studentsSnapshot && (
          <RekapNilaiPrintDocument
            students={savedPrintDoc.studentsSnapshot}
            school={savedPrintDoc.schoolSnapshot}
            className={savedPrintDoc.className}
            target={savedPrintDoc.targetSnapshot}
            surahList={savedPrintDoc.surahListSnapshot}
          />
        )}

        {printType === 'murojaah-qr' && (
          <MurojaahQrPrintDocument
            links={murojaahLinks}
            classes={state.classes}
            school={state.school}
          />
        )}
      </div>

      {/* Offline Status Toast */}
      <OfflineIndicator />

      {/* Footer (Hidden on Print) */}
      <footer className="border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 py-4 pb-20 md:pb-4 text-center text-xs text-stone-500 dark:text-stone-400 no-print mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            {state.school.yayasan} · {state.school.nama} (NSM: {state.school.nsm})
          </span>
          <span className="text-stone-400 dark:text-stone-500">
            Aplikasi Raport & Jurnal Tahassus Al-Qur'an & Fashohati · Kelas 1 – 6
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenMenu={() => setIsSidebarOpen(true)}
        isMenuOpen={isSidebarOpen && isMobileViewport}
      />
      </div>
    </div>
  );
}
