import { Button } from './Button';
import React, { useEffect, useRef, useState } from 'react';
import { Building2, ChevronLeft, ChevronRight, Plus, Coffee, Trash2, X } from 'lucide-react';
import type { DayEntry, Tag, TagStatus } from '../types';
import { getTagKind } from '../types';
import { getPaletteById, pickRandomColorId } from '../lib/colors';
import {
  formatDateFull,
  formatDurationCompact,
  getSessionDurationMs,
} from '../lib/date';
import { getTagMinutes } from './HoursStepper';
import { DayOffTag } from './DayOffTag';
import { DemandCreateModal } from './DemandCreateModal';
import { hasDemandOnDay } from '../lib/dayEntries';
import { TutorialPointer } from './TutorialPointer';

interface DayNoteModalProps {
  dateKey: string;
  entry: DayEntry | undefined;
  tags: Record<string, Tag>;
  covered: boolean;
  onClose: () => void;
  onChangeText: (dateKey: string, text: string) => void;
  onChangeDemandNote: (dateKey: string, tagId: string, text: string) => void;
  onCreateClient: (name: string) => string;
  onCreateDemand: (name: string, colorId: string, clientId: string, status: TagStatus) => void;
  onSelectDemand: (id: string) => void;
  onToggleDayOff: () => void;
  onOpenTag: (tagId: string, dateKey: string) => void;
  onClearLine: (dateKey: string) => void;
  onNavigateDay: (deltaDays: number) => void;
  tutorialStep?: 'write' | 'save' | 'createDemand' | 'openDescription' | 'secondDemand' | 'openHours' | 'openLink' | 'dayoff' | 'dayoffSave' | null;
  onTutorialDayoffSaved?: () => void;
  tutorialClient?: string | null;
  tutorialTag?: string | null;
  onFinishTutorial?: () => void;
}

