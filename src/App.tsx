import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Grid3X3,
  History,
  Layers,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import { BASE_DECK, BASE_SECTIONS } from './data/deck';
import type {
  BastaCard as BastaCardType,
  CardSide,
  HistoryEntry,
  PlayMode,
  SectionOption,
} from './types';
import { CardGridSelector } from './components/CardGridSelector';
import { HistoryDrawer } from './components/HistoryDrawer';
import { CustomCardModal } from './components/CustomCardModal';
import { FilterModal } from './components/FilterModal';
import { HorizontalDragStrip } from './components/HorizontalDragStrip';
import { SwipeableStageCard } from './components/SwipeableStageCard';

const STORAGE_CUSTOM_CARDS = 'basta2_custom_cards_v1';
const STORAGE_HISTORY = 'basta2_history_v1';
const STORAGE_HISTORY_INDEX = 'basta2_history_index_v1';

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function safeLoadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(fallback)) {
      if (!Array.isArray(parsed)) return fallback;
      return parsed.filter(
        (item) =>
          item !== null &&
          typeof item === 'object' &&
          typeof (item as { prompt?: unknown }).prompt === 'string' &&
          typeof (item as { number?: unknown }).number === 'number'
      ) as T;
    }
    if (typeof fallback === 'number') {
      return typeof parsed === 'number' && Number.isInteger(parsed)
        ? (parsed as T)
        : fallback;
    }
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function pickRandomCard(
  pool: BastaCardType[],
  playedIds: Set<string>,
  avoidId?: string | null
): { card: BastaCardType; resetPool: boolean } | null {
  if (pool.length === 0) return null;
  const unseen = pool.filter((c) => !playedIds.has(c.id) && c.id !== avoidId);
  if (unseen.length > 0) {
    const idx = Math.floor(Math.random() * unseen.length);
    return { card: unseen[idx], resetPool: false };
  }
  const fallbackPool =
    pool.length > 1 ? pool.filter((c) => c.id !== avoidId) : pool;
  const idx = Math.floor(Math.random() * fallbackPool.length);
  return { card: fallbackPool[idx], resetPool: true };
}

