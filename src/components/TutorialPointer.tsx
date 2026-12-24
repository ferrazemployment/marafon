import { Pointer } from 'lucide-react';
import type { ReactNode } from 'react';

export function TutorialPointer({ message }: { message?: ReactNode }) {
  return <span className="tutorial-pointer"><Pointer size={22} strokeWidth={2.2} aria-hidden="true" />{message && <span className="tutorial-pointer__message" role="status">{message}</span>}</span>;
}
