import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import type { BastaCard as BastaCardType, CardSide, SectionOption } from '../types';
import { BastaCard } from './BastaCard';

interface CustomCardModalProps {
  open: boolean;
  editingCard: BastaCardType | null;
  sections: SectionOption[];
  nextNumber: number;
  customCards: BastaCardType[];
  onClose: () => void;
  onSaveSingle: (payload: {
    id?: string;
    prompt: string;
    section: string;
    sectionLabel: string;
    genre: string;
    side: CardSide;
  }) => void;
  onSaveBulk: (payload: {
    prompts: string[];
    section: string;
    sectionLabel: string;
    genre: string;
    side: CardSide;
  }) => void;
  onEditExisting: (card: BastaCardType) => void;
  onDeleteExisting: (cardId: string) => void;
}

const PRESET_GENRES = [
  'Personalizada',
  'Anatomía',
  'Histología y Embriología',
  'Fisiología y Bioquímica',
  'Semiología y Clínica',
  'Patología',
  'Farmacología',
  'Microbiología e Inmunología',
  'Cirugía y Urgencias',
  'Humor y Caos',
  'TikTok y Vida Real',
  'Cine y Series',
  'Música',
  'Gaming y Anime',
  'Comida y Bebida',
  'Relaciones y Citas',
  'Retos y Gramática',
  'Esenciales',
];

function slugifySection(label: string): string {
  const slug = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return slug ? `custom-${slug}` : `custom-${Date.now()}`;
}

