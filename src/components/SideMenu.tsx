import { Button } from './Button';
import { TutorialPointer } from './TutorialPointer';
import {
  Building2,
  CalendarDays,
  Clock,
  Download,
  FileDown,
  FileText,
  NotebookTabs,
  Search,
  Tag as TagIcon,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { getPaletteById } from "../lib/colors";
import { getDayEntryPreviewText } from "../lib/dayEntries";
import {
  formatDateShort,
  formatDurationCompact,
  formatMonthShort,
  formatTimeHHMM,
  getMonthKeyFromDateKey,
  getSessionDurationMs,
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
  onOpenDiary: () => void;
  onOpenNotebook: () => void;
  diaryOpen: boolean;
  onJumpToday: () => void;
  onOpenNote: (dateKey: string) => void;
  onOpenTag: (tagId: string) => void;
  onFilterTag: (tagId: string | null) => void;
  onChangeDeskMood: (mood: DeskMood) => void;
  onExportJson: () => void;
  onExportPdf: () => void;
  onImport: (file: File) => void;
  onResetAll: () => void;
  onStartTutorial: () => void;
  tutorialStep?: 'menu' | 'editOpen' | 'search' | 'filter' | 'json' | 'pdf' | 'import' | 'clean' | 'race' | 'raceWatching' | null;
  tutorialTag?: string | null;
  onTutorialNext?: () => void;
  onTutorialSearch?: () => void;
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
  onOpenDiary,
  onOpenNotebook,
  diaryOpen,
  onJumpToday,
  onOpenNote,
  onOpenTag,
  onFilterTag,
  onChangeDeskMood,
  onExportJson,
  onExportPdf,
  onImport,
  onResetAll,
  onStartTutorial,
  tutorialStep,
  tutorialTag,
  onTutorialNext,
  onTutorialSearch,
}) => {
  const [tab, setTab] = useState<SideTab>("tags");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [panel, setPanel] = useState<'meses' | 'tags' | 'notes' | 'arquivo' | null>(null);
  useEffect(() => {
    if (tutorialStep === 'editOpen' || tutorialStep === 'search') { setSearchQuery(''); setTab('tags'); setPanel('tags'); }
    else if (tutorialStep === 'filter') { setTab('tags'); setPanel('tags'); }
    else if (tutorialStep === 'json' || tutorialStep === 'pdf' || tutorialStep === 'import' || tutorialStep === 'clean') setPanel('arquivo');
    else if (tutorialStep === 'race' || tutorialStep === 'raceWatching') setPanel(null);
    else if (tutorialStep === 'menu') setPanel(null);
  }, [tutorialStep]);
  const [showWelcome, setShowWelcome] = useState(() => {
    try { return localStorage.getItem('marafon_welcome_seen_v1') !== '1'; }
    catch { return false; }
  });
  const closeWelcome = () => {
    setShowWelcome(false);
    try { localStorage.setItem('marafon_welcome_seen_v1', '1'); } catch { /* Storage can be unavailable. */ }
  };
  useEffect(() => {
    if (!showWelcome) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') closeWelcome(); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [showWelcome]);
  useEffect(() => {
    if (!panel) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setPanel(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [panel]);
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
        draggable={!isClient}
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
        <Button
          type="button"
          className={`sidemenu__tag-main ${tutorialStep === 'editOpen' && tag.id === tutorialTag ? 'tutorial-highlight' : ''}`}
          disabled={tutorialStep === 'editOpen' && tag.id !== tutorialTag}
          onClick={() => {
            onOpenTag(tag.id);
            setPanel(null);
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
        </Button>
        <Button
          type="button"
          className={`sidemenu__tag-filter ${isFiltering ? "sidemenu__tag-filter--on" : ""} ${tutorialStep === 'filter' && !isFiltering ? 'tutorial-highlight' : ''}`}
          onClick={() => onFilterTag(isFiltering ? null : tag.id)}
          title={
            isFiltering
              ? "Mostrar todas as linhas"
              : "Destacar linhas desta tag"
          }
          aria-label={isFiltering ? "Remover filtro" : "Destacar na folha"}
        >
          {isFiltering ? <X size={12} /> : <Search size={12} />}
        </Button>
      </div>
    );
  };

  return (
    <>
      <nav className="topmenu" aria-label="Menu principal">
        <div className="brand-mark topmenu__brand" aria-label="MARAFON"><span className="brand-mark__text">MARAFON</span><span className="brand-mark__bar" aria-hidden="true" /></div>
        {([['meses', 'Caderno'], ['tags', 'Tags'], ['notes', 'Anotações'], ['arquivo', 'Arquivo']] as const).map(([id, label]) => (
          <Button key={id} className="topmenu__item" aria-haspopup="dialog" onClick={() => { if (id === 'meses' && diaryOpen) { onOpenNotebook(); setPanel(null); return; } setPanel(id); if (id === 'tags' || id === 'notes') setTab(id); }}>{label}</Button>
        ))}
        <Button className="topmenu__item" onClick={onOpenDiary}>Diário</Button>
        <Button className="topmenu__item" aria-haspopup="dialog" onClick={() => setShowWelcome(true)}>Ajuda</Button>
        <span className="topmenu__saved">Salvo {formatTimeHHMM(state.lastSavedAt)}</span>
      </nav>
      {tutorialStep === 'menu' && <div className="welcome-backdrop"><section className="welcome-card" role="dialog" aria-modal="true" aria-labelledby="tutorial-menu-title">
        <h2 id="tutorial-menu-title">O menu do caderno</h2>
        <p>No topo, Caderno reúne os meses; Tags organiza clientes e demandas; Anotações encontra registros; e Arquivo reúne backups, relatório e aparência. Ajuda abre este passeio.</p>
        <Button variant="primary" onClick={onTutorialNext}>Conhecer as tags</Button>
      </section></div>}
      {showWelcome && <div className="welcome-backdrop" onMouseDown={closeWelcome}>
        <section className="welcome-card" role="dialog" aria-modal="true" aria-labelledby="welcome-title" aria-describedby="welcome-description" onMouseDown={(event) => event.stopPropagation()}>
          <div className="welcome-card__head"><span>MARAFON · AJUDA</span><Button className="welcome-card__close" onClick={closeWelcome} aria-label="Fechar"><X size={18} /></Button></div>
          <h2 id="welcome-title">Conheça o caderno</h2>
          <p id="welcome-description">Bem-vindo ao Marafon! Aqui você pode organizar suas demandas, anotações e horas em um só caderno.</p>
          <p>Vamos começar pela anotação de um dia e pela criação de uma demanda. Você pode interromper o passeio e reiniciá-lo pelo menu Ajuda.</p>
          <div className="welcome-card__actions"><Button variant="primary" onClick={() => { closeWelcome(); onStartTutorial(); }} autoFocus>Começar passeio</Button><Button variant="ghost" onClick={closeWelcome}>Agora não</Button></div>
        </section>
      </div>}
      {panel && <div className="menu-modal-backdrop" onMouseDown={() => setPanel(null)}>
      <aside
        className={`sidemenu menu-modal menu-modal--${panel}`}
        role="dialog" aria-modal="true" aria-label={panel === 'meses' ? 'Caderno' : panel === 'tags' ? 'Tags' : panel === 'notes' ? 'Anotações' : 'Arquivo'}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="menu-modal__title"><strong>{panel === 'meses' ? 'Caderno' : panel === 'tags' ? 'Tags' : panel === 'notes' ? 'Anotações' : 'Arquivo e aparência'}</strong><Button className="menu-modal__close" onClick={() => setPanel(null)} aria-label="Fechar"><X size={18}/></Button></div>
        {/* Top brand / today shortcut */}
        <div className="sidemenu__head">
          <div className="sidemenu__title-block">
            <span className="sidemenu__brand"><NotebookTabs size={20} strokeWidth={1.8} /> Meu caderno</span>
            <span className="sidemenu__saved">
              {`MARAFON · salvo ${formatTimeHHMM(state.lastSavedAt)}`}
            </span>
          </div>
          <Button
            type="button"
            className="sidemenu__today-btn"
            onClick={() => {
              onJumpToday();
              setPanel(null);
              if (mobileOpen) onToggleMobile();
            }}
          >
            Hoje
          </Button>
        </div>

        {/* Months quick jump */}
        <div className="sidemenu__section">
          <div className="sidemenu__label">
            <CalendarDays size={12} /> Meses
          </div>
          <div className="sidemenu__months">
            {monthsWithEntries.map((mk) => (
              <Button
                key={mk}
                type="button"
                className={`sidemenu__month-chip ${mk === currentMonthKey ? "sidemenu__month-chip--active" : ""}`}
                onClick={() => {
                  onJumpMonth(mk);
                  setPanel(null);
                  if (mobileOpen) onToggleMobile();
                }}
              >
                {formatMonthShort(mk)}
              </Button>
            ))}
          </div>
        </div>

        {/* Tabs: Tags / Anotações */}
        <div className="sidemenu__tabs" role="tablist">
          <Button
            type="button"
            role="tab"
            aria-selected={tab === "tags"}
            className={`sidemenu__tab ${tab === "tags" ? "sidemenu__tab--active" : ""}`}
            onClick={() => setTab("tags")}
          >
            <TagIcon size={12} /> Tags ({totalTagsCount})
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={tab === "notes"}
            className={`sidemenu__tab ${tab === "notes" ? "sidemenu__tab--active" : ""}`}
            onClick={() => setTab("notes")}
          >
            <FileText size={12} /> Anotações ({totalNotesCount})
          </Button>
        </div>

        {/* Search box */}
        <div className="sidemenu__search">
          <Search size={13} className="sidemenu__search-icon" />
          <input
            type="text"
            className={`sidemenu__search-input ${tutorialStep === 'search' ? 'tutorial-highlight' : ''}`}
            placeholder={
              tab === "tags" ? "Filtrar demandas…" : "Buscar anotações…"
            }
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); if (e.target.value.trim()) onTutorialSearch?.(); }}
          />
          {searchQuery && (
            <Button
              type="button"
              className="sidemenu__search-clear"
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
            >
              <X size={12} />
            </Button>
          )}
        </div>
        {(tutorialStep === 'editOpen' || tutorialStep === 'search' || tutorialStep === 'filter') && <div className="tutorial-note"><TutorialPointer message={tutorialStep === 'editOpen' ? 'Abra a demanda destacada para editá-la.' : tutorialStep === 'search' ? 'Digite parte do nome para buscar uma tag.' : 'Use a lupa de uma tag para destacar suas linhas no caderno.'} /></div>}

        {activeFilterTagId && state.tags[activeFilterTagId] && (
          <div className="sidemenu__active-filter">
            <span>
              Filtrando: <strong>{state.tags[activeFilterTagId].name}</strong>
            </span>
            <Button
              type="button"
              onClick={() => onFilterTag(null)}
              aria-label="Limpar filtro de tag"
            >
              <X size={12} />
            </Button>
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
                <Button
                  key={entry.dateKey}
                  type="button"
                  className="sidemenu__note-card"
                  onClick={() => {
                    onOpenNote(entry.dateKey);
                    setPanel(null);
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
                </Button>
              ))}
            </div>
          )}
        </div>

        {/* Footer: theme mood, backup local, clear */}
        <div className="sidemenu__footer">
          {(tutorialStep === 'json' || tutorialStep === 'pdf' || tutorialStep === 'import') && <div className="tutorial-note"><TutorialPointer message={tutorialStep === 'json' ? 'JSON baixa um backup completo do caderno.' : tutorialStep === 'pdf' ? 'PDF permite escolher os meses do relatório de demandas e horas.' : 'Importar substitui o caderno atual pelo arquivo. Exporte um backup antes.'} /><Button className="tutorial-skip" onClick={onTutorialNext}>{tutorialStep === 'import' ? 'Continuar' : 'Pular etapa'}</Button></div>}
          <div className="sidemenu__moods">
            {MOOD_OPTIONS.map((opt) => (
              <Button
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
              </Button>
            ))}
          </div>

          <div className="sidemenu__backup">
            <Button
              type="button"
              className={`sidemenu__backup-btn ${tutorialStep === 'json' ? 'tutorial-highlight' : ''}`}
              onClick={() => { onExportJson(); if (tutorialStep === 'json') onTutorialNext?.(); }}
              title="Baixar backup completo em JSON"
            >
              <Download size={12} /> JSON
            </Button>
            <Button
              type="button"
              className={`sidemenu__backup-btn sidemenu__backup-btn--pdf ${tutorialStep === 'pdf' ? 'tutorial-highlight' : ''}`}
              onClick={() => { onExportPdf(); if (tutorialStep === 'pdf') onTutorialNext?.(); }}
              title="Gerar relatório PDF com horas por demanda"
            >
              <FileDown size={12} /> PDF
            </Button>
            <Button
              type="button"
              className={`sidemenu__backup-btn sidemenu__backup-btn--full ${tutorialStep === 'import' ? 'tutorial-highlight' : ''}`}
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={12} /> Importar backup JSON
            </Button>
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

          {tutorialStep === 'clean' && <div className="tutorial-note"><TutorialPointer message="Limpar caderno apaga todas as anotações, demandas e horas. Sem backup, a limpeza é irreversível." /><Button className="tutorial-skip" onClick={onTutorialNext}>Continuar sem limpar</Button></div>}
          <div className="sidemenu__reset-row">
            {confirmReset ? (
              <Button
                type="button"
                className="sidemenu__reset sidemenu__reset--confirm"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
              >
                <Trash2 size={11} /> Confirmar limpeza
              </Button>
            ) : (
              <Button
                type="button"
                className={`sidemenu__reset ${tutorialStep === 'clean' ? 'tutorial-highlight' : ''}`}
                onClick={() => setConfirmReset(true)}
              >
                <Trash2 size={11} /> Limpar caderno
              </Button>
            )}
          </div>
        </div>
      </aside>
      </div>}

    </>
  );
};
