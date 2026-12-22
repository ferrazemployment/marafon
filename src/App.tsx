import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DeskMood, NotebookState, Tag } from './types';
import { getTagKind } from './types';
import { pickRandomColorId } from './lib/colors';
import {
  STORAGE_KEY,
  createEmptyState,
  createId,
  exportStateAsJson,
  loadState,
  saveState,
  validateNotebookState,
} from './lib/storage';
import { exportReportAsPdf } from './lib/pdf';
import {
  applyHHMMToDateKey,
  getCurrentMonthKey,
  getMonthKeyFromDateKey,
  getTodayDateKey,
  pad2,
  shiftDateKey,
  shiftMonthKey,
} from './lib/date';
import { NotebookSheet } from './components/NotebookSheet';
import { PostItModal } from './components/PostItModal';
import { DayNoteModal } from './components/DayNoteModal';
import { SideMenu } from './components/SideMenu';

interface ActiveModal {
  tagId: string;
  originDateKey: string | null;
}

const AZURE_SPRINT_URL = 'https://dev.azure.com/Lab21/J3F/_sprints/taskboard/SUSTENCAO/J3F';

export const App: React.FC = () => {
  const [state, setState] = useState<NotebookState>(() => loadState());
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [pageTurnDir, setPageTurnDir] = useState<'next' | 'prev' | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal | null>(null);
  const [activeNoteDateKey, setActiveNoteDateKey] = useState<string | null>(null);
  const [activeFilterTagId, setActiveFilterTagId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pulsedDateKey, setPulsedDateKey] = useState<string | null>(null);
  const [azureAlertTagName, setAzureAlertTagName] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const turnTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Persist every state change locally (zero cloud, zero server)
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Cross-tab sync when opened in multiple tabs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = validateNotebookState(JSON.parse(e.newValue));
        if (parsed) setState(parsed);
      } catch {
        // Ignore malformed external writes
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Tick every second only while at least one demand stopwatch is actively running
  const hasRunningTimer = Object.values(state.tags).some(
    (tag) => getTagKind(tag) === 'demand' && tag.sessions.some((s) => s.endedAt === null)
  );
  useEffect(() => {
    if (!hasRunningTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunningTimer]);

  const updateState = useCallback((updater: (prev: NotebookState) => NotebookState) => {
    setState((prev) => {
      const next = updater(prev);
      return { ...next, lastSavedAt: new Date().toISOString() };
    });
  }, []);

  const handleTurnPage = useCallback((dir: 'next' | 'prev') => {
    if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
    setPageTurnDir(dir);
    window.setTimeout(() => {
      setMonthKey((cur) => shiftMonthKey(cur, dir === 'next' ? 1 : -1));
    }, 110);
    turnTimerRef.current = window.setTimeout(() => {
      setPageTurnDir(null);
    }, 300);
  }, []);

  // Keyboard shortcuts for switching months (Alt+ArrowLeft/Right or PageUp/PageDown)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (activeModal || activeNoteDateKey) return;
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleTurnPage('prev');
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleTurnPage('next');
      } else if (e.key === 'PageUp') {
        e.preventDefault();
        handleTurnPage('prev');
      } else if (e.key === 'PageDown') {
        e.preventDefault();
        handleTurnPage('next');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, activeNoteDateKey, handleTurnPage]);

  const handleJumpToDate = useCallback((dateKey: string) => {
    const targetMonth = getMonthKeyFromDateKey(dateKey);
    setMonthKey(targetMonth);
    setPulsedDateKey(dateKey);
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setPulsedDateKey(null), 1900);
  }, []);

  const handleJumpToday = useCallback(() => {
    handleJumpToDate(getTodayDateKey());
  }, [handleJumpToDate]);

  const handleOpenNoteModal = useCallback(
    (dateKey: string) => {
      setMonthKey(getMonthKeyFromDateKey(dateKey));
      setActiveNoteDateKey(dateKey);
    },
    []
  );

  const handleNavigateNoteDay = useCallback((deltaDays: number) => {
    setActiveNoteDateKey((current) => {
      if (!current) return null;
      const next = shiftDateKey(current, deltaDays);
      setMonthKey(getMonthKeyFromDateKey(next));
      return next;
    });
  }, []);

  const handleChangeLineText = useCallback(
    (dateKey: string, text: string) => {
      updateState((prev) => {
        const existing = prev.entries[dateKey];
        const tagIds = existing?.tagIds ?? [];
        const nextEntries = { ...prev.entries };
        if (!text && tagIds.length === 0) {
          delete nextEntries[dateKey];
        } else {
          nextEntries[dateKey] = {
            dateKey,
            text,
            tagIds,
            updatedAt: new Date().toISOString(),
          };
        }
        return { ...prev, entries: nextEntries };
      });
    },
    [updateState]
  );

  const handleClearLine = useCallback(
    (dateKey: string) => {
      updateState((prev) => {
        if (!prev.entries[dateKey]) return prev;
        const nextEntries = { ...prev.entries };
        delete nextEntries[dateKey];
        return { ...prev, entries: nextEntries };
      });
      showToast('Linha limpa');
    },
    [updateState, showToast]
  );

  const handleAssignTag = useCallback(
    (dateKey: string, tagId: string) => {
      updateState((prev) => {
        const existing = prev.entries[dateKey] ?? {
          dateKey,
          text: '',
          tagIds: [],
          updatedAt: new Date().toISOString(),
        };
        if (existing.tagIds.includes(tagId)) return prev;
        return {
          ...prev,
          entries: {
            ...prev.entries,
            [dateKey]: {
              ...existing,
              tagIds: [...existing.tagIds, tagId],
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [updateState]
  );

  const handleCreateAndAssignTag = useCallback(
    (
      dateKey: string,
      name: string,
      colorId: string,
      clientId?: string,
      newClientName?: string
    ) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const newTagId = createId('tag');
      const nowIso = new Date().toISOString();

      updateState((prev) => {
        const nextTags = { ...prev.tags };
        let resolvedClientId = clientId;

        if (newClientName && newClientName.trim()) {
          const cleanClient = newClientName.trim();
          const existingClient = Object.values(nextTags).find(
            (t) =>
              getTagKind(t) === 'client' &&
              t.name.trim().toLowerCase() === cleanClient.toLowerCase()
          );
          if (existingClient) {
            resolvedClientId = existingClient.id;
          } else {
            const newClientId = createId('cli');
            const clientColorId = pickRandomColorId(
              Object.values(nextTags)
                .map((t) => t.colorId)
                .concat(colorId)
            );
            nextTags[newClientId] = {
              id: newClientId,
              name: cleanClient,
              kind: 'client',
              colorId: clientColorId,
              status: 'paused',
              notes: '',
              createdAt: nowIso,
              sessions: [],
            };
            resolvedClientId = newClientId;
          }
        }

        const newTag: Tag = {
          id: newTagId,
          name: cleanName,
          kind: 'demand',
          clientId: resolvedClientId,
          colorId,
          status: 'paused',
          notes: '',
          createdAt: nowIso,
          sessions: [],
        };
        nextTags[newTagId] = newTag;

        const existing = prev.entries[dateKey] ?? {
          dateKey,
          text: '',
          tagIds: [],
          updatedAt: nowIso,
        };
        return {
          ...prev,
          tags: nextTags,
          entries: {
            ...prev.entries,
            [dateKey]: {
              ...existing,
              tagIds: [...existing.tagIds, newTagId],
              updatedAt: nowIso,
            },
          },
        };
      });
      setActiveModal({ tagId: newTagId, originDateKey: dateKey });
    },
    [updateState]
  );

  const handleSetDemandClient = useCallback(
    (demandTagId: string, clientId: string | undefined) => {
      updateState((prev) => {
        const tag = prev.tags[demandTagId];
        if (!tag || getTagKind(tag) !== 'demand') return prev;
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [demandTagId]: { ...tag, clientId },
          },
        };
      });
    },
    [updateState]
  );

  const handleCreateAndSetClient = useCallback(
    (demandTagId: string, clientName: string) => {
      const cleanClient = clientName.trim();
      if (!cleanClient) return;
      const nowIso = new Date().toISOString();
      updateState((prev) => {
        const demand = prev.tags[demandTagId];
        if (!demand || getTagKind(demand) !== 'demand') return prev;
        const existingClient = Object.values(prev.tags).find(
          (t) =>
            getTagKind(t) === 'client' &&
            t.name.trim().toLowerCase() === cleanClient.toLowerCase()
        );
        const nextTags = { ...prev.tags };
        let clientId: string;
        if (existingClient) {
          clientId = existingClient.id;
        } else {
          clientId = createId('cli');
          const clientColorId = pickRandomColorId(
            Object.values(nextTags).map((t) => t.colorId)
          );
          nextTags[clientId] = {
            id: clientId,
            name: cleanClient,
            kind: 'client',
            colorId: clientColorId,
            status: 'paused',
            notes: '',
            createdAt: nowIso,
            sessions: [],
          };
        }
        nextTags[demandTagId] = { ...demand, clientId };
        return { ...prev, tags: nextTags };
      });
      showToast('Cliente vinculado');
    },
    [updateState, showToast]
  );

  const handleStartOrResume = useCallback(
    (tagId: string, dateKey: string) => {
      const nowIso = new Date().toISOString();
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        if (tag.sessions.some((s) => s.endedAt === null)) return prev;
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [tagId]: {
              ...tag,
              status: 'active',
              sessions: [
                ...tag.sessions,
                {
                  id: createId('sess'),
                  dateKey,
                  startedAt: nowIso,
                  endedAt: null,
                },
              ],
            },
          },
        };
      });
      setNowMs(Date.now());
    },
    [updateState]
  );

  const handlePause = useCallback(
    (tagId: string) => {
      const nowIso = new Date().toISOString();
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [tagId]: {
              ...tag,
              status: 'paused',
              sessions: tag.sessions.map((s) =>
                s.endedAt === null ? { ...s, endedAt: nowIso } : s
              ),
            },
          },
        };
      });
    },
    [updateState]
  );

  const handleComplete = useCallback(
    (tagId: string) => {
      const target = state.tags[tagId];
      if (!target || getTagKind(target) === 'client') return;
      const tagName = target.name;
      const nowIso = new Date().toISOString();
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag || getTagKind(tag) === 'client') return prev;
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [tagId]: {
              ...tag,
              status: 'completed',
              sessions: tag.sessions.map((s) =>
                s.endedAt === null ? { ...s, endedAt: nowIso } : s
              ),
            },
          },
        };
      });
      setAzureAlertTagName(tagName);
    },
    [state.tags, updateState]
  );

  const handleReopen = useCallback(
    (tagId: string, dateKey: string) => {
      const nowIso = new Date().toISOString();
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        const alreadyRunning = tag.sessions.some((s) => s.endedAt === null);
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [tagId]: {
              ...tag,
              status: 'active',
              sessions: alreadyRunning
                ? tag.sessions
                : [
                    ...tag.sessions,
                    {
                      id: createId('sess'),
                      dateKey,
                      startedAt: nowIso,
                      endedAt: null,
                    },
                  ],
            },
          },
        };
      });
      setNowMs(Date.now());
      showToast('Demanda reaberta');
    },
    [updateState, showToast]
  );

  const handleUpdateNotes = useCallback(
    (tagId: string, notes: string) => {
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        return {
          ...prev,
          tags: { ...prev.tags, [tagId]: { ...tag, notes } },
        };
      });
    },
    [updateState]
  );

  const handleRenameTag = useCallback(
    (tagId: string, name: string) => {
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        return {
          ...prev,
          tags: { ...prev.tags, [tagId]: { ...tag, name } },
        };
      });
    },
    [updateState]
  );

  const handleAddManualSession = useCallback(
    (tagId: string, dateKey: string) => {
      const now = new Date();
      const endH = pad2(now.getHours());
      const endM = pad2(now.getMinutes());
      const startDate = new Date(now.getTime() - 30 * 60 * 1000);
      const startH = pad2(startDate.getHours());
      const startM = pad2(startDate.getMinutes());
      const startedAt = applyHHMMToDateKey(dateKey, `${startH}:${startM}`) ?? now.toISOString();
      const endedAt = applyHHMMToDateKey(dateKey, `${endH}:${endM}`) ?? now.toISOString();

      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [tagId]: {
              ...tag,
              sessions: [
                ...tag.sessions,
                {
                  id: createId('sess'),
                  dateKey,
                  startedAt,
                  endedAt,
                },
              ],
            },
          },
        };
      });
    },
    [updateState]
  );

  const handleUpdateSession = useCallback(
    (tagId: string, sessionId: string, startedAt: string, endedAt: string | null) => {
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [tagId]: {
              ...tag,
              sessions: tag.sessions.map((s) =>
                s.id === sessionId ? { ...s, startedAt, endedAt } : s
              ),
            },
          },
        };
      });
    },
    [updateState]
  );

  const handleDeleteSession = useCallback(
    (tagId: string, sessionId: string) => {
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        const remaining = tag.sessions.filter((s) => s.id !== sessionId);
        const stillLive = remaining.some((s) => s.endedAt === null);
        return {
          ...prev,
          tags: {
            ...prev.tags,
            [tagId]: {
              ...tag,
              status: !stillLive && tag.status === 'active' ? 'paused' : tag.status,
              sessions: remaining,
            },
          },
        };
      });
    },
    [updateState]
  );

  const handleDetachFromLine = useCallback(
    (tagId: string, dateKey: string) => {
      updateState((prev) => {
        const entry = prev.entries[dateKey];
        if (!entry) return prev;
        const nextTagIds = entry.tagIds.filter((id) => id !== tagId);
        const nextEntries = { ...prev.entries };
        if (!entry.text.trim() && nextTagIds.length === 0) {
          delete nextEntries[dateKey];
        } else {
          nextEntries[dateKey] = {
            ...entry,
            tagIds: nextTagIds,
            updatedAt: new Date().toISOString(),
          };
        }
        return { ...prev, entries: nextEntries };
      });
    },
    [updateState]
  );

  const handleDeleteTag = useCallback(
    (tagId: string) => {
      updateState((prev) => {
        const nextTags: typeof prev.tags = {};
        for (const [id, tag] of Object.entries(prev.tags)) {
          if (id === tagId) continue;
          // If deleting a client tag, detach it from any demands that referenced it
          nextTags[id] = tag.clientId === tagId ? { ...tag, clientId: undefined } : tag;
        }
        const nextEntries: typeof prev.entries = {};
        for (const [dk, entry] of Object.entries(prev.entries)) {
          const filtered = entry.tagIds.filter((id) => id !== tagId);
          if (entry.text.trim() || filtered.length > 0) {
            nextEntries[dk] = { ...entry, tagIds: filtered };
          }
        }
        return { ...prev, tags: nextTags, entries: nextEntries };
      });
      setActiveFilterTagId((cur) => (cur === tagId ? null : cur));
      showToast('Tag excluída');
    },
    [updateState, showToast]
  );

  const handleChangeDeskMood = useCallback(
    (mood: DeskMood) => {
      updateState((prev) => ({ ...prev, deskMood: mood }));
    },
    [updateState]
  );

  const handleExport = useCallback(() => {
    exportStateAsJson(state);
    showToast('Backup JSON baixado');
  }, [state, showToast]);

  const handleExportPdf = useCallback(() => {
    const opened = exportReportAsPdf(state, monthKey);
    if (!opened) {
      showToast('Permita pop-ups para gerar o PDF');
      return;
    }
    showToast('Relatório PDF pronto para salvar');
  }, [state, monthKey, showToast]);

  const handleImport = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const validated = validateNotebookState(parsed);
          if (!validated) {
            showToast('Arquivo de backup inválido');
            return;
          }
          setState(validated);
          showToast('Backup restaurado');
        } catch {
          showToast('Não foi possível ler o arquivo');
        }
      };
      reader.readAsText(file, 'utf-8');
    },
    [showToast]
  );

  const handleResetAll = useCallback(() => {
    setState((prev) => createEmptyState(prev.deskMood));
    setActiveModal(null);
    setActiveNoteDateKey(null);
    setActiveFilterTagId(null);
    showToast('Caderno limpo');
  }, [showToast]);

  const activeTag = activeModal ? state.tags[activeModal.tagId] : null;

  const allClients = useMemo(
    () =>
      Object.values(state.tags)
        .filter((t) => getTagKind(t) === 'client')
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [state.tags]
  );

  const activeClientDemands = useMemo(() => {
    if (!activeTag || getTagKind(activeTag) !== 'client') return [];
    return Object.values(state.tags)
      .filter((t) => getTagKind(t) === 'demand' && t.clientId === activeTag.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [activeTag, state.tags]);

  return (
    <div className="app-shell">
      <main className="page-area">
        <NotebookSheet
          monthKey={monthKey}
          entries={state.entries}
          tags={state.tags}
          nowMs={nowMs}
          pageTurnDir={pageTurnDir}
          pulsedDateKey={pulsedDateKey}
          activeFilterTagId={activeFilterTagId}
          onChangeLineText={handleChangeLineText}
          onAssignTag={handleAssignTag}
          onCreateAndAssignTag={handleCreateAndAssignTag}
          onOpenTag={(tagId, dateKey) => setActiveModal({ tagId, originDateKey: dateKey })}
          onOpenNoteModal={handleOpenNoteModal}
          onClearLine={handleClearLine}
          onTurnPage={handleTurnPage}
        />
      </main>

      <SideMenu
        state={state}
        currentMonthKey={monthKey}
        activeFilterTagId={activeFilterTagId}
        nowMs={nowMs}
        mobileOpen={mobileMenuOpen}
        onToggleMobile={() => setMobileMenuOpen((v) => !v)}
        onJumpMonth={(mk) => setMonthKey(mk)}
        onJumpToday={handleJumpToday}
        onOpenNote={handleOpenNoteModal}
        onOpenTag={(tagId) => setActiveModal({ tagId, originDateKey: null })}
        onFilterTag={setActiveFilterTagId}
        onChangeDeskMood={handleChangeDeskMood}
        onExportJson={handleExport}
        onExportPdf={handleExportPdf}
        onImport={handleImport}
        onResetAll={handleResetAll}
      />

      {activeNoteDateKey && (
        <DayNoteModal
          dateKey={activeNoteDateKey}
          entry={state.entries[activeNoteDateKey]}
          tags={state.tags}
          nowMs={nowMs}
          onClose={() => setActiveNoteDateKey(null)}
          onChangeText={handleChangeLineText}
          onAssignTag={handleAssignTag}
          onCreateAndAssignTag={handleCreateAndAssignTag}
          onOpenTag={(tagId, dateKey) => setActiveModal({ tagId, originDateKey: dateKey })}
          onClearLine={(dateKey) => {
            handleClearLine(dateKey);
            setActiveNoteDateKey(null);
          }}
          onNavigateDay={handleNavigateNoteDay}
        />
      )}

      {activeTag && (
        <PostItModal
          tag={activeTag}
          allClients={allClients}
          clientDemands={activeClientDemands}
          originDateKey={activeModal?.originDateKey ?? null}
          nowMs={nowMs}
          onClose={() => setActiveModal(null)}
          onStartOrResume={handleStartOrResume}
          onPause={handlePause}
          onComplete={handleComplete}
          onReopen={handleReopen}
          onUpdateNotes={handleUpdateNotes}
          onRenameTag={handleRenameTag}
          onSetDemandClient={handleSetDemandClient}
          onCreateAndSetClient={handleCreateAndSetClient}
          onOpenTag={(tagId) => setActiveModal({ tagId, originDateKey: null })}
          onAddManualSession={handleAddManualSession}
          onUpdateSession={handleUpdateSession}
          onDeleteSession={handleDeleteSession}
          onDetachFromLine={handleDetachFromLine}
          onDeleteTag={handleDeleteTag}
          onJumpToDate={handleJumpToDate}
        />
      )}

      {azureAlertTagName && (
        <div
          className="alert-backdrop"
          role="presentation"
          onMouseDown={() => setAzureAlertTagName(null)}
        >
          <div
            className="alert-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="azure-alert-title"
            aria-describedby="azure-alert-desc"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="alert-card__eyebrow">Tarefa concluída</div>
            <h3 id="azure-alert-title" className="alert-card__title">
              {azureAlertTagName}
            </h3>
            <p id="azure-alert-desc" className="alert-card__text">
              Você será redirecionado para a sprint em curso no Azure para atualizar o status da demanda.
            </p>
            <div className="alert-card__actions">
              <button
                type="button"
                className="alert-card__btn alert-card__btn--ghost"
                onClick={() => setAzureAlertTagName(null)}
              >
                Agora não
              </button>
              <a
                href={AZURE_SPRINT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="alert-card__btn alert-card__btn--primary"
                onClick={() => setAzureAlertTagName(null)}
              >
                Ir para o Azure
              </a>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
