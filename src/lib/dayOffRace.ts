import { useCallback, useEffect, useState } from 'react';

export const WALK_MS = 15000;
export const CROUCH_MS = 2000;
export const RACE_MS = 10000;

export type DayOffRace = {
  phase: 'staging' | 'ready' | 'racing' | 'finished';
  since: number;
};

function playStartSound() {
  try {
    const context = new AudioContext();
    const length = Math.floor(context.sampleRate * 0.13);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.12));
    }
    const pop = context.createBufferSource();
    pop.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;
    const volume = context.createGain();
    volume.gain.value = 0.22;
    pop.connect(filter).connect(volume).connect(context.destination);
    pop.onended = () => { void context.close(); };
    void context.resume().catch(() => {});
    pop.start();
  } catch {
    // The race still works when audio is unavailable.
  }
}

export function useDayOffRace(monthKey: string) {
  const [race, setRace] = useState<DayOffRace>(() => ({ phase: 'staging', since: performance.now() }));

  useEffect(() => {
    setRace({ phase: 'staging', since: performance.now() });
  }, [monthKey]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = race.phase === 'staging' ? 'ready' :
      race.phase === 'racing' ? 'finished' : race.phase === 'finished' ? 'staging' : null;
    if (!next) return;
    const duration = race.phase === 'staging' ? (reduced ? 0 : WALK_MS + CROUCH_MS) :
      race.phase === 'racing' ? RACE_MS : 3500;
    const timer = window.setTimeout(() => {
      setRace({ phase: next, since: performance.now() });
    }, Math.max(0, duration - (performance.now() - race.since)));
    return () => window.clearTimeout(timer);
  }, [race]);

  const start = useCallback(() => {
    if (race.phase !== 'ready') return;
    playStartSound();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRace({ phase: reduced ? 'finished' : 'racing', since: performance.now() });
  }, [race.phase]);

  return { race, start };
}
