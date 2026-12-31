import type { ReactNode } from 'react';
import { ArrowLeft, BarChart3, BookText, Home, Settings, Upload } from 'lucide-react';
import type { AppScreen } from '../types';
import { KokoMascot } from './KokoMascot';

interface AppShellProps {
  screen: AppScreen;
  title?: string;
  subtitle?: string;
  onNavigate: (screen: AppScreen) => void;
  onBack?: () => void;
  headerRight?: ReactNode;
  children: ReactNode;
  aiConfigured: boolean;
}

const NAV_ITEMS: { id: AppScreen; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'notes', label: 'Notes', icon: BookText },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  screen,
  title,
  subtitle,
  onNavigate,
  onBack,
  headerRight,
  children,
  aiConfigured,
}: AppShellProps) {
  const isHome = screen === 'dashboard';
  const activeTab: AppScreen =
    screen === 'reader' || screen === 'tutor' || screen === 'visual' || screen === 'isl' || screen === 'quiz' || screen === 'upload'
      ? 'dashboard'
      : screen;

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f5ff] dark:bg-[#120e1e] text-[#1f1933] dark:text-[#f2efff] transition-colors duration-200">
      {/* Clean Top Bar (3-zone layout) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#19132a]/95 backdrop-blur-md border-b border-[#e5ddfb] dark:border-[#2e244b]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <KokoMascot size="xs" className="rounded-xl shadow-none border border-[#e5ddfb] dark:border-[#3d2e68]" />
            <span className="font-display font-bold text-xl tracking-tight text-[#2e1760] dark:text-white group-hover:text-[#6b3fd4] dark:group-hover:text-[#c6b3ff] transition-colors">
              Koko
            </span>
          </button>

          {/* Zone 2: Desktop primary navigation */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#592eb5] dark:text-[#d5c6ff] border-[#6b3fd4] dark:border-[#a486fa]'
                      : 'text-[#5a5076] dark:text-[#b4a9d4] border-transparent hover:text-[#2e1760] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            <Upload className="w-4 h-4" />
            <span>Upload</span>
          </button>
        </div>
      </header>

      {/* Optional Configuration Notice (honest, never pretends AI works if missing) */}
      {!aiConfigured && (
        <div className="bg-[#fff7e6] dark:bg-[#2c2112] border-b border-[#f0d8a8] dark:border-[#5e441e]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 text-sm text-[#6b460a] dark:text-[#fde6b8]">
            AI generation requires a server <span className="font-semibold">GEMINI_API_KEY</span> in Settings → Secrets. Reading, highlights, uploads, saved notes, ISL library, and progress tracking work normally.
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12">
        {!isHome && (title || onBack) && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Go back"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white dark:bg-[#211a36] border border-[#e3dbf9] dark:border-[#362b57] text-[#3a2a68] dark:text-[#e4dcff] hover:bg-[#efeaff] dark:hover:bg-[#2d234a] transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div className="min-w-0">
                {title && (
                  <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-[#2e1760] dark:text-white truncate">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
          </div>
        )}

        {children}
      </main>

      {/* Bottom Navigation (always reachable on mobile, subtle centered bar on desktop) */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white/95 dark:bg-[#19132a]/95 backdrop-blur-md border-t border-[#e5ddfb] dark:border-[#2e244b] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#6b3fd4] dark:text-[#c6b3ff]'
                    : 'text-[#6e648a] dark:text-[#9c91bd] hover:text-[#2e1760] dark:hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
