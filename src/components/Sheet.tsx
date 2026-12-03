import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface SheetProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

/** Bottom sheet. Rendered at the top of the page so it always sits above the tab bar. */
export function Sheet({ title, subtitle, onClose, children }: SheetProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const titleId = useRef(`sheet-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => {
    sheet.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="sheet-layer">
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div ref={sheet} className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="sheet__grip" aria-hidden="true" />
        <header className="sheet__head">
          <div>
            <h2 id={titleId} className="t-section-title">
              {title}
            </h2>
            {subtitle && <p className="t-caption">{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn sheet__close" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={20} strokeWidth={2} />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}
