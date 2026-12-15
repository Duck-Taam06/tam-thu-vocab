import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import HomeView from './components/HomeView';
import DeckDetailView from './components/DeckDetailView';
import FlashcardView from './components/FlashcardView';
import QuizView from './components/QuizView';
import PinyinPracticeView from './components/PinyinPracticeView';
import AddVocabView from './components/AddVocabView';
import {
  subscribeDecks,
  updateDeck,
  deleteDeck,
  isUsingLocalFallback,
} from './services/deckStorage';

export default function App() {
  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState({ name: 'home', deckId: null });
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('ndt_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('ndt_dark_mode', String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const unsubscribe = subscribeDecks(
      (data) => {
        setDecks(data);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const activeDeck = decks.find((d) => d.id === view.deckId) || null;

  const goHome = () => setView({ name: 'home', deckId: null });

  const renderContent = () => {
    if (view.name === 'add') {
      return (
        <AddVocabView
          decks={decks}
          initialDeckId={view.deckId}
          onBack={goHome}
        />
      );
    }

    if (view.name === 'detail' && activeDeck) {
      return (
        <DeckDetailView
          deck={activeDeck}
          onBack={goHome}
          onUpdateDeck={updateDeck}
          onStartFlashcard={(id) => setView({ name: 'flashcard', deckId: id })}
          onStartQuiz={(id) => setView({ name: 'quiz', deckId: id })}
          onStartPinyin={(id) => setView({ name: 'pinyin', deckId: id })}
          onGoAddToDeck={(id) => setView({ name: 'add', deckId: id })}
        />
      );
    }

    if (view.name === 'flashcard' && activeDeck) {
      return <FlashcardView deck={activeDeck} onBack={goHome} />;
    }

    if (view.name === 'quiz' && activeDeck) {
      return (
        <QuizView deck={activeDeck} allDecks={decks} onBack={goHome} />
      );
    }

    if (view.name === 'pinyin' && activeDeck) {
      return <PinyinPracticeView deck={activeDeck} onBack={goHome} />;
    }

    return (
      <HomeView
        decks={decks}
        loading={loading}
        onStartFlashcard={(id) => setView({ name: 'flashcard', deckId: id })}
        onStartQuiz={(id) => setView({ name: 'quiz', deckId: id })}
        onStartPinyin={(id) => setView({ name: 'pinyin', deckId: id })}
        onViewDeck={(id) => setView({ name: 'detail', deckId: id })}
        onDeleteDeck={deleteDeck}
        onGoAdd={() => setView({ name: 'add', deckId: null })}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onGoHome={goHome}
        onGoAdd={() => setView({ name: 'add', deckId: null })}
        isLocalFallback={isUsingLocalFallback()}
      />
      <main className="flex-1">{renderContent()}</main>
    </div>
  );
}
