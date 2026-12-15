import { useState } from 'react';
import {
  Layers,
  CheckCircle2,
  Edit3,
  Trash2,
  Plus,
  Search,
  BookOpenCheck,
  Keyboard,
} from 'lucide-react';
import { MAX_WORDS_PER_DECK } from '../services/deckStorage';

export default function HomeView({
  decks,
  loading,
  onStartFlashcard,
  onStartQuiz,
  onStartPinyin,
  onViewDeck,
  onDeleteDeck,
  onGoAdd,
}) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const filteredDecks = decks.filter((deck) =>
    deck.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Kho bộ từ vựng
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {decks.length} bộ từ • Tối đa {MAX_WORDS_PER_DECK} từ mỗi bộ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm bộ từ vựng..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
          <button
            onClick={onGoAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo bộ mới</span>
          </button>
        </div>
      </div>

      {filteredDecks.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50">
          <BookOpenCheck className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-slate-700 dark:text-slate-300 font-medium">
            {search ? 'Không tìm thấy bộ từ phù hợp' : 'Chưa có bộ từ vựng nào'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Hãy tạo bộ từ mới hoặc nhập nhanh từ file Word (.docx).
          </p>
          <button
            onClick={onGoAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm từ vựng ngay</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDecks.map((deck) => {
            const count = deck.words?.length || 0;
            const percent = Math.min(100, Math.round((count / MAX_WORDS_PER_DECK) * 100));
            const isConfirming = confirmDeleteId === deck.id;

            return (
              <div
                key={deck.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800/70 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <h2
                      onClick={() => onViewDeck(deck.id)}
                      className="font-semibold text-base text-slate-900 dark:text-slate-100 line-clamp-2 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                    >
                      {deck.name}
                    </h2>
                    <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {count}/{MAX_WORDS_PER_DECK} từ
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>

                {isConfirming ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                      Xóa bộ này?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        Hủy
                      </button>
                      <button
                        onClick={() => {
                          onDeleteDeck(deck.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700"
                      >
                        Xác nhận
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onStartFlashcard(deck.id)}
                      disabled={count === 0}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Lật thẻ</span>
                    </button>

                    <button
                      onClick={() => onStartQuiz(deck.id)}
                      disabled={count === 0}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Trắc nghiệm</span>
                    </button>

                    <button
                      onClick={() => onStartPinyin(deck.id)}
                      disabled={count === 0}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      <span>Gõ Pinyin</span>
                    </button>

                    <button
                      onClick={() => onViewDeck(deck.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Xem / Sửa từ</span>
                    </button>

                    <button
                      onClick={() => setConfirmDeleteId(deck.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa bộ</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
