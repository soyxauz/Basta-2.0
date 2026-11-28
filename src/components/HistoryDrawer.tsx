import { useEffect, useRef, useState } from 'react';
import { History, Trash2, X } from 'lucide-react';
import type { HistoryEntry } from '../types';

interface HistoryDrawerProps {
  open: boolean;
  entries: HistoryEntry[];
  activeIndex: number;
  onClose: () => void;
  onSelectEntry: (index: number) => void;
  onClearHistory: () => void;
}

function formatTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('es', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function HistoryDrawer({
  open,
  entries,
  activeIndex,
  onClose,
  onSelectEntry,
  onClearHistory,
}: HistoryDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setConfirmClear(false);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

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
    const handleClose = () => {
      onClose();
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose]);

  const reversedEntries = [...entries]
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .reverse();

  return (
    <dialog
      ref={dialogRef}
      className="drawer-dialog"
      aria-labelledby="history-dialog-title"
    >
      <div ref={surfaceRef} className="drawer-surface">
        <div className="dialog-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={18} aria-hidden="true" />
            <h1 id="history-dialog-title" className="dialog-title">
              Historial de partidas
            </h1>
            <span className="count-pill tabular-nums">{entries.length}</span>
          </div>

          <button
            type="button"
            className="close-icon-btn"
            aria-label="Cerrar historial"
            autoFocus
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="history-scroll">
          {reversedEntries.length === 0 ? (
            <div className="empty-state">
              <p>
                Aún no se han jugado cartas en esta sesión. Toca «Siguiente» o elige una
                carta de la cuadrícula para empezar.
              </p>
            </div>
          ) : (
            <ol className="history-list" reversed>
              {reversedEntries.map(({ entry, originalIndex }) => {
                const isActive = originalIndex === activeIndex;
                return (
                  <li key={entry.uid}>
                    <button
                      type="button"
                      className={`history-item-btn ${isActive ? 'is-active' : ''}`}
                      onClick={() => {
                        onSelectEntry(originalIndex);
                        onClose();
                      }}
                    >
                      <span
                        className={`history-color-bar ${entry.side}`}
                        aria-hidden="true"
                      />
                      <div className="history-item-body">
                        <div className="history-item-top">
                          <span className="tabular-nums">
                            Ronda {originalIndex + 1} · #{String(entry.number).padStart(3, '0')} ·{' '}
                            {entry.sectionLabel}
                          </span>
                          <span className={`history-mode-badge ${entry.mode}`}>
                            {entry.mode === 'winner' ? 'Ganador' : 'Aleatorio'}
                          </span>
                        </div>
                        <p className="history-prompt">{entry.prompt}</p>
                        <div
                          className="tabular-nums"
                          style={{
                            marginTop: '4px',
                            fontSize: '0.73rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {entry.genre} · {formatTime(entry.timestamp)}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="drawer-foot">
          <span
            className="tabular-nums"
            style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}
          >
            {entries.length}{' '}
            {entries.length === 1 ? 'carta registrada' : 'cartas registradas'}
          </span>

          {entries.length > 0 &&
            (!confirmClear ? (
              <button
                type="button"
                className="glass-btn"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>Limpiar</span>
              </button>
            ) : (
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  className="glass-btn"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="glass-btn"
                  style={{
                    background: 'rgba(225, 29, 72, 0.25)',
                    borderColor: 'rgba(225, 29, 72, 0.55)',
                    color: '#fecdd3',
                  }}
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                >
                  Confirmar
                </button>
              </div>
            ))}
        </div>
      </div>
    </dialog>
  );
}
