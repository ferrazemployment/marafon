import { Button } from './Button';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2 } from 'lucide-react';
import type { DayEntry, Tag } from '../types';
import { getTagKind } from '../types';
import { getPaletteById } from '../lib/colors';
import { EXCALIDRAW_COLORS } from '../styles/tokens';
import {
  formatDurationCompact,
  formatMonthPen,
  getDaysInMonth,
  getSessionDurationMs,
  getTodayDateKey,
  shiftMonthKey,
} from '../lib/date';
import { TAG_DRAG_TYPE } from '../lib/tagDrag';
import { getTagMinutes } from './HoursStepper';
import { DayOffTag } from './DayOffTag';
import { DayOffScene } from './DayOffScene';
import { useDayOffRace } from '../lib/dayOffRace';
import { TutorialPointer } from './TutorialPointer';

interface NotebookSheetProps {
  monthKey: string;
  entries: Record<string, DayEntry>;
  tags: Record<string, Tag>;
  pageTurnDir: 'next' | 'prev' | null;
  pulsedDateKey: string | null;
  activeFilterTagId: string | null;
  onAssignTag: (dateKey: string, tagId: string) => void;
  onOpenTag: (tagId: string, dateKey: string) => void;
  onOpenNoteModal: (dateKey: string) => void;
  onTurnPage: (dir: 'next' | 'prev') => void;
  tutorialDate?: string | null;
  tutorialDemand?: boolean;
  tutorialDayoff?: boolean;
  tutorialRaceDate?: string | null;
  tutorialRaceWatching?: boolean;
  onTutorialRaceStarted?: () => void;
  onTutorialRaceFinished?: () => void;
  onTutorialSkipRace?: () => void;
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
  pageTurnDir,
  pulsedDateKey,
  activeFilterTagId,
  onAssignTag,
  onOpenTag,
  onOpenNoteModal,
  onTurnPage,
  tutorialDate,
  tutorialDemand,
  tutorialDayoff,
  tutorialRaceDate,
  tutorialRaceWatching,
  onTutorialRaceStarted,
  onTutorialRaceFinished,
  onTutorialSkipRace,
}) => {
  const lineRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [hoveredTagId, setHoveredTagId] = useState<string | null>(null);
  const [dropDateKey, setDropDateKey] = useState<string | null>(null);

  const todayKey = getTodayDateKey();
  const days = useMemo(() => getDaysInMonth(monthKey), [monthKey]);
  const raceDates = days.filter(({ dateKey }) =>
    entries[dateKey]?.tagIds.some(id => tags[id] && getTagKind(tags[id]) === 'dayOff')
  ).map(day => day.dateKey);
  const { race, start } = useDayOffRace(raceDates);
  const tutorialRaceSeen = useRef(false);
  useEffect(() => {
    if (!tutorialRaceWatching) { tutorialRaceSeen.current = false; return; }
    if (race.phase === 'racing' || race.phase === 'podium') tutorialRaceSeen.current = true;
    else if (tutorialRaceSeen.current && (race.phase === 'staging' || race.phase === 'ready')) {
      tutorialRaceSeen.current = false;
      onTutorialRaceFinished?.();
    }
  }, [tutorialRaceWatching, race.phase, onTutorialRaceFinished]);
  const prevMonthLabel = formatMonthPen(shiftMonthKey(monthKey, -1));
  const nextMonthLabel = formatMonthPen(shiftMonthKey(monthKey, 1));

  const highlightTagId = hoveredTagId ?? activeFilterTagId;

  // Scroll helper when jumping to a specific date
  useEffect(() => {
    if (!pulsedDateKey) return;
    const el = lineRefs.current[pulsedDateKey];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [pulsedDateKey, monthKey]);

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
        <nav className="sheet__month-nav" aria-label="Navegar entre meses">
          <Button
            type="button"
            className="month-pen-link month-pen-link--left"
            onClick={() => onTurnPage('prev')}
            title={`Ir para ${prevMonthLabel}`}
          >
            {prevMonthLabel}
          </Button>

          <Button
            type="button"
            className="month-pen-link month-pen-link--right"
            onClick={() => onTurnPage('next')}
            title={`Ir para ${nextMonthLabel}`}
          >
            {nextMonthLabel}
          </Button>
        </nav>
      </div>

      {/* Ruled lines: strictly 1 line per calendar day */}
      {tutorialDayoff && !tutorialDate && <div className="notebook-tutorial-hint"><span className="tutorial-note"><TutorialPointer message="Abra um dia sem demandas para marcar folga." /></span></div>}
      {tutorialRaceDate && !raceDates.includes(tutorialRaceDate) && <div className="notebook-tutorial-hint"><div className="tutorial-note"><TutorialPointer message="A folga não está mais neste caderno. Você pode concluir o passeio sem a corrida." /><Button className="tutorial-skip" onClick={onTutorialSkipRace}>Continuar sem corrida</Button></div></div>}
      <div className="ruled-lines">
        {days.map((dayInfo) => {
          const entry = entries[dayInfo.dateKey];
          const text = entry?.text ?? '';
          const tagIds = (entry?.tagIds ?? []).filter((id) => Boolean(tags[id]));
          const isDayOff = raceDates.includes(dayInfo.dateKey);
          const isWritten = text.trim().length > 0 || tagIds.length > 0;
          const isToday = dayInfo.dateKey === todayKey;
          const isPulsed = dayInfo.dateKey === pulsedDateKey;
          const jitter = getLineJitter(dayInfo.day);

          const matchesHighlightTag =
            highlightTagId !== null &&
            tagIds.some((tid) => tid === highlightTagId || tags[tid]?.clientId === highlightTagId);
          const dimmedByHighlight = highlightTagId !== null && !matchesHighlightTag;

          return (
            <React.Fragment key={dayInfo.dateKey}>
            {tutorialDate === dayInfo.dateKey && <div className="notebook-tutorial-hint"><span className="tutorial-note"><TutorialPointer message={tutorialDayoff ? 'Abra este dia sem demandas para marcar folga.' : tutorialDemand ? <>
              Agora abra novamente a linha para criar sua primeira <span className="choice-tag tutorial-example-tag" style={{ '--choice-ink': EXCALIDRAW_COLORS.violet[4], '--choice-bg': EXCALIDRAW_COLORS.violet[0] } as React.CSSProperties}>tag de tarefa</span>.
            </> : 'Abra a linha de hoje para começar.'} /></span></div>}
            {tutorialRaceDate === dayInfo.dateKey && isDayOff && <div className="notebook-tutorial-hint"><div className="tutorial-note"><TutorialPointer message={tutorialRaceWatching ? 'Acompanhe a corrida até a comemoração!' : race.phase === 'ready' ? 'Clique no botão de largada e acompanhe a corrida da folga.' : 'Aguarde os corredores se prepararem para a largada.'} /><Button className="tutorial-skip" onClick={onTutorialSkipRace}>Pular corrida</Button></div></div>}
            <div
              onClick={() => onOpenNoteModal(dayInfo.dateKey)}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(TAG_DRAG_TYPE)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                setDropDateKey(dayInfo.dateKey);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropDateKey(null);
              }}
              onDrop={(e) => {
                const tagId = e.dataTransfer.getData(TAG_DRAG_TYPE);
                if (!tagId || !tags[tagId]) return;
                e.preventDefault();
                e.stopPropagation();
                setDropDateKey(null);
                onAssignTag(dayInfo.dateKey, tagId);
              }}
              className={[
                'note-line',
                tutorialDate === dayInfo.dateKey ? 'note-line--tutorial' : '',
                dayInfo.isWeekend ? 'note-line--weekend' : '',
                isToday ? 'note-line--today' : '',
                isPulsed ? 'note-line--pulsed' : '',
                matchesHighlightTag ? 'note-line--tag-match' : '',
                dimmedByHighlight ? 'note-line--dimmed' : '',
                dropDateKey === dayInfo.dateKey ? 'note-line--drop-target' : '',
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
              <div className={isDayOff ? 'note-line__body note-line__body--off' : 'note-line__body'}>
                <Button
                  ref={(el) => { lineRefs.current[dayInfo.dateKey] = el; }}
                  type="button"
                  className="note-line__preview"
                  aria-label={`Abrir anotação de ${dayInfo.shortDate}`}
                  style={{
                    transform: `translateY(${jitter.shiftY.toFixed(2)}px) rotate(${jitter.rotate.toFixed(2)}deg)`,
                  }}
                >
                  {text.replace(/\s*\n+\s*/g, '  ·  ')}
                </Button>

                {isDayOff && <DayOffScene dateKey={dayInfo.dateKey} race={race} tutorial={tutorialRaceDate === dayInfo.dateKey && !tutorialRaceWatching} onStart={() => { start(); if (tutorialRaceDate === dayInfo.dateKey && !tutorialRaceWatching) onTutorialRaceStarted?.(); }} />}

                {/* Right-side line controls: stacked tag deck + pinned actions (never pushed off) */}
                <div className="note-line__right" onClick={(e) => e.stopPropagation()}>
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
                        if (getTagKind(tag) === 'dayOff') {
                          return <Button type="button" className="day-off-tag-button" key={tag.id}
                            onClick={() => onOpenNoteModal(dayInfo.dateKey)}><DayOffTag /></Button>;
                        }
                        const palette = getPaletteById(tag.colorId);
                        const isClient = getTagKind(tag) === 'client';
                        const nestedClient =
                          !isClient && tag.clientId ? tags[tag.clientId] : undefined;
                        const nestedClientPalette = nestedClient
                          ? getPaletteById(nestedClient.colorId)
                          : null;

                        const totalMs = isClient
                          ? 0
                          : tag.sessions.reduce(
                              (acc, s) => acc + getSessionDurationMs(s),
                              0
                            );
                        const tilt = getTagTilt(tag.id);

                        return (
                          <div
                            key={tag.id}
                            className={[
                              'hand-tag',
                              'hand-tag--deck-item',
                              isClient ? 'hand-tag--client' : '',
                              nestedClient ? 'hand-tag--has-client' : '',
                              !isClient && tag.status === 'completed' ? 'hand-tag--done' : '',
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
                            title={
                              isClient
                                ? `Cliente: ${tag.name} (sem contador)`
                                : `${nestedClient ? `[${nestedClient.name}] ` : ''}${tag.name} (${formatDurationCompact(totalMs)})`
                            }
                          >
                            {isClient && <Building2 size={10} strokeWidth={2.2} />}
                            {nestedClient && nestedClientPalette && (
                              <span
                                className="hand-tag__nested-client"
                                style={{
                                  color: nestedClientPalette.ink,
                                  borderColor: `${nestedClientPalette.ink}66`,
                                  backgroundColor: 'var(--surface-frost-strong)',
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
                            <Button type="button" className="hand-tag__label">{tag.name}</Button>
                            {!isClient && <span className="hand-tag__elapsed">
                              {getTagMinutes(tag, dayInfo.dateKey) > 0
                                ? formatDurationCompact(getTagMinutes(tag, dayInfo.dateKey) * 60000) : '0h'}
                            </span>}
                          </div>
                        );
                      })}
                    </div>
                  )}


                </div>
              </div>
            </div>
            </React.Fragment>
          );
        })}
      </div>
    </article>
  );
};
