import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Plus, Search, Trash2 } from 'lucide-react';
import type { DayEntry, Tag } from '../types';
import { getTagKind } from '../types';
import { getPaletteById } from '../lib/colors';
import {
  formatDurationCompact,
  formatMonthPen,
  getDaysInMonth,
  getSessionDurationMs,
  getTodayDateKey,
  shiftMonthKey,
} from '../lib/date';
import { TagPicker } from './TagPicker';

interface NotebookSheetProps {
  monthKey: string;
  entries: Record<string, DayEntry>;
  tags: Record<string, Tag>;
  nowMs: number;
  pageTurnDir: 'next' | 'prev' | null;
  pulsedDateKey: string | null;
  activeFilterTagId: string | null;
  onChangeLineText: (dateKey: string, text: string) => void;
  onAssignTag: (dateKey: string, tagId: string) => void;
  onCreateAndAssignTag: (
    dateKey: string,
    name: string,
    colorId: string,
    clientId?: string,
    newClientName?: string
  ) => void;
  onOpenTag: (tagId: string, dateKey: string) => void;
  onOpenNoteModal: (dateKey: string) => void;
  onClearLine: (dateKey: string) => void;
  onTurnPage: (dir: 'next' | 'prev') => void;
}

/** Deterministic subtle per-line variation so blue Bic text feels organically handwritten */
function getLineJitter(day: number): { rotate: number; shiftY: number } {
  const seed = Math.sin(day * 12.9898) * 43758.5453;
  const frac = seed - Math.floor(seed);
  const rotate = (frac - 0.5) * 0.36;
  const shiftY = ((Math.sin(day * 7.31) + 1) / 2 - 0.5) * 0.9;
  return { rotate, shiftY };
}

function getTagTilt(tagId: string): number {
  let hash = 0;
  for (let i = 0; i < tagId.length; i++) {
    hash = (hash * 31 + tagId.charCodeAt(i)) | 0;
  }
  return ((Math.abs(hash) % 100) / 100 - 0.5) * 1.4;
}