export function App() {
  const [customCards, setCustomCards] = useState<BastaCardType[]>(() =>
    safeLoadJson<BastaCardType[]>(STORAGE_CUSTOM_CARDS, [])
  );

  const fullDeck = useMemo(
    () => [...BASE_DECK, ...customCards],
    [customCards]
  );

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    const saved = safeLoadJson<HistoryEntry[]>(STORAGE_HISTORY, []);
    if (saved.length > 0) return saved;
    const firstIdx = Math.floor(Math.random() * BASE_DECK.length);
    const first = BASE_DECK[firstIdx];
    return [
      {
        uid: `entry-${Date.now()}`,
        cardId: first.id,
        number: first.number,
        prompt: first.prompt,
        sectionLabel: first.sectionLabel,
        genre: first.genre,
        side: first.side,
        mode: 'random',
        timestamp: Date.now(),
        isCustom: first.isCustom,
      },
    ];
  });

  const [historyIndex, setHistoryIndex] = useState<number>(() => {
    const savedIndex = safeLoadJson<number>(STORAGE_HISTORY_INDEX, -1);
    return savedIndex;
  });

  const resolvedHistoryIndex = useMemo(() => {
    if (history.length === 0) return -1;
    if (historyIndex < 0 || historyIndex >= history.length) {
      return history.length - 1;
    }
    return historyIndex;
  }, [history.length, historyIndex]);

  const [mode, setMode] = useState<PlayMode>('random');
  const [view, setView] = useState<'stage' | 'grid'>('stage');
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedSide, setSelectedSide] = useState<'all' | CardSide>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [animateCard, setAnimateCard] = useState<boolean>(true);
  const [animKey, setAnimKey] = useState<number>(0);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [editingCustomCard, setEditingCustomCard] = useState<BastaCardType | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('');

  // Lock page scrolling completely while viewing the centered card stage
  useEffect(() => {
    const root = document.documentElement;
    if (view === 'stage') {
      window.scrollTo(0, 0);
      root.classList.add('stage-locked');
    } else {
      root.classList.remove('stage-locked');
    }
    return () => {
      root.classList.remove('stage-locked');
    };
  }, [view]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_CARDS, JSON.stringify(customCards));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [customCards]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history));
      localStorage.setItem(
        STORAGE_HISTORY_INDEX,
        JSON.stringify(resolvedHistoryIndex)
      );
    } catch {
      // Ignore quota errors cleanly
    }
  }, [history, resolvedHistoryIndex]);

  const sections: SectionOption[] = useMemo(() => {
    const baseIds = new Set(BASE_SECTIONS.map((s) => s.id));
    const extraSections: SectionOption[] = [];
    const seenExtra = new Set<string>();
    for (const c of customCards) {
      if (!baseIds.has(c.section) && !seenExtra.has(c.section)) {
        seenExtra.add(c.section);
        extraSections.push({
          id: c.section,
          label: c.sectionLabel,
          isCustomSection: true,
        });
      }
    }
    return [...BASE_SECTIONS, ...extraSections];
  }, [customCards]);

  const sectionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set('all', fullDeck.length);
    for (const card of fullDeck) {
      counts.set(card.section, (counts.get(card.section) ?? 0) + 1);
      if (card.isCustom && card.section !== 'personalizadas') {
        counts.set('personalizadas', (counts.get('personalizadas') ?? 0) + 1);
      }
    }
    return counts;
  }, [fullDeck]);

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    for (const card of fullDeck) {
      const matchesSection =
        selectedSections.length === 0 ||
        selectedSections.includes(card.section) ||
        (selectedSections.includes('personalizadas') && Boolean(card.isCustom));
      if (matchesSection) {
        set.add(card.genre);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [fullDeck, selectedSections]);

  const computeFilteredPool = useCallback(
    (sectionsList: string[], genresList: string[], side: 'all' | CardSide) => {
      return fullDeck.filter((card) => {
        const matchesSection =
          sectionsList.length === 0 ||
          sectionsList.includes(card.section) ||
          (sectionsList.includes('personalizadas') && Boolean(card.isCustom));
        if (!matchesSection) return false;
        if (genresList.length > 0 && !genresList.includes(card.genre)) {
          return false;
        }
        if (side !== 'all' && card.side !== side) return false;
        return true;
      });
    },
    [fullDeck]
  );

  const filteredCards = useMemo(() => {
    const q = view === 'grid' ? normalizeSearchText(searchQuery.trim()) : '';
    const isHashSearch = q.startsWith('#');
    const numQuery = isHashSearch ? q.slice(1) : q;

    return fullDeck.filter((card) => {
      const matchesSection =
        selectedSections.length === 0 ||
        selectedSections.includes(card.section) ||
        (selectedSections.includes('personalizadas') && Boolean(card.isCustom));
      if (!matchesSection) return false;

      if (selectedGenres.length > 0 && !selectedGenres.includes(card.genre)) {
        return false;
      }

      if (selectedSide !== 'all' && card.side !== selectedSide) {
        return false;
      }

      if (q) {
        const numberStr = String(card.number);
        const paddedNumber = numberStr.padStart(3, '0');
        const matchesNumber =
          Boolean(numQuery) &&
          (numQuery.startsWith('0')
            ? paddedNumber.includes(numQuery)
            : isHashSearch
              ? numberStr === numQuery ||
                numberStr.startsWith(numQuery) ||
                paddedNumber.startsWith(numQuery)
              : numberStr.includes(numQuery) || paddedNumber.includes(numQuery));
        const matchesText =
          normalizeSearchText(card.prompt).includes(q) ||
          normalizeSearchText(card.genre).includes(q) ||
          normalizeSearchText(card.sectionLabel).includes(q) ||
          matchesNumber;
        if (!matchesText) return false;
      }

      return true;
    });
  }, [fullDeck, view, selectedSections, selectedGenres, selectedSide, searchQuery]);

  const playedCardIds = useMemo(
    () => new Set(history.map((h) => h.cardId)),
    [history]
  );

  const currentEntry =
    resolvedHistoryIndex >= 0 ? history[resolvedHistoryIndex] : null;

  const currentCard: BastaCardType | null = useMemo(() => {
    if (filteredCards.length === 0) return null;
    if (currentEntry) {
      const found = fullDeck.find((c) => c.id === currentEntry.cardId);
      if (found) return found;
      return {
        id: currentEntry.cardId,
        number: currentEntry.number,
        prompt: currentEntry.prompt,
        section: 'personalizadas',
        sectionLabel: currentEntry.sectionLabel,
        genre: currentEntry.genre,
        side: currentEntry.side,
        isCustom: currentEntry.isCustom,
      };
    }
    return filteredCards[0] ?? fullDeck[0] ?? null;
  }, [currentEntry, fullDeck, filteredCards]);

  const unseenInFilterCount = useMemo(
    () => filteredCards.filter((c) => !playedCardIds.has(c.id)).length,
    [filteredCards, playedCardIds]
  );

  const activeFilterButtonLabel = useMemo(() => {
    if (selectedSections.length === 1) {
      return (
        sections.find((s) => s.id === selectedSections[0])?.label ?? 'Filtros'
      );
    }
    if (selectedSections.length > 1) {
      return `${selectedSections.length} secciones`;
    }
    if (selectedGenres.length === 1) {
      return selectedGenres[0];
    }
    if (selectedGenres.length > 1) {
      return `${selectedGenres.length} géneros`;
    }
    if (selectedSide === 'blue') return 'Azules';
    if (selectedSide === 'red') return 'Rojas';
    return 'Filtros';
  }, [sections, selectedSections, selectedGenres, selectedSide]);

  const hasActiveFilter =
    selectedSections.length > 0 ||
    selectedGenres.length > 0 ||
    selectedSide !== 'all';

  const pushCardToHistory = useCallback(
    (card: BastaCardType, chosenMode: PlayMode, animate: boolean) => {
      const newEntry: HistoryEntry = {
        uid: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        cardId: card.id,
        number: card.number,
        prompt: card.prompt,
        sectionLabel: card.sectionLabel,
        genre: card.genre,
        side: card.side,
        mode: chosenMode,
        timestamp: Date.now(),
        isCustom: card.isCustom,
      };

      setAnimateCard(animate);
      setAnimKey((k) => k + 1);
      const sliced =
        resolvedHistoryIndex >= 0 && resolvedHistoryIndex < history.length - 1
          ? history.slice(0, resolvedHistoryIndex + 1)
          : history;
      const next = [...sliced, newEntry];
      setHistory(next);
      setHistoryIndex(next.length - 1);
    },
    [history, resolvedHistoryIndex]
  );

  const applyFilterAndSyncCard = useCallback(
    (nextSections: string[], nextGenres: string[], nextSide: 'all' | CardSide) => {
      setSelectedSections(nextSections);
      setSelectedGenres(nextGenres);
      setSelectedSide(nextSide);
      setStatusNotice('');
      if (view === 'grid') {
        window.scrollTo(0, 0);
      }

      const nextPool = computeFilteredPool(nextSections, nextGenres, nextSide);
      if (nextPool.length === 0) return;

      const currentStillMatches =
        currentCard != null && nextPool.some((c) => c.id === currentCard.id);
      if (!currentStillMatches) {
        const result = pickRandomCard(nextPool, playedCardIds, currentCard?.id);
        if (result) {
          pushCardToHistory(result.card, mode, true);
        }
      }
    },
    [view, computeFilteredPool, currentCard, playedCardIds, mode, pushCardToHistory]
  );

  const handleToggleGridSection = useCallback(
    (sectionId: string) => {
      if (sectionId === 'all') {
        applyFilterAndSyncCard([], [], selectedSide);
        return;
      }
      const nextSections = selectedSections.includes(sectionId)
        ? selectedSections.filter((s) => s !== sectionId)
        : [...selectedSections, sectionId];

      const validGenres = new Set<string>();
      for (const card of fullDeck) {
        const matches =
          nextSections.length === 0 ||
          nextSections.includes(card.section) ||
          (nextSections.includes('personalizadas') && Boolean(card.isCustom));
        if (matches) validGenres.add(card.genre);
      }
      const nextGenres = selectedGenres.filter((g) => validGenres.has(g));
      applyFilterAndSyncCard(nextSections, nextGenres, selectedSide);
    },
    [fullDeck, selectedSections, selectedGenres, selectedSide, applyFilterAndSyncCard]
  );

  const handleToggleGridGenre = useCallback(
    (genre: string) => {
      if (genre === 'all') {
        applyFilterAndSyncCard(selectedSections, [], selectedSide);
        return;
      }
      const nextGenres = selectedGenres.includes(genre)
        ? selectedGenres.filter((g) => g !== genre)
        : [...selectedGenres, genre];
      applyFilterAndSyncCard(selectedSections, nextGenres, selectedSide);
    },
    [selectedSections, selectedGenres, selectedSide, applyFilterAndSyncCard]
  );

  const handleSelectSideFilter = useCallback(
    (side: 'all' | CardSide) => {
      applyFilterAndSyncCard(selectedSections, selectedGenres, side);
    },
    [selectedSections, selectedGenres, applyFilterAndSyncCard]
  );

  const handleResetAllFilters = useCallback(() => {
    applyFilterAndSyncCard([], [], 'all');
  }, [applyFilterAndSyncCard]);

  const handlePrevious = useCallback(
    (animate = true) => {
      if (resolvedHistoryIndex <= 0) return;
      setAnimateCard(animate);
      setAnimKey((k) => k + 1);
      setHistoryIndex(resolvedHistoryIndex - 1);
      setView('stage');
    },
    [resolvedHistoryIndex]
  );

  const handleNext = useCallback(
    (animate = true) => {
      const filteredIdSet = new Set(filteredCards.map((c) => c.id));
      if (
        resolvedHistoryIndex >= 0 &&
        resolvedHistoryIndex < history.length - 1
      ) {
        const nextHist = history[resolvedHistoryIndex + 1];
        if (nextHist && filteredIdSet.has(nextHist.cardId)) {
          setAnimateCard(animate);
          setAnimKey((k) => k + 1);
          setHistoryIndex(resolvedHistoryIndex + 1);
          setView('stage');
          return;
        }
      }

      if (mode === 'winner') {
        setView('grid');
        return;
      }

      if (filteredCards.length === 0) return;
      const result = pickRandomCard(filteredCards, playedCardIds, currentCard?.id);
      if (!result) return;

      if (result.resetPool) {
        setStatusNotice('Mazo completado en este filtro, ¡mezclado de nuevo!');
      } else {
        setStatusNotice('');
      }
      pushCardToHistory(result.card, 'random', animate);
      setView('stage');
    },
    [
      resolvedHistoryIndex,
      history,
      mode,
      filteredCards,
      playedCardIds,
      currentCard?.id,
      pushCardToHistory,
    ]
  );

  const handleSelectFromGrid = useCallback(
    (card: BastaCardType) => {
      setStatusNotice('');
      setSearchQuery('');
      pushCardToHistory(card, mode, true);
      setView('stage');
    },
    [mode, pushCardToHistory]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (historyOpen || customModalOpen || filterModalOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevious(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyOpen, customModalOpen, filterModalOpen, handlePrevious, handleNext]);

  const nextCustomNumber = useMemo(() => {
    const maxNum = fullDeck.reduce((max, c) => Math.max(max, c.number), 500);
    return maxNum + 1;
  }, [fullDeck]);

  const relaxFiltersToInclude = (card: BastaCardType) => {
    if (
      selectedSections.length > 0 &&
      !selectedSections.includes(card.section) &&
      !(selectedSections.includes('personalizadas') && Boolean(card.isCustom))
    ) {
      setSelectedSections((prev) => [...prev, card.section]);
    }
    if (selectedGenres.length > 0 && !selectedGenres.includes(card.genre)) {
      setSelectedGenres((prev) => [...prev, card.genre]);
    }
    if (selectedSide !== 'all' && selectedSide !== card.side) {
      setSelectedSide('all');
    }
    if (searchQuery.trim()) {
      setSearchQuery('');
    }
  };

  const handleSaveSingleCustom = ({
    id,
    prompt,
    section,
    sectionLabel,
    genre,
    side,
  }: {
    id?: string;
    prompt: string;
    section: string;
    sectionLabel: string;
    genre: string;
    side: CardSide;
  }) => {
    if (id) {
      const existing = customCards.find((c) => c.id === id);
      const updatedCard: BastaCardType | null = existing
        ? { ...existing, prompt, section, sectionLabel, genre, side }
        : null;
      setCustomCards((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, prompt, section, sectionLabel, genre, side } : c
        )
      );
      setHistory((prev) =>
        prev.map((h) =>
          h.cardId === id
            ? { ...h, prompt, sectionLabel, genre, side }
            : h
        )
      );
      if (updatedCard && currentEntry?.cardId === id) {
        relaxFiltersToInclude(updatedCard);
      }
      setStatusNotice('Carta personalizada actualizada.');
      return;
    }

    const newCard: BastaCardType = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      number: nextCustomNumber,
      prompt,
      section,
      sectionLabel,
      genre,
      side,
      source: 'Personalizada',
      isCustom: true,
      createdAt: Date.now(),
    };
    setCustomCards((prev) => [...prev, newCard]);
    relaxFiltersToInclude(newCard);
    pushCardToHistory(newCard, mode, true);
    setView('stage');
    setStatusNotice(`Carta #${newCard.number} añadida.`);
  };

  const handleSaveBulkCustom = ({
    prompts,
    section,
    sectionLabel,
    genre,
    side,
  }: {
    prompts: string[];
    section: string;
    sectionLabel: string;
    genre: string;
    side: CardSide;
  }) => {
    const baseNum = nextCustomNumber;
    const now = Date.now();
    const created: BastaCardType[] = prompts.map((p, idx) => ({
      id: `custom-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      number: baseNum + idx,
      prompt: p,
      section,
      sectionLabel,
      genre,
      side,
      source: 'Personalizada',
      isCustom: true,
      createdAt: now + idx,
    }));

    setCustomCards((prev) => [...prev, ...created]);
    if (created[0]) {
      relaxFiltersToInclude(created[0]);
      pushCardToHistory(created[0], mode, true);
      setView('stage');
    }
    setStatusNotice(`Se añadieron ${created.length} cartas.`);
  };

  const handleDeleteCustom = (cardId: string) => {
    const remainingCustom = customCards.filter((c) => c.id !== cardId);
    const deletedWasCurrent = currentEntry?.cardId === cardId;
    const nextHistory = history.filter((h) => h.cardId !== cardId);
    const remainingDeck = [...BASE_DECK, ...remainingCustom];

    const remainingSectionIds = new Set(remainingDeck.map((c) => c.section));
    const nextSections = selectedSections.filter(
      (sec) => sec === 'personalizadas' || remainingSectionIds.has(sec)
    );
    const nextGenresSet = new Set<string>();
    for (const card of remainingDeck) {
      const matchesSec =
        nextSections.length === 0 ||
        nextSections.includes(card.section) ||
        (nextSections.includes('personalizadas') && Boolean(card.isCustom));
      if (matchesSec) nextGenresSet.add(card.genre);
    }
    const nextGenres = selectedGenres.filter((g) => nextGenresSet.has(g));

    setCustomCards(remainingCustom);
    if (nextSections.length !== selectedSections.length) {
      setSelectedSections(nextSections);
    }
    if (nextGenres.length !== selectedGenres.length) {
      setSelectedGenres(nextGenres);
    }

    if (nextHistory.length === 0) {
      const pool = remainingDeck.filter((c) => {
        const matchesSec =
          nextSections.length === 0 ||
          nextSections.includes(c.section) ||
          (nextSections.includes('personalizadas') && Boolean(c.isCustom));
        if (!matchesSec) return false;
        if (nextGenres.length > 0 && !nextGenres.includes(c.genre)) return false;
        if (selectedSide !== 'all' && c.side !== selectedSide) return false;
        return true;
      });
      const fallbackPool = pool.length > 0 ? pool : remainingDeck;
      const picked = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      if (picked) {
        setAnimateCard(true);
        setAnimKey((k) => k + 1);
        setHistory([
          {
            uid: `entry-${Date.now()}`,
            cardId: picked.id,
            number: picked.number,
            prompt: picked.prompt,
            sectionLabel: picked.sectionLabel,
            genre: picked.genre,
            side: picked.side,
            mode: 'random',
            timestamp: Date.now(),
            isCustom: picked.isCustom,
          },
        ]);
        setHistoryIndex(0);
      } else {
        setHistory([]);
        setHistoryIndex(-1);
      }
    } else if (nextHistory.length !== history.length) {
      const removedBeforeOrAt = history
        .slice(0, resolvedHistoryIndex + 1)
        .filter((h) => h.cardId === cardId).length;
      const nextIdx = Math.max(
        0,
        Math.min(nextHistory.length - 1, resolvedHistoryIndex - removedBeforeOrAt)
      );
      if (deletedWasCurrent) {
        setAnimateCard(true);
        setAnimKey((k) => k + 1);
      }
      setHistory(nextHistory);
      setHistoryIndex(nextIdx);
    }

    setStatusNotice('Carta personalizada eliminada.');
  };

  const handleResetSessionRound = () => {
    const pool = filteredCards.length > 0 ? filteredCards : fullDeck;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return;
    const entry: HistoryEntry = {
      uid: `entry-${Date.now()}`,
      cardId: picked.id,
      number: picked.number,
      prompt: picked.prompt,
      sectionLabel: picked.sectionLabel,
      genre: picked.genre,
      side: picked.side,
      mode: 'random',
      timestamp: Date.now(),
      isCustom: picked.isCustom,
    };
    setAnimateCard(true);
    setAnimKey((k) => k + 1);
    setHistory([entry]);
    setHistoryIndex(0);
    setStatusNotice('Mazo reiniciado.');
  };

  const canGoBack = resolvedHistoryIndex > 0;
  const canStepForwardInHistory = useMemo(() => {
    if (resolvedHistoryIndex < 0 || resolvedHistoryIndex >= history.length - 1) {
      return false;
    }
    const nextHist = history[resolvedHistoryIndex + 1];
    return Boolean(nextHist && filteredCards.some((c) => c.id === nextHist.cardId));
  }, [resolvedHistoryIndex, history, filteredCards]);

  return (
    <div className={`app-shell ${view === 'stage' ? 'is-stage' : 'is-grid'}`}>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-mark">
              <h1 className="brand-title">BASTA!</h1>
              <span className="brand-version">2.0</span>
            </div>

            <span className="deck-badge tabular-nums">
              <Layers size={13} aria-hidden="true" />
              <strong>{fullDeck.length}</strong>
              <span className="deck-word">cartas</span>
            </span>
          </div>

          <div className="topbar-modes">
            <div className="segmented" role="group" aria-label="Modo de juego">
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={mode === 'random'}
                onClick={() => setMode('random')}
              >
                <Shuffle size={13} aria-hidden="true" />
                <span>Aleatorio</span>
              </button>
              <button
                type="button"
                className="segmented-btn"
                data-tone="winner"
                aria-pressed={mode === 'winner'}
                onClick={() => {
                  setMode('winner');
                  setView('grid');
                }}
              >
                <Crown size={13} aria-hidden="true" />
                <span>Ganador</span>
              </button>
            </div>

            <div className="segmented" role="group" aria-label="Vista">
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={view === 'stage'}
                onClick={() => {
                  setSearchQuery('');
                  setView('stage');
                }}
              >
                <span>Carta</span>
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={view === 'grid'}
                onClick={() => setView('grid')}
              >
                <Grid3X3 size={13} aria-hidden="true" />
                <span>5×N</span>
              </button>
            </div>
          </div>

          <div className="topbar-utility">
            {view === 'stage' && (
              <button
                type="button"
                className={`glass-btn filter-trigger-btn ${hasActiveFilter ? 'is-filtered' : ''}`}
                onClick={() => setFilterModalOpen(true)}
                aria-label={`Filtros (${activeFilterButtonLabel})`}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span className="btn-label-full">{activeFilterButtonLabel}</span>
                <span className="btn-label-short">Filtros</span>
                {hasActiveFilter && <span className="active-filter-dot" aria-hidden="true" />}
              </button>
            )}

            <button
              type="button"
              className="glass-btn"
              onClick={() => {
                setEditingCustomCard(null);
                setCustomModalOpen(true);
              }}
            >
              <Plus size={14} aria-hidden="true" />
              <span className="btn-label-full">Personalizada</span>
              <span className="btn-label-short">Carta</span>
            </button>

            <button
              type="button"
              className="glass-btn"
              onClick={() => setHistoryOpen(true)}
            >
              <History size={14} aria-hidden="true" />
              <span className="btn-label-full">Historial</span>
              <span className="count-pill tabular-nums">{history.length}</span>
            </button>
          </div>
        </div>
      </header>

      {view === 'grid' && (
        <section className="filter-bar" aria-label="Filtros por sección y género">
          <HorizontalDragStrip ariaLabel="Secciones (multiselección)">
            {sections.map((sec) => {
              const count = sectionCounts.get(sec.id) ?? 0;
              const isSelected =
                sec.id === 'all'
                  ? selectedSections.length === 0
                  : selectedSections.includes(sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  className="filter-chip"
                  aria-pressed={isSelected}
                  onClick={() => handleToggleGridSection(sec.id)}
                >
                  <span>{sec.label}</span>
                  <span className="filter-chip-count tabular-nums">{count}</span>
                </button>
              );
            })}
          </HorizontalDragStrip>

          <HorizontalDragStrip ariaLabel="Géneros (multiselección)">
            <button
              type="button"
              className="filter-chip compact"
              aria-pressed={selectedGenres.length === 0}
              onClick={() => handleToggleGridGenre('all')}
            >
              <span>Todos los géneros</span>
            </button>
            {availableGenres.map((g) => (
              <button
                key={g}
                type="button"
                className="filter-chip compact"
                aria-pressed={selectedGenres.includes(g)}
                onClick={() => handleToggleGridGenre(g)}
              >
                <span>{g}</span>
              </button>
            ))}
          </HorizontalDragStrip>

          <div className="subfilter-row">
            <div className="segmented side-segmented" role="group" aria-label="Color de carta">
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={selectedSide === 'all'}
                onClick={() => handleSelectSideFilter('all')}
              >
                <span>Todas</span>
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={selectedSide === 'blue'}
                onClick={() => handleSelectSideFilter('blue')}
              >
                <span className="side-dot blue" aria-hidden="true" />
                <span>Azul</span>
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={selectedSide === 'red'}
                onClick={() => handleSelectSideFilter('red')}
              >
                <span className="side-dot red" aria-hidden="true" />
                <span>Roja</span>
              </button>
            </div>

            <label className="visually-hidden" htmlFor="search-cards-input">
              Buscar pregunta o número
            </label>
            <input
              id="search-cards-input"
              type="search"
              className="dark-input"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                window.scrollTo(0, 0);
              }}
              placeholder="Buscar por tema, género o #número..."
            />
          </div>
        </section>
      )}

      <main className="main-content">
        {view === 'stage' ? (
          <div className="stage-shell">
            <div className="stage-topleft-stats tabular-nums">
              <span>
                Ronda {Math.max(1, resolvedHistoryIndex + 1)}/{Math.max(1, history.length)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Quedan {unseenInFilterCount}/{filteredCards.length}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="quiet-reset-btn"
                onClick={handleResetSessionRound}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>Mezclar</span>
              </button>
            </div>

            {statusNotice && (
              <div className="stage-notice-bar">
                <span role="status" aria-live="polite" className="status-notice">
                  {statusNotice}
                </span>
              </div>
            )}

            <div className="stage-arena">
              {/* Only Retroceder on the left */}
              <div className="stage-flank stage-flank-left">
                <button
                  type="button"
                  className="glass-btn side-control-btn side-control-back"
                  disabled={!canGoBack}
                  aria-label="Retroceder carta"
                  onClick={() => handlePrevious(true)}
                >
                  <ArrowLeft size={19} aria-hidden="true" />
                  <span>Retroceder</span>
                </button>
              </div>

              {/* Giant Centerpiece Card */}
              <div className="stage-card-slot">
                {currentCard ? (
                  <SwipeableStageCard
                    key={animateCard ? `anim-${animKey}` : 'instant'}
                    card={currentCard}
                    animateCard={animateCard}
                    canGoBack={canGoBack}
                    isWinnerMode={mode === 'winner'}
                    canStepForwardInHistory={canStepForwardInHistory}
                    onPrevious={handlePrevious}
                    onNext={handleNext}
                  />
                ) : (
                  <div className="empty-state">
                    <p>No hay cartas disponibles en este filtro.</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                      {selectedSections.includes('personalizadas') && (
                        <button
                          type="button"
                          className="glass-btn primary"
                          onClick={() => {
                            setEditingCustomCard(null);
                            setCustomModalOpen(true);
                          }}
                        >
                          <Plus size={15} aria-hidden="true" />
                          <span>Crear personalizada</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="glass-btn"
                        onClick={handleResetAllFilters}
                      >
                        Mostrar todas ({fullDeck.length})
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Only Siguiente / Ganador elige on the right */}
              <div className="stage-flank stage-flank-right">
                <button
                  type="button"
                  className={`glass-btn side-control-btn side-control-primary ${
                    mode === 'winner' && !canStepForwardInHistory
                      ? 'winner-cta'
                      : 'primary'
                  }`}
                  aria-label={
                    canStepForwardInHistory
                      ? 'Siguiente carta'
                      : mode === 'winner'
                        ? 'El ganador elige carta'
                        : 'Siguiente carta aleatoria'
                  }
                  onClick={() => handleNext(true)}
                >
                  {canStepForwardInHistory ? (
                    <>
                      <span>Siguiente</span>
                      <ArrowRight size={19} aria-hidden="true" />
                    </>
                  ) : mode === 'winner' ? (
                    <>
                      <Crown size={19} aria-hidden="true" />
                      <span>Ganador elige</span>
                    </>
                  ) : (
                    <>
                      <Shuffle size={19} aria-hidden="true" />
                      <span>Siguiente</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <CardGridSelector
            cards={filteredCards}
            currentCardId={currentCard?.id ?? null}
            playedCardIds={playedCardIds}
            mode={mode}
            onSelectCard={handleSelectFromGrid}
            onEditCustomCard={(card) => {
              setEditingCustomCard(card);
              setCustomModalOpen(true);
            }}
            onDeleteCustomCard={handleDeleteCustom}
            onOpenCreateCustom={() => {
              setEditingCustomCard(null);
              setCustomModalOpen(true);
            }}
          />
        )}
      </main>

      <FilterModal
        open={filterModalOpen}
        fullDeck={fullDeck}
        sections={sections}
        sectionCounts={sectionCounts}
        selectedSections={selectedSections}
        selectedGenres={selectedGenres}
        selectedSide={selectedSide}
        onApplyFilters={applyFilterAndSyncCard}
        onClose={() => setFilterModalOpen(false)}
      />

      <HistoryDrawer
        open={historyOpen}
        entries={history}
        activeIndex={resolvedHistoryIndex}
        onClose={() => setHistoryOpen(false)}
        onSelectEntry={(index) => {
          setAnimateCard(true);
          setAnimKey((k) => k + 1);
          setHistoryIndex(index);
          setView('stage');
        }}
        onClearHistory={() => {
          const fallback = currentCard ?? fullDeck[0];
          if (!fallback) {
            setHistory([]);
            setHistoryIndex(-1);
            return;
          }
          setHistory([
            {
              uid: `entry-${Date.now()}`,
              cardId: fallback.id,
              number: fallback.number,
              prompt: fallback.prompt,
              sectionLabel: fallback.sectionLabel,
              genre: fallback.genre,
              side: fallback.side,
              mode,
              timestamp: Date.now(),
              isCustom: fallback.isCustom,
            },
          ]);
          setHistoryIndex(0);
        }}
      />

      <CustomCardModal
        open={customModalOpen}
        editingCard={editingCustomCard}
        sections={sections}
        nextNumber={nextCustomNumber}
        customCards={customCards}
        onClose={() => {
          setCustomModalOpen(false);
          setEditingCustomCard(null);
        }}
        onSaveSingle={handleSaveSingleCustom}
        onSaveBulk={handleSaveBulkCustom}
        onEditExisting={(card) => setEditingCustomCard(card)}
        onDeleteExisting={handleDeleteCustom}
      />
    </div>
  );
}

export default App;
