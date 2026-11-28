import { Star } from 'lucide-react';
import type { BastaCard as BastaCardType } from '../types';

interface BastaCardProps {
  card: BastaCardType;
  variant?: 'stage' | 'mini';
}

function getPromptSizeClass(prompt: string): string {
  const len = prompt.length;
  if (len <= 20) return 'size-xl';
  if (len <= 34) return 'size-lg';
  if (len <= 50) return 'size-md';
  return 'size-sm';
}

export function BastaCard({ card, variant = 'stage' }: BastaCardProps) {
  const isMini = variant === 'mini';
  const promptSizeClass = isMini ? '' : getPromptSizeClass(card.prompt);

  return (
    <article
      className={`basta-card ${isMini ? 'mini' : ''}`}
      data-side={card.side}
      aria-label={isMini ? undefined : `Carta ${card.number}: ${card.prompt}`}
    >
      <div className="basta-card-shell">
        <div className="card-crest">
          <div className="card-logo-lockup" aria-hidden="true">
            <span className="logo-letters">
              <span className="logo-b">B</span>
              <span className="logo-a1">A</span>
              <span className="logo-s">S</span>
              <span className="logo-t">T</span>
              <span className="logo-a2">A</span>
              <span className="logo-bang">!</span>
            </span>
            <span className="logo-short">B!</span>
            <span className="logo-v2">2.0</span>
          </div>

          <span className="card-number-pill tabular-nums">
            #{String(card.number).padStart(3, '0')}
          </span>
        </div>

        <div className="card-face">
          {isMini ? (
            <span className="card-prompt">{card.prompt}</span>
          ) : (
            <h2 className={`card-prompt ${promptSizeClass}`}>{card.prompt}</h2>
          )}
          {!isMini && (
            <span className="card-genre-stamp">
              {card.isCustom && <Star size={11} aria-hidden="true" />}
              <span>{card.genre}</span>
            </span>
          )}
        </div>

        <div className="card-footer">
          <span className="card-section-badge">{card.sectionLabel}</span>
          <span className="card-footer-num tabular-nums">
            #{String(card.number).padStart(3, '0')}
          </span>
          <span className="card-tier-pill">
            {card.side === 'blue' ? 'Clásica' : 'Reto'}
          </span>
        </div>
      </div>
    </article>
  );
}
