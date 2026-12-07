import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

export const RESTORED_EVENT = 'still-watching:restored';

/**
 * "Back to top" pill: shows for a few seconds when you return to a tab partway down the page,
 * and slips away as soon as you start scrolling (or after 4 seconds).
 */
export function BackToTop() {
  const [show, setShow] = useState(false);
  const at = useRef(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onRestored = (e: Event) => {
      at.current = (e as CustomEvent<number>).detail;
      setShow(true);
      clearTimeout(timer);
      timer = setTimeout(() => setShow(false), 4000);
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - at.current) > 40) setShow(false);
    };
    window.addEventListener(RESTORED_EVENT, onRestored);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener(RESTORED_EVENT, onRestored);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <button
      type="button"
      className={`back-to-top${show ? ' is-on' : ''}`}
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      onClick={() => {
        setShow(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    >
      <Icon name="chevronRight" size={14} strokeWidth={2.6} className="back-to-top__arrow" />
      Back to top
    </button>
  );
}
