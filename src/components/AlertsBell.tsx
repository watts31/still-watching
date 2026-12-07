import { useEffect, useRef, useState } from 'react';
import { useAlerts, type Alert } from '../state/alerts';
import { useCatalog } from '../state/catalog';
import { since } from '../screens/Chat/chatUtils';
import { Artwork } from './Artwork';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

/** The bell on Home: a count when something's new, a little swing when it arrives, and the Alerts panel. */
export function AlertsBell() {
  const a = useAlerts();
  const [open, setOpen] = useState(false);
  const [ding, setDing] = useState(false);
  const last = useRef(a.unread);

  useEffect(() => {
    if (a.unread > last.current) {
      setDing(true);
      const t = setTimeout(() => setDing(false), 900);
      last.current = a.unread;
      return () => clearTimeout(t);
    }
    last.current = a.unread;
  }, [a.unread]);

  return (
    <>
      <button
        type="button"
        className={`icon-btn bell${ding ? ' is-ding' : ''}`}
        aria-label={a.unread ? `Alerts, ${a.unread} new` : 'Alerts'}
        onClick={() => setOpen(true)}
      >
        <Icon name="bell" size={22} strokeWidth={1.9} />
        {a.unread > 0 && <span className="bell__badge">{a.unread > 9 ? '9+' : a.unread}</span>}
      </button>
      {open && <AlertsSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function AlertsSheet({ onClose }: { onClose: () => void }) {
  const a = useAlerts();
  // Highlight what was new when the panel opened, then mark it all seen.
  const [seenBefore] = useState(a.seenAt);
  useEffect(() => {
    a.markSeen();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet title="Alerts" onClose={onClose}>
      {a.alerts.length > 0 && (
        <button type="button" className="alerts__clear" onClick={a.clearAll}>
          Clear all
        </button>
      )}
      {a.alerts.length === 0 ? (
        <div className="alerts__empty">
          <span className="alerts__empty-icon" aria-hidden="true">
            <Icon name="bell" size={26} />
          </span>
          <p>You’re all caught up.</p>
        </div>
      ) : (
        <ul className="alerts">
          {a.alerts.map((al) => (
            <AlertRow
              key={al.id}
              al={al}
              fresh={al.at > seenBefore}
              onDismiss={() => a.dismiss(al.id)}
              onOpen={() => {
                onClose();
                a.open(al);
              }}
            />
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function AlertRow({ al, fresh, onOpen, onDismiss }: { al: Alert; fresh: boolean; onOpen: () => void; onDismiss: () => void }) {
  const { get } = useCatalog();
  const t = al.titleId ? get(al.titleId) : undefined;
  return (
    <li className="alert-item">
      <button type="button" className={`alert${fresh ? ' is-new' : ''}`} onClick={onOpen}>
        <span className="alert__lead">
          {al.person ? (
            <Avatar person={al.person} size={40} />
          ) : t ? (
            <Artwork art={t.artwork} kind="poster" size="w92" alt="" className="alert__poster" />
          ) : (
            <span className="alert__icon">
              <Icon name={al.icon} size={18} />
            </span>
          )}
          {al.person && (
            <span className="alert__kind" aria-hidden="true">
              <Icon name={al.icon} size={10} strokeWidth={2.6} />
            </span>
          )}
        </span>
        <span className="alert__text">
          <span className="alert__msg">{al.text}</span>
          <span className="t-caption">{since(al.at)}</span>
        </span>
        {fresh && <span className="alert__dot" aria-label="New" />}
      </button>
      <button type="button" className="alert__x" aria-label="Clear this alert" onClick={onDismiss}>
        <Icon name="close" size={14} strokeWidth={2.4} />
      </button>
    </li>
  );
}
