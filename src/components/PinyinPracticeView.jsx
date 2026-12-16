import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Volume2,
  Trophy,
  Eye,
  EyeOff,
} from 'lucide-react';
import { speakChinese } from '../utils/speech';
import { generatePinyin } from '../utils/docxParser';
import hskDict from '../data/hskDict.json';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizePinyin(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip tone marks
    .replace(/ü/g, 'v')
    .replace(/u:/g, 'v')
    .replace(/[^a-z0-9]/g, '');
}

function isPinyinMatch(userInput, targetPinyin, hanzi) {
  const expectedSource = targetPinyin || generatePinyin(hanzi);
  const normUser = normalizePinyin(userInput);
  const normExpected = normalizePinyin(expectedSource);
  if (!normUser || !normExpected) return false;

  // Also allow 'u' in place of 'v' (e.g., nu for nü/nv)
  const normExpectedU = normExpected.replace(/v/g, 'u');
  const normUserU = normUser.replace(/v/g, 'u');
  return normUser === normExpected || normUserU === normExpectedU;
}

const PINYIN_MODES = [
  {
    id: 'hanzi-to-pinyin',
    title: 'Chữ Hán → Gõ Pinyin',
    desc: 'Hiện Chữ Hán (có thể bật/tắt gợi ý Tiếng Việt), gõ Pinyin.',
  },
  {
    id: 'vi-to-pinyin',
    title: 'Tiếng Việt → Gõ Pinyin',
    desc: 'Chỉ hiện nghĩa Tiếng Việt, tự nhớ và gõ đúng Pinyin.',
  },
];

