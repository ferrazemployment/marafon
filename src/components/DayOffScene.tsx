import { useEffect, useMemo, useRef } from 'react';
import { drawWalker } from '../lib/stickFigure';
import { CROUCH_MS, WALK_MS, RACE_MS, type DayOffRace } from '../lib/dayOffRace';

const rhythms = [1.02, 1.11, 0.94, 1.16, 1.04];

// Shuffle the finishing speeds independently for each date and starting signal.
function getRunnerSpeeds(dateKey: string, round: number) {
  let seed = 2166136261;
  for (const char of `${dateKey}:${round}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const speeds = [0.85, 0.95, 1.05, 1.16, 1.28].map((speed) => speed + random() * 0.025);
  for (let i = speeds.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [speeds[i], speeds[j]] = [speeds[j], speeds[i]];
  }
  return speeds;
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function DayOffScene({ dateKey, race, onStart }: { dateKey: string; race: DayOffRace; onStart: () => void }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const round = race.phase === 'racing' ? race.since : 0;
  const speeds = useMemo(() => getRunnerSpeeds(dateKey, round), [dateKey, round]);

  useEffect(() => {
    const element = sceneRef.current;
    if (!element) return;
    const figures = Array.from(element.querySelectorAll<SVGSVGElement>('svg[data-figure]')).map((svg) => ({
      wrapper: svg.parentElement!,
      head: svg.querySelector<SVGPathElement>('[data-part="head"]')!,
      torso: svg.querySelector<SVGPathElement>('[data-part="torso"]')!,
      arms: Array.from(svg.querySelectorAll<SVGPathElement>('[data-part="arm"]')),
      legs: Array.from(svg.querySelectorAll<SVGPathElement>('[data-part="leg"]')),
    }));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let visible = true;
    let lastPaint = 0;

    const paint = (now: number) => {
      const width = element.clientWidth;
      if (!width) return;
      const size = Math.min(32, Math.max(12, (width - 44) / 5));
      const spacing = size * 0.77;
      const groupWidth = size + 4 * spacing;
      const start = Math.max(0, Math.min(34, width - groupWidth - 5));
      const elapsed = Math.max(0, now - race.since);
      const walking = race.phase === 'staging' && elapsed < WALK_MS;
      const walkProgress = reduced.matches ? 1 : clamp(elapsed / WALK_MS);
      const crouch = race.phase === 'staging' ? clamp((elapsed - WALK_MS) / CROUCH_MS) :
        race.phase === 'ready' ? 1 :
        race.phase === 'racing' ? 1 - clamp(elapsed / 550) : 0;
      if (startRef.current) {
        startRef.current.style.left = `${Math.max(0, start - 33)}px`;
      }
      figures.forEach((figure, index) => {
        const target = start + (4 - index) * spacing;
        const from = -size - index * spacing;
        const speed = speeds[index];
        const raceProgress = clamp(elapsed / (RACE_MS * 0.82) * speed);
        const x = race.phase === 'staging' ? from + (target - from) * walkProgress :
          race.phase === 'ready' ? target :
          race.phase === 'racing' ? target + (width + size - target) * raceProgress :
          width + size;
        figure.wrapper.style.width = `${size}px`;
        figure.wrapper.style.transform = `translate3d(${x}px, 0, 0)`;
        const effort = race.phase === 'racing' ? clamp(elapsed / 550) : 0;
        const stride = race.phase === 'racing' ? 1 :
          walking ? clamp((WALK_MS - elapsed) / 600) : 0;
        const time = reduced.matches ? 0 :
          (elapsed / 1000 * (race.phase === 'racing' ? 2 * speed : 0.72) / rhythms[index] + index * 1.3) * Math.PI * 2;
        const pose = drawWalker(time, stride, effort, crouch);
        figure.head.setAttribute('transform', pose.head);
        figure.torso.setAttribute('d', pose.torso);
        figure.arms.forEach((path, i) => path.setAttribute('d', pose.arms[i]));
        figure.legs.forEach((path, i) => path.setAttribute('d', pose.legs[i]));
      });
    };
    const tick = (now: number) => {
      frame = 0;
      if (!visible || reduced.matches) return;
      if (now - lastPaint >= 32) {
        paint(now);
        lastPaint = now;
      }
      if (race.phase === 'staging' || race.phase === 'racing') frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (frame) cancelAnimationFrame(frame);
      paint(performance.now());
      frame = visible && !reduced.matches && (race.phase === 'staging' || race.phase === 'racing')
        ? requestAnimationFrame(tick) : 0;
    };
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const resize = new ResizeObserver(sync);
    intersection.observe(element);
    resize.observe(element);
    reduced.addEventListener('change', sync);
    sync();
    return () => {
      intersection.disconnect();
      resize.disconnect();
      reduced.removeEventListener('change', sync);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [race, speeds]);

  return (
    <div ref={sceneRef} className="day-off-scene">
      {rhythms.map((_, index) => {
        const pose = drawWalker(index * 1.3 * Math.PI * 2, 1, 0, 0);
        return (
          <span key={index} className="stickman" aria-hidden="true">
            <svg data-figure viewBox="0 0 40 44" fill="none" className="stickman__pose">
              <ellipse cx="19" cy="42" rx="9" ry="1.1" fill="currentColor" opacity=".12" />
              <g stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round">
                <path data-part="leg" d={pose.legs[0]} opacity=".72" />
                <path data-part="arm" d={pose.arms[0]} opacity=".72" />
                <path data-part="torso" d={pose.torso} />
                <path data-part="head" transform={pose.head}
                  d="M -0.5 -4.7 C 2.4 -4.9 4.6 -2.8 4.5 0.2 C 4.4 3.1 2.1 4.8 -0.7 4.5 C -3.4 4.2 -4.7 2.1 -4.5 -0.6 C -4.3 -3.1 -2.8 -4.5 -0.5 -4.7 Z" />
                <path data-part="leg" d={pose.legs[1]} />
                <path data-part="arm" d={pose.arms[1]} />
              </g>
            </svg>
          </span>
        );
      })}
      {race.phase === 'ready' && (
        <button ref={startRef} type="button" className="day-off-start" aria-label="Dar a largada em todas as corridas"
          title="Dar a largada" onClick={(event) => { event.stopPropagation(); onStart(); }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 7h18v5H11l-3 7H4l2-7H3z" />
          </svg>
        </button>
      )}
    </div>
  );
}
