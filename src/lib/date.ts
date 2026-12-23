const MONTH_NAMES_SHORT = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
];

const MONTH_NAMES_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WEEKDAY_FULL = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getMonthKey(year: number, monthIndex: number): string {
  return `${year}-${pad2(monthIndex + 1)}`;
}

export function parseMonthKey(monthKey: string): { year: number; monthIndex: number } {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, monthIndex: (m || 1) - 1 };
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const d = new Date(year, monthIndex + delta, 1);
  return getMonthKey(d.getFullYear(), d.getMonth());
}

export function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return getMonthKey(now.getFullYear(), now.getMonth());
}

export function getDaysInMonth(monthKey: string): Array<{
  dateKey: string;
  day: number;
  monthIndex: number;
  year: number;
  weekdayIndex: number;
  weekdayLabel: string;
  shortDate: string;
  isWeekend: boolean;
}> {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  const days = [];
  for (let day = 1; day <= totalDays; day++) {
    const d = new Date(year, monthIndex, day);
    const weekdayIndex = d.getDay();
    days.push({
      dateKey: `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`,
      day,
      monthIndex,
      year,
      weekdayIndex,
      weekdayLabel: WEEKDAY_SHORT[weekdayIndex],
      shortDate: `${pad2(day)}/${pad2(monthIndex + 1)}`,
      isWeekend: weekdayIndex === 0 || weekdayIndex === 6,
    });
  }
  return days;
}

export function formatMonthShort(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `${MONTH_NAMES_SHORT[monthIndex]} ${year}`;
}

export function formatMonthFull(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return `${MONTH_NAMES_FULL[monthIndex]} ${year}`;
}

/** Handwritten pen month label, e.g. "novembro 26" or "janeiro 27" */
export function formatMonthPen(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const shortYear = String(year).slice(-2);
  return `${MONTH_NAMES_FULL[monthIndex].toLowerCase()} ${shortYear}`;
}

export function formatDateFull(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return `${pad2(d || 1)} de ${MONTH_NAMES_FULL[(m || 1) - 1].toLowerCase()} de ${y} · ${WEEKDAY_FULL[date.getDay()]}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatDateShort(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return `${pad2(d || 1)}/${pad2(m || 1)} ${WEEKDAY_SHORT[date.getDay()]}`;
}

export function formatDateCompact(dateKey: string): string {
  const [, m, d] = dateKey.split('-').map(Number);
  return `${pad2(d || 1)}/${pad2(m || 1)}`;
}

export function getMonthKeyFromDateKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function formatTimeHHMM(isoString: string | null): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Updates the HH:MM of an ISO timestamp while keeping its original calendar date.
 */
export function applyHHMMToDateKey(dateKey: string, hhmm: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const result = new Date(y, (m || 1) - 1, d || 1, hours, minutes, 0, 0);
  return result.toISOString();
}

export function getSessionDurationMs(
  session: { startedAt: string; endedAt: string | null; manualMinutes?: number },
): number {
  if (typeof session.manualMinutes === 'number') {
    return Math.max(0, session.manualMinutes * 60000);
  }
  const start = new Date(session.startedAt).getTime();
  if (Number.isNaN(start)) return 0;
  const end = session.endedAt ? new Date(session.endedAt).getTime() : start;
  if (Number.isNaN(end)) return 0;
  return Math.max(0, end - start);
}

export function formatDurationCompact(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return `${seconds}s`;
}

export function formatDurationClock(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}