export const NotebookSheet: React.FC<NotebookSheetProps> = ({
  monthKey,
  entries,
  tags,
  nowMs,
  pageTurnDir,
  pulsedDateKey,
  activeFilterTagId,
  onChangeLineText,
  onAssignTag,
  onCreateAndAssignTag,
  onOpenTag,
  onOpenNoteModal,
  onClearLine,
  onTurnPage,
}) => {
  const lineRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [focusedDateKey, setFocusedDateKey] = useState<string | null>(null);
  const [pickerDateKey, setPickerDateKey] = useState<string | null>(null);
  const [hoveredTagId, setHoveredTagId] = useState<string | null>(null);
  const [confirmClearKey, setConfirmClearKey] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
    };
  }, []);

  const handleTrashClick = (dateKey: string) => {
    if (confirmClearKey === dateKey) {
      if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
      setConfirmClearKey(null);
      onClearLine(dateKey);
      return;
    }
    setConfirmClearKey(dateKey);
    if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = window.setTimeout(() => setConfirmClearKey(null), 2600);
  };

  const todayKey = getTodayDateKey();
  const days = useMemo(() => getDaysInMonth(monthKey), [monthKey]);
  const prevMonthLabel = formatMonthPen(shiftMonthKey(monthKey, -1));
  const nextMonthLabel = formatMonthPen(shiftMonthKey(monthKey, 1));
  const allTagsList = useMemo(() => Object.values(tags), [tags]);

  const highlightTagId = hoveredTagId ?? activeFilterTagId;

  // Scroll helper when jumping to a specific date
  useEffect(() => {
    if (!pulsedDateKey) return;
    const el = lineRefs.current[pulsedDateKey];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [pulsedDateKey, monthKey]);

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    idx: number,
    dateKey: string
  ) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = days[idx + 1];
      if (next) lineRefs.current[next.dateKey]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = days[idx - 1];
      if (prev) lineRefs.current[prev.dateKey]?.focus();
    } else if (e.key === 'Escape') {
      e.currentTarget.blur();
    } else if (
      e.key === '#' &&
      (e.currentTarget.selectionStart ?? 0) === e.currentTarget.value.length
    ) {
      e.preventDefault();
      setPickerDateKey(dateKey);
    }
  };

  const turnClass =
    pageTurnDir === 'next'
      ? 'sheet--slide-next'
      : pageTurnDir === 'prev'
        ? 'sheet--slide-prev'
        : '';

  return (
    <article className={`sheet ${turnClass}`} aria-label="Folha do caderno MARAFON">
      {/* Subtle cotton paper fiber texture */}
      <div className="paper-grain" aria-hidden="true" />

      {/* Double pink/crimson vertical margin line */}
      <div className="sheet__margin-line" aria-hidden="true" />

      {/* Top margin band: bold uppercase Tilibra-style MARAFON mark on the right,
          handwritten prev/next month links right above the first rule */}
      <div className="sheet__top">
        <div className="sheet__brand-row">
          <div className="brand-mark" aria-label="MARAFON">
            <span className="brand-mark__text">MARAFON</span>
            <span className="brand-mark__bar" aria-hidden="true" />
          </div>
        </div>

        <nav className="sheet__month-nav" aria-label="Navegar entre meses">
          <button
            type="button"
            className="month-pen-link month-pen-link--left"
            onClick={() => onTurnPage('prev')}
            title={`Ir para ${prevMonthLabel}`}
          >
            {prevMonthLabel}
          </button>

          <button
            type="button"
            className="month-pen-link month-pen-link--right"
            onClick={() => onTurnPage('next')}
            title={`Ir para ${nextMonthLabel}`}
          >
            {nextMonthLabel}
          </button>
        </nav>
      </div>

      {/* Ruled lines: strictly 1 line per calendar day */}
      <div className="ruled-lines">
        {days.map((dayInfo, idx) => {
          const entry = entries[dayInfo.dateKey];
          const text = entry?.text ?? '';
          const isMultiline = text.includes('\n');
          const isLong = text.length > 52 || isMultiline;
          const tagIds = (entry?.tagIds ?? []).filter((id) => Boolean(tags[id]));
          const isWritten = text.trim().length > 0 || tagIds.length > 0;
          const isToday = dayInfo.dateKey === todayKey;
          const isPulsed = dayInfo.dateKey === pulsedDateKey;
          const isPickerOpen = pickerDateKey === dayInfo.dateKey;
          const jitter = getLineJitter(dayInfo.day);

          const matchesHighlightTag =
            highlightTagId !== null &&
            tagIds.some((tid) => tid === highlightTagId || tags[tid]?.clientId === highlightTagId);
          const dimmedByHighlight = highlightTagId !== null && !matchesHighlightTag;

          return (
            <div
              key={dayInfo.dateKey}
              className={[
                'note-line',
                dayInfo.isWeekend ? 'note-line--weekend' : '',
                isToday ? 'note-line--today' : '',
                isPulsed ? 'note-line--pulsed' : '',
                focusedDateKey === dayInfo.dateKey ? 'note-line--focused' : '',
                matchesHighlightTag ? 'note-line--tag-match' : '',
                dimmedByHighlight ? 'note-line--dimmed' : '',
                isPickerOpen ? 'note-line--picker-open' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {/* Tiny pencil dot in left gutter indicating today */}
              {isToday && <span className="today-dot" aria-hidden="true" title="Hoje" />}

              {/* Date column: blank until written or tagged! Ghost preview on hover */}
              <div className={`note-line__date ${isWritten ? 'note-line__date--visible' : ''}`}>
                <span
                  className="note-line__date-ink"
                  style={{ transform: `rotate(${(jitter.rotate * 0.8).toFixed(2)}deg)` }}
                >
                  {dayInfo.shortDate}
                </span>
                <span className="note-line__weekday">{dayInfo.weekdayLabel}</span>
              </div>

              {/* Single-line writing zone in Blue Bic ballpoint pen */}
              <div className="note-line__body">
                {isMultiline ? (
                  <button
                    type="button"
                    className="note-line__multiline-preview"
                    onClick={() => onOpenNoteModal(dayInfo.dateKey)}
                    title="Clique para abrir e editar o texto completo desta linha"
                    style={{
                      transform: `translateY(${jitter.shiftY.toFixed(2)}px) rotate(${jitter.rotate.toFixed(2)}deg)`,
                    }}
                  >
                    {text.replace(/\s*\n+\s*/g, '  ·  ')}
                  </button>
                ) : (
                  <input
                    ref={(el) => {
                      lineRefs.current[dayInfo.dateKey] = el;
                    }}
                    type="text"
                    className="note-line__input"
                    value={text}
                    spellCheck={false}
                    autoComplete="off"
                    aria-label={`Anotação do dia ${dayInfo.shortDate}`}
                    onFocus={() => setFocusedDateKey(dayInfo.dateKey)}
                    onBlur={() =>
                      setFocusedDateKey((cur) => (cur === dayInfo.dateKey ? null : cur))
                    }
                    onChange={(e) => onChangeLineText(dayInfo.dateKey, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, idx, dayInfo.dateKey)}
                    style={{
                      transform: `translateY(${jitter.shiftY.toFixed(2)}px) rotate(${jitter.rotate.toFixed(2)}deg)`,
                    }}
                  />
                )}

                {/* Right-side line controls: stacked tag deck + pinned actions (never pushed off) */}
                <div className="note-line__right">
                  {tagIds.length > 0 && (
                    <div
                      className={[
                        'tags-deck',
                        tagIds.length >= 2 ? 'tags-deck--stack' : '',
                        tagIds.length >= 4 ? 'tags-deck--dense' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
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
                        const runningSession = isClient
                          ? undefined
                          : tag.sessions.find((s) => s.endedAt === null);
                        const totalMs = isClient
                          ? 0
                          : tag.sessions.reduce(
                              (acc, s) => acc + getSessionDurationMs(s, nowMs),
                              0
                            );
                        const tilt = getTagTilt(tag.id);

                        return (
                          <div
                            key={tag.id}
                            role="button"
                            tabIndex={0}
                            className={[
                              'hand-tag',
                              'hand-tag--deck-item',
                              isClient ? 'hand-tag--client' : '',
                              nestedClient ? 'hand-tag--has-client' : '',
                              !isClient && tag.status === 'completed' ? 'hand-tag--done' : '',
                              runningSession ? 'hand-tag--live' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            style={{
                              color: palette.ink,
                              borderColor: `${palette.ink}${isClient ? '88' : '70'}`,
                              backgroundColor: palette.pastel,
                              transform: `rotate(${tilt.toFixed(2)}deg)`,
                            }}
                            onMouseEnter={() => setHoveredTagId(tag.id)}
                            onMouseLeave={() => setHoveredTagId(null)}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTag(tag.id, dayInfo.dateKey);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onOpenTag(tag.id, dayInfo.dateKey);
                              }
                            }}
                            title={
                              isClient
                                ? `Cliente: ${tag.name} (sem contador)`
                                : `${nestedClient ? `[${nestedClient.name}] ` : ''}${tag.name} (${formatDurationCompact(totalMs)})`
                            }
                          >
                            {isClient && <Building2 size={10} strokeWidth={2.2} />}
                            {!isClient && runningSession && (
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
                                  backgroundColor: 'rgba(255, 255, 255, 0.72)',
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenTag(nestedClient.id, dayInfo.dateKey);
                                }}
                                title={`Cliente: ${nestedClient.name} (sem contador)`}
                              >
                                <Building2 size={8.5} strokeWidth={2.4} />
                                <span className="hand-tag__nested-label">
                                  {nestedClient.name}
                                </span>
                              </span>
                            )}
                            <span className="hand-tag__label">{tag.name}</span>
                            {!isClient && runningSession && (
                              <span className="hand-tag__elapsed">
                                {formatDurationCompact(totalMs)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Pinned row actions: always visible on hover/focus, never pushed away */}
                  <div className="note-line__actions">
                    <button
                      type="button"
                      className={`line-zoom-btn ${isLong ? 'line-zoom-btn--hint' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenNoteModal(dayInfo.dateKey);
                      }}
                      aria-label={`Abrir folha completa de ${dayInfo.shortDate}`}
                      title="Abrir esta linha em folha ampliada"
                    >
                      <Search size={12} strokeWidth={2.2} />
                    </button>

                    <div className="tag-trigger-wrap">
                      <button
                        type="button"
                        className="tag-add-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPickerDateKey((cur) =>
                            cur === dayInfo.dateKey ? null : dayInfo.dateKey
                          );
                        }}
                        aria-label={`Adicionar tag em ${dayInfo.shortDate}`}
                        title="Adicionar tag (ou digite # no final da linha)"
                      >
                        <Plus size={12} strokeWidth={2.2} />
                      </button>

                      {isPickerOpen && (
                        <TagPicker
                          existingTags={allTagsList}
                          assignedTagIds={tagIds}
                          onSelectExisting={(tagId) => onAssignTag(dayInfo.dateKey, tagId)}
                          onCreateNew={(name, colorId, clientId, newClientName) =>
                            onCreateAndAssignTag(
                              dayInfo.dateKey,
                              name,
                              colorId,
                              clientId,
                              newClientName
                            )
                          }
                          onClose={() => setPickerDateKey(null)}
                        />
                      )}
                    </div>

                    {isWritten && (
                      <button
                        type="button"
                        className={`line-clear-btn ${confirmClearKey === dayInfo.dateKey ? 'line-clear-btn--confirm' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTrashClick(dayInfo.dateKey);
                        }}
                        aria-label={`Excluir conteúdo de ${dayInfo.shortDate}`}
                        title={
                          confirmClearKey === dayInfo.dateKey
                            ? 'Clique novamente para confirmar'
                            : 'Limpar linha (remove texto e tags deste dia)'
                        }
                      >
                        <Trash2 size={11.5} strokeWidth={2.1} />
                        {confirmClearKey === dayInfo.dateKey && <span>apagar?</span>}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
};
