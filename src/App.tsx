import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DeskMood, NotebookState, Tag, TagStatus } from './types';
import { DAY_OFF_TAG_ID, getTagKind } from './types';
import { hasDayOff, hasDemandOnDay, preserveDetachedNote } from './lib/dayEntries';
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
import { excludeReportClients, getReportClientIds } from './lib/pdfClients';
import {
  formatMonthFull,
  getCurrentMonthKey,
  getMonthKeyFromDateKey,
  getTodayDateKey,
  shiftDateKey,
  shiftMonthKey,
} from './lib/date';
import { NotebookSheet } from './components/NotebookSheet';
import { PostItModal } from './components/PostItModal';
import { DayNoteModal } from './components/DayNoteModal';
import { SideMenu } from './components/SideMenu';
import { Button } from './components/Button';
import { DiarySheet } from './components/DiarySheet';

interface ActiveModal {
  tagId: string;
  originDateKey: string | null;
  startEditing?: boolean;
}


export const App: React.FC = () => {
  const [state, setState] = useState<NotebookState>(() => loadState());
  const visibleState = useMemo(() => ({
    ...state,
    tags: Object.fromEntries(Object.entries(state.tags).map(([id, tag]) => [
      id,
      getTagKind(tag) === 'demand' ? {
        ...tag,
        sessions: tag.sessions.filter((session) =>
          state.entries[session.dateKey]?.tagIds.includes(id) || tag.pendingDateKey === session.dateKey),
      } : tag,
    ])),
  }), [state]);
  const [view, setView] = useState<'notebook' | 'diary'>('notebook');
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfMonths, setPdfMonths] = useState<string[]>([]);
  const [pdfCustom, setPdfCustom] = useState(false);
  const [pdfReview, setPdfReview] = useState(false);
  const [excludedPdfClients, setExcludedPdfClients] = useState<string[]>([]);
  const [pdfYear, setPdfYear] = useState(() => Number(getCurrentMonthKey().slice(0, 4)));
  const [draggedPdfMonth, setDraggedPdfMonth] = useState<string | null>(null);
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [pageTurnDir, setPageTurnDir] = useState<'next' | 'prev' | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal | null>(null);
  const [activeNoteDateKey, setActiveNoteDateKey] = useState<string | null>(null);
  const [activeFilterTagId, setActiveFilterTagId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pulsedDateKey, setPulsedDateKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tutorialStep, setTutorialStep] = useState<'open' | 'write' | 'save' | 'openDemand' | 'createDemand' | 'description' | 'openDescription' | 'secondDemand' | 'hours' | 'openHours' | 'openLink' | 'link' | 'dayoffOpen' | 'dayoff' | 'dayoffSave' | 'menu' | 'editOpen' | 'editDemand' | 'search' | 'filter' | 'json' | 'pdf' | 'import' | 'clean' | 'race' | 'raceWatching' | 'finish' | null>(null);
  const [tutorialDate, setTutorialDate] = useState<string | null>(null);
  const [tutorialClient, setTutorialClient] = useState<string | null>(null);
  const [tutorialTag, setTutorialTag] = useState<string | null>(null);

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
      if (view === 'diary' || activeModal || activeNoteDateKey || pdfModalOpen) return;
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
  }, [view, activeModal, activeNoteDateKey, pdfModalOpen, handleTurnPage]);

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
            ...existing,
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
        const tags = { ...prev.tags };
        for (const tagId of prev.entries[dateKey].tagIds) {
          const tag = tags[tagId];
          if (tag && getTagKind(tag) === 'demand') {
            tags[tagId] = { ...tag, sessions: tag.sessions.filter((session) => session.dateKey !== dateKey),
              pendingDateKey: tag.pendingDateKey === dateKey ? undefined : tag.pendingDateKey };
          }
        }
        return { ...prev, entries: nextEntries, tags };
      });
      showToast('Linha limpa');
    },
    [updateState, showToast]
  );

  const handleChangeDemandNote = useCallback((dateKey: string, tagId: string, note: string) => {
    updateState((prev) => {
      const entry = prev.entries[dateKey];
      const tag = prev.tags[tagId];
      if (!entry?.tagIds.includes(tagId) || !tag || getTagKind(tag) !== 'demand') return prev;
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [dateKey]: {
            ...entry, demandNotes: { ...entry.demandNotes, [tagId]: note },
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, [updateState]);

  const handleAssignTag = useCallback(
    (dateKey: string, tagId: string) => {
      if (state.tags[tagId] && getTagKind(state.tags[tagId]) === 'client') {
        showToast('Vincule uma demanda do cliente à linha');
        return;
      }
      if (state.tags[tagId] && getTagKind(state.tags[tagId]) === 'demand' && hasDayOff(state, dateKey)) {
        showToast('Remova a folga antes de adicionar uma demanda');
        return;
      }
      updateState((prev) => {
        const tag = prev.tags[tagId];
        if (!tag) return prev;
        if (getTagKind(tag) === 'client') return prev;
        if (getTagKind(tag) === 'demand' && hasDayOff(prev, dateKey)) return prev;
        const existing = prev.entries[dateKey] ?? {
          dateKey,
          text: '',
          tagIds: [],
          updatedAt: new Date().toISOString(),
        };
        if (existing.tagIds.includes(tagId)) return prev;
        return {
          ...prev,
          tags: tag.pendingDateKey ? {
            ...prev.tags,
            [tagId]: {
              ...tag,
              pendingDateKey: undefined,
              sessions: tag.sessions.map((session) => session.dateKey === tag.pendingDateKey
                ? { ...session, dateKey } : session),
            },
          } : prev.tags,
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
    [state, updateState, showToast]
  );

  const handleToggleDayOff = useCallback((dateKey: string) => {
    if (!hasDayOff(state, dateKey) && hasDemandOnDay(state, dateKey)) {
      showToast('Este dia já possui demandas');
      return;
    }
    updateState((prev) => {
      if (!hasDayOff(prev, dateKey) && hasDemandOnDay(prev, dateKey)) return prev;
      const stamp = new Date().toISOString();
      const entry = prev.entries[dateKey] ?? { dateKey, text: '', tagIds: [], updatedAt: stamp };
      const included = entry.tagIds.includes(DAY_OFF_TAG_ID);
      const tagIds = included
        ? entry.tagIds.filter((id) => id !== DAY_OFF_TAG_ID)
        : [...entry.tagIds, DAY_OFF_TAG_ID];
      const entries = { ...prev.entries };
      if (!entry.text.trim() && tagIds.length === 0) delete entries[dateKey];
      else entries[dateKey] = { ...entry, tagIds, updatedAt: stamp };
      const tags = included ? prev.tags : {
        ...prev.tags,
        [DAY_OFF_TAG_ID]: prev.tags[DAY_OFF_TAG_ID] ?? {
          id: DAY_OFF_TAG_ID, name: 'Folga', kind: 'dayOff', colorId: 'butter',
          status: 'todo', notes: '', createdAt: stamp, sessions: [],
        },
      };
      return { ...prev, entries, tags };
    });
  }, [state, updateState, showToast]);

  const handleCreateAndAssignTag = useCallback(
    (
      dateKey: string | null,
      name: string,
      colorId: string,
      clientId?: string,
      newClientName?: string,
      status: TagStatus = 'todo'
    ) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      if (dateKey && hasDayOff(state, dateKey)) {
        showToast('Remova a folga antes de adicionar uma demanda');
        return;
      }
      const newTagId = createId('tag');
      const nowIso = new Date().toISOString();
      const initialDate = dateKey ?? getTodayDateKey();

      updateState((prev) => {
        if (dateKey && hasDayOff(prev, dateKey)) return prev;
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
              status: 'todo',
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
          status,
          notes: '',
          createdAt: nowIso,
          pendingDateKey: dateKey ? undefined : initialDate,
          sessions: [{ id: createId('sess'), dateKey: initialDate, startedAt: nowIso, endedAt: nowIso, manualMinutes: 60 }],
        };
        nextTags[newTagId] = newTag;

        if (!dateKey) return { ...prev, tags: nextTags };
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
      if (dateKey) setActiveModal({ tagId: newTagId, originDateKey: dateKey, startEditing: true });
      return newTagId;
    },
    [state, updateState, showToast]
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
            status: 'todo',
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

  const handleCreateClient = useCallback((name: string): string => {
    const clean = name.trim();
    const existing = Object.values(state.tags).find(
      (tag) => getTagKind(tag) === 'client' && tag.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) return existing.id;
    const id = createId('cli');
    updateState((prev) => ({
      ...prev,
      tags: {
        ...prev.tags,
        [id]: {
          id, name: clean, kind: 'client',
          colorId: pickRandomColorId(Object.values(prev.tags).map((tag) => tag.colorId)),
          status: 'todo', notes: '', createdAt: new Date().toISOString(), sessions: [],
        },
      },
    }));
    return id;
  }, [state.tags, updateState]);

  const handleSetStatus = useCallback((tagId: string, status: TagStatus) => {
    updateState((prev) => {
      const tag = prev.tags[tagId];
      if (!tag || getTagKind(tag) !== 'demand') return prev;
      return { ...prev, tags: { ...prev.tags, [tagId]: { ...tag, status } } };
    });
  }, [updateState]);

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

  const handleSetMinutes = useCallback((tagId: string, dateKey: string, minutes: number) => {
    if (!Number.isFinite(minutes) || minutes < 0) return;
    if (minutes > 0 && hasDayOff(state, dateKey)) {
      showToast('Remova a folga antes de registrar horas');
      return;
    }
    updateState((prev) => {
      if (minutes > 0 && hasDayOff(prev, dateKey)) return prev;
      const tag = prev.tags[tagId];
      if (!tag || getTagKind(tag) !== 'demand') return prev;
      const remaining = tag.sessions.filter((session) => session.dateKey !== dateKey);
      const stamp = new Date().toISOString();
      const sessions = minutes > 0
        ? [...remaining, { id: createId('sess'), dateKey, startedAt: stamp, endedAt: stamp, manualMinutes: minutes }]
        : remaining;
      const entry = prev.entries[dateKey];
      const entries = minutes > 0 && !entry?.tagIds.includes(tagId)
        ? { ...prev.entries, [dateKey]: {
            ...entry, dateKey, text: entry?.text ?? '', tagIds: [...(entry?.tagIds ?? []), tagId], updatedAt: stamp,
          } }
        : prev.entries;
      return {
        ...prev,
        entries,
        tags: {
          ...prev.tags,
          [tagId]: { ...tag, sessions, pendingDateKey: tag.pendingDateKey === dateKey ? undefined : tag.pendingDateKey },
        },
      };
    });
  }, [state, updateState, showToast]);

  const handleDetachFromLine = useCallback(
    (tagId: string, dateKey: string) => {
      updateState((prev) => {
        const entry = prev.entries[dateKey];
        if (!entry) return prev;
        const preserved = preserveDetachedNote(entry, tagId, prev.tags[tagId]?.name ?? 'Demanda');
        const nextTagIds = entry.tagIds.filter((id) => id !== tagId);
        const nextEntries = { ...prev.entries };
        if (!preserved.text.trim() && nextTagIds.length === 0) {
          delete nextEntries[dateKey];
        } else {
          nextEntries[dateKey] = {
            ...preserved,
            tagIds: nextTagIds,
            updatedAt: new Date().toISOString(),
          };
        }
        const tag = prev.tags[tagId];
        const tags = tag && getTagKind(tag) === 'demand' ? {
          ...prev.tags,
          [tagId]: { ...tag, sessions: tag.sessions.filter((session) => session.dateKey !== dateKey),
            pendingDateKey: tag.pendingDateKey === dateKey ? undefined : tag.pendingDateKey },
        } : prev.tags;
        return { ...prev, entries: nextEntries, tags };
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
          const preserved = preserveDetachedNote(entry, tagId, prev.tags[tagId]?.name ?? 'Demanda');
          const filtered = entry.tagIds.filter((id) => id !== tagId);
          if (preserved.text.trim() || filtered.length > 0) {
            nextEntries[dk] = { ...preserved, tagIds: filtered };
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

  const handleExportPdf = useCallback((months: string[], includeSummary = false) => {
    const opened = exportReportAsPdf(excludeReportClients(visibleState, excludedPdfClients), months, includeSummary);
    if (!opened) {
      showToast('Permita pop-ups para gerar o PDF');
      return;
    }
    setPdfModalOpen(false);
    showToast('Relatório PDF pronto para salvar');
  }, [visibleState, excludedPdfClients, showToast]);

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

  const activeTag = activeModal ? visibleState.tags[activeModal.tagId] : null;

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
    <div className={`app-shell theme--${state.deskMood} ${view === 'diary' ? 'app-shell--diary' : ''}`}>
      <main className="page-area">
        {view === 'diary' ? <DiarySheet entries={state.diaryEntries} onChange={(entries) => updateState((prev) => ({ ...prev, diaryEntries: entries }))} /> : <NotebookSheet
          monthKey={monthKey}
          entries={state.entries}
          tags={visibleState.tags}
          pageTurnDir={pageTurnDir}
          pulsedDateKey={pulsedDateKey}
          activeFilterTagId={activeFilterTagId}
          onAssignTag={handleAssignTag}
          onOpenTag={(tagId, dateKey) => setActiveModal({ tagId, originDateKey: dateKey })}
          onOpenNoteModal={(date) => { handleOpenNoteModal(date); if (tutorialStep === 'open' && date === tutorialDate) setTutorialStep('write'); else if (tutorialStep === 'openDemand') { setTutorialDate(date); setTutorialStep('createDemand'); } else if (tutorialStep === 'dayoffOpen') { setTutorialDate(date); setTutorialStep('dayoff'); } }}
          onTurnPage={handleTurnPage}
          tutorialDate={tutorialStep === 'open' || tutorialStep === 'openDemand' || tutorialStep === 'dayoffOpen' ? tutorialDate : null}
          tutorialDemand={tutorialStep === 'openDemand'}
          tutorialDayoff={tutorialStep === 'dayoffOpen'}
          tutorialRaceDate={(tutorialStep === 'race' || tutorialStep === 'raceWatching') ? tutorialDate : null}
          tutorialRaceWatching={tutorialStep === 'raceWatching'}
          onTutorialRaceStarted={() => setTutorialStep('raceWatching')}
          onTutorialRaceFinished={() => setTutorialStep('finish')}
          onTutorialSkipRace={() => setTutorialStep('finish')}
        />}
      </main>

      <SideMenu
        state={visibleState}
        currentMonthKey={monthKey}
        activeFilterTagId={activeFilterTagId}
        mobileOpen={mobileMenuOpen}
        onToggleMobile={() => setMobileMenuOpen((v) => !v)}
        onOpenDiary={() => setView('diary')}
        onOpenNotebook={() => setView('notebook')}
        diaryOpen={view === 'diary'}
        onJumpMonth={(mk) => { setView('notebook'); setMonthKey(mk); }}
        onJumpToday={() => { setView('notebook'); handleJumpToday(); }}
        onOpenNote={(date) => { setView('notebook'); handleOpenNoteModal(date); }}
        onOpenTag={(tagId) => { setActiveModal({ tagId, originDateKey: null }); if (tutorialStep === 'editOpen' && tagId === tutorialTag) setTutorialStep('editDemand'); }}
        onFilterTag={(tagId) => { setActiveFilterTagId(tagId); if (tutorialStep === 'filter' && tagId) setTutorialStep('json'); }}
        onChangeDeskMood={handleChangeDeskMood}
        onExportJson={handleExport}
        onExportPdf={() => { setPdfMonths([]); setExcludedPdfClients([]); setPdfReview(false); setPdfCustom(false); setPdfYear(Number(monthKey.slice(0, 4))); setPdfModalOpen(true); }}
        onImport={handleImport}
        onResetAll={handleResetAll}
        onStartTutorial={() => { setView('notebook'); const today = getTodayDateKey(); setTutorialDate(today); setTutorialClient(null); setTutorialTag(null); setTutorialStep('open'); setActiveFilterTagId(null); handleJumpToDate(today); }}
        tutorialStep={tutorialStep === 'menu' || tutorialStep === 'editOpen' || tutorialStep === 'search' || tutorialStep === 'filter' || tutorialStep === 'json' || tutorialStep === 'pdf' || tutorialStep === 'import' || tutorialStep === 'clean' || tutorialStep === 'race' || tutorialStep === 'raceWatching' ? tutorialStep : null}
        tutorialTag={tutorialTag}
        onTutorialNext={() => {
          if (tutorialStep === 'clean') { setActiveFilterTagId(null); if (tutorialDate) handleJumpToDate(tutorialDate); setTutorialStep('race'); return; }
          setTutorialStep((step) => step === 'menu' ? 'editOpen' : step === 'json' ? 'pdf' : step === 'pdf' ? 'import' : step === 'import' ? 'clean' : step);
        }}
        onTutorialSearch={() => setTutorialStep((step) => step === 'search' ? 'filter' : step)}
      />

      {tutorialStep && tutorialStep !== 'finish' && <div className="tutorial-guide" role="status">
        <button type="button" onClick={() => setTutorialStep(null)}>Sair do passeio</button>
      </div>}

      {tutorialStep === 'finish' && <div className="welcome-backdrop"><section className="welcome-card" role="dialog" aria-modal="true" aria-labelledby="tutorial-finish-title">
        <div className="brand-mark"><span className="brand-mark__text">MARAFON</span><span className="brand-mark__bar" aria-hidden="true" /></div>
        <h2 id="tutorial-finish-title">Bem-vindo ao seu caderno!</h2>
        <p>Agora você já conhece os primeiros passos para organizar suas anotações, demandas e horas.</p>
        <Button variant="primary" onClick={() => setTutorialStep(null)} autoFocus>Começar a usar</Button>
      </section></div>}

      {activeNoteDateKey && (
        <DayNoteModal
          dateKey={activeNoteDateKey}
          entry={state.entries[activeNoteDateKey]}
          tags={visibleState.tags}
          covered={Boolean(activeTag)}
          onClose={() => {
            setActiveNoteDateKey(null);
            if (tutorialStep === 'write' || tutorialStep === 'save') {
              if (state.entries[activeNoteDateKey]?.text.trim()) {
                setTutorialStep('openDemand');
                handleJumpToDate(activeNoteDateKey);
              } else setTutorialStep('open');
            } else if (tutorialStep === 'createDemand') setTutorialStep('openDemand');
            else if (tutorialStep === 'dayoff') {
              if (hasDemandOnDay(state, activeNoteDateKey) || hasDayOff(state, activeNoteDateKey)) {
                let suggested: string | null = null;
                for (let offset = 1; offset <= 3660; offset++) {
                  const candidate = shiftDateKey(activeNoteDateKey, offset);
                  if (!hasDemandOnDay(state, candidate) && !hasDayOff(state, candidate)) { suggested = candidate; break; }
                }
                setTutorialDate(suggested);
                if (suggested) handleJumpToDate(suggested);
              }
              setTutorialStep('dayoffOpen');
            }
          }}
          onChangeText={(date, text) => { handleChangeLineText(date, text); if (date === tutorialDate && tutorialStep === 'write' && text.trim()) setTutorialStep('save'); }}
          tutorialStep={activeNoteDateKey === tutorialDate && (tutorialStep === 'write' || tutorialStep === 'save' || tutorialStep === 'createDemand' || tutorialStep === 'openDescription' || tutorialStep === 'secondDemand' || tutorialStep === 'openHours' || tutorialStep === 'openLink' || tutorialStep === 'dayoff' || tutorialStep === 'dayoffSave') ? tutorialStep : null}
          tutorialClient={tutorialClient}
          tutorialTag={tutorialTag}
          onFinishTutorial={() => { setTutorialStep('openDemand'); showToast('Anotação concluída! Agora vamos criar uma demanda.'); }}
          onTutorialDayoffSaved={() => setTutorialStep('menu')}
          onChangeDemandNote={handleChangeDemandNote}
          onCreateClient={handleCreateClient}
          onCreateDemand={(name, colorId, clientId, status) => { const id = handleCreateAndAssignTag(activeNoteDateKey, name, colorId, clientId, undefined, status); if (!id) return; if (tutorialStep === 'createDemand') { setTutorialClient(clientId); setTutorialTag(id); setTutorialStep('description'); } else if (tutorialStep === 'secondDemand') { setTutorialTag(id); setTutorialStep('hours'); } }}
          onSelectDemand={(id) => handleAssignTag(activeNoteDateKey, id)}
          onToggleDayOff={() => { if (tutorialStep === 'dayoff' && !hasDayOff(state, activeNoteDateKey) && !hasDemandOnDay(state, activeNoteDateKey)) setTutorialStep('dayoffSave'); else if (tutorialStep === 'dayoffSave' && hasDayOff(state, activeNoteDateKey)) setTutorialStep('dayoff'); handleToggleDayOff(activeNoteDateKey); }}
          onOpenTag={(tagId, dateKey) => { setActiveModal({ tagId, originDateKey: dateKey }); if (tagId === tutorialTag) { if (tutorialStep === 'openLink') setTutorialStep('link'); else if (tutorialStep === 'openHours') setTutorialStep('hours'); else if (tutorialStep === 'openDescription') setTutorialStep('description'); } }}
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
          startEditing={activeModal?.startEditing ?? false}
          tutorialStep={tutorialStep === 'secondDemand' ? 'secondDemand' : activeTag.id === tutorialTag && (tutorialStep === 'description' || tutorialStep === 'hours' || tutorialStep === 'link' || tutorialStep === 'editDemand') ? tutorialStep : null}
          onTutorialEditSaved={() => { setActiveFilterTagId(null); setTutorialStep('search'); }}
          onTutorialDescriptionSaved={() => setTutorialStep('secondDemand')}
          onTutorialHoursSaved={() => setTutorialStep('openLink')}
          onTutorialLinked={(date) => {
            let suggested: string | null = null;
            for (let offset = 1; offset <= 3660; offset++) {
              const candidate = shiftDateKey(date, offset);
              if (!hasDemandOnDay(state, candidate) && !hasDayOff(state, candidate)) { suggested = candidate; break; }
            }
            setTutorialDate(suggested);
            setTutorialStep('dayoffOpen'); setActiveModal(null); setActiveNoteDateKey(null);
            if (suggested) handleJumpToDate(suggested);
          }}
          entries={state.entries}
          tags={visibleState.tags}
          allClients={allClients}
          clientDemands={activeClientDemands}
          linkedDates={Object.values(state.entries)
            .filter((entry) => entry.tagIds.includes(activeTag.id))
            .map((entry) => entry.dateKey)}
          originDateKey={activeModal?.originDateKey ?? null}
          onClose={() => { setActiveModal(null); if (tutorialStep === 'description') setTutorialStep('openDescription'); else if (tutorialStep === 'hours') setTutorialStep('openHours'); else if (tutorialStep === 'link') setTutorialStep('openLink'); else if (tutorialStep === 'editDemand') setTutorialStep('editOpen'); }}
          onSetStatus={handleSetStatus}
          onUpdateNotes={handleUpdateNotes}
          onRenameTag={handleRenameTag}
          onSetDemandClient={handleSetDemandClient}
          onCreateAndSetClient={handleCreateAndSetClient}
          onOpenTag={(tagId) => setActiveModal({ tagId, originDateKey: null })}
          onSetMinutes={handleSetMinutes}
          onDetachFromLine={handleDetachFromLine}
          onAssignTag={handleAssignTag}
          onDeleteTag={(id) => { handleDeleteTag(id); setActiveModal(null); }}
          onJumpToDate={handleJumpToDate}
        />
      )}

      {pdfModalOpen && (
        <div className="pdf-modal-backdrop" onClick={() => setPdfModalOpen(false)}>
          <div className="pdf-modal" role="dialog" aria-modal="true" aria-labelledby="pdf-modal-title" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === 'Escape') setPdfModalOpen(false); }}>
            <div className="pdf-modal__header">
              <h2 id="pdf-modal-title">Relatório em PDF</h2>
              <button type="button" className="pdf-modal__close" aria-label="Fechar" onClick={() => setPdfModalOpen(false)}>×</button>
            </div>
            {pdfReview ? (
              <>
                <p>Confira os clientes dos meses escolhidos. Desmarque os que não devem aparecer no relatório.</p>
                <p className="pdf-modal__review-months"><strong>Meses:</strong> {pdfMonths.map(formatMonthFull).join(', ')}</p>
                <div className="pdf-modal__clients">
                  {getReportClientIds(visibleState, pdfMonths).length ? getReportClientIds(visibleState, pdfMonths).map((id) => <label key={id}><input type="checkbox" checked={!excludedPdfClients.includes(id)} onChange={(event) => setExcludedPdfClients((ids) => event.target.checked ? ids.filter((item) => item !== id) : [...ids, id])} /> {visibleState.tags[id].name}</label>) : <p>Nenhum cliente encontrado nesses meses.</p>}
                </div>
                {excludedPdfClients.length > 0 && <p className="pdf-modal__review-note">As demandas vinculadas aos clientes removidos também serão excluídas. Anotações livres em dias com essas tags serão omitidas, pois podem conter informações desses clientes.</p>}
                <div className="pdf-modal__actions"><Button onClick={() => setPdfReview(false)}>Voltar</Button><Button onClick={() => handleExportPdf(pdfMonths, true)}>Gerar relatório</Button></div>
              </>
            ) : !pdfCustom ? (
              <>
                <p>Gere o relatório da página aberta ou escolha outros meses.</p>
                <div className="pdf-modal__choices">
                  <Button onClick={() => handleExportPdf([monthKey])}>Gerar relatório de {formatMonthFull(monthKey)}</Button>
                  <Button onClick={() => setPdfCustom(true)}>Gerar relatório personalizado</Button>
                </div>
              </>
            ) : (
              <>
                <p>Arraste os meses para a seleção ou toque neles. Escolha meses de outros anos pelas setas.</p>
                <div className="pdf-modal__year">
                  <button type="button" aria-label="Ano anterior" onClick={() => setPdfYear((year) => year - 1)}>‹</button>
                  <strong>{pdfYear}</strong>
                  <button type="button" aria-label="Próximo ano" onClick={() => setPdfYear((year) => year + 1)}>›</button>
                </div>
                <div className="pdf-modal__grid" aria-label={`Meses de ${pdfYear}`}>
                  {Array.from({ length: 12 }, (_, index) => {
                    const month = `${pdfYear}-${String(index + 1).padStart(2, '0')}`;
                    const selected = pdfMonths.includes(month);
                    return <button type="button" key={month} draggable={!selected} disabled={selected} onDragStart={(event) => { event.dataTransfer.setData('text/plain', month); setDraggedPdfMonth(month); }} onDragEnd={() => setDraggedPdfMonth(null)} onClick={() => setPdfMonths((months) => [...new Set([...months, month])].sort())}>{formatMonthFull(month).split(' ')[0]}{selected ? ' ✓' : ''}</button>;
                  })}
                </div>
                <div className={`pdf-modal__drop ${draggedPdfMonth ? 'pdf-modal__drop--active' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const month = event.dataTransfer.getData('text/plain'); if (/^\d{4}-\d{2}$/.test(month)) setPdfMonths((months) => [...new Set([...months, month])].sort()); setDraggedPdfMonth(null); }}>
                  <strong>Meses selecionados</strong>
                  {pdfMonths.length ? <div className="pdf-modal__months">{pdfMonths.map((month) => <button type="button" key={month} onClick={() => setPdfMonths((months) => months.filter((item) => item !== month))} aria-label={`Remover ${formatMonthFull(month)}`}>{formatMonthFull(month)} ×</button>)}</div> : <p>Arraste ou toque nos meses para selecioná-los.</p>}
                </div>
                <div className="pdf-modal__actions"><Button onClick={() => setPdfCustom(false)}>Voltar</Button><Button disabled={!pdfMonths.length} onClick={() => { setExcludedPdfClients([]); setPdfReview(true); }}>Conferir clientes</Button></div>
              </>
            )}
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
