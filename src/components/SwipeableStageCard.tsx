import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowLeft, ArrowRight, Crown } from 'lucide-react';
import type { BastaCard as BastaCardType } from '../types';
import { BastaCard } from './BastaCard';

interface SwipeableStageCardProps {
  card: BastaCardType;
  animateCard: boolean;
  canGoBack: boolean;
  isWinnerMode: boolean;
  canStepForwardInHistory: boolean;
  onPrevious: (animate?: boolean) => void;
  onNext: (animate?: boolean) => void;
}

type DragHintState = 'none' | 'next' | 'prev' | 'blocked';

interface PointerSample {
  x: number;
  t: number;
}

function getCurrentTranslate(el: HTMLElement): { x: number; y: number } {
  const transform = window.getComputedStyle(el).transform;
  if (!transform || transform === 'none') return { x: 0, y: 0 };
  try {
    const matrix = new DOMMatrixReadOnly(transform);
    return { x: matrix.m41, y: matrix.m42 };
  } catch {
    return { x: 0, y: 0 };
  }
}

export function SwipeableStageCard({
  card,
  animateCard,
  canGoBack,
  isWinnerMode,
  canStepForwardInHistory,
  onPrevious,
  onNext,
}: SwipeableStageCardProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const activeAnimRef = useRef<Animation | null>(null);
  const isExitingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const [dragHint, setDragHint] = useState<DragHintState>('none');

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
    lastDx: number;
    lastDy: number;
    activated: boolean;
    samples: PointerSample[];
  } | null>(null);

  useEffect(() => {
    isExitingRef.current = false;
    setDragHint('none');
    if (wrapperRef.current) {
      wrapperRef.current.style.transform = '';
    }
  }, [card.id]);

  useEffect(() => {
    return () => {
      activeAnimRef.current?.cancel();
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const updateHint = useCallback((next: DragHintState) => {
    setDragHint((prev) => (prev === next ? prev : next));
  }, []);

  const computeEffectiveTransform = useCallback(
    (rawDx: number, rawDy: number) => {
      let dx = rawDx;
      if (!canGoBack && dx > 0) {
        // Rubber-band resistance at the first card boundary
        dx = Math.min(68, dx * 0.24);
      }
      const dy = Math.max(-22, Math.min(22, rawDy * 0.14));
      const rotate = Math.max(-11, Math.min(11, dx * 0.032));
      return { dx, dy, rotate };
    },
    [canGoBack]
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isExitingRef.current) return;

    const isTouchOrPen = e.pointerType === 'touch' || e.pointerType === 'pen';
    const isMobileViewport = window.matchMedia('(max-width: 900px)').matches;
    if (!isTouchOrPen && !isMobileViewport) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const el = wrapperRef.current;
    if (!el) return;

    let baseOffsetX = 0;
    let baseOffsetY = 0;
    if (activeAnimRef.current) {
      const live = getCurrentTranslate(el);
      baseOffsetX = live.x;
      baseOffsetY = live.y;
      activeAnimRef.current.cancel();
      activeAnimRef.current = null;
      const { rotate } = computeEffectiveTransform(baseOffsetX, baseOffsetY);
      el.style.transform = `translate3d(${baseOffsetX.toFixed(1)}px, ${baseOffsetY.toFixed(1)}px, 0) rotate(${rotate.toFixed(2)}deg)`;
    }

    el.setPointerCapture(e.pointerId);
    const now = performance.now();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffsetX,
      baseOffsetY,
      lastDx: baseOffsetX,
      lastDy: baseOffsetY,
      activated: false,
      samples: [{ x: e.clientX, t: now }],
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const el = wrapperRef.current;
    if (!drag || !el || drag.pointerId !== e.pointerId || isExitingRef.current) return;

    const deltaX = e.clientX - drag.startX;
    const deltaY = e.clientY - drag.startY;
    if (!drag.activated && Math.abs(deltaX) < 5 && Math.abs(deltaY) < 5) {
      return;
    }
    drag.activated = true;

    const rawDx = drag.baseOffsetX + deltaX;
    const rawDy = drag.baseOffsetY + deltaY;
    drag.lastDx = rawDx;
    drag.lastDy = rawDy;

    const now = performance.now();
    drag.samples.push({ x: e.clientX, t: now });
    const cutoff = now - 90;
    while (drag.samples.length > 2 && drag.samples[0].t < cutoff) {
      drag.samples.shift();
    }

    const { dx, dy, rotate } = computeEffectiveTransform(rawDx, rawDy);
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${rotate.toFixed(2)}deg)`;

    if (rawDx <= -24) {
      updateHint('next');
    } else if (rawDx >= 24) {
      updateHint(canGoBack ? 'prev' : 'blocked');
    } else {
      updateHint('none');
    }
  };

  const snapBack = (el: HTMLElement, fromTransform: string, reducedMotion: boolean) => {
    updateHint('none');
    if (reducedMotion || !el.animate) {
      el.style.transform = '';
      return;
    }
    const anim = el.animate(
      [
        { transform: fromTransform },
        { transform: 'translate3d(0px, 0px, 0) rotate(0deg)' },
      ],
      {
        duration: 220,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      }
    );
    activeAnimRef.current = anim;
    anim.onfinish = () => {
      if (activeAnimRef.current === anim) {
        activeAnimRef.current = null;
        el.style.transform = '';
      }
    };
    anim.oncancel = () => {
      if (activeAnimRef.current === anim) {
        activeAnimRef.current = null;
      }
    };
  };

  const handlePointerRelease = (e: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    const el = wrapperRef.current;
    if (!drag || !el || drag.pointerId !== e.pointerId) return;

    dragRef.current = null;
    if (el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }

    if (!drag.activated) {
      updateHint('none');
      return;
    }

    const rawDx = drag.lastDx;
    const rawDy = drag.lastDy;
    const { dx, dy, rotate } = computeEffectiveTransform(rawDx, rawDy);
    const currentTransform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${rotate.toFixed(2)}deg)`;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (cancelled) {
      snapBack(el, currentTransform, reducedMotion);
      return;
    }

    let vx = 0;
    if (drag.samples.length >= 2) {
      const first = drag.samples[0];
      const last = drag.samples[drag.samples.length - 1];
      const dt = last.t - first.t;
      if (dt >= 8) {
        vx = ((last.x - first.x) / dt) * 1000;
      }
    }

    const distThreshold = Math.min(96, Math.max(64, el.clientWidth * 0.24));
    const commitNext = rawDx <= -distThreshold || (vx <= -420 && rawDx <= -24);
    const commitPrev =
      canGoBack && (rawDx >= distThreshold || (vx >= 420 && rawDx >= 24));

    if (!commitNext && !commitPrev) {
      snapBack(el, currentTransform, reducedMotion);
      return;
    }

    const triggerNext = commitNext;
    updateHint('none');

    if (reducedMotion || !el.animate) {
      el.style.transform = '';
      if (triggerNext) {
        onNext(false);
      } else {
        onPrevious(false);
      }
      return;
    }

    isExitingRef.current = true;
    const dir = triggerNext ? -1 : 1;
    const exitX = dir * Math.max(el.clientWidth * 1.15, 290);
    const anim = el.animate(
      [
        { transform: currentTransform, opacity: 1 },
        {
          transform: `translate3d(${exitX.toFixed(1)}px, ${(dy + 12).toFixed(1)}px, 0) rotate(${dir * 12}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 150,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        fill: 'forwards',
      }
    );
    activeAnimRef.current = anim;

    let completed = false;
    const finishAction = () => {
      if (completed) return;
      completed = true;
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      if (triggerNext) {
        onNext(true);
      } else {
        onPrevious(true);
      }
    };

    anim.onfinish = finishAction;
    exitTimerRef.current = window.setTimeout(finishAction, 175);
  };

  const nextSwipeText =
    isWinnerMode && !canStepForwardInHistory ? 'Ganador elige' : 'Siguiente';

  return (
    <div
      ref={wrapperRef}
      className="stage-card-wrapper stage-card-swipeable"
      data-side={card.side}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => handlePointerRelease(e, false)}
      onPointerCancel={(e) => handlePointerRelease(e, true)}
    >
      <div className={animateCard ? 'stage-card-animate' : ''}>
        <BastaCard card={card} variant="stage" />
      </div>

      {dragHint !== 'none' && (
        <div
          className={`stage-swipe-pill ${
            dragHint === 'next'
              ? isWinnerMode && !canStepForwardInHistory
                ? 'winner'
                : 'next'
              : dragHint === 'prev'
                ? 'prev'
                : 'blocked'
          }`}
          aria-hidden="true"
        >
          {dragHint === 'next' && (
            <>
              {isWinnerMode && !canStepForwardInHistory ? (
                <Crown size={14} />
              ) : (
                <ArrowRight size={14} />
              )}
              <span>{nextSwipeText}</span>
            </>
          )}
          {dragHint === 'prev' && (
            <>
              <ArrowLeft size={14} />
              <span>Anterior</span>
            </>
          )}
          {dragHint === 'blocked' && <span>Primera carta</span>}
        </div>
      )}
    </div>
  );
}
