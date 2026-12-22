import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import type { Tag } from '../types';
import { getTagKind } from '../types';
import { getPaletteById } from '../lib/colors';
import {
  applyHHMMToDateKey,
  formatDateShort,
  formatDurationClock,
  formatDurationCompact,
  formatTimeHHMM,
  getSessionDurationMs,
} from '../lib/date';

interface PostItModalProps {
  tag: Tag;
  allClients: Tag[];
  clientDemands: Tag[];
  originDateKey: string | null;
  nowMs: number;
  onClose: () => void;
  onStartOrResume: (tagId: string, dateKey: string) => void;
  onPause: (tagId: string) => void;
  onComplete: (tagId: string) => void;
  onReopen: (tagId: string, dateKey: string) => void;
  onUpdateNotes: (tagId: string, notes: string) => void;
  onRenameTag: (tagId: string, name: string) => void;
  onSetDemandClient: (demandTagId: string, clientId: string | undefined) => void;
  onCreateAndSetClient: (demandTagId: string, clientName: string) => void;
  onOpenTag: (tagId: string) => void;
  onAddManualSession: (tagId: string, dateKey: string) => void;
  onUpdateSession: (
    tagId: string,
    sessionId: string,
    startedAt: string,
    endedAt: string | null
  ) => void;
  onDeleteSession: (tagId: string, sessionId: string) => void;
  onDetachFromLine: (tagId: string, dateKey: string) => void;
  onDeleteTag: (tagId: string) => void;
  onJumpToDate: (dateKey: string) => void;
}

