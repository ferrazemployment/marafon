import { Button } from './Button';
import { useEffect, useRef } from 'react';
import { DANCE_START, type DayOffRace } from '../lib/dayOffRace';
import { lineup, paintRace } from '../lib/raceScene';

export function DayOffScene({ dateKey, race, onStart, tutorial = false }: {
  dateKey: string;
  race: DayOffRace;
  onStart: () => void;
  tutorial?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext('2d');
    if (!canvas || !pen) return;
    const team = lineup(dateKey, race.since, race.winningDate === dateKey);
    const moving = race.phase === 'staging' || race.phase === 'racing';
    let frame = 0;
    let visible = false;
    let width = 0;
    let height = 0;
    const render = (now: number) => {
      if (!visible || !width || !height) return;
      const elapsed = Math.max(0, now-race.since)/1000;
      paintRace(pen, width, height, race.phase, elapsed, team);
      if (moving && (elapsed < DANCE_START || race.winningDate === dateKey)) frame = requestAnimationFrame(render);
    };
    const refresh = () => {
      cancelAnimationFrame(frame);
      render(performance.now());
    };
    const resize = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      const dpr = Math.min(3, devicePixelRatio);
      canvas.width = Math.round(width*dpr);
      canvas.height = Math.round(height*dpr);
      pen.setTransform(dpr,0,0,dpr,0,0);
      refresh();
    });
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    resize.observe(canvas);
    viewport.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      viewport.disconnect();
    };
  }, [dateKey, race]);

  return (
    <div className="day-off-scene">
      <canvas ref={ref} aria-hidden="true" />
      {race.phase === 'ready' && (
        <Button type="button" className={`day-off-start ${tutorial ? 'tutorial-highlight' : ''}`} aria-label="Dar a largada em todas as linhas de folga"
          title="Dar a largada" onClick={(event) => { event.stopPropagation(); onStart(); }}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <g transform="rotate(-30 12 12)">
              <path d="M3 7h18v5H11l-3 7H4l2-7H3zM14 12v2q0 2-2 2H9M18 7V5" />
            </g>
          </svg>
        </Button>
      )}
    </div>
  );
}