export const DayNoteModal: React.FC<DayNoteModalProps> = ({
  dateKey,
  entry,
  tags,
  covered,
  onClose,
  onChangeText,
  onChangeDemandNote,
  onCreateClient,
  onCreateDemand,
  onSelectDemand,
  onToggleDayOff,
  onOpenTag,
  onClearLine,
  onNavigateDay,
  tutorialStep,
  onTutorialDayoffSaved,
  tutorialClient,
  tutorialTag,
  onFinishTutorial,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const blockRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const previousBlocks = useRef<{ dateKey: string; ids: string[] } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [createColor, setCreateColor] = useState<string | null>(null);

  const text = entry?.text ?? '';
  const tagIds = (entry?.tagIds ?? []).filter((id) => Boolean(tags[id]));
  const hasContent = text.trim().length > 0 || tagIds.length > 0;
  const hasDayOff = tagIds.some((id) => getTagKind(tags[id]) === 'dayOff');
  const hasDemand = hasDemandOnDay({ tags, entries: entry ? { [dateKey]: entry } : {} }, dateKey);
  const clients = Object.values(tags).filter((tag) => getTagKind(tag) === 'client');
  const demands = Object.values(tags).filter((tag) => getTagKind(tag) === 'demand');
  const dayDemands = tagIds.map((id) => tags[id]).filter((tag) => getTagKind(tag) === 'demand');
  const dayMinutes = dayDemands.reduce((sum, tag) => sum + getTagMinutes(tag, dateKey), 0);

  useEffect(() => {
    setConfirmClear(false);
  }, [dateKey]);

  useEffect(() => {
    if (covered) return;
    const ids = (entry?.tagIds ?? []).filter((id) => tags[id] && getTagKind(tags[id]) === 'demand');
    const previous = previousBlocks.current;
    const nextId = previous?.dateKey === dateKey
      ? ids.find((id) => !previous.ids.includes(id))
      : ids[0];
    const el = nextId ? blockRefs.current[nextId] : previous?.dateKey !== dateKey ? textareaRef.current : null;
    if (el) {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
    previousBlocks.current = { dateKey, ids };
  }, [dateKey, entry?.tagIds, tags, covered]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!covered && e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, covered]);

  return (
    <div
      className="sheet-modal-backdrop"
      inert={covered}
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
            <Button
              type="button"
              className="sheet-modal__nav-btn"
              onClick={() => onNavigateDay(-1)}
              aria-label="Dia anterior"
              title="Dia anterior"
            >
              <ChevronLeft size={16} />
            </Button>
            <h2 className="sheet-modal__date">{formatDateFull(dateKey)}</h2>
            <Button
              type="button"
              className="sheet-modal__nav-btn"
              onClick={() => onNavigateDay(1)}
              aria-label="Próximo dia"
              title="Próximo dia"
            >
              <ChevronRight size={16} />
            </Button>
          </div>

          <div className="sheet-modal__head-right">
            <span className="sheet-modal__brand" aria-hidden="true">
              MARAFON
            </span>
            <Button
              type="button"
              className="sheet-modal__close"
              onClick={onClose}
              aria-label="Fechar folha"
              title="Fechar (Esc)"
            >
              <X size={18} />
            </Button>
          </div>
        </header>

        {(tutorialStep === 'createDemand' || tutorialStep === 'secondDemand') && !hasDayOff && <div className="tutorial-tool-hint"><TutorialPointer message={tutorialStep === 'secondDemand' ? 'Crie outra demanda para o mesmo cliente.' : 'Comece criando uma demanda.'} /></div>}
        {tutorialStep === 'dayoff' && <div className="tutorial-tool-hint"><TutorialPointer message={hasDemand ? 'Este dia tem demandas. Feche e escolha outro dia.' : hasDayOff ? 'Este dia já é folga. Escolha outro dia.' : 'Adicione a folga nesta linha.'} /></div>}
        <div className="sheet-modal__tools">
          <Button type="button" className={`sheet-modal__tool ${(tutorialStep === 'createDemand' || tutorialStep === 'secondDemand') && !hasDayOff ? 'tutorial-highlight' : ''}`}
            disabled={hasDayOff}
            title={hasDayOff ? 'Remova a folga antes de adicionar uma demanda' : undefined}
            onClick={() => setCreateColor(pickRandomColorId(Object.values(tags).map((tag) => tag.colorId)))}>
            <Plus size={15} /> Nova demanda
          </Button>
          <Button type="button" className={`sheet-modal__tool sheet-modal__tool--day-off ${tutorialStep === 'dayoff' && !hasDemand && !hasDayOff ? 'tutorial-highlight' : ''}`}
            disabled={hasDemand && !hasDayOff}
            title={hasDemand && !hasDayOff ? 'Este dia já possui demandas' : undefined}
            aria-pressed={hasDayOff} onClick={onToggleDayOff}>
            <Coffee size={15} /> {hasDayOff ? 'Remover folga' : 'Adicionar folga'}
          </Button>
          {hasDemand && !hasDayOff && <span className="sheet-modal__rule-hint">Folga indisponível neste dia.</span>}
          {tutorialStep === 'createDemand' && hasDayOff && <span className="tutorial-note" role="status">Este dia é de folga. Feche a linha e escolha outro dia.</span>}
        </div>

        {/* Daily descriptions grouped by demand */}
        <div className="sheet-modal__body">
          {dayDemands.map((tag) => {
            const palette = getPaletteById(tag.colorId);
            const client = tag.clientId ? tags[tag.clientId] : undefined;
            const clientPalette = client ? getPaletteById(client.colorId) : null;
            const minutes = getTagMinutes(tag, dateKey);
            return (
              <section className="daily-demand-block" key={tag.id}
                style={{ '--block-ink': palette.ink, '--block-bg': palette.inkSoft } as React.CSSProperties}>
                {(tutorialStep === 'openDescription' || tutorialStep === 'openHours' || tutorialStep === 'openLink') && tag.id === tutorialTag && <div className="tutorial-note"><TutorialPointer message={tutorialStep === 'openDescription' ? 'Abra esta demanda para adicionar uma descrição.' : tutorialStep === 'openHours' ? 'Abra esta demanda para ajustar as horas.' : 'Abra esta demanda para vinculá-la a outro dia.'} /></div>}
                <Button type="button" className={`daily-demand-block__tag ${(tutorialStep === 'openDescription' || tutorialStep === 'openHours' || tutorialStep === 'openLink') && tag.id === tutorialTag ? 'tutorial-highlight' : ''}`} onClick={() => onOpenTag(tag.id, dateKey)}>
                  {client && clientPalette && <span className="daily-demand-block__client"
                    style={{ color: clientPalette.ink, background: clientPalette.pastel }}>
                    <Building2 size={11} /> {client.name}
                  </span>}
                  <span className={tag.status === 'completed' ? 'daily-demand-block__done' : ''}>{tag.name}</span>
                  <small>{minutes ? formatDurationCompact(minutes * 60000) : '0h'}</small>
                </Button>
                <textarea ref={(el) => { blockRefs.current[tag.id] = el; }}
                  className="daily-demand-block__text" aria-label={`Descrição de ${tag.name} neste dia`}
                  value={entry?.demandNotes?.[tag.id] ?? ''} spellCheck={false}
                  placeholder="O que foi feito nesta demanda?"
                  onChange={(e) => onChangeDemandNote(dateKey, tag.id, e.target.value)} />
              </section>
            );
          })}
          <section className="daily-free-note">
            {tutorialStep === 'write' && <div className="tutorial-note"><TutorialPointer message="Escreva aqui uma anotação para hoje." /></div>}
            <label htmlFor="daily-free-text">Anotação livre</label>
            <textarea
              id="daily-free-text"
              ref={textareaRef}
              className={`sheet-modal__textarea ${tutorialStep === 'write' ? 'tutorial-highlight' : ''}`}
              value={text}
              spellCheck={false}
              placeholder="Outras anotações deste dia…"
              onChange={(e) => onChangeText(dateKey, e.target.value)}
            />
          </section>
        </div>

        {/* Tags linked to this line */}
        <footer className="sheet-modal__footer">
          <div className="sheet-modal__tags">
            {tagIds.filter((id) => getTagKind(tags[id]) !== 'demand').map((tagId) => {
              const tag = tags[tagId];
              if (!tag) return null;
              if (getTagKind(tag) === 'dayOff') return <DayOffTag key={tag.id} />;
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
              return (
                <div
                  key={tag.id}
                  className={[
                    'hand-tag',
                    isClient ? 'hand-tag--client' : '',
                    nestedClient ? 'hand-tag--has-client' : '',
                    !isClient && tag.status === 'completed' ? 'hand-tag--done' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    color: palette.ink,
                    borderColor: `${palette.ink}${isClient ? '88' : '70'}`,
                    backgroundColor: palette.inkSoft,
                  }}
                  onClick={() => onOpenTag(tag.id, dateKey)}
                  title={
                    isClient
                      ? `Cliente: ${tag.name}`
                      : `Abrir post-it (${formatDurationCompact(totalMs)})`
                  }
                >
                  {isClient && <Building2 size={10} strokeWidth={2.2} />}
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
                  <Button type="button" className="hand-tag__label">{tag.name}</Button>
                {!isClient && <span className="hand-tag__elapsed">
                  {getTagMinutes(tag, dateKey) > 0
                    ? formatDurationCompact(getTagMinutes(tag, dateKey) * 60000) : '0h'}
                </span>}
                </div>
              );
            })}


          </div>

          {(tutorialStep === 'save' || tutorialStep === 'dayoffSave') && <div className="tutorial-save-hint"><TutorialPointer message={tutorialStep === 'dayoffSave' ? 'A folga está registrada. Salve e feche a linha para continuar.' : 'Anotação salva automaticamente. Feche a linha para continuar.'} /></div>}
          <div className="sheet-modal__footer-right">
            <span className="sheet-modal__hint">
              {dayDemands.length} {dayDemands.length === 1 ? 'demanda' : 'demandas'} · {dayMinutes ? formatDurationCompact(dayMinutes * 60000) : '0h'} · salvo automaticamente
            </span>
            {hasContent && (
              confirmClear ? (
                <Button
                  type="button"
                  className="sheet-modal__clear sheet-modal__clear--confirm"
                  onClick={() => onClearLine(dateKey)}
                >
                  <Trash2 size={12} /> Confirmar
                </Button>
              ) : (
                <Button
                  type="button"
                  className="sheet-modal__clear"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 size={12} /> Limpar linha
                </Button>
              )
            )}
            <Button variant="primary" size="small" className={tutorialStep === 'save' || tutorialStep === 'dayoffSave' ? 'tutorial-highlight' : ''} onClick={() => { onClose(); if (tutorialStep === 'save') onFinishTutorial?.(); else if (tutorialStep === 'dayoffSave') onTutorialDayoffSaved?.(); }}>Salvar e fechar</Button>
          </div>
        </footer>
      </article>
      {createColor && (
        <DemandCreateModal clients={clients} demands={demands} colorId={createColor} initialName="" tutorial={tutorialStep === 'createDemand' || tutorialStep === 'secondDemand'} tutorialClientId={tutorialStep === 'secondDemand' ? tutorialClient : null}
          onCreateClient={onCreateClient} onClose={() => setCreateColor(null)}
          onSelectDemand={(id) => { onSelectDemand(id); setCreateColor(null); }}
          onCreateDemand={(name, clientId, status) => {
            onCreateDemand(name, createColor, clientId, status);
            setCreateColor(null);
          }} />
      )}
    </div>
  );
};
