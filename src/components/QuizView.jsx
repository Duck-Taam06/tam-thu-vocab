import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Volume2,
  Trophy,
  ArrowRight,
} from 'lucide-react';
import hskDict from '../data/hskDict.json';
import { speakChinese } from '../utils/speech';

const QUIZ_MODES = [
  {
    id: 'hanzi-to-vi',
    title: 'Hán tự → Tiếng Việt',
    desc: 'Hiện Chữ Hán, chọn 1 trong 4 đáp án Nghĩa Tiếng Việt.',
  },
  {
    id: 'vi-to-hanzi',
    title: 'Tiếng Việt + Pinyin → Hán tự',
    desc: 'Hiện Nghĩa Tiếng Việt kèm Pinyin, chọn 1 trong 4 đáp án Chữ Hán.',
  },
  {
    id: 'pinyin-to-hanzi',
    title: 'Pinyin → Hán tự',
    desc: 'Chỉ hiện Pinyin, chọn 1 trong 4 đáp án Chữ Hán đúng.',
  },
  {
    id: 'mixed',
    title: 'Trộn ngẫu nhiên',
    desc: 'Kết hợp xen kẽ cả 3 kiểu câu hỏi trên.',
  },
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildOptions(targetWord, questionType, deckWords, allDecks) {
  const pool = [...deckWords];

  // Add words from other decks if needed
  for (const d of allDecks) {
    if (pool.length >= 12) break;
    if (Array.isArray(d.words)) {
      for (const w of d.words) {
        pool.push(w);
      }
    }
  }

  // Add fallback from built-in HSK dictionary
  for (const item of hskDict) {
    pool.push({
      id: `dict-${item.hanzi}`,
      hanzi: item.hanzi,
      pinyin: item.pinyin,
      meaning: item.meaning_vi,
    });
  }

  const getValue = (w) => (questionType === 'hanzi-to-vi' ? w.meaning : w.hanzi);
  const correctValue = getValue(targetWord);

  const distractors = [];
  const usedValues = new Set([correctValue]);

  for (const candidate of shuffle(pool)) {
    const val = getValue(candidate);
    if (!val || usedValues.has(val)) continue;
    usedValues.add(val);
    distractors.push({
      key: `${candidate.id || val}-${distractors.length}`,
      label: val,
      isCorrect: false,
    });
    if (distractors.length === 3) break;
  }

  const options = [
    { key: `correct-${targetWord.id}`, label: correctValue, isCorrect: true },
    ...distractors,
  ];
  return shuffle(options);
}

export default function QuizView({ deck, allDecks, onBack }) {
  const words = deck.words || [];
  const [selectedMode, setSelectedMode] = useState('hanzi-to-vi');
  const [questionLimit, setQuestionLimit] = useState(() =>
    words.length >= 20 ? 20 : words.length >= 10 ? 10 : 'all'
  );
  const [stage, setStage] = useState('setup'); // setup | playing | done
  const [queue, setQueue] = useState([]);
  const [options, setOptions] = useState([]);
  const [selectedKey, setSelectedKey] = useState(null);
  const [answerState, setAnswerState] = useState(null); // null | 'correct' | 'wrong'
  const [stats, setStats] = useState({ totalWords: 0, attempts: 0, wrongCount: 0 });
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const prepareQuestion = (nextQueue) => {
    if (nextQueue.length === 0) {
      setStage('done');
      return;
    }
    const current = nextQueue[0];
    setOptions(buildOptions(current.word, current.qType, deck.words, allDecks));
    setSelectedKey(null);
    setAnswerState(null);
  };

  const startQuiz = () => {
    if (words.length === 0) return;

    const count =
      questionLimit === 'all'
        ? words.length
        : Math.min(questionLimit, words.length);
    const chosenWords = shuffle(words).slice(0, count);

    const mixedTypes = ['hanzi-to-vi', 'vi-to-hanzi', 'pinyin-to-hanzi'];
    const initialQueue = chosenWords.map((word) => {
      const qType =
        selectedMode === 'mixed'
          ? mixedTypes[Math.floor(Math.random() * mixedTypes.length)]
          : selectedMode;
      return { word, qType };
    });

    setQueue(initialQueue);
    setStats({ totalWords: chosenWords.length, attempts: 0, wrongCount: 0 });
    setStage('playing');
    prepareQuestion(initialQueue);
  };

  const advanceQueue = (currentQueue, wasWrong) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const [currentItem, ...rest] = currentQueue;
    let nextQueue = rest;

    if (wasWrong) {
      // Re-insert 3-5 positions later, or at the end if fewer remain
      const offset = 3 + Math.floor(Math.random() * 3); // 3, 4, or 5
      const insertIdx = Math.min(offset, rest.length);
      nextQueue = [
        ...rest.slice(0, insertIdx),
        currentItem,
        ...rest.slice(insertIdx),
      ];
    }

    setQueue(nextQueue);
    prepareQuestion(nextQueue);
  };

  const handleSelectOption = (opt) => {
    if (answerState !== null) return; // already answered
    setSelectedKey(opt.key);

    const isCorrect = opt.isCorrect;
    setAnswerState(isCorrect ? 'correct' : 'wrong');
    setStats((s) => ({
      ...s,
      attempts: s.attempts + 1,
      wrongCount: s.wrongCount + (isCorrect ? 0 : 1),
    }));

    const delay = isCorrect ? 650 : 1600;
    timerRef.current = setTimeout(() => {
      advanceQueue(queue, !isCorrect);
    }, delay);
  };

  const currentItem = queue[0];

  if (stage === 'setup') {
    const countOptions = [
      { value: 10, label: '10 câu', disabled: words.length < 10 },
      { value: 20, label: '20 câu', disabled: words.length < 20 },
      { value: 'all', label: `Tất cả (${words.length} câu)`, disabled: false },
    ];

    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Trắc nghiệm: {deck.name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
            Chọn chế độ và số lượng câu hỏi ({words.length} từ hiện có). Các câu trả lời sai sẽ tự động được lặp lại để bạn ôn kỹ hơn.
          </p>

          <div className="mb-6">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Số lượng câu hỏi
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {countOptions.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setQuestionLimit(opt.value)}
                  className={`py-2.5 px-3 rounded-xl text-sm font-medium border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                    questionLimit === opt.value
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 mb-6">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              Chế độ câu hỏi
            </label>
            {QUIZ_MODES.map((mode) => (
              <button
                key={mode.id}
                onClick={() => setSelectedMode(mode.id)}
                className={`w-full text-left p-4 rounded-xl border transition-all ${
                  selectedMode === mode.id
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/50 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {mode.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {mode.desc}
                </div>
              </button>
            ))}
          </div>

          <button
            onClick={startQuiz}
            disabled={!deck.words || deck.words.length === 0}
            className="w-full py-3 rounded-xl font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-40 transition-colors"
          >
            Bắt đầu làm bài
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'done') {
    const accuracy =
      stats.attempts > 0
        ? Math.round(((stats.attempts - stats.wrongCount) / stats.attempts) * 100)
        : 100;

    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4">
            <Trophy className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Hoàn thành bài trắc nghiệm!
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
            Bạn đã trả lời đúng toàn bộ {stats.totalWords} từ trong bộ{' '}
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {deck.name}
            </span>
          </p>

          <div className="grid grid-cols-3 gap-3 mb-6 text-center">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {stats.totalWords}
              </div>
              <div className="text-xs text-slate-500">Tổng số từ</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {stats.attempts}
              </div>
              <div className="text-xs text-slate-500">Lượt trả lời</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {accuracy}%
              </div>
              <div className="text-xs text-slate-500">Chính xác</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <button
              onClick={startQuiz}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Làm lại</span>
            </button>
            <button
              onClick={onBack}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span>Về trang chủ</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 sm:py-8">
      <div className="flex items-center justify-between gap-3 mb-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Thoát</span>
        </button>

        <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
          Còn lại: <strong className="text-indigo-600 dark:text-indigo-400">{queue.length}</strong> câu
        </span>
      </div>

      {currentItem && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm">
          {/* Prompt */}
          <div className="text-center mb-8 relative">
            <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 mb-4">
              {currentItem.qType === 'hanzi-to-vi'
                ? 'Chọn nghĩa Tiếng Việt đúng'
                : 'Chọn Chữ Hán đúng'}
            </span>

            {currentItem.qType === 'hanzi-to-vi' ? (
              <div className="flex items-center justify-center gap-3">
                <span className="font-hanzi text-5xl sm:text-6xl font-medium text-slate-900 dark:text-slate-100">
                  {currentItem.word.hanzi}
                </span>
                <button
                  onClick={() => speakChinese(currentItem.word.hanzi)}
                  title="Phát âm"
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
            ) : currentItem.qType === 'pinyin-to-hanzi' ? (
              <div className="flex items-center justify-center gap-3">
                <span className="text-3xl sm:text-4xl font-bold text-indigo-600 dark:text-indigo-400">
                  {currentItem.word.pinyin || '—'}
                </span>
                <button
                  onClick={() => speakChinese(currentItem.word.hanzi)}
                  title="Nghe phát âm"
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                  {currentItem.word.meaning}
                </p>
                {currentItem.word.pinyin && (
                  <p className="text-base font-medium text-indigo-600 dark:text-indigo-400 mt-1.5">
                    {currentItem.word.pinyin}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 4 Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {options.map((opt) => {
              const isSelected = selectedKey === opt.key;
              let btnClass =
                'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-slate-50 dark:hover:bg-slate-800/70';

              if (answerState !== null) {
                if (opt.isCorrect) {
                  btnClass =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200';
                } else if (isSelected && !opt.isCorrect) {
                  btnClass =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200';
                } else {
                  btnClass =
                    'border-slate-200 dark:border-slate-800 opacity-50';
                }
              }

              return (
                <button
                  key={opt.key}
                  disabled={answerState !== null}
                  onClick={() => handleSelectOption(opt)}
                  className={`p-4 rounded-2xl border text-center transition-all flex items-center justify-center gap-2 min-h-[68px] ${btnClass}`}
                >
                  <span
                    className={
                      currentItem.qType !== 'hanzi-to-vi'
                        ? 'font-hanzi text-2xl font-medium'
                        : 'text-sm sm:text-base font-medium'
                    }
                  >
                    {opt.label}
                  </span>
                  {answerState !== null && opt.isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  {answerState !== null && isSelected && !opt.isCorrect && (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Wrong answer feedback & Continue */}
          {answerState === 'wrong' && (
            <div className="mt-5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm">
                <span className="text-rose-700 dark:text-rose-300 font-medium block">
                  Chưa chính xác — từ này sẽ được lặp lại sau!
                </span>
                <span className="text-slate-700 dark:text-slate-200 mt-0.5 block">
                  <strong className="font-hanzi text-base">{currentItem.word.hanzi}</strong>
                  {' • '}
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {currentItem.word.pinyin}
                  </span>
                  {' • '}
                  {currentItem.word.meaning}
                </span>
              </div>
              <button
                onClick={() => advanceQueue(queue, true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shrink-0"
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
