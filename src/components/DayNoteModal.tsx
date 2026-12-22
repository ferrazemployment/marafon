import React, { useEffect, useRef, useState } from 'react';
import { Building2, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import type { DayEntry, Tag } from '../types';
import { getTagKind } from '../types';
import { getPaletteById } from '../lib/colors';
import {
  formatDateFull,
  formatDurationCompact,
  getSessionDurationMs,
} from '../lib/date';
import { TagPicker } from './TagPicker';

interface DayNoteModalProps {
  dateKey: string;
  entry: DayEntry | undefined;
  tags: Record<string, Tag>;
  nowMs: number;
  onClose: () => void;
  onChangeText: (dateKey: string, text: string) => void;
  onAssignTag: (dateKey: string, tagId: string) => void;
  onCreateAndAssignTag: (
    dateKey: string,
    name: string,
    colorId: string,
    clientId?: string,
    newClientName?: string
  ) => void;
  onOpenTag: (tagId: string, dateKey: string) => void;
  onClearLine: (dateKey: string) => void;
  onNavigateDay: (deltaDays: number) => void;
}

export const DayNoteModal: React.FC<DayNoteModalProps> = ({
  dateKey,
  entry,
  tags,
  nowMs,
  onClose,
  onChangeText,
  onAssignTag,
  onCreateAndAssignTag,
  onOpenTag,
  onClearLine,
  onNavigateDay,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const text = entry?.text ?? '';
  const tagIds = (entry?.tagIds ?? []).filter((id) => Boolean(tags[id]));
  const hasContent = text.trim().length > 0 || tagIds.length > 0;
  const allTagsList = Object.values(tags);

  useEffect(() => {
    setPickerOpen(false);
    setConfirmClear(false);
    const el = textareaRef.current;
    if (el) {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
  }, [dateKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pickerOpen) return;
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, pickerOpen]);

  return (
    <div
      className="sheet-modal-backdrop"
      onMouseDown={onClose}
      role="presentation"
    >
      <article
        className="sheet-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Anotação completa de ${formatDateFull(dateKey)}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="paper-grain" aria-hidden="true" />
        <div className="sheet-modal__margin" aria-hidden="true" />

        {/* Modal top bar: date + brand stamp + close */}
        <header className="sheet-modal__head">
          <div className="sheet-modal__date-nav">
            <button
              type="button"
              className="sheet-modal__nav-btn"
              onClick={() => onNavigateDay(-1)}
              aria-label="Dia anterior"
              title="Dia anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <h2 className="sheet-modal__date">{formatDateFull(dateKey)}</h2>
            <button
              type="button"
              className="sheet-modal__nav-btn"
              onClick={() => onNavigateDay(1)}
              aria-label="Próximo dia"
              title="Próximo dia"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="sheet-modal__head-right">
            <span className="sheet-modal__brand" aria-hidden="true">
              MARAFON
            </span>
            <button
              type="button"
              className="sheet-modal__close"
              onClick={onClose}
              aria-label="Fechar folha"
              title="Fechar (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Roomy lined writing sheet */}
        <div className="sheet-modal__body">
          <textarea
            ref={textareaRef}
            className="sheet-modal__textarea"
            value={text}
            spellCheck={false}
            placeholder="Escreva todos os detalhes deste dia aqui…"
            onChange={(e) => onChangeText(dateKey, e.target.value)}
          />
        </div>

        {/* Tags linked to this line */}
        <footer className="sheet-modal__footer">
          <div className="sheet-modal__tags">
            {tagIds.map((tagId) => {
              const tag = tags[tagId];
              if (!tag) return null;
              const palette = getPaletteById(tag.colorId);
              const isClient = getTagKind(tag) === 'client';
              const nestedClient =
                !isClient && tag.clientId ? tags[tag.clientId] : undefined;
              const nestedClientPalette = nestedClient
                ? getPaletteById(nestedClient.colorId)
                : null;
              const isLive = !isClient && tag.sessions.some((s) => s.endedAt === null);
              const totalMs = isClient
                ? 0
                : tag.sessions.reduce(
                    (acc, s) => acc + getSessionDurationMs(s, nowMs),
                    0
                  );
              return (
                <div
                  key={tag.id}
                  role="button"
                  tabIndex={0}
                  className={[
                    'hand-tag',
                    isClient ? 'hand-tag--client' : '',
                    nestedClient ? 'hand-tag--has-client' : '',
                    !isClient && tag.status === 'completed' ? 'hand-tag--done' : '',
                    isLive ? 'hand-tag--live' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    color: palette.ink,
                    borderColor: `${palette.ink}${isClient ? '88' : '70'}`,
                    backgroundColor: palette.inkSoft,
                  }}
                  onClick={() => onOpenTag(tag.id, dateKey)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenTag(tag.id, dateKey);
                    }
                  }}
                  title={
                    isClient
                      ? `Cliente: ${tag.name}`
                      : `Abrir post-it (${formatDurationCompact(totalMs)})`
                  }
                >
                  {isClient && <Building2 size={10} strokeWidth={2.2} />}
                  {isLive && (
                    <span
                      className="hand-tag__live-dot"
                      style={{ backgroundColor: palette.ink }}
                    />
                  )}
                  {nestedClient && nestedClientPalette && (
                    <span
                      className="hand-tag__nested-client"
                      style={{
                        color: nestedClientPalette.ink,
                        borderColor: `${nestedClientPalette.ink}66`,
                        backgroundColor: nestedClientPalette.pastel,
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTag(nestedClient.id, dateKey);
                      }}
                      title={`Cliente: ${nestedClient.name}`}
                    >
                      <Building2 size={8.5} strokeWidth={2.4} />
                      {nestedClient.name}
                    </span>
                  )}
                  <span className="hand-tag__label">{tag.name}</span>
                  {!isClient && (
                    <span className="hand-tag__elapsed">{formatDurationCompact(totalMs)}</span>
                  )}
                </div>
              );
            })}

            <div className="tag-trigger-wrap">
              <button
                type="button"
                className="sheet-modal__add-tag"
                onClick={() => setPickerOpen((v) => !v)}
              >
                <Plus size={12} strokeWidth={2.4} /> tag
              </button>

              {pickerOpen && (
                <div className="sheet-modal__picker-anchor">
                  <TagPicker
                    existingTags={allTagsList}
                    assignedTagIds={tagIds}
                    onSelectExisting={(tagId) => onAssignTag(dateKey, tagId)}
                    onCreateNew={(name, colorId, clientId, newClientName) =>
                      onCreateAndAssignTag(dateKey, name, colorId, clientId, newClientName)
                    }
                    onClose={() => setPickerOpen(false)}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="sheet-modal__footer-right">
            <span className="sheet-modal__hint">
              {text.length} {text.length === 1 ? 'caractere' : 'caracteres'} · salvo automaticamente
            </span>
            {hasContent && (
              confirmClear ? (
                <button
                  type="button"
                  className="sheet-modal__clear sheet-modal__clear--confirm"
                  onClick={() => onClearLine(dateKey)}
                >
                  <Trash2 size={12} /> Confirmar
                </button>
              ) : (
                <button
                  type="button"
                  className="sheet-modal__clear"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 size={12} /> Limpar linha
                </button>
              )
            )}
          </div>
        </footer>
      </article>
    </div>
  );
};
