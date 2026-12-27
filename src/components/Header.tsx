import React from 'react';
import { SchoolInfo } from '../types';
import { Check, Menu, PanelLeftOpen, PanelLeftClose, Sun, Moon } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';
import { PWAInstallButton } from './PWAInstallButton';
import { normalizeSemester } from '../utils/calculations';

interface HeaderProps {
  school: SchoolInfo;
  onUpdateSchool: (school: SchoolInfo) => void;
  activeClass: string;
  onClassChange: (className: string) => void;
  activeTab: string;
  savedIndicator: boolean;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  school,
  onUpdateSchool,
  activeClass,
  onClassChange,
  activeTab,
  savedIndicator,
  isSidebarOpen,
  onToggleSidebar,
  theme,
  onToggleTheme
}) => {
  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab);

  return (
    <header className="sticky top-0 z-30 min-h-14 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-b border-emerald-900/15 dark:border-emerald-800/50 no-print">
      <div className="h-14 w-full max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Left-Slide Menu Toggle + Contextual Breadcrumb */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={isSidebarOpen ? 'Tutup menu samping' : 'Buka menu samping'}
            aria-expanded={isSidebarOpen}
            title={isSidebarOpen ? 'Tutup Menu Kiri' : 'Buka Menu Kiri'}
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] md:min-w-10 md:min-h-10 -ml-1 sm:-ml-2 rounded-xl text-emerald-900 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-stone-800 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5 md:hidden" />
            {isSidebarOpen ? (
              <PanelLeftClose className="w-5 h-5 hidden md:block" />
            ) : (
              <PanelLeftOpen className="w-5 h-5 hidden md:block" />
            )}
          </button>

          <div className="flex items-center gap-2 text-sm min-w-0">
            <img
              src={school.appIcon && school.appIcon.startsWith('data:') ? school.appIcon : '/pwa-192x192.png'}
              alt="Ikon Aplikasi"
              className={`w-7 h-7 object-contain shrink-0 hidden sm:block ${isSidebarOpen ? 'md:hidden' : ''}`}
            />
            <span className="font-display font-bold text-stone-900 dark:text-stone-100 whitespace-nowrap hidden sm:inline">
              {school.nama}
            </span>
            <span className="text-stone-300 dark:text-stone-600 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="font-semibold text-emerald-900 dark:text-emerald-400 truncate hidden sm:inline">
              {activeNav?.label || 'Rekap Kelas'}
            </span>
            <span className="text-stone-300 dark:text-stone-600 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400 whitespace-nowrap shrink-0 hidden sm:inline">
              Kelas {activeClass}
            </span>
          </div>
        </div>

        {/* Right: Save feedback, Theme Toggle & quick class switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
          <div
            className={`hidden sm:flex items-center gap-1 text-xs transition-opacity duration-200 font-medium whitespace-nowrap ${
              savedIndicator
                ? 'opacity-100 text-emerald-700 dark:text-emerald-400'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Tersimpan</span>
          </div>

          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan Tema Terang' : 'Aktifkan Tema Gelap'}
            title={theme === 'dark' ? 'Beralih ke Tema Terang' : 'Beralih ke Tema Gelap'}
            className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 rounded-xl md:rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 md:w-3.5 md:h-3.5 text-amber-400" />
                <span className="hidden lg:inline">Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 md:w-3.5 md:h-3.5 text-stone-600" />
                <span className="hidden lg:inline">Gelap</span>
              </>
            )}
          </button>

          <label className="sr-only" htmlFor="topbar-semester-select">
            Pilih Semester
          </label>
          <select
            id="topbar-semester-select"
            value={normalizeSemester(school.semester)}
            onChange={(e) => onUpdateSchool({ ...school, semester: normalizeSemester(e.target.value) })}
            className="min-h-[44px] md:min-h-0 py-1.5 px-2 sm:px-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-amber-400/60 dark:border-amber-500/40 rounded-xl md:rounded-lg focus:outline-emerald-700 cursor-pointer whitespace-nowrap"
            title="Pilih Semester aktif yang akan muncul di semua dokumen raport, jurnal & absensi"
          >
            <option value="1">Semester 1</option>
            <option value="2">Semester 2</option>
          </select>

          <label className="sr-only" htmlFor="topbar-class-select">
            Pilih Kelas
          </label>
          <select
            id="topbar-class-select"
            value={activeClass}
            onChange={(e) => onClassChange(e.target.value)}
            className="min-h-[44px] md:min-h-0 py-1.5 px-2 sm:px-3 text-xs font-semibold text-stone-800 dark:text-stone-100 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/70 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 rounded-xl md:rounded-lg focus:outline-emerald-700 cursor-pointer whitespace-nowrap"
          >
            {['1', '2', '3', '4', '5', '6'].map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
};
