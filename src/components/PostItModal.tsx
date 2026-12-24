import { Button } from './Button';
import React, { useEffect, useState } from 'react';
import {
  Building2,
  Clock,
  Plus,
  Unlink,
  X,
} from 'lucide-react';
import type { DayEntry, Tag, TagStatus } from '../types';
import { getTagKind, TAG_STATUS_LABELS } from '../types';
import { getPaletteById } from '../lib/colors';
import { HoursStepper, getTagMinutes } from './HoursStepper';
import { StatusPicker } from './StatusPicker';
import { TagLinkNotebook } from './TagLinkNotebook';
import { TutorialPointer } from './TutorialPointer';
import { getTodayDateKey, formatDateShort } from '../lib/date';
import {
  formatDurationCompact,
} from '../lib/date';

interface PostItModalProps {
  tag: Tag;
  allClients: Tag[];
  clientDemands: Tag[];
  linkedDates: string[];
  entries: Record<string, DayEntry>;
  tags: Record<string, Tag>;
  originDateKey: string | null;
  onClose: () => void;
  onSetStatus: (tagId: string, status: TagStatus) => void;
  onUpdateNotes: (tagId: string, notes: string) => void;
  onRenameTag: (tagId: string, name: string) => void;
  onSetDemandClient: (demandTagId: string, clientId: string | undefined) => void;
  onCreateAndSetClient: (demandTagId: string, clientName: string) => void;
  onOpenTag: (tagId: string) => void;
  onSetMinutes: (tagId: string, dateKey: string, minutes: number) => void;
  onDetachFromLine: (tagId: string, dateKey: string) => void;
  onJumpToDate: (dateKey: string) => void;
  onAssignTag: (dateKey: string, tagId: string) => void;
  onDeleteTag: (tagId: string) => void;
  tutorialStep?: 'description' | 'secondDemand' | 'hours' | 'link' | 'editDemand' | null;
  onTutorialEditSaved?: () => void;
  onTutorialDescriptionSaved?: () => void;
  onTutorialHoursSaved?: () => void;
  onTutorialLinked?: (date: string) => void;
  startEditing?: boolean;
}

