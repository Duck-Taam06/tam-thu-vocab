import { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  FileText,
  Keyboard,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import hskDict from '../data/hskDict.json';
import {
  MAX_WORDS_PER_DECK,
  createDeck,
  addWordsToDeck,
} from '../services/deckStorage';
import { generatePinyin, parseDocxFile } from '../utils/docxParser';

export default function AddVocabView({ decks, initialDeckId, onBack }) {
  const [targetMode, setTargetMode] = useState(
    initialDeckId ? 'existing' : 'new'
  );
  const [selectedDeckId, setSelectedDeckId] = useState(
    initialDeckId || decks[0]?.id || ''
  );
  const [newDeckName, setNewDeckName] = useState('');
  const [activeTab, setActiveTab] = useState('manual'); // manual | docx

  // Dictionary state (async load public/fullDict.json, fallback to hskDict)
  const [dictEntries, setDictEntries] = useState(hskDict);
  const [dictLoaded, setDictLoaded] = useState(false);

  // Manual tab state
  const [quickPaste, setQuickPaste] = useState('');
  const [pinyinQuery, setPinyinQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [imeSuggestions, setImeSuggestions] = useState([]);
  const [translatingMeaning, setTranslatingMeaning] = useState(false);
  const [hanzi, setHanzi] = useState('');
  const [pinyinVal, setPinyinVal] = useState('');
  const [meaning, setMeaning] = useState('');

  // Docx tab state
  const [docxWords, setDocxWords] = useState([]);
  const [docxError, setDocxError] = useState('');
  const [parsingDocx, setParsingDocx] = useState(false);
  const [splitConfirm, setSplitConfirm] = useState(null);

  // Feedback
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const selectedDeck = decks.find((d) => d.id === selectedDeckId) || null;
  const remainingSlots =
    targetMode === 'existing' && selectedDeck
      ? Math.max(0, MAX_WORDS_PER_DECK - (selectedDeck.words?.length || 0))
      : MAX_WORDS_PER_DECK;

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let cancelled = false;
    const dictUrl = `${import.meta.env.BASE_URL}fullDict.json`;
    fetch(dictUrl)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          setDictEntries(data);
          setDictLoaded(true);
        }
      })
      .catch(() => {
        // Fallback silently to bundled hskDict
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const localSuggestions = useMemo(() => {
    const raw = pinyinQuery.trim().toLowerCase();
    if (!raw) return [];
    const qPlain = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ü/g, 'v')
      .replace(/[^a-z0-9]/g, '');

    const exact = [];
    const prefix = [];
    const partial = [];

    for (const item of dictEntries) {
      const pPlain = item.pinyin_plain || '';
      const pTone = (item.pinyin || '').toLowerCase();
      const h = item.hanzi || '';
      const vi = (item.meaning_vi || '').toLowerCase();

      if (qPlain && pPlain === qPlain) {
        exact.push(item);
      } else if (qPlain && pPlain.startsWith(qPlain)) {
        prefix.push(item);
      } else if (
        (qPlain && pPlain.includes(qPlain)) ||
        pTone.includes(raw) ||
        h.includes(pinyinQuery.trim()) ||
        vi.includes(raw)
      ) {
        partial.push(item);
      }
      if (exact.length + prefix.length >= 20) break;
    }

    return [...exact, ...prefix, ...partial].slice(0, 20);
  }, [pinyinQuery, dictEntries]);

  // Live Pinyin IME fallback for words not in fullDict.json
  useEffect(() => {
    const q = pinyinQuery
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z]/g, '');
    if (!q || q.length < 2 || localSuggestions.length >= 5) {
      setImeSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const url = `https://inputtools.google.com/request?text=${encodeURIComponent(
          q
        )}&itc=zh-t-i0-pinyin&num=8&cp=0&cs=1&ie=utf-8&oe=utf-8`;
        const res = await fetch(url, { signal: controller.signal });
        const data = await res.json();
        if (data?.[0] === 'SUCCESS' && Array.isArray(data?.[1]?.[0]?.[1])) {
          const existingHanzi = new Set(localSuggestions.map((s) => s.hanzi));
          const candidates = data[1][0][1]
            .filter((h) => !existingHanzi.has(h))
            .slice(0, 8)
            .map((h) => ({
              hanzi: h,
              pinyin: generatePinyin(h),
              meaning_vi: '',
              isIme: true,
            }));
          setImeSuggestions(candidates);
        }
      } catch {
        // Ignore network/abort errors
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pinyinQuery, localSuggestions]);

  const suggestions = useMemo(
    () => [...localSuggestions, ...imeSuggestions].slice(0, 20),
    [localSuggestions, imeSuggestions]
  );

  const handlePickSuggestion = async (item) => {
    const selectedHanzi = item.hanzi;
    const selectedPinyin = item.pinyin || generatePinyin(selectedHanzi);
    setHanzi(selectedHanzi);
    setPinyinVal(selectedPinyin);
    setPinyinQuery('');
    setImeSuggestions([]);
    setShowSuggestions(false);

    if (item.meaning_vi) {
      setMeaning(item.meaning_vi);
      return;
    }

    // Auto-translate Chinese -> Vietnamese via MyMemory for IME candidates
    setMeaning('');
    setTranslatingMeaning(true);
    try {
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
          selectedHanzi
        )}&langpair=zh-CN|vi`
      );
      const data = await res.json();
      const translated = data?.responseData?.translatedText?.trim();
      if (translated && translated.toLowerCase() !== selectedHanzi.toLowerCase()) {
        setMeaning(translated);
      }
    } catch {
      // User can type meaning manually if offline
    } finally {
      setTranslatingMeaning(false);
    }
  };

  const handleQuickPasteChange = (rawText) => {
    setQuickPaste(rawText);
    const text = rawText.replace(/\u00a0/g, ' ').trim();
    if (!text) return;

    // 1. Format: "你好 [nǐ hǎo] xin chào" or "你好 (nǐ hǎo) xin chào"
    const bracketMatch = text.match(
      /^([^\[\(]+?)\s*[\[\(]([^\]\)]+)[\]\)]\s*[-–—:]?\s*(.+)$/
    );
    if (bracketMatch) {
      const h = bracketMatch[1].trim();
      const p = bracketMatch[2].trim();
      const m = bracketMatch[3].trim();
      setHanzi(h);
      setPinyinVal(p || generatePinyin(h));
      setMeaning(m);
      return;
    }

    // 2. Format: "你好 - xin chào" or "你好: xin chào" or "你好\txin chào"
    const sepMatch = text.match(/^(.+?)\s*(?:\t+|[-–—]|[:：])\s*(.+)$/);
    if (sepMatch) {
      const left = sepMatch[1].trim();
      const right = sepMatch[2].trim();
      // Check if left contains hanzi + pinyin (e.g. "你好 nǐ hǎo - xin chào")
      const hanziPinyinMatch = left.match(/^([\u4e00-\u9fff\s]+?)\s+([a-zA-Z\u00C0-\u024F\s]+)$/);
      if (hanziPinyinMatch) {
        const h = hanziPinyinMatch[1].trim();
        setHanzi(h);
        setPinyinVal(hanziPinyinMatch[2].trim());
        setMeaning(right);
      } else {
        setHanzi(left);
        setPinyinVal(generatePinyin(left));
        setMeaning(right);
      }
    }
  };

  const handleAddManualWord = async (e) => {
    e.preventDefault();
    if (!hanzi.trim() || !meaning.trim()) {
      notify('error', 'Vui lòng nhập Chữ Hán và Nghĩa Tiếng Việt.');
      return;
    }

    const wordObj = {
      hanzi: hanzi.trim(),
      pinyin: pinyinVal.trim() || generatePinyin(hanzi.trim()),
      meaning: meaning.trim(),
    };

    setSaving(true);
    try {
      if (targetMode === 'new') {
        const name = newDeckName.trim() || 'Bộ từ mới';
        const newId = await createDeck(name, [wordObj]);
        setTargetMode('existing');
        setSelectedDeckId(newId);
        setNewDeckName('');
        notify('success', `Đã tạo "${name}" và thêm "${wordObj.hanzi}".`);
      } else {
        if (!selectedDeck) {
          notify('error', 'Vui lòng chọn một bộ từ.');
          return;
        }
        if (remainingSlots <= 0) {
          notify('error', `Bộ "${selectedDeck.name}" đã đạt tối đa ${MAX_WORDS_PER_DECK} từ.`);
          return;
        }
        await addWordsToDeck(selectedDeck, [wordObj]);
        notify('success', `Đã thêm "${wordObj.hanzi}" vào "${selectedDeck.name}".`);
      }
      setHanzi('');
      setPinyinVal('');
      setMeaning('');
      setQuickPaste('');
    } catch (err) {
      console.error(err);
      notify('error', 'Có lỗi xảy ra khi lưu từ vựng.');
    } finally {
      setSaving(false);
    }
  };

  const handleDocxUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocxError('');
    setParsingDocx(true);
    try {
      const parsed = await parseDocxFile(file);
      if (parsed.length === 0) {
        setDocxError(
          'Không tìm thấy từ vựng nào. Hãy đảm bảo file Word có bảng 2 cột (Chữ Hán | Nghĩa) hoặc các dòng dạng "谢谢 - Cảm ơn".'
        );
        setDocxWords([]);
      } else {
        setDocxWords(parsed);
        if (targetMode === 'new' && !newDeckName.trim()) {
          setNewDeckName(file.name.replace(/\.docx$/i, ''));
        }
      }
    } catch (err) {
      console.error(err);
      setDocxError('Không thể đọc file .docx. Vui lòng kiểm tra lại định dạng file.');
    } finally {
      setParsingDocx(false);
      e.target.value = '';
    }
  };

  const updateDocxRow = (index, field, value) => {
    setDocxWords((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const removeDocxRow = (index) => {
    setDocxWords((prev) => prev.filter((_, idx) => idx !== index));
  };

  const executeSaveDocx = async (allowSplit) => {
    const validWords = docxWords.filter((w) => w.hanzi.trim() && w.meaning.trim());
    if (validWords.length === 0) return;

    setSaving(true);
    try {
      if (targetMode === 'new') {
        const baseName = newDeckName.trim() || 'Bộ từ nhập từ Word';
        if (validWords.length <= MAX_WORDS_PER_DECK) {
          await createDeck(baseName, validWords);
          notify('success', `Đã tạo bộ "${baseName}" với ${validWords.length} từ.`);
        } else if (allowSplit) {
          const totalParts = Math.ceil(validWords.length / MAX_WORDS_PER_DECK);
          for (let i = 0; i < totalParts; i++) {
            const chunk = validWords.slice(
              i * MAX_WORDS_PER_DECK,
              (i + 1) * MAX_WORDS_PER_DECK
            );
            await createDeck(`${baseName} (Phần ${i + 1})`, chunk);
          }
          notify(
            'success',
            `Đã tách thành ${totalParts} bộ (${validWords.length} từ).`
          );
        }
      } else if (selectedDeck) {
        const added = await addWordsToDeck(selectedDeck, validWords);
        const overflow = validWords.slice(added);
        if (overflow.length > 0 && allowSplit) {
          const baseName = `${selectedDeck.name} (Mở rộng)`;
          const totalParts = Math.ceil(overflow.length / MAX_WORDS_PER_DECK);
          for (let i = 0; i < totalParts; i++) {
            const chunk = overflow.slice(
              i * MAX_WORDS_PER_DECK,
              (i + 1) * MAX_WORDS_PER_DECK
            );
            const partName =
              totalParts === 1 ? baseName : `${baseName} ${i + 1}`;
            await createDeck(partName, chunk);
          }
          notify(
            'success',
            `Đã thêm ${added} từ vào "${selectedDeck.name}" và tách ${overflow.length} từ dư sang bộ mới.`
          );
        } else {
          notify('success', `Đã thêm ${added} từ vào "${selectedDeck.name}".`);
        }
      }

      setDocxWords([]);
      setSplitConfirm(null);
    } catch (err) {
      console.error(err);
      notify('error', 'Lỗi khi lưu danh sách từ vựng.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDocxClick = () => {
    const validCount = docxWords.filter(
      (w) => w.hanzi.trim() && w.meaning.trim()
    ).length;
    if (validCount === 0) return;

    if (targetMode === 'new' && validCount > MAX_WORDS_PER_DECK) {
      const parts = Math.ceil(validCount / MAX_WORDS_PER_DECK);
      const baseName = newDeckName.trim() || 'Bộ từ nhập từ Word';
      setSplitConfirm({
        count: validCount,
        parts,
        previewNames: Array.from(
          { length: Math.min(parts, 3) },
          (_, i) => `${baseName} (Phần ${i + 1})`
        ),
      });
      return;
    }

    if (targetMode === 'existing' && selectedDeck && validCount > remainingSlots) {
      const overflowCount = validCount - remainingSlots;
      const parts = Math.ceil(overflowCount / MAX_WORDS_PER_DECK);
      setSplitConfirm({
        count: validCount,
        remainingSlots,
        overflowCount,
        parts,
        isExistingOverflow: true,
      });
      return;
    }

    executeSaveDocx(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Quay lại</span>
      </button>

      {toast && (
        <div
          className={`mb-4 p-3.5 rounded-xl border flex items-center gap-2 text-sm font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Target Deck Selector */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 mb-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">
          Thêm từ vựng
        </h1>

        <div className="flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            onClick={() => setTargetMode('new')}
            className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
              targetMode === 'new'
                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Tạo bộ từ mới
          </button>
          <button
            type="button"
            disabled={decks.length === 0}
            onClick={() => {
              setTargetMode('existing');
              if (!selectedDeckId && decks[0]) setSelectedDeckId(decks[0].id);
            }}
            className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors disabled:opacity-40 ${
              targetMode === 'existing'
                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Thêm vào bộ đã có
          </button>
        </div>

        {targetMode === 'new' ? (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Tên bộ từ mới (tối đa {MAX_WORDS_PER_DECK} từ/bộ)
            </label>
            <input
              type="text"
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              placeholder="Ví dụ: HSK 2 - Bài 1: Du lịch"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Chọn bộ từ ({remainingSlots} chỗ trống còn lại)
            </label>
            <select
              value={selectedDeckId}
              onChange={(e) => setSelectedDeckId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.words?.length || 0}/{MAX_WORDS_PER_DECK} từ)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Mode Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 mb-6 gap-2">
        <button
          onClick={() => setActiveTab('manual')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'manual'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Keyboard className="w-4 h-4" />
          <span>Nhập tay & Gợi ý Pinyin</span>
        </button>

        <button
          onClick={() => setActiveTab('docx')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'docx'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Nhập từ file Word (.docx)</span>
        </button>
      </div>

      {/* Tab 1: Manual + Pinyin Autocomplete */}
      {activeTab === 'manual' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm">
          {/* Quick Paste 1-line */}
          <div className="mb-5">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Dán nhanh 1 dòng (tự động tách vào 3 ô bên dưới)
            </label>
            <input
              type="text"
              value={quickPaste}
              onChange={(e) => handleQuickPasteChange(e.target.value)}
              placeholder="VD: 你好 [nǐ hǎo] xin chào hoặc 你好 - xin chào"
              className="w-full px-3.5 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-sm focus:outline-none focus:border-indigo-400"
            />
          </div>

          {/* Pinyin Quick Search & Full Dictionary Lookup */}
          <div className="relative mb-6">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Tra cứu từ điển ({dictLoaded ? `${dictEntries.length.toLocaleString()} từ HSK 1–6` : 'đang tải kho từ đầy đủ...'}) theo Pinyin, Chữ Hán hoặc Nghĩa Việt
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pinyinQuery}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setPinyinQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Gõ Pinyin không dấu (VD: huanying), chữ Hán hoặc nghĩa Việt..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute z-20 left-0 right-0 mt-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {suggestions.map((item) => (
                  <button
                    key={`${item.hanzi}-${item.pinyin}`}
                    type="button"
                    onClick={() => handlePickSuggestion(item)}
                    className="w-full px-4 py-2.5 text-left hover:bg-indigo-50 dark:hover:bg-indigo-950/50 flex items-center justify-between gap-3 text-sm transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {item.level && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                          {item.level}
                        </span>
                      )}
                      <span className="font-hanzi text-lg font-medium text-slate-900 dark:text-slate-100 min-w-[60px]">
                        {item.hanzi}
                      </span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                        {item.pinyin}
                      </span>
                    </div>
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      {item.meaning_vi || (
                        <span className="text-xs italic text-slate-400">
                          Gợi ý IME (tự nhập nghĩa)
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Manual Form */}
          <form onSubmit={handleAddManualWord} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Chữ Hán *
                </label>
                <input
                  type="text"
                  value={hanzi}
                  onChange={(e) => setHanzi(e.target.value)}
                  placeholder="VD: 学习"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-hanzi text-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Pinyin
                  </label>
                  <button
                    type="button"
                    onClick={() => hanzi.trim() && setPinyinVal(generatePinyin(hanzi.trim()))}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Tự sinh</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={pinyinVal}
                  onChange={(e) => setPinyinVal(e.target.value)}
                  placeholder="VD: xué xí"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Nghĩa Tiếng Việt *
                </label>
                <input
                  type="text"
                  value={meaning}
                  onChange={(e) => setMeaning(e.target.value)}
                  placeholder={
                    translatingMeaning
                      ? 'Đang dịch nghĩa Tiếng Việt...'
                      : 'VD: Học tập'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{saving ? 'Đang lưu...' : 'Thêm từ này'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Import from Word (.docx) */}
      {activeTab === 'docx' && (
        <div className="space-y-6">
          <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center">
            <Upload className="w-9 h-9 text-indigo-500 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Chọn file Word (.docx) để bóc tách từ vựng tự động
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Hỗ trợ bảng 2 cột (Chữ Hán | Nghĩa Tiếng Việt) hoặc từng dòng dạng{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                谢谢 - Cảm ơn
              </code>
              . Pinyin sẽ được tự động sinh!
            </p>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer transition-colors">
              <FileText className="w-4 h-4" />
              <span>{parsingDocx ? 'Đang đọc file...' : 'Chọn file .docx'}</span>
              <input
                type="file"
                accept=".docx"
                onChange={handleDocxUpload}
                className="hidden"
              />
            </label>

            {docxError && (
              <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">
                {docxError}
              </p>
            )}
          </div>

          {docxWords.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                    Xem trước ({docxWords.length} từ)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bạn có thể chỉnh sửa trực tiếp trước khi lưu.
                  </p>
                </div>

                <button
                  onClick={handleSaveDocxClick}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? 'Đang lưu...' : `Lưu ${docxWords.length} từ`}</span>
                </button>
              </div>

              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500 dark:text-slate-400 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5 w-10">#</th>
                      <th className="px-4 py-2.5">Chữ Hán</th>
                      <th className="px-4 py-2.5">Pinyin (tự sinh)</th>
                      <th className="px-4 py-2.5">Nghĩa Tiếng Việt</th>
                      <th className="px-4 py-2.5 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {docxWords.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2 text-xs text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={row.hanzi}
                            onChange={(e) =>
                              updateDocxRow(idx, 'hanzi', e.target.value)
                            }
                            className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-300 focus:border-indigo-400 bg-transparent font-hanzi text-lg focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={row.pinyin}
                            onChange={(e) =>
                              updateDocxRow(idx, 'pinyin', e.target.value)
                            }
                            className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-300 focus:border-indigo-400 bg-transparent text-indigo-600 dark:text-indigo-400 focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={row.meaning}
                            onChange={(e) =>
                              updateDocxRow(idx, 'meaning', e.target.value)
                            }
                            className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-300 focus:border-indigo-400 bg-transparent focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button
                            onClick={() => removeDocxRow(idx)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600"
                            title="Xóa dòng"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Split Confirmation Modal */}
      {splitConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">
              Vượt quá giới hạn {MAX_WORDS_PER_DECK} từ/bộ
            </h3>

            {splitConfirm.isExistingOverflow ? (
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
                Bộ hiện tại chỉ còn <strong>{splitConfirm.remainingSlots}</strong> chỗ trống. Bạn có muốn thêm {splitConfirm.remainingSlots} từ vào bộ này và tự động tách <strong>{splitConfirm.overflowCount}</strong> từ còn lại thành {splitConfirm.parts} bộ mới không?
              </p>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
                Danh sách có <strong>{splitConfirm.count}</strong> từ. Hệ thống sẽ tự động chia nhỏ thành <strong>{splitConfirm.parts}</strong> bộ (tối đa {MAX_WORDS_PER_DECK} từ/bộ), ví dụ:{' '}
                <span className="font-medium text-indigo-600 dark:text-indigo-400">
                  {splitConfirm.previewNames.join(', ')}
                </span>
                .
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSplitConfirm(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                onClick={() => executeSaveDocx(true)}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Đồng ý tách bộ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
