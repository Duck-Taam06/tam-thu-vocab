import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Volume2,
  CheckCircle2,
  RotateCcw,
  Filter,
} from 'lucide-react';
import { speakChinese } from '../utils/speech';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function FlashcardView({ deck, onBack }) {
  const [orderedWords, setOrderedWords] = useState(() => deck.words || []);
  const [knownIds, setKnownIds] = useState(() => new Set());
  const [onlyUnknown, setOnlyUnknown] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Sync if deck.words changes
  useEffect(() => {
    setOrderedWords(deck.words || []);
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [deck.id]);

  const activeCards = useMemo(() => {
    if (!onlyUnknown) return orderedWords;
    return orderedWords.filter((w) => !knownIds.has(w.id));
  }, [orderedWords, onlyUnknown, knownIds]);

  const safeIndex = Math.min(currentIndex, Math.max(0, activeCards.length - 1));
  const currentCard = activeCards[safeIndex] || null;

  const handleFlip = useCallback(() => {
    if (!currentCard) return;
    setIsFlipped((prev) => {
      const next = !prev;
      if (next && autoSpeak) {
        speakChinese(currentCard.hanzi);
      }
      return next;
    });
  }, [currentCard, autoSpeak]);

  const handleNext = useCallback(() => {
    if (activeCards.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % activeCards.length);
  }, [activeCards.length]);

  const handlePrev = useCallback(() => {
    if (activeCards.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + activeCards.length) % activeCards.length);
  }, [activeCards.length]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFlip, handleNext, handlePrev]);

  const handleShuffle = () => {
    setOrderedWords((prev) => shuffleArray(prev));
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const toggleKnown = (wordId) => {
    setKnownIds((prev) => {
      const next = new Set(prev);
      if (next.has(wordId)) {
        next.delete(wordId);
      } else {
        next.add(wordId);
      }
      return next;
    });
  };

  const knownCount = orderedWords.filter((w) => knownIds.has(w.id)).length;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8">
      <div className="flex items-center justify-between gap-3 mb-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-slate-100 truncate">
            {deck.name}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đã thuộc {knownCount}/{orderedWords.length} từ trong phiên
          </p>
        </div>

        <div className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
          {activeCards.length > 0 ? `${safeIndex + 1} / ${activeCards.length}` : '0 / 0'}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Xáo trộn</span>
          </button>

          <button
            onClick={() => {
              setOnlyUnknown((v) => !v);
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              onlyUnknown
                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Chỉ học các từ chưa thuộc</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoSpeak}
            onChange={(e) => setAutoSpeak(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Tự động phát âm khi lật thẻ</span>
        </label>
      </div>

      {/* Card Area */}
      {!currentCard ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Tuyệt vời! Bạn đã thuộc tất cả các từ
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
            Không còn từ nào chưa thuộc trong bộ lọc hiện tại.
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => setOnlyUnknown(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Xem lại toàn bộ
            </button>
            <button
              onClick={() => {
                setKnownIds(new Set());
                setOnlyUnknown(false);
                setCurrentIndex(0);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Đặt lại phiên</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            onClick={handleFlip}
            className="perspective-1000 w-full h-72 sm:h-80 cursor-pointer select-none"
          >
            <div
              className={`relative w-full h-full transition-transform duration-500 preserve-3d ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front: Hanzi */}
              <div className="absolute inset-0 backface-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col items-center justify-center p-6">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakChinese(currentCard.hanzi);
                  }}
                  title="Nghe phát âm"
                  className="absolute top-4 right-4 p-2.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 transition-colors"
                >
                  <Volume2 className="w-5 h-5" />
                </button>

                <span className="font-hanzi text-6xl sm:text-7xl font-medium text-slate-900 dark:text-slate-100 text-center leading-tight">
                  {currentCard.hanzi}
                </span>

                <span className="absolute bottom-4 text-xs text-slate-400">
                  Nhấn vào thẻ hoặc phím Space để lật
                </span>
              </div>

              {/* Back: Pinyin + Meaning */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-slate-900 shadow-sm flex flex-col items-center justify-center p-6 text-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakChinese(currentCard.hanzi);
                  }}
                  title="Nghe phát âm"
                  className="absolute top-4 right-4 p-2.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-100 hover:text-indigo-600 transition-colors shadow-sm"
                >
                  <Volume2 className="w-5 h-5" />
                </button>

                <p className="text-xl sm:text-2xl font-semibold text-indigo-600 dark:text-indigo-400 mb-3">
                  {currentCard.pinyin || '—'}
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                  {currentCard.meaning}
                </p>
                <p className="mt-4 font-hanzi text-lg text-slate-400 dark:text-slate-500">
                  {currentCard.hanzi}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation & Known Toggle */}
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              onClick={handlePrev}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Trước</span>
            </button>

            <button
              onClick={() => toggleKnown(currentCard.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                knownIds.has(currentCard.id)
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {knownIds.has(currentCard.id) ? 'Đã thuộc' : 'Chưa thuộc'}
              </span>
            </button>

            <button
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
            >
              <span>Sau</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