export const PostItModal: React.FC<PostItModalProps> = ({
  tag,
  allClients,
  clientDemands,
  originDateKey,
  nowMs,
  onClose,
  onStartOrResume,
  onPause,
  onComplete,
  onReopen,
  onUpdateNotes,
  onRenameTag,
  onSetDemandClient,
  onCreateAndSetClient,
  onOpenTag,
  onAddManualSession,
  onUpdateSession,
  onDeleteSession,
  onDetachFromLine,
  onDeleteTag,
  onJumpToDate,
}) => {
  const palette = getPaletteById(tag.colorId);
  const isClient = getTagKind(tag) === 'client';
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(tag.name);
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [newClientDraft, setNewClientDraft] = useState('');

  useEffect(() => {
    setTitleDraft(tag.name);
    setEditingTitle(false);
    setConfirmDelete(false);
    setClientPickerOpen(false);
    setNewClientDraft('');
  }, [tag.id, tag.name]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (clientPickerOpen) {
          setClientPickerOpen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, clientPickerOpen]);

  const nestedClient = !isClient && tag.clientId
    ? allClients.find((c) => c.id === tag.clientId)
    : undefined;
  const nestedClientPalette = nestedClient ? getPaletteById(nestedClient.colorId) : null;

  const runningSession = isClient ? undefined : tag.sessions.find((s) => s.endedAt === null);
  const totalMs = isClient
    ? 0
    : tag.sessions.reduce((acc, s) => acc + getSessionDurationMs(s, nowMs), 0);
  const targetDateKey =
    originDateKey ??
    tag.sessions[tag.sessions.length - 1]?.dateKey ??
    new Date().toISOString().slice(0, 10);

  const distinctDays = isClient
    ? []
    : Array.from(new Set(tag.sessions.map((s) => s.dateKey)));

  const statusLabel = isClient
    ? 'Cliente'
    : runningSession
      ? 'Em andamento'
      : tag.status === 'completed'
        ? 'Concluída'
        : 'Pausada';

  const commitTitle = () => {
    const clean = titleDraft.trim();
    if (clean && clean !== tag.name) {
      onRenameTag(tag.id, clean);
    } else {
      setTitleDraft(tag.name);
    }
    setEditingTitle(false);
  };

  const handleCreateClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newClientDraft.trim();
    if (!clean) return;
    onCreateAndSetClient(tag.id, clean);
    setNewClientDraft('');
    setClientPickerOpen(false);
  };

  const handleTimeChange = (
    sessionId: string,
    dateKey: string,
    field: 'start' | 'end',
    value: string,
    currentStart: string,
    currentEnd: string | null
  ) => {
    if (field === 'start') {
      const next = applyHHMMToDateKey(dateKey, value);
      if (!next) return;
      onUpdateSession(tag.id, sessionId, next, currentEnd);
    } else {
      if (!value.trim()) {
        onUpdateSession(tag.id, sessionId, currentStart, null);
        return;
      }
      const next = applyHHMMToDateKey(dateKey, value);
      if (!next) return;
      onUpdateSession(tag.id, sessionId, currentStart, next);
    }
  };

  const orderedSessions = [...tag.sessions].sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt)
  );

  return (
    <div
      className="postit-backdrop"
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
                className={`postit__status-dot ${runningSession ? 'postit__status-dot--live' : ''}`}
              />
            )}
            {statusLabel}
          </span>
          <button
            type="button"
            className="postit__close"
            onClick={onClose}
            aria-label="Fechar post-it"
          >
            <X size={16} />
          </button>
        </div>

        {/* Title, nested client tag (for Demands), and timer */}
        <div className="postit__head">
          {/* Nested Client badge INSIDE Demand */}
          {!isClient && (
            <div className="postit__nested-row">
              {nestedClient && nestedClientPalette ? (
                <div className="postit__nested-active">
                  <button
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
                  </button>
                  <button
                    type="button"
                    className="postit__nested-change"
                    onClick={() => setClientPickerOpen((v) => !v)}
                    title="Trocar cliente"
                  >
                    trocar
                  </button>
                  <button
                    type="button"
                    className="postit__nested-change"
                    onClick={() => onSetDemandClient(tag.id, undefined)}
                    title="Remover cliente desta demanda"
                    aria-label="Remover cliente"
                  >
                    <X size={11} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="postit__add-client"
                  onClick={() => setClientPickerOpen((v) => !v)}
                >
                  <Building2 size={11} /> <Plus size={10} /> cliente
                </button>
              )}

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
                    <button type="submit" className="postit__client-submit" disabled={!newClientDraft.trim()}>
                      <Plus size={12} />
                    </button>
                  </form>
                  {allClients.length > 0 && (
                    <div className="postit__client-list">
                      {allClients.map((c) => {
                        const cp = getPaletteById(c.colorId);
                        const selected = tag.clientId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className={`postit__client-opt ${selected ? 'postit__client-opt--sel' : ''}`}
                            onClick={() => {
                              onSetDemandClient(tag.id, c.id);
                              setClientPickerOpen(false);
                            }}
                          >
                            <span
                              className="tag-picker__dot tag-picker__dot--square"
                              style={{ backgroundColor: cp.ink }}
                            />
                            <span style={{ color: cp.ink }}>{c.name}</span>
                          </button>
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
              onClick={() => setEditingTitle(true)}
              title="Clique para renomear"
            >
              {tag.name}
            </h2>
          )}

          {!isClient ? (
            <div className="postit__timer-display">
              <Clock size={15} />
              <span className="postit__clock">{formatDurationClock(totalMs)}</span>
              {distinctDays.length > 0 && (
                <span className="postit__days-count">
                  · {distinctDays.length} {distinctDays.length === 1 ? 'dia' : 'dias'}
                </span>
              )}
            </div>
          ) : (
            <div className="postit__client-sub">
              Tag de cliente · sem contador de tempo
            </div>
          )}
        </div>

        {/* Demand timer controls (hidden for Client tags) */}
        {!isClient && (
          <div className="postit__controls">
            {runningSession ? (
              <button
                type="button"
                className="postit__btn postit__btn--primary"
                onClick={() => onPause(tag.id)}
              >
                <Pause size={14} /> Pausar
              </button>
            ) : tag.status === 'completed' ? (
              <button
                type="button"
                className="postit__btn postit__btn--primary"
                onClick={() => onReopen(tag.id, targetDateKey)}
              >
                <RotateCcw size={14} /> Reabrir demanda
              </button>
            ) : (
              <button
                type="button"
                className="postit__btn postit__btn--primary"
                onClick={() => onStartOrResume(tag.id, targetDateKey)}
              >
                <Play size={14} /> {tag.sessions.length > 0 ? 'Continuar' : 'Iniciar'}
              </button>
            )}

            {tag.status !== 'completed' && (
              <button
                type="button"
                className="postit__btn postit__btn--ghost"
                onClick={() => onComplete(tag.id)}
              >
                <CheckCircle2 size={14} /> Concluir
              </button>
            )}
          </div>
        )}

        {/* Quick notes */}
        <div className="postit__section">
          <textarea
            className="postit__notes"
            placeholder={
              isClient
                ? 'Observações do cliente (contato, contexto, repositório)…'
                : 'Anotações da demanda (branch, PR, pendências)…'
            }
            value={tag.notes}
            onChange={(e) => onUpdateNotes(tag.id, e.target.value)}
            rows={isClient ? 3 : 2}
          />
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
                  const dMs = d.sessions.reduce(
                    (acc, s) => acc + getSessionDurationMs(s, nowMs),
                    0
                  );
                  return (
                    <button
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
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="postit__section postit__sessions-wrap">
            <div className="postit__section-head">
              <span>Registro de tempo</span>
              <button
                type="button"
                className="postit__mini-add"
                onClick={() => onAddManualSession(tag.id, targetDateKey)}
                title={`Adicionar intervalo em ${formatDateShort(targetDateKey)}`}
              >
                <Plus size={12} /> horário manual
              </button>
            </div>

            <div className="postit__sessions">
              {orderedSessions.length === 0 && (
                <p className="postit__empty">
                  Nenhuma sessão registrada ainda. Clique em <strong>Iniciar</strong> ou adicione um horário manual.
                </p>
              )}
              {orderedSessions.map((session) => {
                const duration = getSessionDurationMs(session, nowMs);
                const isLive = session.endedAt === null;
                return (
                  <div
                    key={session.id}
                    className={`postit__session ${isLive ? 'postit__session--live' : ''}`}
                  >
                    <button
                      type="button"
                      className="postit__session-date"
                      onClick={() => {
                        onJumpToDate(session.dateKey);
                        onClose();
                      }}
                      title="Ir para esta linha no caderno"
                    >
                      <Calendar size={11} />
                      {formatDateShort(session.dateKey)}
                    </button>

                    <div className="postit__session-times">
                      <input
                        type="time"
                        className="postit__time-input"
                        value={formatTimeHHMM(session.startedAt)}
                        aria-label="Início"
                        onChange={(e) =>
                          handleTimeChange(
                            session.id,
                            session.dateKey,
                            'start',
                            e.target.value,
                            session.startedAt,
                            session.endedAt
                          )
                        }
                      />
                      <span className="postit__time-sep">→</span>
                      {isLive ? (
                        <button
                          type="button"
                          className="postit__time-now"
                          onClick={() => onPause(tag.id)}
                          title="Encerrar agora"
                        >
                          agora…
                        </button>
                      ) : (
                        <input
                          type="time"
                          className="postit__time-input"
                          value={formatTimeHHMM(session.endedAt)}
                          aria-label="Fim"
                          onChange={(e) =>
                            handleTimeChange(
                              session.id,
                              session.dateKey,
                              'end',
                              e.target.value,
                              session.startedAt,
                              session.endedAt
                            )
                          }
                        />
                      )}
                    </div>

                    <span className="postit__session-dur">
                      {formatDurationCompact(duration)}
                    </span>

                    <button
                      type="button"
                      className="postit__session-del"
                      onClick={() => onDeleteSession(tag.id, session.id)}
                      aria-label="Remover sessão"
                      title="Remover sessão"
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="postit__footer">
          {originDateKey ? (
            <button
              type="button"
              className="postit__link-btn"
              onClick={() => {
                onDetachFromLine(tag.id, originDateKey);
                onClose();
              }}
            >
              <Unlink size={12} /> Tirar desta linha
            </button>
          ) : (
            <span />
          )}

          {confirmDelete ? (
            <button
              type="button"
              className="postit__link-btn postit__link-btn--danger"
              onClick={() => {
                onDeleteTag(tag.id);
                onClose();
              }}
            >
              <Trash2 size={12} /> Confirmar exclusão
            </button>
          ) : (
            <button
              type="button"
              className="postit__link-btn"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={12} /> Excluir tag
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
