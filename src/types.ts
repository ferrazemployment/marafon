export type DeskMood = 'light' | 'dark';

export type TagStatus = 'todo' | 'inProgress' | 'completed';

export const TAG_STATUS_LABELS: Record<TagStatus, string> = {
  todo: 'A fazer',
  inProgress: 'Em andamento',
  completed: 'Concluída',
};

export type TagKind = 'demand' | 'client' | 'dayOff';

export const DAY_OFF_TAG_ID = 'marafon-day-off';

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
  manualMinutes?: number; // Fixed duration for manually recorded time
}

export interface Tag {
  id: string;
  name: string;
  kind?: TagKind;      // Defaults to 'demand' for backwards compatibility
  clientId?: string;   // For demand tags: client tag nested inside this demand
  pendingDateKey?: string; // Initial hours move to the first day the tag is assigned to
  colorId: string;
  status: TagStatus;
  notes: string;
  createdAt: string;
  sessions: TimeSession[];
}

export function getTagKind(tag: Pick<Tag, 'kind'>): TagKind {
  return tag.kind === 'client' || tag.kind === 'dayOff' ? tag.kind : 'demand';
}

export interface DayEntry {
  dateKey: string;     // YYYY-MM-DD
  text: string;        // Single-line blue Bic note
  demandNotes?: Record<string, string>; // Daily descriptions keyed by demand ID
  tagIds: string[];    // Ordered tag IDs linked to this day
  updatedAt: string;
}

export interface DiaryTag {
  id: string;
  name: string;
  owner: string;
  content: string;
}

export interface DiaryEntry {
  id: string;
  description: string;
  tags: DiaryTag[];
  createdAt: string;
}

export interface NotebookState {
  version: 1;
  entries: Record<string, DayEntry>;
  diaryEntries: DiaryEntry[];
  tags: Record<string, Tag>;
  deskMood: DeskMood;
  lastSavedAt: string;
}
