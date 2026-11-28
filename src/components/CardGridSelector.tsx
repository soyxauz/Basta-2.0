import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import type { BastaCard as BastaCardType, PlayMode } from '../types';
import { BastaCard } from './BastaCard';

interface CardGridSelectorProps {
  cards: BastaCardType[];
  currentCardId: string | null;
  playedCardIds: Set<string>;
  mode: PlayMode;
  onSelectCard: (card: BastaCardType) => void;
  onEditCustomCard: (card: BastaCardType) => void;
  onDeleteCustomCard: (cardId: string) => void;
  onOpenCreateCustom: () => void;
}

const COLUMNS = 5;
const OVERSCAN_ROWS = 4;

export function CardGridSelector({
  cards,
  currentCardId,
  playedCardIds,
  mode,
  onSelectCard,
  onEditCustomCard,
  onDeleteCustomCard,
  onOpenCreateCustom,
}: CardGridSelectorProps) {
  const gridContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [containerWidth, setContainerWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return 1000;
    return Math.min(window.innerWidth - 20, 1248);
  });

  const [scrollState, setScrollState] = useState<{
    gridTopOffset: number;
    viewportHeight: number;
  }>(() => ({
    gridTopOffset: 0,
    viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = el.clientWidth;
      if (nextWidth > 0) {
        setContainerWidth(nextWidth);
      }
    };

    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cards.length]);

  useEffect(() => {
    let rafId = 0;

    const measureScroll = () => {
      rafId = 0;
      const el = gridContainerRef.current;
      const y = window.scrollY;
      setShowScrollTop(y > 420);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setScrollState({
        gridTopOffset: -rect.top,
        viewportHeight: window.innerHeight,
      });
    };

    const onScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(measureScroll);
      }
    };

    measureScroll();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [cards.length]);

  const gap = containerWidth <= 665 ? 5 : containerWidth <= 900 ? 10 : 14;
  const cardWidth = Math.max(40, (containerWidth - gap * (COLUMNS - 1)) / COLUMNS);
  const cardHeight = cardWidth * 1.4;
  const rowStep = cardHeight + gap;
  const totalRows = Math.ceil(cards.length / COLUMNS);
  const totalHeight = Math.max(0, totalRows * rowStep - gap);

  const { startRow, endRow } = useMemo(() => {
    if (totalRows === 0) return { startRow: 0, endRow: -1 };
    const visibleStart = Math.floor(scrollState.gridTopOffset / rowStep);
    const visibleEnd = Math.ceil(
      (scrollState.gridTopOffset + scrollState.viewportHeight) / rowStep
    );
    return {
      startRow: Math.max(0, visibleStart - OVERSCAN_ROWS),
      endRow: Math.min(totalRows - 1, visibleEnd + OVERSCAN_ROWS),
    };
  }, [totalRows, scrollState.gridTopOffset, scrollState.viewportHeight, rowStep]);

  const visibleCards = useMemo(() => {
    if (endRow < startRow) return [];
    const startIndex = startRow * COLUMNS;
    const endIndex = Math.min(cards.length, (endRow + 1) * COLUMNS);
    return cards.slice(startIndex, endIndex);
  }, [cards, startRow, endRow]);

  const offsetY = startRow * rowStep;

  if (cards.length === 0) {
    return (
      <section aria-label="Seleccionador de cartas" className="empty-state">
        <p>
          No hay cartas que coincidan con la sección, género o búsqueda seleccionada.
        </p>
        <button
          type="button"
          className="glass-btn primary"
          onClick={onOpenCreateCustom}
        >
          <Plus size={16} aria-hidden="true" />
          <span>Crear carta personalizada</span>
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="selector-heading">
      <div className="selector-header">
        <div>
          <h2 id="selector-heading" className="selector-title">
            {mode === 'winner'
              ? 'El ganador de la ronda toca una carta'
              : 'Seleccionador de todas las cartas'}
          </h2>
          <p className="selector-subtitle tabular-nums">
            Mostrando {cards.length} {cards.length === 1 ? 'carta' : 'cartas'} en{' '}
            {totalRows} {totalRows === 1 ? 'fila' : 'filas'} de 5 — desliza hacia abajo
            y toca cualquiera para elegir
          </p>
        </div>

        <button
          type="button"
          className="glass-btn"
          onClick={onOpenCreateCustom}
        >
          <Plus size={16} aria-hidden="true" />
          <span>Añadir carta personalizada</span>
        </button>
      </div>

      <div
        ref={gridContainerRef}
        className="virtual-grid-viewport"
        style={{ height: `${totalHeight}px` }}
      >
        <div
          className="cards-grid-5"
          style={{
            gap: `${gap}px`,
            transform: `translate3d(0, ${offsetY}px, 0)`,
          }}
        >
          {visibleCards.map((card) => {
            const isCurrent = card.id === currentCardId;
            const isPlayed = playedCardIds.has(card.id);

            return (
              <div key={card.id} className="grid-card-cell">
                {isPlayed && (
                  <span
                    className="grid-card-played-mark"
                    title="Carta ya jugada en esta sesión"
                    aria-hidden="true"
                  >
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}

                <button
                  type="button"
                  className="grid-card-btn"
                  aria-current={isCurrent ? 'true' : undefined}
                  aria-label={`Seleccionar carta ${card.number}: ${card.prompt}${
                    isPlayed ? ' (ya jugada)' : ''
                  }`}
                  onClick={() => onSelectCard(card)}
                >
                  <BastaCard card={card} variant="mini" />
                </button>

                {card.isCustom && (
                  <div className="grid-card-custom-actions">
                    <button
                      type="button"
                      className="mini-icon-action"
                      aria-label={`Editar carta personalizada ${card.number}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditCustomCard(card);
                      }}
                    >
                      <Pencil size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="mini-icon-action danger"
                      aria-label={`Eliminar carta personalizada ${card.number}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomCard(card.id);
                      }}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {showScrollTop && (
        <button
          type="button"
          className="back-to-top"
          aria-label="Volver al principio de la cuadrícula"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp size={16} aria-hidden="true" />
          <span>Arriba</span>
        </button>
      )}
    </section>
  );
}
