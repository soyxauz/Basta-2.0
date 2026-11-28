import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

interface HorizontalDragStripProps {
  ariaLabel: string;
  children: ReactNode;
}

const DRAG_THRESHOLD_PX = 5;

export function HorizontalDragStrip({
  ariaLabel,
  children,
}: HorizontalDragStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [isScrollable, setIsScrollable] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const activeDragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;

    const updateOverflow = () => {
      setIsScrollable(el.scrollWidth > el.clientWidth + 2);
    };

    updateOverflow();
    const ro = new ResizeObserver(updateOverflow);
    ro.observe(el);

    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.deltaY === 0) return;

      const delta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
      const canScrollRight = delta > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      const canScrollLeft = delta < 0 && el.scrollLeft > 1;
      if (!canScrollRight && !canScrollLeft) return;

      e.preventDefault();
      el.scrollLeft += delta;
    };

    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', onWheel);
    };
  }, [children]);

  useEffect(() => {
    return () => {
      activeDragCleanupRef.current?.();
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    const el = stripRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 2) return;

    activeDragCleanupRef.current?.();

    const startX = e.clientX;
    const startScrollLeft = el.scrollLeft;
    let moved = false;

    const handleWindowMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== e.pointerId) return;
      const dx = moveEvent.clientX - startX;
      if (!moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
        moved = true;
        setIsDragging(true);
      }
      if (moved) {
        el.scrollLeft = startScrollLeft - dx;
      }
    };

    const finishDrag = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== e.pointerId) return;
      cleanup();
      if (moved) {
        suppressClickRef.current = true;
        if (suppressTimerRef.current !== null) {
          window.clearTimeout(suppressTimerRef.current);
        }
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          suppressTimerRef.current = null;
        }, 60);
      }
      setIsDragging(false);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      activeDragCleanupRef.current = null;
    };

    activeDragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  };

  return (
    <div
      ref={stripRef}
      className={`section-strip ${isScrollable ? 'is-scrollable' : ''} ${
        isDragging ? 'is-dragging' : ''
      }`}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onClickCapture={(e) => {
        if (!suppressClickRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        suppressClickRef.current = false;
      }}
    >
      {children}
    </div>
  );
}