export default function PinyinPracticeView({ deck, onBack }) {
  const words = deck.words || [];
  const [practiceMode, setPracticeMode] = useState('hanzi-to-pinyin');
  const [questionLimit, setQuestionLimit] = useState(() =>
    words.length >= 20 ? 20 : words.length >= 10 ? 10 : 'all'
  );
  const [showMeaningHint, setShowMeaningHint] = useState(true);
  const [stage, setStage] = useState('setup'); // setup | playing | done
  const [queue, setQueue] = useState([]);
  const [inputVal, setInputVal] = useState('');
  const [dictEntries, setDictEntries] = useState(hskDict);
  const [liveHanzi, setLiveHanzi] = useState('');
  const [submittedHanzi, setSubmittedHanzi] = useState('');
  const [answerState, setAnswerState] = useState(null); // null | 'correct' | 'wrong'
  const [stats, setStats] = useState({ totalWords: 0, attempts: 0, wrongCount: 0 });
  const inputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}fullDict.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          setDictEntries(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (stage === 'playing' && answerState === null) {
      inputRef.current?.focus();
    }
  }, [stage, answerState, queue]);

  // Live single-result Hanzi preview for typed Pinyin (no numbered list)
  useEffect(() => {
    const trimmed = inputVal.trim();
    if (!trimmed) {
      setLiveHanzi('');
      return;
    }

    if (/[\u4e00-\u9fff]/.test(trimmed)) {
      setLiveHanzi(trimmed);
      return;
    }

    const q = normalizePinyin(trimmed).replace(/v/g, 'u');
    if (!q) {
      setLiveHanzi('');
      return;
    }

    const localMatch = dictEntries.find(
      (item) => (item.pinyin_plain || '').replace(/v/g, 'u') === q
    );
    if (localMatch) {
      setLiveHanzi(localMatch.hanzi);
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const url = `https://inputtools.google.com/request?text=${encodeURIComponent(
          q
        )}&itc=zh-t-i0-pinyin&num=1&cp=0&cs=1&ie=utf-8&oe=utf-8`;
        const res = await fetch(url, { signal: controller.signal });
        const data = await res.json();
        const firstCandidate = data?.[1]?.[0]?.[1]?.[0];
        if (firstCandidate) {
          setLiveHanzi(firstCandidate);
        } else if (!localMatch) {
          setLiveHanzi('');
        }
      } catch {
        // Keep localMatch if offline
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [inputVal, dictEntries]);

  const startPractice = () => {
    if (words.length === 0) return;
    const count =
      questionLimit === 'all' ? words.length : Math.min(questionLimit, words.length);
    const initialQueue = shuffle(words).slice(0, count);
    setQueue(initialQueue);
    setInputVal('');
    setLiveHanzi('');
    setSubmittedHanzi('');
    setAnswerState(null);
    setStats({ totalWords: count, attempts: 0, wrongCount: 0 });
    setStage('playing');
  };

  const currentWord = queue[0] || null;
  const displayPinyin = currentWord
    ? currentWord.pinyin || generatePinyin(currentWord.hanzi)
    : '';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!currentWord) return;

    if (answerState !== null) {
      advanceQueue(answerState === 'wrong');
      return;
    }

    if (!inputVal.trim()) return;

    const previewHanzi = liveHanzi.trim();
    const isCorrect =
      previewHanzi === currentWord.hanzi ||
      isPinyinMatch(inputVal, currentWord.pinyin, currentWord.hanzi) ||
      inputVal.trim() === currentWord.hanzi;
    setSubmittedHanzi(previewHanzi);
    setAnswerState(isCorrect ? 'correct' : 'wrong');
    setStats((s) => ({
      ...s,
      attempts: s.attempts + 1,
      wrongCount: s.wrongCount + (isCorrect ? 0 : 1),
    }));
  };

  const advanceQueue = (wasWrong) => {
    const [currentItem, ...rest] = queue;
    let nextQueue = rest;

    if (wasWrong) {
      const offset = 3 + Math.floor(Math.random() * 3);
      const insertIdx = Math.min(offset, rest.length);
      nextQueue = [
        ...rest.slice(0, insertIdx),
        currentItem,
        ...rest.slice(insertIdx),
      ];
    }

    if (nextQueue.length === 0) {
      setQueue([]);
      setStage('done');
      return;
    }

    setQueue(nextQueue);
    setInputVal('');
    setLiveHanzi('');
    setSubmittedHanzi('');
    setAnswerState(null);
  };

  // Ensure pressing Enter anywhere advances to next question after grading
  useEffect(() => {
    if (stage !== 'playing' || answerState === null) return;
    const onKeyDown = (e) => {
      if (e.key === 'Enter' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        advanceQueue(answerState === 'wrong');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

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
            Luyện gõ Pinyin: {deck.name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
            Nhìn Chữ Hán và gõ lại Pinyin (có dấu hoặc không dấu đều được chấp nhận, ví dụ:{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
              nihao
            </code>{' '}
            hoặc{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
              ni hao
            </code>
            ).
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

          <div className="mb-6">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Chế độ luyện tập
            </label>
            <div className="space-y-2.5">
              {PINYIN_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPracticeMode(m.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                    practiceMode === m.id
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/50 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {m.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {practiceMode === 'hanzi-to-pinyin' && (
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 mb-6 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showMeaningHint}
                onChange={(e) => setShowMeaningHint(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Hiển thị nghĩa Tiếng Việt gợi ý</span>
            </label>
          )}

          <button
            onClick={startPractice}
            disabled={words.length === 0}
            className="w-full py-3 rounded-xl font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-40 transition-colors"
          >
            Bắt đầu luyện gõ Pinyin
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
            Hoàn thành luyện gõ Pinyin!
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
            Bạn đã gõ đúng toàn bộ {stats.totalWords} từ trong bộ{' '}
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
              onClick={startPractice}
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

        <div className="flex items-center gap-3">
          {practiceMode === 'hanzi-to-pinyin' && (
            <button
              type="button"
              onClick={() => setShowMeaningHint((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {showMeaningHint ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Ẩn nghĩa</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Hiện nghĩa</span>
                </>
              )}
            </button>
          )}

          <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
            Còn lại:{' '}
            <strong className="text-indigo-600 dark:text-indigo-400">
              {queue.length}
            </strong>{' '}
            câu
          </span>
        </div>
      </div>

      {currentWord && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm">
          <div className="text-center mb-6">
            <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 mb-4">
              {practiceMode === 'vi-to-pinyin'
                ? 'Nhập Pinyin cho nghĩa Tiếng Việt sau'
                : 'Nhập Pinyin cho Chữ Hán sau'}
            </span>

            {practiceMode === 'vi-to-pinyin' ? (
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                {currentWord.meaning}
              </p>
            ) : (
              <>
                <div className="flex items-center justify-center gap-3">
                  <span className="font-hanzi text-5xl sm:text-6xl font-medium text-slate-900 dark:text-slate-100">
                    {currentWord.hanzi}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakChinese(currentWord.hanzi)}
                    title="Phát âm"
                    className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                {showMeaningHint && (
                  <p className="text-base text-slate-600 dark:text-slate-300 mt-3">
                    {currentWord.meaning}
                  </p>
                )}
              </>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              ref={inputRef}
              type="text"
              value={inputVal}
              readOnly={answerState !== null}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Gõ Pinyin (VD: zhoumo)..."
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className={`w-full px-4 py-3.5 rounded-2xl border text-center text-lg font-medium focus:outline-none transition-colors ${
                answerState === 'correct'
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                  : answerState === 'wrong'
                  ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
              }`}
            />

            {liveHanzi && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 py-3 px-4 text-center">
                <span className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  Xem trước Chữ Hán
                </span>
                <span className="font-hanzi text-3xl sm:text-4xl font-medium text-slate-900 dark:text-slate-100">
                  {liveHanzi}
                </span>
              </div>
            )}

            {answerState === null ? (
              <button
                type="submit"
                disabled={!inputVal.trim()}
                className="w-full py-3 rounded-xl font-medium bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 transition-colors"
              >
                Kiểm tra (Enter)
              </button>
            ) : (
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  answerState === 'correct'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60'
                }`}
              >
                <div className="flex items-start gap-2.5 text-sm">
                  {answerState === 'correct' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span
                      className={`font-semibold block ${
                        answerState === 'correct'
                          ? 'text-emerald-800 dark:text-emerald-200'
                          : 'text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      {answerState === 'correct'
                        ? 'Chính xác!'
                        : 'Chưa đúng — từ này sẽ được lặp lại sau'}
                    </span>
                    <span className="text-slate-700 dark:text-slate-200 block mt-0.5">
                      {answerState === 'wrong' && (
                        <span className="block text-rose-700 dark:text-rose-300 mb-0.5">
                          Bạn vừa gõ:{' '}
                          <strong className="font-hanzi text-base">
                            {submittedHanzi || inputVal}
                          </strong>
                          {submittedHanzi && ` (${inputVal.trim()})`}
                        </span>
                      )}
                      Đáp án chuẩn:{' '}
                      <strong className="font-hanzi text-base text-slate-900 dark:text-slate-100">
                        {currentWord.hanzi}
                      </strong>
                      {' • '}
                      <strong className="text-indigo-600 dark:text-indigo-400">
                        {displayPinyin}
                      </strong>
                      {' • '}
                      {currentWord.meaning}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shrink-0 ${
                    answerState === 'correct'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  <span>Tiếp tục (Enter)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