export const PostItModal: React.FC<PostItModalProps> = ({
  tag,
  allClients,
  clientDemands,
  linkedDates,
  entries,
  tags,
  originDateKey,
  onClose,
  onSetStatus,
  onUpdateNotes,
  onRenameTag,
  onSetDemandClient,
  onCreateAndSetClient,
  onOpenTag,
  onSetMinutes,
  onDetachFromLine,
  onJumpToDate,
  onAssignTag,
  onDeleteTag,
  tutorialStep,
  onTutorialEditSaved,
  onTutorialDescriptionSaved,
  onTutorialHoursSaved,
  onTutorialLinked,
  startEditing = false,
}) => {
  const palette = getPaletteById(tag.colorId);
  const isClient = getTagKind(tag) === 'client';
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(tag.name);
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [newClientDraft, setNewClientDraft] = useState('');
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [editing, setEditing] = useState(startEditing);
  const [draftStatus, setDraftStatus] = useState<TagStatus | null>(startEditing ? tag.status : null);
  const [statusAttempts, setStatusAttempts] = useState(0);
  const [confirmUnchangedStatus, setConfirmUnchangedStatus] = useState(false);
  const [statusConfirmed, setStatusConfirmed] = useState(startEditing);
  const [draftNotes, setDraftNotes] = useState(tag.notes);
  const [draftClient, setDraftClient] = useState(tag.clientId);
  const [draftNewClient, setDraftNewClient] = useState('');
  const [draftMinutes, setDraftMinutes] = useState<Record<string, number>>({});

  useEffect(() => {
    setTitleDraft(tag.name);
    setEditingTitle(false);
    setClientPickerOpen(false);
    setNewClientDraft('');
    setDescriptionOpen(false);
    setConfirmDelete(false);
    setLinkOpen(false);
    setEditing(startEditing);
    setDraftStatus(startEditing ? tag.status : null);
    setStatusAttempts(0);
    setConfirmUnchangedStatus(false);
    setStatusConfirmed(startEditing);
    setDraftNotes(tag.notes);
    setDraftClient(tag.clientId);
    setDraftNewClient('');
    setDraftMinutes({});
  }, [tag.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (descriptionOpen) {
          setDescriptionOpen(false);
          return;
        }
        if (clientPickerOpen) {
          setClientPickerOpen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, clientPickerOpen, descriptionOpen]);

  const nestedClient = !isClient && (editing ? draftClient : tag.clientId)
    ? allClients.find((c) => c.id === (editing ? draftClient : tag.clientId))
    : undefined;
  const nestedClientPalette = nestedClient ? getPaletteById(nestedClient.colorId) : null;

  const totalMs = isClient ? 0 : getTagMinutes(tag) * 60000;
  const [selectedDate, setSelectedDate] = useState(originDateKey ?? getTodayDateKey());
  const [dateChosen, setDateChosen] = useState(false);
  useEffect(() => {
    setSelectedDate(originDateKey ?? getTodayDateKey());
    setDateChosen(false);
  }, [tag.id, originDateKey]);
  const timeDates = Array.from(new Set([
    ...tag.sessions.map((s) => s.dateKey),
    ...linkedDates,
    ...(dateChosen ? [selectedDate] : []),
  ])).sort().reverse();
  const statusLabel = isClient ? 'Cliente' : TAG_STATUS_LABELS[tag.status];

  const commitTitle = () => {
    const clean = titleDraft.trim();
    if (!clean) {
      setTitleDraft(tag.name);
    }
    setEditingTitle(false);
  };

  const handleCreateClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newClientDraft.trim();
    if (!clean) return;
    setDraftNewClient(clean);
    setDraftClient(undefined);
    setNewClientDraft('');
    setClientPickerOpen(false);
  };

  return (
    <>
    <div
      className="postit-backdrop"
      inert={descriptionOpen || linkOpen}
      onMouseDown={onClose}
      role="presentation"
    >
      <aside
        className="postit"
        role="dialog"
        aria-modal="true"
        aria-label={`${isClient ? 'Cliente' : 'Demanda'} ${tag.name}`}
        onMouseDown={(e) => e.stopPropagation()}
        style={
          {
            '--pi-bg': palette.pastel,
            '--pi-deep': palette.pastelDeep,
            '--pi-border': palette.pastelBorder,
            '--pi-ink': palette.ink,
          } as React.CSSProperties
        }
      >
        <div className="postit__strip">
          <span className="postit__status">
            {isClient ? (
              <Building2 size={12} />
            ) : (
              <span
                className="postit__status-dot"
              />
            )}
            {statusLabel}
          </span>
          <Button
            type="button"
            className={`postit__close ${tutorialStep === 'secondDemand' ? 'tutorial-highlight' : ''}`}
            onClick={onClose}
            aria-label="Fechar post-it"
          >
            <X size={16} />
          </Button>
        </div>
        {tutorialStep === 'secondDemand' && <div className="postit__section"><span className="tutorial-note"><TutorialPointer message="Feche esta tag para criar outra com o mesmo cliente." /></span></div>}

        {/* Title, nested client tag (for Demands), and timer */}
        <div className="postit__head">
          {/* Nested Client badge INSIDE Demand */}
          {!isClient && (
            <div className="postit__nested-row">
              {nestedClient && nestedClientPalette ? (
                <div className="postit__nested-active">
                  <Button
                    type="button"
                    className="postit__nested-pill"
                    style={{
                      color: nestedClientPalette.ink,
                      borderColor: `${nestedClientPalette.ink}88`,
                      backgroundColor: nestedClientPalette.pastel,
                    }}
                    onClick={() => onOpenTag(nestedClient.id)}
                    title="Abrir post-it do cliente"
                  >
                    <Building2 size={10} /> {nestedClient.name}
                  </Button>
                  {editing && <>
                  <Button
                    type="button"
                    className="postit__nested-change"
                    onClick={() => setClientPickerOpen((v) => !v)}
                    title="Trocar cliente"
                  >
                    trocar
                  </Button>
                  <Button
                    type="button"
                    className="postit__nested-change"
                    onClick={() => setDraftClient(undefined)}
                    title="Remover cliente desta demanda"
                    aria-label="Remover cliente"
                  >
                    <X size={11} />
                  </Button></>}
                </div>
              ) : editing ? (
                <Button
                  type="button"
                  className="postit__add-client"
                  onClick={() => setClientPickerOpen((v) => !v)}
                >
                  <Building2 size={11} /> <Plus size={10} /> {draftNewClient || 'cliente'}
                </Button>
              ) : null}

              {clientPickerOpen && (
                <div className="postit__client-pop">
                  <form className="postit__client-form" onSubmit={handleCreateClientSubmit}>
                    <input
                      type="text"
                      className="postit__client-input"
                      placeholder="Criar novo cliente…"
                      value={newClientDraft}
                      autoFocus
                      maxLength={28}
                      onChange={(e) => setNewClientDraft(e.target.value)}
                    />
                    <Button type="submit" className="postit__client-submit" disabled={!newClientDraft.trim()}>
                      <Plus size={12} />
                    </Button>
                  </form>
                  {allClients.length > 0 && (
                    <div className="postit__client-list">
                      {allClients.map((c) => {
                        const cp = getPaletteById(c.colorId);
                        const selected = draftClient === c.id;
                        return (
                          <Button
                            key={c.id}
                            type="button"
                            className={`postit__client-opt ${selected ? 'postit__client-opt--sel' : ''}`}
                            onClick={() => {
                              setDraftClient(c.id);
                              setDraftNewClient('');
                              setClientPickerOpen(false);
                            }}
                          >
                            <span
                              className="tag-picker__dot tag-picker__dot--square"
                              style={{ backgroundColor: cp.ink }}
                            />
                            <span style={{ color: cp.ink }}>{c.name}</span>
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {editingTitle ? (
            <input
              type="text"
              className="postit__title-input"
              value={titleDraft}
              autoFocus
              maxLength={32}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') {
                  setTitleDraft(tag.name);
                  setEditingTitle(false);
                }
              }}
            />
          ) : (
            <h2
              className="postit__title"
              onClick={() => { if (editing) setEditingTitle(true); }}
              title={editing ? 'Clique para renomear' : undefined}
            >
              {tag.name}
            </h2>
          )}

          {!isClient ? (
            <div className="postit__timer-display">
              <Clock size={15} />
              <span className="postit__clock">{totalMs ? formatDurationCompact(totalMs) : '0h'}</span>

            </div>
          ) : (
            <div className="postit__client-sub">
              Tag de cliente
            </div>
          )}
        </div>

        {!isClient && editing && (
          <div className="postit__controls">
            <StatusPicker value={draftStatus} onChange={(value) => { setDraftStatus(value); setStatusConfirmed(true); setStatusAttempts(0); setConfirmUnchangedStatus(false); }} onConfirmSelection={() => { setStatusConfirmed(true); setConfirmUnchangedStatus(false); }} error={!draftStatus && statusAttempts > 0} attempts={statusAttempts} highlight={confirmUnchangedStatus} />
          </div>
        )}

        {/* Description preview */}
        <div className="postit__section">
          {tutorialStep === 'description' && editing && !draftNotes.trim() && <div className="tutorial-note"><TutorialPointer message="Abra Descrição e escreva os detalhes da demanda." /></div>}
          <Button
            type="button"
            className={`postit__description-preview ${tutorialStep === 'description' && editing && !draftNotes.trim() ? 'tutorial-highlight' : ''}`}
            onClick={() => { if (editing) setDescriptionOpen(true); }}
          >
            <span className="postit__description-label">Descrição {editing && <span>Editar</span>}</span>
            <span className="postit__description-text">
              {(editing ? draftNotes : tag.notes).trim() || 'Sem descrição'}
            </span>
          </Button>
        </div>

        {/* Demands belonging to this Client OR Sessions history for this Demand */}
        {isClient ? (
          <div className="postit__section">
            <div className="postit__section-head">
              <span>Demandas deste cliente ({clientDemands.length})</span>
            </div>
            <div className="postit__client-days">
              {clientDemands.length === 0 ? (
                <p className="postit__empty">
                  Nenhuma demanda vinculada a este cliente ainda. Adicione o cliente dentro de uma tag de demanda.
                </p>
              ) : (
                clientDemands.map((d) => {
                  const dp = getPaletteById(d.colorId);
                  const dMs = getTagMinutes(d) * 60000;
                  return (
                    <Button
                      key={d.id}
                      type="button"
                      className="postit__day-chip"
                      style={{ color: dp.ink, borderColor: `${dp.ink}55` }}
                      onClick={() => onOpenTag(d.id)}
                    >
                      <span
                        className="tag-picker__dot"
                        style={{ backgroundColor: dp.ink }}
                      />
                      <span>{d.name}</span>
                      <span style={{ opacity: 0.72, fontWeight: 500 }}>
                        {formatDurationCompact(dMs)}
                      </span>
                    </Button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="postit__section postit__sessions-wrap">
            <div className="postit__section-head"><span>Horas por dia</span></div>
            {tutorialStep === 'hours' && editing && <div className="tutorial-note"><TutorialPointer message="Ajuste as horas com + ou − e salve." /></div>}
            {editing && <label className="postit__date-select">
              Data
              <input type="date" value={selectedDate}
                onClick={() => setDateChosen(true)}
                onChange={(e) => { if (e.target.value) { setSelectedDate(e.target.value); setDateChosen(true); } }} />
            </label>}
            <div className="postit__sessions">
              {timeDates.map((date) => (
                <div className="postit__session" key={date}>
                  <Button type="button" className="postit__session-date"
                    onClick={() => { onJumpToDate(date); onClose(); }}>
                    {formatDateShort(date)}
                  </Button>
                  {editing ? <HoursStepper minutes={draftMinutes[date] ?? getTagMinutes(tag, date)} editable tutorial={tutorialStep === 'hours' && date === (originDateKey ?? selectedDate)}
                    onChange={(minutes) => setDraftMinutes((prev) => ({ ...prev, [date]: minutes }))} /> : <span>{formatDurationCompact(getTagMinutes(tag, date) * 60000)}</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer actions */}
        {tutorialStep === 'description' && (!editing || draftNotes.trim()) && <div className="postit__section"><span className="tutorial-note"><TutorialPointer message={!editing ? 'Clique em Editar para adicionar uma descrição.' : 'Salve a edição da demanda.'} /></span></div>}
        {tutorialStep === 'editDemand' && <div className="postit__section"><span className="tutorial-note"><TutorialPointer message={editing ? 'Altere o status ou a descrição e salve a demanda.' : 'Clique em Editar para alterar a demanda existente.'} /></span></div>}
        {tutorialStep === 'hours' && !editing && <div className="postit__section"><span className="tutorial-note"><TutorialPointer message="Clique em Editar para registrar as horas." /></span></div>}
        {tutorialStep === 'link' && <div className="postit__section"><span className="tutorial-note"><TutorialPointer message={editing ? 'Use Vincular a um dia para escolher outra linha.' : 'Clique em Editar para vincular esta demanda a outro dia.'} /></span></div>}
        <div className="postit__footer">
          {!editing ? <Button variant="primary" size="small" className={tutorialStep === 'hours' || tutorialStep === 'link' || tutorialStep === 'description' || tutorialStep === 'editDemand' ? 'tutorial-highlight' : ''} onClick={() => { setDraftStatus(tag.status); setStatusConfirmed(false); setConfirmUnchangedStatus(false); setEditing(true); }}>Editar</Button> : <>
          <Button variant="primary" size="small" className={`postit__save-button ${(tutorialStep === 'description' && !!draftNotes.trim()) || (tutorialStep === 'hours' && Object.keys(draftMinutes).length > 0) ? 'tutorial-highlight' : ''}`} onClick={() => {
            if (!isClient && !draftStatus) { setStatusAttempts((count) => count + 1); return; }
            if (!isClient && draftStatus === tag.status && !statusConfirmed && !confirmUnchangedStatus) { setConfirmUnchangedStatus(true); return; }
            const name = titleDraft.trim();
            if (!name) return;
            if (name !== tag.name) onRenameTag(tag.id, name);
            if (draftNotes !== tag.notes) onUpdateNotes(tag.id, draftNotes);
            if (!isClient && draftStatus && draftStatus !== tag.status) onSetStatus(tag.id, draftStatus);
            if (draftNewClient) onCreateAndSetClient(tag.id, draftNewClient);
            else if (draftClient !== tag.clientId) onSetDemandClient(tag.id, draftClient);
            Object.entries(draftMinutes).forEach(([date, minutes]) => onSetMinutes(tag.id, date, minutes));
            setEditing(false); setEditingTitle(false); setDraftStatus(null); setConfirmUnchangedStatus(false);
            onClose();
            if (tutorialStep === 'description' && draftNotes.trim()) onTutorialDescriptionSaved?.();
            if (tutorialStep === 'editDemand' && (draftNotes !== tag.notes || draftStatus !== tag.status)) onTutorialEditSaved?.();
            if (tutorialStep === 'hours' && Object.keys(draftMinutes).length > 0) onTutorialHoursSaved?.();
          }}>{confirmUnchangedStatus ? 'Salvar sem alterar status' : 'Salvar'}</Button>
          <Button variant="ghost" size="small" onClick={() => { setTitleDraft(tag.name); setDraftNotes(tag.notes); setDraftStatus(null); setStatusAttempts(0); setConfirmUnchangedStatus(false); setDraftClient(tag.clientId); setDraftNewClient(''); setDraftMinutes({}); setEditing(false); setEditingTitle(false); setLinkOpen(false); setConfirmDelete(false); }}>Cancelar edição</Button>
          {originDateKey ? (
            <Button
              type="button"
              variant="secondary" size="small"
              onClick={() => {
                onDetachFromLine(tag.id, originDateKey);
                onClose();
              }}
            >
              <Unlink size={12} /> Tirar desta linha
            </Button>
          ) : (
            <span />
          )}
          {!isClient && <Button variant="secondary" size="small" className={tutorialStep === 'link' ? 'tutorial-highlight' : ''} onClick={() => setLinkOpen(!linkOpen)}>Vincular a um dia</Button>}
          <Button variant="danger" size="small" onClick={() => confirmDelete ? onDeleteTag(tag.id) : setConfirmDelete(true)}>
            {confirmDelete ? 'Confirmar exclusão' : 'Excluir tag'}
          </Button>
          {confirmDelete && <Button variant="ghost" size="small" onClick={() => setConfirmDelete(false)}>Cancelar</Button>}
          </>}

        </div>
      </aside>
    </div>
    {linkOpen && <TagLinkNotebook tag={tag} entries={entries} tags={tags} initialDate={originDateKey ?? getTodayDateKey()} tutorial={tutorialStep === 'link'}
      onClose={() => setLinkOpen(false)} onAssign={(date) => { onAssignTag(date, tag.id); setLinkOpen(false); if (tutorialStep === 'link') onTutorialLinked?.(date); }} />}
    {descriptionOpen && (
      <div className="description-backdrop" onMouseDown={() => setDescriptionOpen(false)}>
        <section
          className="description-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="description-title"
          style={{ '--pi-bg': palette.pastel, '--pi-border': palette.pastelBorder, '--pi-ink': palette.ink } as React.CSSProperties}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <header className="description-modal__header">
            <div>
              <span className="description-modal__label">Descrição</span>
              <h2 id="description-title">{tag.name}</h2>
            </div>
            <Button type="button" onClick={() => setDescriptionOpen(false)} aria-label="Fechar descrição">
              <X size={20} />
            </Button>
          </header>
          {tutorialStep === 'description' && !draftNotes.trim() && <div className="description-tutorial-hint"><span className="tutorial-note"><TutorialPointer message="Escreva os detalhes da demanda aqui." /></span></div>}
          <textarea
            className={`description-modal__textarea ${tutorialStep === 'description' && !draftNotes.trim() ? 'tutorial-highlight' : ''}`}
            aria-label="Descrição da tag"
            placeholder={isClient ? 'Escreva os detalhes do cliente…' : 'Escreva os detalhes da demanda…'}
            value={draftNotes}
            onChange={(e) => setDraftNotes(e.target.value)}
            autoFocus
          />
          <footer className="description-modal__footer">
            {tutorialStep === 'description' && draftNotes.trim() && <div className="description-tutorial-footer"><span className="tutorial-note"><TutorialPointer message="Feche esta janela e salve a edição." /></span></div>}
            <span>Salve a edição para confirmar</span>
            <Button type="button" className={tutorialStep === 'description' && !!draftNotes.trim() ? 'tutorial-highlight' : ''} onClick={() => setDescriptionOpen(false)}>Fechar</Button>
          </footer>
        </section>
      </div>
    )}
    </>
  );
};
