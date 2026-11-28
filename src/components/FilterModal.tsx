import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { BastaCard, CardSide, SectionOption } from '../types';

interface FilterModalProps {
  open: boolean;
  fullDeck: BastaCard[];
  sections: SectionOption[];
  sectionCounts: Map<string, number>;
  selectedSections: string[];
  selectedGenres: string[];
  selectedSide: 'all' | CardSide;
  onApplyFilters: (
    nextSections: string[],
    nextGenres: string[],
    nextSide: 'all' | CardSide
  ) => void;
  onClose: () => void;
}

export function FilterModal({
  open,
  fullDeck,
  sections,
  sectionCounts,
  selectedSections,
  selectedGenres,
  selectedSide,
  onApplyFilters,
  onClose,
}: FilterModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  const [draftSections, setDraftSections] = useState<string[]>(selectedSections);
  const [draftGenres, setDraftGenres] = useState<string[]>(selectedGenres);
  const [draftSide, setDraftSide] = useState<'all' | CardSide>(selectedSide);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setDraftSections(selectedSections);
      setDraftGenres(selectedGenres);
      setDraftSide(selectedSide);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, selectedSections, selectedGenres, selectedSide]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let pressedOutside = false;
    const isOutsideSurface = (e: PointerEvent) => {
      const surface = surfaceRef.current;
      if (!surface) return false;
      const r = surface.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutsideSurface(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutsideSurface(e)) {
        onClose();
      }
      pressedOutside = false;
    };
    const handleClose = () => onClose();

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose]);

  const cardMatchesDraftSections = (card: BastaCard, secList: string[]) => {
    if (secList.length === 0) return true;
    return (
      secList.includes(card.section) ||
      (secList.includes('personalizadas') && Boolean(card.isCustom))
    );
  };

  const draftAvailableGenres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of fullDeck) {
      if (cardMatchesDraftSections(card, draftSections)) {
        counts.set(card.genre, (counts.get(card.genre) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'es'))
      .map(([genre, count]) => ({ genre, count }));
  }, [fullDeck, draftSections]);

  const draftMatchingCount = useMemo(() => {
    let count = 0;
    for (const card of fullDeck) {
      if (!cardMatchesDraftSections(card, draftSections)) continue;
      if (draftGenres.length > 0 && !draftGenres.includes(card.genre)) continue;
      if (draftSide !== 'all' && card.side !== draftSide) continue;
      count += 1;
    }
    return count;
  }, [fullDeck, draftSections, draftGenres, draftSide]);

  const toggleDraftSection = (sectionId: string) => {
    if (sectionId === 'all') {
      setDraftSections([]);
      return;
    }

    const nextSections = draftSections.includes(sectionId)
      ? draftSections.filter((s) => s !== sectionId)
      : [...draftSections, sectionId];

    setDraftSections(nextSections);

    // Prune draft genres that no longer exist in the updated sections
    if (draftGenres.length > 0) {
      const validGenres = new Set<string>();
      for (const card of fullDeck) {
        if (cardMatchesDraftSections(card, nextSections)) {
          validGenres.add(card.genre);
        }
      }
      setDraftGenres((prev) => prev.filter((g) => validGenres.has(g)));
    }
  };

  const toggleDraftGenre = (genre: string) => {
    if (genre === 'all') {
      setDraftGenres([]);
      return;
    }
    setDraftGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const hasDraftFilter =
    draftSections.length > 0 || draftGenres.length > 0 || draftSide !== 'all';

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog filter-dialog"
      aria-labelledby="filter-modal-title"
    >
      <div ref={surfaceRef} className="modal-surface">
        <div className="dialog-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <SlidersHorizontal size={18} aria-hidden="true" />
            <h1 id="filter-modal-title" className="dialog-title">
              Filtrar cartas
            </h1>
            <span className="count-pill tabular-nums">{draftMatchingCount}</span>
          </div>

          <button
            type="button"
            className="close-icon-btn"
            aria-label="Cerrar sin aplicar"
            autoFocus
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="field-group">
          <div className="field-label-row">
            <span className="field-label">Secciones</span>
            <span className="field-hint">
              {draftSections.length === 0
                ? 'Todas activas (toca varias para combinar)'
                : `${draftSections.length} ${
                    draftSections.length === 1 ? 'seleccionada' : 'seleccionadas'
                  }`}
            </span>
          </div>
          <div className="filter-chips-wrap" role="group" aria-label="Secciones (multiselección)">
            {sections.map((sec) => {
              const count = sectionCounts.get(sec.id) ?? 0;
              const isSelected =
                sec.id === 'all'
                  ? draftSections.length === 0
                  : draftSections.includes(sec.id);

              return (
                <button
                  key={sec.id}
                  type="button"
                  className="filter-chip"
                  aria-pressed={isSelected}
                  onClick={() => toggleDraftSection(sec.id)}
                >
                  {isSelected && sec.id !== 'all' && (
                    <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                  )}
                  <span>{sec.label}</span>
                  <span className="filter-chip-count tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="field-group">
          <div className="field-label-row">
            <span className="field-label">Géneros o temáticas</span>
            <span className="field-hint">
              {draftGenres.length === 0
                ? 'Todos los géneros'
                : `${draftGenres.length} ${
                    draftGenres.length === 1 ? 'género' : 'géneros'
                  }`}
            </span>
          </div>
          <div
            className="filter-chips-wrap genre-chips-scroll"
            role="group"
            aria-label="Géneros (multiselección)"
          >
            <button
              type="button"
              className="filter-chip compact"
              aria-pressed={draftGenres.length === 0}
              onClick={() => toggleDraftGenre('all')}
            >
              <span>Todos</span>
            </button>
            {draftAvailableGenres.map(({ genre, count }) => {
              const isSelected = draftGenres.includes(genre);
              return (
                <button
                  key={genre}
                  type="button"
                  className="filter-chip compact"
                  aria-pressed={isSelected}
                  onClick={() => toggleDraftGenre(genre)}
                >
                  {isSelected && (
                    <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                  )}
                  <span>{genre}</span>
                  <span className="filter-chip-count tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Cara de carta</span>
          <div className="segmented" role="group" aria-label="Color de carta">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={draftSide === 'all'}
              onClick={() => setDraftSide('all')}
              style={{ flex: 1 }}
            >
              Todas
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={draftSide === 'blue'}
              onClick={() => setDraftSide('blue')}
              style={{ flex: 1 }}
            >
              <span className="side-dot blue" aria-hidden="true" />
              <span>Azul</span>
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={draftSide === 'red'}
              onClick={() => setDraftSide('red')}
              style={{ flex: 1 }}
            >
              <span className="side-dot red" aria-hidden="true" />
              <span>Roja</span>
            </button>
          </div>
        </div>

        <div className="modal-actions-foot">
          <button
            type="button"
            className="subtle-link-btn"
            disabled={!hasDraftFilter}
            onClick={() => {
              setDraftSections([]);
              setDraftGenres([]);
              setDraftSide('all');
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Limpiar filtros</span>
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="glass-btn" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="glass-btn primary"
              onClick={() => {
                onApplyFilters(draftSections, draftGenres, draftSide);
                onClose();
              }}
            >
              <span>Aplicar ({draftMatchingCount})</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