export function CustomCardModal({
  open,
  editingCard,
  sections,
  nextNumber,
  customCards,
  onClose,
  onSaveSingle,
  onSaveBulk,
  onEditExisting,
  onDeleteExisting,
}: CustomCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useState<'single' | 'bulk' | 'manage'>('single');
  const [prompt, setPrompt] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [sectionId, setSectionId] = useState('personalizadas');
  const [newSectionName, setNewSectionName] = useState('');
  const [genre, setGenre] = useState('Personalizada');
  const [customGenre, setCustomGenre] = useState('');
  const [side, setSide] = useState<CardSide>('red');
  const [error, setError] = useState('');

  const selectableSections = useMemo(
    () => sections.filter((s) => s.id !== 'all'),
    [sections]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    setError('');
    if (editingCard) {
      setTab('single');
      setPrompt(editingCard.prompt);
      setSectionId(editingCard.section);
      setNewSectionName('');
      if (PRESET_GENRES.includes(editingCard.genre)) {
        setGenre(editingCard.genre);
        setCustomGenre('');
      } else {
        setGenre('__custom__');
        setCustomGenre(editingCard.genre);
      }
      setSide(editingCard.side);
    } else {
      setTab('single');
      setPrompt('');
      setBulkText('');
      setSectionId('personalizadas');
      setNewSectionName('');
      setGenre('Personalizada');
      setCustomGenre('');
      setSide('red');
    }
  }, [open, editingCard]);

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

  const resolvedSection = useMemo(() => {
    if (sectionId === '__new__') {
      const cleanLabel = newSectionName.trim() || 'Mi Sección';
      return { id: slugifySection(cleanLabel), label: cleanLabel };
    }
    const found = selectableSections.find((s) => s.id === sectionId);
    return found ?? { id: 'personalizadas', label: 'Personalizadas' };
  }, [sectionId, newSectionName, selectableSections]);

  const resolvedGenre =
    genre === '__custom__' ? customGenre.trim() || 'Personalizada' : genre;

  const previewCard: BastaCardType = {
    id: editingCard?.id ?? 'preview',
    number: editingCard?.number ?? nextNumber,
    prompt: prompt.trim() || 'Escribe aquí tu pregunta o categoría...',
    section: resolvedSection.id,
    sectionLabel: resolvedSection.label,
    genre: resolvedGenre,
    side,
    isCustom: true,
  };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (sectionId === '__new__' && !newSectionName.trim()) {
      setError('Escribe el nombre de la nueva sección.');
      return;
    }

    if (tab === 'single') {
      const clean = prompt.trim();
      if (clean.length < 2) {
        setError('Escribe una pregunta o categoría válida.');
        return;
      }
      onSaveSingle({
        id: editingCard?.id,
        prompt: clean,
        section: resolvedSection.id,
        sectionLabel: resolvedSection.label,
        genre: resolvedGenre,
        side,
      });
      onClose();
      return;
    }

    if (tab === 'bulk') {
      const lines = bulkText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length >= 2);
      if (lines.length === 0) {
        setError('Escribe al menos una línea válida para añadir cartas.');
        return;
      }
      onSaveBulk({
        prompts: lines,
        section: resolvedSection.id,
        sectionLabel: resolvedSection.label,
        genre: resolvedGenre,
        side,
      });
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby="custom-modal-title"
    >
      <div ref={surfaceRef} className="modal-surface">
        <div className="dialog-head">
          <h1 id="custom-modal-title" className="dialog-title">
            {editingCard
              ? `Editar carta #${String(editingCard.number).padStart(3, '0')}`
              : 'Añadir cartas personalizadas'}
          </h1>
          <button
            type="button"
            className="close-icon-btn"
            aria-label="Cerrar ventana"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {!editingCard && (
          <div className="segmented" role="group" aria-label="Modo de creación">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={tab === 'single'}
              onClick={() => setTab('single')}
              style={{ flex: 1 }}
            >
              Una carta
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={tab === 'bulk'}
              onClick={() => setTab('bulk')}
              style={{ flex: 1 }}
            >
              Varias a la vez
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={tab === 'manage'}
              onClick={() => setTab('manage')}
              style={{ flex: 1 }}
            >
              Mis cartas ({customCards.length})
            </button>
          </div>
        )}

        {tab === 'manage' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {customCards.length === 0 ? (
              <div className="empty-state">
                <p>
                  Todavía no has creado cartas personalizadas. Puedes añadir tantas
                  cartas propias como quieras al mazo.
                </p>
              </div>
            ) : (
              <ul className="history-list" style={{ maxHeight: '360px', overflowY: 'auto' }}>
                {customCards.map((c) => (
                  <li
                    key={c.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        className="tabular-nums"
                        style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}
                      >
                        #{String(c.number).padStart(3, '0')} · {c.sectionLabel} · {c.genre}
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                        {c.prompt}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="close-icon-btn"
                        aria-label={`Editar ${c.prompt}`}
                        onClick={() => onEditExisting(c)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="close-icon-btn"
                        aria-label={`Eliminar ${c.prompt}`}
                        onClick={() => onDeleteExisting(c.id)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <div className={tab === 'single' ? 'custom-form-layout' : ''}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {tab === 'single' ? (
                  <div className="field-group">
                    <label htmlFor="custom-prompt-input" className="field-label">
                      Pregunta o categoría de la carta
                    </label>
                    <input
                      id="custom-prompt-input"
                      type="text"
                      className="dark-input"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="Ej. Excusas para no ir al gimnasio"
                      maxLength={110}
                      autoFocus
                      required
                    />
                  </div>
                ) : (
                  <div className="field-group">
                    <label htmlFor="custom-bulk-input" className="field-label">
                      Lista de preguntas (una por línea)
                    </label>
                    <textarea
                      id="custom-bulk-input"
                      className="dark-textarea"
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={
                        'Lugares para esconder un regalo\nApodos de tus amigos\nCanciones para cantar en el carro'
                      }
                      autoFocus
                      required
                    />
                    <p className="field-hint">
                      Puedes pegar tantas preguntas como quieras; se sumarán al mazo
                      automáticamente con numeración continua.
                    </p>
                  </div>
                )}

                <div className="form-grid-2">
                  <div className="field-group">
                    <label htmlFor="custom-section-select" className="field-label">
                      Sección
                    </label>
                    <select
                      id="custom-section-select"
                      className="dark-select"
                      value={sectionId}
                      onChange={(e) => setSectionId(e.target.value)}
                    >
                      {selectableSections.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.label}
                        </option>
                      ))}
                      <option value="__new__">+ Crear nueva sección...</option>
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="custom-genre-select" className="field-label">
                      Género o etiqueta
                    </label>
                    <select
                      id="custom-genre-select"
                      className="dark-select"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                    >
                      {PRESET_GENRES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                      <option value="__custom__">+ Escribir género...</option>
                    </select>
                  </div>
                </div>

                {sectionId === '__new__' && (
                  <div className="field-group">
                    <label htmlFor="new-section-name" className="field-label">
                      Nombre de la nueva sección
                    </label>
                    <input
                      id="new-section-name"
                      type="text"
                      className="dark-input"
                      value={newSectionName}
                      onChange={(e) => setNewSectionName(e.target.value)}
                      placeholder="Ej. Fiesta con primos"
                      maxLength={32}
                    />
                  </div>
                )}

                {genre === '__custom__' && (
                  <div className="field-group">
                    <label htmlFor="custom-genre-input" className="field-label">
                      Nombre del género personalizado
                    </label>
                    <input
                      id="custom-genre-input"
                      type="text"
                      className="dark-input"
                      value={customGenre}
                      onChange={(e) => setCustomGenre(e.target.value)}
                      placeholder="Ej. Medicina / Viajes"
                      maxLength={28}
                    />
                  </div>
                )}

                <div className="field-group">
                  <span className="field-label">Diseño bicolor original</span>
                  <div className="side-picker">
                    <button
                      type="button"
                      className="side-option"
                      data-side="blue"
                      aria-pressed={side === 'blue'}
                      onClick={() => setSide('blue')}
                    >
                      <span className="side-dot blue" aria-hidden="true" />
                      <span>Azul / Blanco</span>
                    </button>
                    <button
                      type="button"
                      className="side-option"
                      data-side="red"
                      aria-pressed={side === 'red'}
                      onClick={() => setSide('red')}
                    >
                      <span className="side-dot red" aria-hidden="true" />
                      <span>Rojo / Amarillo</span>
                    </button>
                  </div>
                </div>
              </div>

              {tab === 'single' && (
                <div className="custom-preview-pane">
                  <div style={{ width: '215px', maxWidth: '100%' }}>
                    <BastaCard card={previewCard} variant="stage" />
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                style={{ margin: 0, color: '#fda4af', fontSize: '0.85rem', fontWeight: 600 }}
              >
                {error}
              </p>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                marginTop: '4px',
              }}
            >
              <button type="button" className="glass-btn" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="glass-btn primary">
                <Plus size={16} aria-hidden="true" />
                <span>
                  {editingCard
                    ? 'Guardar cambios'
                    : tab === 'single'
                      ? `Añadir carta #${nextNumber}`
                      : 'Añadir todas al mazo'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
