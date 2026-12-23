import { useCallback, useEffect, useRef, useState } from 'react';

export const PREPARE = 7.6;
export const FINISH = 6.8;
export const DANCE_START = 9.7;
const ENCORE = DANCE_START + 8;
export type DayOffRace = {
  phase: 'staging' | 'ready' | 'racing' | 'podium';
  since: number;
  winningDate?: string;
};

export function useDayOffRace(dates: string[]) {
  const roster = dates.join(',');
  const hasRunners = dates.length > 0;
  const [race, setRace] = useState<DayOffRace>(() => ({ phase: 'staging', since: performance.now() }));
  const soundtrack = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!hasRunners) return;
    const track = new Audio(import.meta.env.BASE_URL + 'corrida.wav');
    track.preload = 'auto';
    track.volume = 0.65;
    soundtrack.current = track;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const reset = () => {
      track.pause();
      setRace({ phase: reduced.matches ? 'ready' : 'staging', since: performance.now() });
    };
    reset();
    reduced.addEventListener('change', reset);
    return () => {
      reduced.removeEventListener('change', reset);
      track.pause();
      soundtrack.current = null;
    };
  }, [roster, hasRunners]);

  useEffect(() => {
    if (!hasRunners || race.phase === 'ready') return;
    const duration = race.phase === 'staging' ? PREPARE : race.phase === 'podium' ? 3 : ENCORE;
    const timer = window.setTimeout(() => {
      setRace({ phase: race.phase === 'racing' ? 'staging' : 'ready', since: performance.now() });
    }, Math.max(0, race.since + duration * 1000 - performance.now()));
    return () => window.clearTimeout(timer);
  }, [race, hasRunners]);

  const start = useCallback(() => {
    if (race.phase !== 'ready' || !dates.length) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const track = soundtrack.current;
    if (track && !reduced) {
      track.currentTime = 0;
      void track.play().catch(() => { /* Keep the visual race available without audio. */ });
    }
    setRace({
      phase: reduced ? 'podium' : 'racing',
      since: performance.now(),
      winningDate: dates[Math.floor(Math.random() * dates.length)],
    });
  }, [race.phase, dates]);

  return { race, start };
}
