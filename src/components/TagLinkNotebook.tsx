import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from './Button';
import { getPaletteById } from '../lib/colors';
import { formatDateShort, formatMonthPen, getDaysInMonth, getTodayDateKey, shiftDateKey, shiftMonthKey } from '../lib/date';
import { TutorialPointer } from './TutorialPointer';
import { TAG_DRAG_TYPE } from '../lib/tagDrag';
import { getTagKind, type DayEntry, type Tag } from '../types';

interface Props {
  tag: Tag;
  entries: Record<string, DayEntry>;
  tags: Record<string, Tag>;
  initialDate: string;
  onAssign: (dateKey: string) => void;
  onClose: () => void;
  tutorial?: boolean;
}

export function TagLinkNotebook({ tag, entries, tags, initialDate, onAssign, onClose, tutorial = false }: Props) {
  const targetDate = useMemo(() => {
    if (!tutorial) return null;
    const start = getTodayDateKey();
    for (let offset = 1; offset <= 3660; offset++) {
      const date = shiftDateKey(start, offset);
      const ids = entries[date]?.tagIds ?? [];
      if (!ids.includes(tag.id) && !ids.some((id) => tags[id] && getTagKind(tags[id]) === 'dayOff')) return date;
    }
    return null;
  }, [tutorial, entries, tags, tag.id]);
  const [month, setMonth] = useState((targetDate ?? initialDate).slice(0, 7));
  const targetRef = useRef<HTMLButtonElement>(null);
  const [over, setOver] = useState<string | null>(null);
  const [touchPoint, setTouchPoint] = useState<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(false), 3000);
    return () => window.clearTimeout(timer);
  }, [hint]);
  const palette = getPaletteById(tag.colorId);
  useEffect(() => {
    if (targetDate && month === targetDate.slice(0, 7)) targetRef.current?.scrollIntoView({ block: 'nearest' });
  }, [month, targetDate]);
  const targetAt = (x: number, y: number) => {
    const line = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>('[data-link-date]');
    return line && !line.disabled ? line.dataset.linkDate ?? null : null;
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopImmediatePropagation(); onClose(); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);

  return <div className="tag-link-backdrop" onMouseDown={onClose}>
    <section className="tag-link-notebook" role="dialog" aria-modal="true" aria-label="Vincular demanda a um dia" onMouseDown={(event) => event.stopPropagation()}>
      <header className="tag-link-notebook__header">
        <h2>Escolha uma linha</h2>
        <Button className="tag-link-notebook__close" onClick={onClose} aria-label="Fechar"><X size={19} /></Button>
      </header>
      {hint && <p className="tag-link-notebook__hint" role="status">Arraste a tag até a linha desejada. No teclado, selecione uma linha com Enter.</p>}
      {tutorial && <div className="tutorial-note"><TutorialPointer message={targetDate ? `Arraste esta tag até a linha destacada de ${formatDateShort(targetDate)}.` : 'Arraste a tag para um dia sem folga.'} /></div>}
      <div className={`tag-link-notebook__loose ${tutorial ? 'tutorial-highlight' : ''}`} draggable onDragStart={(event) => { event.dataTransfer.setData(TAG_DRAG_TYPE, tag.id); event.dataTransfer.effectAllowed = 'copy'; }}
        onPointerDown={(event) => { if (event.pointerType !== 'touch') return; event.currentTarget.setPointerCapture(event.pointerId); setTouchPoint({ x: event.clientX, y: event.clientY }); }}
        onPointerMove={(event) => { if (event.pointerType !== 'touch' || !event.currentTarget.hasPointerCapture(event.pointerId)) return; setTouchPoint({ x: event.clientX, y: event.clientY }); setOver(targetAt(event.clientX, event.clientY)); }}
        onPointerUp={(event) => { if (event.pointerType !== 'touch') return; const date = targetAt(event.clientX, event.clientY); setTouchPoint(null); setOver(null); if (date) onAssign(date); }}
        onPointerCancel={() => { setTouchPoint(null); setOver(null); }}
        style={{ color: palette.ink, borderColor: palette.pastelBorder, background: palette.pastel }}>
        {tag.name}
      </div>
      {touchPoint && <div aria-hidden="true" className="tag-link-notebook__loose tag-link-notebook__drag-preview" style={{ left: touchPoint.x, top: touchPoint.y, color: palette.ink, borderColor: palette.pastelBorder, background: palette.pastel }}>{tag.name}</div>}
      <nav className="tag-link-notebook__month" aria-label="Navegar entre meses">
        <Button onClick={() => setMonth(shiftMonthKey(month, -1))} aria-label="Mês anterior"><ChevronLeft size={17} /></Button>
        <strong>{formatMonthPen(month)}</strong>
        <Button onClick={() => setMonth(shiftMonthKey(month, 1))} aria-label="Próximo mês"><ChevronRight size={17} /></Button>
      </nav>
      <div className="tag-link-notebook__pages">
        {getDaysInMonth(month).map((day) => {
          const entry = entries[day.dateKey];
          const dayOff = entry?.tagIds.some((id) => tags[id] && getTagKind(tags[id]) === 'dayOff');
          const linked = entry?.tagIds.includes(tag.id);
          const blocked = Boolean(dayOff || linked);
          return <Button key={day.dateKey} ref={day.dateKey === targetDate ? targetRef : undefined} data-link-date={day.dateKey} className={`tag-link-notebook__line ${over === day.dateKey ? 'tag-link-notebook__line--over' : ''} ${day.dateKey === targetDate ? 'tutorial-highlight' : ''}`} disabled={blocked}
            onClick={(event) => { if (event.detail === 0) onAssign(day.dateKey); else setHint(true); }}
            onDragOver={(event) => { if (!blocked && event.dataTransfer.types.includes(TAG_DRAG_TYPE)) { event.preventDefault(); setOver(day.dateKey); } }}
            onDragLeave={() => setOver(null)}
            onDrop={(event) => { event.preventDefault(); setOver(null); if (!blocked && event.dataTransfer.getData(TAG_DRAG_TYPE) === tag.id) onAssign(day.dateKey); }}>
            <span>{day.shortDate} · {day.weekdayLabel}</span><small>{dayOff ? 'Folga' : linked ? 'Já vinculada' : entry?.text || ''}</small>
          </Button>;
        })}
      </div>
    </section>
  </div>;
}
