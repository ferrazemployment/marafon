import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Paperclip,
  Download,
  Upload,
  CalendarDays,
  Trash2,
  X,
  Clock,
  Tag as TagIcon,
} from 'lucide-react';
import type { DeskMood, NotebookState } from '../types';
import { getPaletteById } from '../lib/colors';
import {
  formatDurationCompact,
  formatMonthFull,
  formatMonthShort,
  formatTimeHHMM,
  getMonthKeyFromDateKey,
  getSessionDurationMs,
} from '../lib/date';

interface PaperclipDrawerProps {
  state: NotebookState;
  currentMonthKey: string;
  nowMs: number;
  onJumpMonth: (monthKey: string) => void;
  onJumpToday: () => void;
  onOpenTag: (tagId: string) => void;
  onChangeDeskMood: (mood: DeskMood) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onResetAll: () => void;
}

const MOOD_OPTIONS: Array<{ id: DeskMood; label: string; swatch: string }> = [
  { id: 'studio', label: 'Estúdio', swatch: '#22201e' },
  { id: 'wood', label: 'Madeira', swatch: '#3d2c20' },
  { id: 'graphite', label: 'Grafite', swatch: '#1e242b' },
];

export const PaperclipDrawer: React.FC<PaperclipDrawerProps> = ({
  state,
  currentMonthKey,
  nowMs,
  onJumpMonth,
  onJumpToday,
  onOpenTag,
  onChangeDeskMood,
  onExport,
  onImport,
  onResetAll,
}) => {
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      return;
    }
    const onOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const monthsWithEntries = useMemo(() => {
    const set = new Set<string>();
    for (const entry of Object.values(state.entries)) {
      if (entry.text.trim() || entry.tagIds.length > 0) {
        set.add(getMonthKeyFromDateKey(entry.dateKey));
      }
    }
    set.add(currentMonthKey);
    return Array.from(set).sort().reverse();
  }, [state.entries, currentMonthKey]);

  const allTags = useMemo(() => {
    return Object.values(state.tags).sort((a, b) => {
      const aLive = a.sessions.some((s) => s.endedAt === null) ? 1 : 0;
      const bLive = b.sessions.some((s) => s.endedAt === null) ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [state.tags]);

  const hasLiveTimer = allTags.some((t) => t.sessions.some((s) => s.endedAt === null));

  const tagUsageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of Object.values(state.entries)) {
      for (const tid of entry.tagIds) {
        map.set(tid, (map.get(tid) ?? 0) + 1);
      }
    }
    return map;
  }, [state.entries]);

  return (
    <div ref={panelRef} className="paperclip-wrap">
      <button
        type="button"
        className={`paperclip-btn ${open ? 'paperclip-btn--active' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="Abrir clipe de opções e backup"
        title="Folhas, demandas e backup"
      >
        <Paperclip size={18} strokeWidth={1.8} />
        {hasLiveTimer && <span className="paperclip-btn__live-dot" />}
      </button>

      {open && (
        <div className="drawer" role="dialog" aria-label="Menu do caderno">
          <div className="drawer__head">
            <div>
              <div className="drawer__brand">marafon</div>
              <div className="drawer__subtitle">{formatMonthFull(currentMonthKey)}</div>
            </div>
            <button
              type="button"
              className="drawer__close"
              onClick={() => setOpen(false)}
              aria-label="Fechar"
            >
              <X size={15} />
            </button>
          </div>

          {/* Months quick jump */}
          <div className="drawer__section">
            <div className="drawer__label-row">
              <span className="drawer__label">
                <CalendarDays size={12} /> Folhas (meses)
              </span>
              <button
                type="button"
                className="drawer__text-action"
                onClick={() => {
                  onJumpToday();
                  setOpen(false);
                }}
              >
                Ir para hoje
              </button>
            </div>
            <div className="drawer__months">
              {monthsWithEntries.map((mk) => (
                <button
                  key={mk}
                  type="button"
                  className={`drawer__month-chip ${mk === currentMonthKey ? 'drawer__month-chip--active' : ''}`}
                  onClick={() => {
                    onJumpMonth(mk);
                    setOpen(false);
                  }}
                >
                  {formatMonthShort(mk)}
                </button>
              ))}
            </div>
          </div>

          {/* Tags summary */}
          <div className="drawer__section">
            <div className="drawer__label-row">
              <span className="drawer__label">
                <TagIcon size={12} /> Demandas ({allTags.length})
              </span>
            </div>
            <div className="drawer__tags">
              {allTags.length === 0 && (
                <div className="drawer__empty">Nenhuma tag criada ainda.</div>
              )}
              {allTags.map((tag) => {
                const palette = getPaletteById(tag.colorId);
                const live = tag.sessions.some((s) => s.endedAt === null);
                const totalMs = tag.sessions.reduce(
                  (acc, s) => acc + getSessionDurationMs(s, nowMs),
                  0
                );
                const days = tagUsageCounts.get(tag.id) ?? 0;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    className="drawer__tag-row"
                    onClick={() => {
                      onOpenTag(tag.id);
                      setOpen(false);
                    }}
                  >
                    <span
                      className="drawer__tag-dot"
                      style={{ backgroundColor: palette.ink }}
                    />
                    <span className="drawer__tag-name" style={{ color: palette.ink }}>
                      {tag.name}
                    </span>
                    <span className="drawer__tag-meta">
                      {live && <span className="drawer__live-badge" />}
                      <Clock size={10} /> {formatDurationCompact(totalMs)}
                      {days > 0 ? ` · ${days}d` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desk surface mood */}
          <div className="drawer__section">
            <span className="drawer__label">Mesa</span>
            <div className="drawer__moods">
              {MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`drawer__mood-btn ${state.deskMood === opt.id ? 'drawer__mood-btn--active' : ''}`}
                  onClick={() => onChangeDeskMood(opt.id)}
                >
                  <span
                    className="drawer__mood-swatch"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Local cloud-free backup */}
          <div className="drawer__section drawer__section--backup">
            <div className="drawer__label-row">
              <span className="drawer__label">Backup local (sem nuvem)</span>
              <span className="drawer__saved">
                salvo {formatTimeHHMM(state.lastSavedAt)}
              </span>
            </div>
            <div className="drawer__backup-actions">
              <button type="button" className="drawer__action-btn" onClick={onExport}>
                <Download size={13} /> Exportar
              </button>
              <button
                type="button"
                className="drawer__action-btn"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={13} /> Importar
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImport(file);
                    setOpen(false);
                  }
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Danger zone */}
          <div className="drawer__footer">
            {confirmReset ? (
              <button
                type="button"
                className="drawer__reset drawer__reset--confirm"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                  setOpen(false);
                }}
              >
                <Trash2 size={12} /> Confirmar limpeza do caderno
              </button>
            ) : (
              <button
                type="button"
                className="drawer__reset"
                onClick={() => setConfirmReset(true)}
              >
                <Trash2 size={12} /> Limpar caderno
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
