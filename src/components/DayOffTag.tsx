import { Coffee, Sun } from 'lucide-react';

export const DayOffTag = () => (
  <span className="day-off-tag" title="Dia de folga">
    <Coffee size={13} strokeWidth={2.2} />
    Folga
    <Sun size={12} strokeWidth={2.2} />
  </span>
);
