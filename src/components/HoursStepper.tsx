import { Button } from './Button';
import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Tag } from '../types';
import { getSessionDurationMs } from '../lib/date';

export function getTagMinutes(tag: Tag, dateKey?: string): number {
  return tag.sessions
    .filter((session) => !dateKey || session.dateKey === dateKey)
    .reduce((sum, session) => sum + getSessionDurationMs(session) / 60000, 0);
}

interface HoursStepperProps {
  minutes: number;
  onChange: (minutes: number) => void;
  editable?: boolean;
  tutorial?: boolean;
}

export const HoursStepper: React.FC<HoursStepperProps> = ({ minutes, onChange, editable, tutorial = false }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const label = minutes >= 60
    ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${Math.round(minutes % 60)}m` : ''}`
    : `${Math.round(minutes)}m`;

  const commit = () => {
    if (draft === null) return;
    const hours = Number(draft.replace(',', '.'));
    if (draft.trim() && Number.isFinite(hours) && hours >= 0) {
      onChange(Math.round(hours * 2) * 30);
    }
    setDraft(null);
  };

  return (
    <span className="hours-stepper" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Button type="button" className={tutorial && minutes > 0 ? 'tutorial-highlight' : ''} aria-label="Diminuir 30 minutos" disabled={minutes <= 0}
        onClick={() => onChange(Math.max(0, minutes - 30))}><Minus size={12} /></Button>
      {editable ? (
        <input type="number" className={tutorial ? 'tutorial-highlight' : undefined} min="0" step="0.5" aria-label="Horas" title="Horas em incrementos de 0,5"
          value={draft ?? String(minutes / 60)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />
      ) : <span>{label}</span>}
      <Button type="button" className={tutorial ? 'tutorial-highlight' : ''} aria-label="Adicionar 30 minutos"
        onClick={() => onChange(minutes + 30)}><Plus size={12} /></Button>
    </span>
  );
};
