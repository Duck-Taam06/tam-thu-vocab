import { BookOpen, Moon, Plus, Sun, AlertTriangle } from 'lucide-react';

export default function Navbar({
  darkMode,
  onToggleDarkMode,
  onGoHome,
  onGoAdd,
  isLocalFallback,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
      {isLocalFallback && (
        <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200/80 dark:border-amber-800/60 px-4 py-1.5 text-center text-xs sm:text-sm text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Đang chạy chế độ lưu cục bộ - hãy cấu hình Firebase để đồng bộ online
          </span>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 font-semibold text-lg tracking-tight text-slate-900 dark:text-slate-100 hover:opacity-80 transition-opacity"
        >
          <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <BookOpen className="w-4 h-4" />
          </span>
          <span>Tam-Thu-vocab</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={onGoAdd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Thêm từ vựng</span>
            <span className="sm:hidden">Thêm</span>
          </button>

          <button
            onClick={onToggleDarkMode}
            aria-label="Chuyển chế độ sáng/tối"
            title={darkMode ? 'Chế độ sáng' : 'Chế độ tối'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
