import type { DayEntry, NotebookState, Tag } from '../types';
import { getTagKind } from '../types';

type NotebookDays = Pick<NotebookState, 'entries' | 'tags'>;

export function hasDayOff(state: NotebookDays, dateKey: string): boolean {
  return (state.entries[dateKey]?.tagIds ?? []).some((id) =>
    state.tags[id] && getTagKind(state.tags[id]) === 'dayOff'
  );
}

export function hasDemandOnDay(state: NotebookDays, dateKey: string): boolean {
  if ((state.entries[dateKey]?.tagIds ?? []).some((id) =>
    state.tags[id] && getTagKind(state.tags[id]) === 'demand'
  )) return true;
  return Object.values(state.tags).some((tag) =>
    getTagKind(tag) === 'demand' && tag.pendingDateKey !== dateKey &&
    tag.sessions.some((session) => session.dateKey === dateKey)
  );
}

export function getDayEntryPreviewText(entry: DayEntry, tags: Record<string, Tag>): string {
  const blocks = entry.tagIds.flatMap((id) => {
    const note = entry.demandNotes?.[id]?.trim();
    return note ? [`${tags[id]?.name ?? 'Demanda'} · ${note}`] : [];
  });
  return [...blocks, entry.text.trim()].filter(Boolean).join('\n');
}

export function preserveDetachedNote(entry: DayEntry, tagId: string, name: string): DayEntry {
  if (!entry.demandNotes || !(tagId in entry.demandNotes)) return entry;
  const note = entry.demandNotes[tagId].trim();
  const demandNotes = { ...entry.demandNotes };
  delete demandNotes[tagId];
  return {
    ...entry,
    text: [entry.text.trim(), note ? `${name}\n${note}` : ''].filter(Boolean).join('\n\n'),
    demandNotes,
  };
}
