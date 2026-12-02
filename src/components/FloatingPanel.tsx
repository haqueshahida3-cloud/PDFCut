// A compact panel for contextual information (selection details, document facts). On larger screens
// it floats over the content and can be collapsed; on phones it sits in the page flow instead, where
// there is no room to float without covering the thing it describes.
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useIsPhone } from '../lib/media';
import { cn } from '../utils/cn';

export function FloatingPanel({ title, children }: { title: string; children: ReactNode }) {
  const phone = useIsPhone();
  const [open, setOpen] = useState(true);
  return (
    <aside
      aria-label={title}
      className={cn('glass rounded-card p-3 shadow-xl', phone ? 'w-full' : 'absolute bottom-4 start-4 z-30 w-64')}
    >
      <button type="button" className="flex w-full items-center justify-between text-sm font-semibold" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {title}
        {open ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronUp className="h-4 w-4" aria-hidden="true" />}
      </button>
      {open && <div className="mt-2">{children}</div>}
    </aside>
  );
}
