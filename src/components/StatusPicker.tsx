import type { TagStatus } from '../types';
import { TAG_STATUS_LABELS } from '../types';
import { useId } from 'react';

interface StatusPickerProps {
  value: TagStatus | null;
  onChange: (status: TagStatus) => void;
  error?: boolean;
  attempts?: number;
  highlight?: boolean;
  onConfirmSelection?: () => void;
  tutorial?: boolean;
}

export function StatusPicker({ value, onChange, error = false, attempts = 0, highlight = false, onConfirmSelection, tutorial = false }: StatusPickerProps) {
  const id = useId();
  return <fieldset key={attempts} className={`status-picker ${error ? 'status-picker--error' : ''} ${highlight ? 'status-picker--highlight' : ''}`} aria-describedby={error ? `${id}-error` : undefined}>
    <legend>Status <span>· escolha uma opção</span></legend>
    <div className="status-picker__options">
      {(Object.keys(TAG_STATUS_LABELS) as TagStatus[]).map((status) => <label key={status} className={`status-picker__option ${tutorial && !value ? 'tutorial-highlight' : ''}`}>
        <input type="radio" name={id} value={status} checked={value === status} aria-invalid={error || undefined} onChange={() => onChange(status)} onClick={() => { if (value === status) onConfirmSelection?.(); }} />
        <span className="status-picker__mark" aria-hidden="true" />
        <span>{TAG_STATUS_LABELS[status]}</span>
      </label>)}
    </div>
    {error && <span id={`${id}-error`} className="status-picker__error" role="alert">Escolha um status para continuar.</span>}
  </fieldset>;
}
