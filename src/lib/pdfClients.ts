import type { NotebookState } from '../types';
import { getTagKind } from '../types';
import { getMonthKeyFromDateKey } from './date';

// An explicit client takes precedence; older entries may associate unlinked demands
// with a client by placing both tags on the same line.
export function getReportClientIds(state: NotebookState, months: string[]): string[] {
  const found = new Set<string>();
  for (const entry of Object.values(state.entries)) {
    if (!months.includes(getMonthKeyFromDateKey(entry.dateKey))) continue;
    for (const id of entry.tagIds) {
      const tag = state.tags[id];
      if (!tag) continue;
      if (getTagKind(tag) === 'client') found.add(id);
      if (getTagKind(tag) === 'demand' && tag.clientId && state.tags[tag.clientId]) found.add(tag.clientId);
    }
  }
  for (const tag of Object.values(state.tags)) {
    if (getTagKind(tag) === 'demand' && tag.clientId && state.tags[tag.clientId] && tag.sessions.some((session) => months.includes(getMonthKeyFromDateKey(session.dateKey)))) found.add(tag.clientId);
  }
  return [...found].sort((a, b) => state.tags[a].name.localeCompare(state.tags[b].name, 'pt-BR'));
}

export function excludeReportClients(state: NotebookState, excludedIds: string[]): NotebookState {
  const excluded = new Set(excludedIds);
  const removed = new Set(excludedIds);
  for (const tag of Object.values(state.tags)) {
    if (getTagKind(tag) === 'demand' && tag.clientId && excluded.has(tag.clientId)) removed.add(tag.id);
  }
  for (const entry of Object.values(state.entries)) {
    if (!entry.tagIds.some((id) => excluded.has(id))) continue;
    for (const id of entry.tagIds) {
      const tag = state.tags[id];
      if (tag && getTagKind(tag) === 'demand' && !tag.clientId) removed.add(id);
    }
  }
  const tags = Object.fromEntries(Object.entries(state.tags).filter(([id]) => !removed.has(id)));
  const entries = Object.fromEntries(Object.entries(state.entries).map(([date, entry]) => {
    const hasRemoved = entry.tagIds.some((id) => removed.has(id));
    return [date, {
      ...entry,
      // Free text cannot be reliably attributed when clients share a day.
      text: hasRemoved ? '' : entry.text,
      tagIds: entry.tagIds.filter((id) => !removed.has(id)),
      demandNotes: entry.demandNotes && Object.fromEntries(Object.entries(entry.demandNotes).filter(([id]) => !removed.has(id))),
    }];
  }));
  return { ...state, tags, entries };
}
