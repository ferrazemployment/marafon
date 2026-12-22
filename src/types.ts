export type DeskMood = 'studio' | 'wood' | 'graphite';

export type TagStatus = 'active' | 'paused' | 'completed';

export type TagKind = 'demand' | 'client';

export interface TagColorPalette {
  id: string;
  name: string;
  ink: string;         // Rich pen ink color (used on the tag text & border)
  inkSoft: string;     // Subtle tint for the hand-drawn tag capsule fill
  pastel: string;      // Baby-pastel Post-it background color
  pastelDeep: string;  // Slightly deeper shade for adhesive top strip & gradient
  pastelBorder: string;// Soft edge tint for the sticky note
}

export interface TimeSession {
  id: string;
  dateKey: string;     // YYYY-MM-DD (which day/line this session belongs to)
  startedAt: string;   // ISO timestamp
  endedAt: string | null; // ISO timestamp or null if currently running
}

export interface Tag {
  id: string;
  name: string;
  kind?: TagKind;      // Defaults to 'demand' for backwards compatibility
  clientId?: string;   // For demand tags: client tag nested inside this demand
  colorId: string;
  status: TagStatus;
  notes: string;
  createdAt: string;
  sessions: TimeSession[];
}

export function getTagKind(tag: Pick<Tag, 'kind'>): TagKind {
  return tag.kind === 'client' ? 'client' : 'demand';
}

export interface DayEntry {
  dateKey: string;     // YYYY-MM-DD
  text: string;        // Single-line blue Bic note
  tagIds: string[];    // Ordered tag IDs linked to this day
  updatedAt: string;
}

export interface NotebookState {
  version: 1;
  entries: Record<string, DayEntry>;
  tags: Record<string, Tag>;
  deskMood: DeskMood;
  lastSavedAt: string;
}
