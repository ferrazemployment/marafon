import type { NotebookState, Tag, DayEntry, DeskMood } from '../types';
import { getTodayDateKey, pad2 } from './date';

export const STORAGE_KEY = 'marafon_notebook_v1';

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createEmptyState(deskMood: DeskMood = 'light'): NotebookState {
  return {
    version: 1,
    entries: {},
    diaryEntries: [],
    tags: {},
    deskMood,
    lastSavedAt: new Date().toISOString(),
  };
}

/**
 * Generates a subtle, realistic starter set on first visit so the user
 * immediately experiences the blue Bic handwriting, linked colored tags,
 * date-only-when-written rule, and baby-pastel Post-it time tracking.
 */
export function createInitialSeedState(): NotebookState {
  const now = new Date();
  const todayKey = getTodayDateKey();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  const mkKey = (d: number) => `${year}-${pad2(month + 1)}-${pad2(d)}`;
  const mkIso = (d: number, h: number, m: number) =>
    new Date(year, month, d, h, m, 0, 0).toISOString();

  const prevDay = day > 2 ? day - 2 : day;
  const prevKey = mkKey(prevDay);
  const yestDay = day > 1 ? day - 1 : day;
  const yestKey = mkKey(yestDay);

  const authTagId = 'tag_demo_auth';
  const pixTagId = 'tag_demo_pix';

  const tags: Record<string, Tag> = {
    [authTagId]: {
      id: authTagId,
      name: 'fix/auth-token',
      colorId: 'lavender',
      status: 'todo',
      notes: 'Renovação silenciosa do token expirava no refresh da aba.',
      createdAt: mkIso(prevDay, 9, 15),
      sessions:
        prevKey !== todayKey
          ? [
              {
                id: 'sess_demo_1',
                dateKey: prevKey,
                startedAt: mkIso(prevDay, 9, 15),
                endedAt: mkIso(prevDay, 11, 40),
              },
              {
                id: 'sess_demo_2',
                dateKey: todayKey,
                startedAt: mkIso(day, 10, 5),
                endedAt: mkIso(day, 11, 20),
              },
            ]
          : [
              {
                id: 'sess_demo_2',
                dateKey: todayKey,
                startedAt: mkIso(day, 10, 5),
                endedAt: mkIso(day, 11, 20),
              },
            ],
    },
    [pixTagId]: {
      id: pixTagId,
      name: 'feat/checkout-pix',
      colorId: 'mint',
      status: 'completed',
      notes: 'Webhook validado em homologação e QR code dinâmico testado.',
      createdAt: mkIso(yestDay, 14, 0),
      sessions: [
        {
          id: 'sess_demo_3',
          dateKey: yestKey,
          startedAt: mkIso(yestDay, 14, 10),
          endedAt: mkIso(yestDay, 16, 45),
        },
      ],
    },
  };

  const entries: Record<string, DayEntry> = {};

  if (prevKey !== todayKey) {
    entries[prevKey] = {
      dateKey: prevKey,
      text: 'Investigando loop no refresh do login em produção',
      tagIds: [authTagId],
      updatedAt: mkIso(prevDay, 11, 40),
    };
  }

  if (yestKey !== todayKey && yestKey !== prevKey) {
    entries[yestKey] = {
      dateKey: yestKey,
      text: 'Finalizado webhook de confirmação e retry automático',
      tagIds: [pixTagId],
      updatedAt: mkIso(yestDay, 16, 45),
    };
  }

  entries[todayKey] = {
    dateKey: todayKey,
    text: 'Reabri correção do token para validar cenário mobile',
    tagIds: yestKey === todayKey ? [authTagId, pixTagId] : [authTagId],
    updatedAt: mkIso(day, 11, 20),
  };

  return {
    version: 1,
    entries,
    diaryEntries: [],
    tags,
    deskMood: 'light',
    lastSavedAt: now.toISOString(),
  };
}

export function loadState(): NotebookState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const empty = createEmptyState();
      saveState(empty);
      return empty;
    }
    const parsed = JSON.parse(raw) as unknown;
    const validated = validateNotebookState(parsed);
    if (validated) return validated;
    const fallback = createEmptyState();
    saveState(fallback);
    return fallback;
  } catch {
    return createEmptyState();
  }
}

export function saveState(state: NotebookState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota or private browsing restriction — fail softly
  }
}

export function validateNotebookState(input: unknown): NotebookState | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (obj.version !== 1) return null;
  if (!obj.entries || typeof obj.entries !== 'object') return null;
  if (!obj.tags || typeof obj.tags !== 'object') return null;

  const deskMood: DeskMood =
    obj.deskMood === 'dark' || obj.deskMood === 'graphite' ? 'dark' : 'light';

  const tags = Object.fromEntries(Object.entries(obj.tags as Record<string, Tag>).map(([id, tag]) => {
    if (!tag || !Array.isArray(tag.sessions)) return [id, tag];
    const sessions = tag.sessions.map((session) => {
      if (typeof session.manualMinutes === 'number' && Number.isFinite(session.manualMinutes)) {
        return { ...session, manualMinutes: Math.max(0, session.manualMinutes), endedAt: session.endedAt ?? session.startedAt };
      }
      const start = new Date(session.startedAt).getTime();
      const end = session.endedAt ? new Date(session.endedAt).getTime() : Date.now();
      const minutes = Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, (end - start) / 60000) : 0;
      return { ...session, manualMinutes: minutes, endedAt: session.endedAt ?? new Date(end).toISOString() };
    });
    const oldStatus: string = tag.status;
    const status = oldStatus === 'completed' ? 'completed'
      : oldStatus === 'active' || oldStatus === 'inProgress' ? 'inProgress' : 'todo';
    return [id, { ...tag, sessions, status }];
  }));

  return {
    version: 1,
    entries: obj.entries as Record<string, DayEntry>,
    diaryEntries: Array.isArray(obj.diaryEntries) ? obj.diaryEntries.filter((entry) => entry && typeof entry.id === 'string' && typeof entry.description === 'string' && Array.isArray(entry.tags)).map((entry) => ({ ...entry, tags: entry.tags.filter((tag: unknown) => tag && typeof tag === 'object' && typeof (tag as Record<string, unknown>).name === 'string').map((tag: Record<string, unknown>) => ({ id: typeof tag.id === 'string' ? tag.id : createId('diarytag'), name: tag.name as string, owner: typeof tag.owner === 'string' ? tag.owner : '', content: typeof tag.content === 'string' ? tag.content : '' })) })) : [],
    tags,
    deskMood,
    lastSavedAt: typeof obj.lastSavedAt === 'string' ? obj.lastSavedAt : new Date().toISOString(),
  };
}

export function exportStateAsJson(state: NotebookState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `marafon-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
