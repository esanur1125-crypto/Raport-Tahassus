import React from 'react';
import { LayoutGrid, PenLine, BookOpenCheck, FileText, Menu } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenMenu: () => void;
  isMenuOpen: boolean;
}

const PRIMARY_ITEMS = [
  { id: 'rekap', label: 'Rekap', icon: LayoutGrid },
  { id: 'nilai', label: 'Nilai', icon: PenLine },
  { id: 'jurnal', label: 'Jurnal', icon: BookOpenCheck },
  { id: 'raport', label: 'Raport', icon: FileText }
] as const;

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenMenu,
  isMenuOpen
}) => {
  const isSecondaryActive = !PRIMARY_ITEMS.some((item) => item.id === activeTab);

  return (
    <nav
      aria-label="Navigasi Cepat Mobile"
      className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-emerald-900/15 dark:border-emerald-800/60 shadow-[0_-4px_20px_rgba(6,78,59,0.08)] pb-safe no-print"
    >
      <div className="grid grid-cols-5 items-stretch max-w-full">
        {PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id && !isMenuOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[58px] px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'text-emerald-800 dark:text-emerald-300'
                  : 'text-stone-500 dark:text-stone-400 active:text-emerald-800 dark:active:text-emerald-300'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-3 h-[3px] rounded-b-full bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-600"
                />
              )}
              <Icon
                className={`w-5 h-5 shrink-0 ${
                  isActive ? 'text-emerald-700 dark:text-emerald-400' : ''
                }`}
              />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMenu}
          aria-expanded={isMenuOpen}
          aria-label="Buka semua menu"
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[58px] px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
            isMenuOpen || isSecondaryActive
              ? 'text-emerald-800 dark:text-emerald-300'
              : 'text-stone-500 dark:text-stone-400 active:text-emerald-800 dark:active:text-emerald-300'
          }`}
        >
          {(isMenuOpen || isSecondaryActive) && (
            <span
              aria-hidden="true"
              className="absolute top-0 inset-x-3 h-[3px] rounded-b-full bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-600"
            />
          )}
          <Menu
            className={`w-5 h-5 shrink-0 ${
              isMenuOpen || isSecondaryActive ? 'text-emerald-700 dark:text-emerald-400' : ''
            }`}
          />
          <span className="truncate max-w-full">Menu</span>
        </button>
      </div>
    </nav>
  );
};
