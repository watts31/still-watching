import { useState } from 'react';
import { useInstall } from '../lib/install';
import { showToast } from '../lib/toast';
import { Button } from './Button';
import { Icon } from './Icon';

const DISMISS_KEY = 'still-watching.install.dismissed';

/**
 * Offer "Add to Home Screen" when the app is open in a browser. Hidden once installed, and
 * (when `dismissible`) after tapping ✕.
 */
export function InstallCard({ dismissible = false, title = 'Get the app', body }: { dismissible?: boolean; title?: string; body?: string }) {
  const inst = useInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return dismissible && localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  if (inst.installed || dismissed || (!inst.canPrompt && !inst.iosTip)) return null;

  return (
    <section className="install-card">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={44} height={44} className="install-card__icon" />
      <div className="install-card__text">
        <p className="install-card__title">{title}</p>
        <p className="install-card__body">
          {inst.canPrompt ? body ?? 'Add Still Watching? to your home screen. It opens like a regular app.' : 'Tap Share, then “Add to Home Screen.”'}
        </p>
      </div>
      {inst.canPrompt && (
        <Button
          variant="primary"
          onClick={async () => {
            if (await inst.install()) showToast('Added to your home screen');
          }}
        >
          Install
        </Button>
      )}
      {dismissible && (
        <button
          type="button"
          className="icon-btn install-card__x"
          aria-label="Not now"
          onClick={() => {
            setDismissed(true);
            try {
              localStorage.setItem(DISMISS_KEY, '1');
            } catch {
              /* ignore */
            }
          }}
        >
          <Icon name="close" size={16} strokeWidth={2.2} />
        </button>
      )}
    </section>
  );
}
