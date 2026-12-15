import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import hskDict from '../data/hskDict.json';

export const MAX_WORDS_PER_DECK = 50;
const LOCAL_STORAGE_KEY = 'ndt_chinese_decks_v1';
const HSK_SEED_FLAG_KEY = 'ndt_hsk16_seeded_v1';

const HSK_LEVEL_TITLES = {
  'HSK 1': 'HSK 1 - Cơ bản',
  'HSK 2': 'HSK 2 - Giao tiếp',
  'HSK 3': 'HSK 3 - Trung cấp',
  'HSK 4': 'HSK 4 - Nâng cao',
  'HSK 5': 'HSK 5 - Chuyên sâu',
  'HSK 6': 'HSK 6 - Cao cấp',
};

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function normalizeWord(word) {
  return {
    id: word.id || generateId(),
    hanzi: String(word.hanzi || '').trim(),
    pinyin: String(word.pinyin || '').trim(),
    meaning: String(word.meaning || word.meaning_vi || '').trim(),
  };
}

function createDefaultHskDecks() {
  const now = Date.now();
  return Object.entries(HSK_LEVEL_TITLES).map(([level, title], idx) => {
    const levelWords = hskDict
      .filter((item) => item.level === level)
      .slice(0, MAX_WORDS_PER_DECK)
      .map((item) =>
        normalizeWord({
          hanzi: item.hanzi,
          pinyin: item.pinyin,
          meaning: item.meaning_vi,
        })
      );
    return {
      id: `default-${level.toLowerCase().replace(/\s+/g, '-')}`,
      name: title,
      words: levelWords,
      createdAt: now - idx * 1000,
      updatedAt: now - idx * 1000,
    };
  });
}

function readLocalDecks() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    const hskSeeded = localStorage.getItem(HSK_SEED_FLAG_KEY) === 'true';

    if (!raw) {
      const seeded = createDefaultHskDecks();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
      localStorage.setItem(HSK_SEED_FLAG_KEY, 'true');
      return seeded;
    }

    const parsed = JSON.parse(raw);
    const existing = Array.isArray(parsed) ? parsed : [];

    if (!hskSeeded) {
      // Upgrade from old 10-word sample deck to full HSK 1-6 decks while preserving user's custom decks
      const customDecks = existing.filter((d) => d.id !== 'sample-hsk1-deck');
      const existingIds = new Set(customDecks.map((d) => d.id));
      const newHskDecks = createDefaultHskDecks().filter(
        (d) => !existingIds.has(d.id)
      );
      const merged = [...customDecks, ...newHskDecks];
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
      localStorage.setItem(HSK_SEED_FLAG_KEY, 'true');
      return merged;
    }

    return existing;
  } catch (err) {
    console.error('Lỗi đọc localStorage:', err);
    return createDefaultHskDecks();
  }
}

function writeLocalDecks(decks) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(decks));
  } catch (err) {
    console.error('Lỗi ghi localStorage:', err);
  }
}

// Event emitter for same-tab localStorage updates
const localListeners = new Set();
function notifyLocalListeners() {
  const decks = readLocalDecks();
  localListeners.forEach((cb) => cb(decks));
}

export function isUsingLocalFallback() {
  return !isFirebaseConfigured || !db;
}

export function subscribeDecks(onData, onError) {
  if (isUsingLocalFallback()) {
    onData(readLocalDecks());
    localListeners.add(onData);
    return () => {
      localListeners.delete(onData);
    };
  }

  const decksRef = collection(db, 'decks');
  const q = query(decksRef, orderBy('createdAt', 'desc'));

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const decks = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name || 'Không tên',
          words: Array.isArray(data.words) ? data.words.map(normalizeWord) : [],
          createdAt: data.createdAt?.toMillis?.() || data.createdAt || Date.now(),
          updatedAt: data.updatedAt?.toMillis?.() || data.updatedAt || Date.now(),
        };
      });
      onData(decks);
    },
    (error) => {
      console.error('Lỗi đồng bộ Firestore:', error);
      if (onError) onError(error);
    }
  );

  return unsubscribe;
}

export async function createDeck(name, words = []) {
  const cleanName = name.trim() || 'Bộ từ mới';
  const cleanWords = words.slice(0, MAX_WORDS_PER_DECK).map(normalizeWord);

  if (isUsingLocalFallback()) {
    const decks = readLocalDecks();
    const now = Date.now();
    const newDeck = {
      id: generateId(),
      name: cleanName,
      words: cleanWords,
      createdAt: now,
      updatedAt: now,
    };
    writeLocalDecks([newDeck, ...decks]);
    notifyLocalListeners();
    return newDeck.id;
  }

  const docRef = await addDoc(collection(db, 'decks'), {
    name: cleanName,
    words: cleanWords,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateDeck(deckId, updates) {
  const payload = { ...updates };
  if (payload.words) {
    payload.words = payload.words.slice(0, MAX_WORDS_PER_DECK).map(normalizeWord);
  }

  if (isUsingLocalFallback()) {
    const decks = readLocalDecks();
    const next = decks.map((d) =>
      d.id === deckId ? { ...d, ...payload, updatedAt: Date.now() } : d
    );
    writeLocalDecks(next);
    notifyLocalListeners();
    return;
  }

  await updateDoc(doc(db, 'decks', deckId), {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDeck(deckId) {
  if (isUsingLocalFallback()) {
    const decks = readLocalDecks().filter((d) => d.id !== deckId);
    writeLocalDecks(decks);
    notifyLocalListeners();
    return;
  }

  await deleteDoc(doc(db, 'decks', deckId));
}

export async function addWordsToDeck(deck, newWords) {
  const existing = Array.isArray(deck.words) ? deck.words : [];
  const availableSlots = Math.max(0, MAX_WORDS_PER_DECK - existing.length);
  const toAdd = newWords.slice(0, availableSlots).map(normalizeWord);
  if (toAdd.length === 0) return 0;

  await updateDeck(deck.id, {
    words: [...existing, ...toAdd],
  });
  return toAdd.length;
}
