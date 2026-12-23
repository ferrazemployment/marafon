import {
  Building2,
  CalendarDays,
  Clock,
  Download,
  FileDown,
  FileText,
  Link2,
  NotebookTabs,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Tag as TagIcon,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import React, { useMemo, useRef, useState } from "react";
import { getPaletteById } from "../lib/colors";
import { getDayEntryPreviewText } from "../lib/dayEntries";
import {
  formatDateShort,
  formatDurationCompact,
  formatMonthShort,
  formatTimeHHMM,
  getMonthKeyFromDateKey,
  getSessionDurationMs,
  getTodayDateKey,
} from "../lib/date";
import { TAG_DRAG_TYPE } from "../lib/tagDrag";
import type { DeskMood, NotebookState, Tag, TagStatus } from "../types";
import { getTagKind, TAG_STATUS_LABELS } from "../types";

interface SideMenuProps {
  state: NotebookState;
  currentMonthKey: string;
  activeFilterTagId: string | null;
  mobileOpen: boolean;
  onToggleMobile: () => void;
  onJumpMonth: (monthKey: string) => void;
  onJumpToday: () => void;
  onOpenNote: (dateKey: string) => void;
  onOpenTag: (tagId: string) => void;
  onDeleteTag: (tagId: string) => void;
  onAssignTag: (dateKey: string, tagId: string) => void;
  onFilterTag: (tagId: string | null) => void;
  onChangeDeskMood: (mood: DeskMood) => void;
  onExportJson: () => void;
  onExportPdf: () => void;
  onImport: (file: File) => void;
  onResetAll: () => void;
}

const MOOD_OPTIONS: Array<{ id: DeskMood; label: string; swatch: string }> = [
  { id: "light", label: "Light", swatch: "#f8f3e8" },
  { id: "dark", label: "Dark", swatch: "#202733" },
];

type SideTab = "tags" | "notes";

export const SideMenu: React.FC<SideMenuProps> = ({
  state,
  currentMonthKey,
  activeFilterTagId,
  mobileOpen,
  onToggleMobile,
  onJumpMonth,
  onJumpToday,
  onOpenNote,
  onOpenTag,
  onDeleteTag,
  onAssignTag,
  onFilterTag,
  onChangeDeskMood,
  onExportJson,
  onExportPdf,
  onImport,
  onResetAll,
}) => {
  const [tab, setTab] = useState<SideTab>("tags");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);
  const [linkDate, setLinkDate] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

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
    return Object.values(state.tags)
      .filter(
        (t) =>
          getTagKind(t) !== "dayOff" &&
          (!normalizedQuery || t.name.toLowerCase().includes(normalizedQuery)),
      )
      .sort((a, b) => {
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [state.tags, normalizedQuery]);

  const tagUsageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of Object.values(state.entries)) {
      for (const tid of entry.tagIds) {
        map.set(tid, (map.get(tid) ?? 0) + 1);
      }
    }
    return map;
  }, [state.entries]);

  const clientDemandCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tag of Object.values(state.tags)) {
      if (getTagKind(tag) === "demand" && tag.clientId) {
        map.set(tag.clientId, (map.get(tag.clientId) ?? 0) + 1);
      }
    }
    return map;
  }, [state.tags]);

  const allNotes = useMemo(() => {
    return Object.values(state.entries)
      .filter(
        (entry) => entry.text.trim().length > 0 || entry.tagIds.length > 0,
      )
      .filter((entry) => {
        if (activeFilterTagId) {
          const matches = entry.tagIds.some(
            (tid) =>
              tid === activeFilterTagId ||
              state.tags[tid]?.clientId === activeFilterTagId,
          );
          if (!matches) return false;
        }
        if (!normalizedQuery) return true;
        if (getDayEntryPreviewText(entry, state.tags).toLowerCase().includes(normalizedQuery)) return true;
        return entry.tagIds.some((tid) => {
          const t = state.tags[tid];
          if (!t) return false;
          if (t.name.toLowerCase().includes(normalizedQuery)) return true;
          const client = t.clientId ? state.tags[t.clientId] : undefined;
          return client
            ? client.name.toLowerCase().includes(normalizedQuery)
            : false;
        });
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [state.entries, state.tags, activeFilterTagId, normalizedQuery]);

  const totalTagsCount = Object.values(state.tags).filter((tag) => getTagKind(tag) !== "dayOff").length;
  const totalNotesCount = Object.values(state.entries).filter(
    (e) => e.text.trim().length > 0 || e.tagIds.length > 0,
  ).length;
  const clientTags = useMemo(
    () => allTags.filter((t) => getTagKind(t) === "client"),
    [allTags],
  );
  const demandTags = useMemo(
    () => allTags.filter((t) => getTagKind(t) === "demand"),
    [allTags],
  );

  const renderTagCard = (tag: Tag) => {
    const palette = getPaletteById(tag.colorId);
    const isClient = getTagKind(tag) === "client";
    const nestedClient =
      !isClient && tag.clientId ? state.tags[tag.clientId] : undefined;
    const nestedClientPalette = nestedClient
      ? getPaletteById(nestedClient.colorId)
      : null;
    const totalMs = isClient
      ? 0
      : tag.sessions.reduce((acc, s) => acc + getSessionDurationMs(s), 0);
    const days = tagUsageCounts.get(tag.id) ?? 0;
    const demandCount = clientDemandCounts.get(tag.id) ?? 0;
    const isFiltering = activeFilterTagId === tag.id;

    return (
      <div
        key={tag.id}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(TAG_DRAG_TYPE, tag.id);
          e.dataTransfer.effectAllowed = "copy";
        }}
        className={`sidemenu__tag-card ${isFiltering ? "sidemenu__tag-card--active" : ""} ${isClient ? "sidemenu__tag-card--client" : ""} ${!isClient && tag.status === "completed" ? "sidemenu__tag-card--done" : ""}`}
        style={
          {
            "--card-ink": palette.ink,
            "--card-bg": palette.pastel,
          } as React.CSSProperties
        }
      >
        <button
          type="button"
          className="sidemenu__tag-main"
          onClick={() => {
            onOpenTag(tag.id);
            if (mobileOpen) onToggleMobile();
          }}
        >
          <span
            className={`sidemenu__tag-dot ${isClient ? "sidemenu__tag-dot--square" : ""}`}
            style={{ backgroundColor: palette.ink }}
          />
          <span className="sidemenu__tag-info">
            <span className="sidemenu__tag-name-row">
              {nestedClient && nestedClientPalette && (
                <span
                  className="sidemenu__nested-client"
                  style={{
                    color: nestedClientPalette.ink,
                    borderColor: `${nestedClientPalette.ink}66`,
                    backgroundColor: "rgba(255,255,255,0.65)",
                  }}
                >
                  {nestedClient.name}
                </span>
              )}
              <span
                className="sidemenu__tag-name"
                style={{ color: palette.ink }}
              >
                {tag.name}
              </span>
            </span>
            <span className="sidemenu__tag-meta">
              {isClient ? (
                <>
                  <Building2 size={10} /> {demandCount}{" "}
                  {demandCount === 1 ? "demanda" : "demandas"}
                </>
              ) : (
                <>
                  <Clock size={10} /> {formatDurationCompact(totalMs)} · {days}{" "}
                  {days === 1 ? "dia" : "dias"}
                </>
              )}
            </span>
          </span>
        </button>
        <button
          type="button"
          className={`sidemenu__tag-filter ${isFiltering ? "sidemenu__tag-filter--on" : ""}`}
          onClick={() => onFilterTag(isFiltering ? null : tag.id)}
          title={
            isFiltering
              ? "Mostrar todas as linhas"
              : "Destacar linhas desta tag"
          }
          aria-label={isFiltering ? "Remover filtro" : "Destacar na folha"}
        >
          {isFiltering ? <X size={12} /> : <Search size={12} />}
        </button>
        <button
          type="button"
          className="sidemenu__tag-filter"
          title="Vincular a um dia"
          aria-label={`Vincular ${tag.name} a um dia`}
          onClick={() => {
            setLinkId(tag.id);
            setLinkDate(getTodayDateKey());
            setDeleteId(null);
          }}
        >
          <Link2 size={12} />
        </button>
        <button
          type="button"
          className="sidemenu__tag-filter"
          title={deleteId === tag.id ? "Confirmar exclusão" : "Excluir tag"}
          aria-label={
            deleteId === tag.id ? "Confirmar exclusão" : `Excluir ${tag.name}`
          }
          onClick={() => {
            if (deleteId === tag.id) {
              onDeleteTag(tag.id);
              setDeleteId(null);
            } else setDeleteId(tag.id);
            setLinkId(null);
          }}
        >
          {deleteId === tag.id ? "Confirmar" : <Trash2 size={12} />}
        </button>
        {linkId === tag.id && (
          <form
            className="sidemenu__link-date"
            draggable={false}
            onDragStart={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (linkDate) {
                onAssignTag(linkDate, tag.id);
                setLinkId(null);
              }
            }}
          >
            <input
              type="date"
              required
              aria-label="Dia para vincular"
              value={linkDate}
              onChange={(e) => setLinkDate(e.target.value)}
            />
            <button type="submit">Vincular</button>
            <button type="button" onClick={() => setLinkId(null)}>
              Cancelar
            </button>
          </form>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Mobile-only toggle button when panel is collapsed */}
      <button
        type="button"
        className="mobile-menu-toggle"
        onClick={onToggleMobile}
        aria-label={mobileOpen ? "Fechar menu lateral" : "Abrir menu lateral"}
      >
        {mobileOpen ? (
          <PanelRightClose size={17} />
        ) : (
          <PanelRightOpen size={17} />
        )}
      </button>

      {mobileOpen && (
        <div
          className="sidemenu-backdrop"
          onClick={onToggleMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidemenu sidemenu--${state.deskMood} ${mobileOpen ? "sidemenu--open" : ""}`}
        aria-label="Painel lateral do caderno"
      >
        {/* Top brand / today shortcut */}
        <div className="sidemenu__head">
          <div className="sidemenu__title-block">
            <span className="sidemenu__brand"><NotebookTabs size={20} strokeWidth={1.8} /> Meu caderno</span>
            <span className="sidemenu__saved">
              {`MARAFON · salvo ${formatTimeHHMM(state.lastSavedAt)}`}
            </span>
          </div>
          <button
            type="button"
            className="sidemenu__today-btn"
            onClick={() => {
              onJumpToday();
              if (mobileOpen) onToggleMobile();
            }}
          >
            Hoje
          </button>
        </div>

        {/* Months quick jump */}
        <div className="sidemenu__section">
          <div className="sidemenu__label">
            <CalendarDays size={12} /> Meses
          </div>
          <div className="sidemenu__months">
            {monthsWithEntries.map((mk) => (
              <button
                key={mk}
                type="button"
                className={`sidemenu__month-chip ${mk === currentMonthKey ? "sidemenu__month-chip--active" : ""}`}
                onClick={() => {
                  onJumpMonth(mk);
                  if (mobileOpen) onToggleMobile();
                }}
              >
                {formatMonthShort(mk)}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs: Tags / Anotações */}
        <div className="sidemenu__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "tags"}
            className={`sidemenu__tab ${tab === "tags" ? "sidemenu__tab--active" : ""}`}
            onClick={() => setTab("tags")}
          >
            <TagIcon size={12} /> Tags ({totalTagsCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "notes"}
            className={`sidemenu__tab ${tab === "notes" ? "sidemenu__tab--active" : ""}`}
            onClick={() => setTab("notes")}
          >
            <FileText size={12} /> Anotações ({totalNotesCount})
          </button>
        </div>

        {/* Search box */}
        <div className="sidemenu__search">
          <Search size={13} className="sidemenu__search-icon" />
          <input
            type="text"
            className="sidemenu__search-input"
            placeholder={
              tab === "tags" ? "Filtrar demandas…" : "Buscar anotações…"
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="sidemenu__search-clear"
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {activeFilterTagId && state.tags[activeFilterTagId] && (
          <div className="sidemenu__active-filter">
            <span>
              Filtrando: <strong>{state.tags[activeFilterTagId].name}</strong>
            </span>
            <button
              type="button"
              onClick={() => onFilterTag(null)}
              aria-label="Limpar filtro de tag"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {/* Scrollable content area */}
        <div className="sidemenu__scroll">
          {tab === "tags" ? (
            <div className="sidemenu__list">
              {allTags.length === 0 && (
                <div className="sidemenu__empty">
                  {normalizedQuery
                    ? "Nenhuma tag encontrada."
                    : "Nenhuma tag ainda. Clique no + de uma linha na folha."}
                </div>
              )}

              {clientTags.length > 0 && (
                <div className="sidemenu__group">
                  <div className="sidemenu__group-title">
                    <Building2 size={10} /> Clientes ({clientTags.length})
                  </div>
                  {clientTags.map(renderTagCard)}
                </div>
              )}

              {(Object.keys(TAG_STATUS_LABELS) as TagStatus[]).map((status) => {
                const items = demandTags.filter((tag) => tag.status === status);
                return (
                  <div className="sidemenu__group" key={status}>
                    <div className="sidemenu__group-title">
                      <Clock size={10} /> {TAG_STATUS_LABELS[status]} (
                      {items.length})
                    </div>
                    {items.map(renderTagCard)}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="sidemenu__list">
              {allNotes.length === 0 && (
                <div className="sidemenu__empty">
                  {normalizedQuery
                    ? "Nenhuma anotação encontrada."
                    : "Suas anotações aparecerão aqui conforme você escrever."}
                </div>
              )}

              {allNotes.map((entry) => (
                <button
                  key={entry.dateKey}
                  type="button"
                  className="sidemenu__note-card"
                  onClick={() => {
                    onOpenNote(entry.dateKey);
                    if (mobileOpen) onToggleMobile();
                  }}
                >
                  <div className="sidemenu__note-top">
                    <span className="sidemenu__note-date">
                      {formatDateShort(entry.dateKey)}
                    </span>
                    <span className="sidemenu__note-open">abrir</span>
                  </div>
                  {getDayEntryPreviewText(entry, state.tags) ? (
                    <p className="sidemenu__note-text">{getDayEntryPreviewText(entry, state.tags)}</p>
                  ) : (
                    <p className="sidemenu__note-text sidemenu__note-text--empty">
                      (somente tags)
                    </p>
                  )}
                  {entry.tagIds.length > 0 && (
                    <div className="sidemenu__note-tags">
                      {entry.tagIds.map((tid) => {
                        const tag = state.tags[tid];
                        if (!tag) return null;
                        const palette = getPaletteById(tag.colorId);
                        return (
                          <span
                            key={tid}
                            className="sidemenu__mini-tag"
                            style={{
                              color: palette.ink,
                              backgroundColor: palette.pastel,
                            }}
                          >
                            {tag.name}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer: theme mood, backup local, clear */}
        <div className="sidemenu__footer">
          <div className="sidemenu__moods">
            {MOOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`sidemenu__mood-btn ${state.deskMood === opt.id ? "sidemenu__mood-btn--active" : ""}`}
                onClick={() => onChangeDeskMood(opt.id)}
                title={`Tema ${opt.label}`}
              >
                <span
                  className="sidemenu__mood-swatch"
                  style={{ backgroundColor: opt.swatch }}
                />
                {opt.label}
              </button>
            ))}
          </div>

          <div className="sidemenu__backup">
            <button
              type="button"
              className="sidemenu__backup-btn"
              onClick={onExportJson}
              title="Baixar backup completo em JSON"
            >
              <Download size={12} /> JSON
            </button>
            <button
              type="button"
              className="sidemenu__backup-btn sidemenu__backup-btn--pdf"
              onClick={onExportPdf}
              title="Gerar relatório PDF com horas por demanda"
            >
              <FileDown size={12} /> PDF
            </button>
            <button
              type="button"
              className="sidemenu__backup-btn sidemenu__backup-btn--full"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={12} /> Importar backup JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImport(file);
                e.target.value = "";
              }}
            />
          </div>

          <div className="sidemenu__reset-row">
            {confirmReset ? (
              <button
                type="button"
                className="sidemenu__reset sidemenu__reset--confirm"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
              >
                <Trash2 size={11} /> Confirmar limpeza
              </button>
            ) : (
              <button
                type="button"
                className="sidemenu__reset"
                onClick={() => setConfirmReset(true)}
              >
                <Trash2 size={11} /> Limpar caderno
              </button>
            )}
          </div>
        </div>
      </aside>

    </>
  );
};
