import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Layers,
  CheckCircle2,
  Plus,
  Trash2,
  Volume2,
  X,
  Keyboard,
} from 'lucide-react';
import { MAX_WORDS_PER_DECK } from '../services/deckStorage';
import { speakChinese } from '../utils/speech';

export default function DeckDetailView({
  deck,
  onBack,
  onUpdateDeck,
  onStartFlashcard,
  onStartQuiz,
  onStartPinyin,
  onGoAddToDeck,
}) {
  const [editingName, setEditingName] = useState(false);
  const [deckNameDraft, setDeckNameDraft] = useState(deck.name);
  const [editingWordId, setEditingWordId] = useState(null);
  const [wordDraft, setWordDraft] = useState({ hanzi: '', pinyin: '', meaning: '' });

  const words = deck.words || [];

  const handleSaveName = async () => {
    const trimmed = deckNameDraft.trim();
    if (trimmed && trimmed !== deck.name) {
      await onUpdateDeck(deck.id, { name: trimmed });
    }
    setEditingName(false);
  };

  const startEditWord = (word) => {
    setEditingWordId(word.id);
    setWordDraft({
      hanzi: word.hanzi,
      pinyin: word.pinyin,
      meaning: word.meaning,
    });
  };

  const handleSaveWord = async (wordId) => {
    if (!wordDraft.hanzi.trim() || !wordDraft.meaning.trim()) return;
    const nextWords = words.map((w) =>
      w.id === wordId
        ? {
            ...w,
            hanzi: wordDraft.hanzi.trim(),
            pinyin: wordDraft.pinyin.trim(),
            meaning: wordDraft.meaning.trim(),
          }
        : w
    );
    await onUpdateDeck(deck.id, { words: nextWords });
    setEditingWordId(null);
  };

  const handleDeleteWord = async (wordId) => {
    const nextWords = words.filter((w) => w.id !== wordId);
    await onUpdateDeck(deck.id, { words: nextWords });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-5 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Quay lại danh sách</span>
      </button>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 mb-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            {editingName ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={deckNameDraft}
                  onChange={(e) => setDeckNameDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  autoFocus
                  className="flex-1 px-3 py-1.5 rounded-lg border border-indigo-400 bg-white dark:bg-slate-800 text-lg font-bold focus:outline-none"
                />
                <button
                  onClick={handleSaveName}
                  className="p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setDeckNameDraft(deck.name);
                    setEditingName(false);
                  }}
                  className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 truncate">
                  {deck.name}
                </h1>
                <button
                  onClick={() => {
                    setDeckNameDraft(deck.name);
                    setEditingName(true);
                  }}
                  title="Đổi tên bộ"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            )}
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Hiện có {words.length}/{MAX_WORDS_PER_DECK} từ vựng
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onStartFlashcard(deck.id)}
              disabled={words.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 transition-colors"
            >
              <Layers className="w-4 h-4" />
              <span>Lật thẻ</span>
            </button>
            <button
              onClick={() => onStartQuiz(deck.id)}
              disabled={words.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Trắc nghiệm</span>
            </button>
            <button
              onClick={() => onStartPinyin(deck.id)}
              disabled={words.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-40 transition-colors"
            >
              <Keyboard className="w-4 h-4" />
              <span>Gõ Pinyin</span>
            </button>
            <button
              onClick={() => onGoAddToDeck(deck.id)}
              disabled={words.length >= MAX_WORDS_PER_DECK}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm từ</span>
            </button>
          </div>
        </div>
      </div>

      {words.length === 0 ? (
        <div className="text-center py-12 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400">Bộ từ này chưa có từ nào.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {words.map((word, idx) => {
            const isEditing = editingWordId === word.id;

            return (
              <div
                key={word.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                {isEditing ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={wordDraft.hanzi}
                      onChange={(e) =>
                        setWordDraft((d) => ({ ...d, hanzi: e.target.value }))
                      }
                      placeholder="Chữ Hán"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-hanzi text-base"
                    />
                    <input
                      type="text"
                      value={wordDraft.pinyin}
                      onChange={(e) =>
                        setWordDraft((d) => ({ ...d, pinyin: e.target.value }))
                      }
                      placeholder="Pinyin"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                    <input
                      type="text"
                      value={wordDraft.meaning}
                      onChange={(e) =>
                        setWordDraft((d) => ({ ...d, meaning: e.target.value }))
                      }
                      placeholder="Nghĩa Tiếng Việt"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                  </div>
                ) : (
                  <div className="flex-1 flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-5">
                    <span className="text-xs font-medium text-slate-400 w-6">
                      {idx + 1}.
                    </span>
                    <span className="font-hanzi text-2xl font-medium text-slate-900 dark:text-slate-100 min-w-[80px]">
                      {word.hanzi}
                    </span>
                    <span className="text-sm text-indigo-600 dark:text-indigo-400 font-medium min-w-[110px]">
                      {word.pinyin || '—'}
                    </span>
                    <span className="text-sm text-slate-700 dark:text-slate-300 flex-1">
                      {word.meaning}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  {isEditing ? (
                    <>
                      <button
                        onClick={() => handleSaveWord(word.id)}
                        className="p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                        title="Lưu"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingWordId(null)}
                        className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        title="Hủy"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => speakChinese(word.hanzi)}
                        title="Phát âm"
                        className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => startEditWord(word)}
                        title="Sửa từ"
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteWord(word.id)}
                        title="Xóa từ"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
