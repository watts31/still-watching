import { useEffect, useRef, useState } from 'react';
import { showToast } from '../lib/toast';
import { useAccount } from '../state/account';
import { MAX_THOUGHT, useThoughts, type Visibility } from '../state/thoughts';
import { Button } from './Button';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

interface Props {
  titleId: string;
  /** The title's name. */
  title: string;
  /** Episode key ("s1e3") and its label ("S1 · E3"), for a thought on one episode. */
  ep?: string;
  epLabel?: string;
  onClose: () => void;
}

/** Write or edit your thoughts on a movie, show or episode. Private unless you choose Friends. */
export function ThoughtSheet({ titleId, title, ep = '', epLabel, onClose }: Props) {
  const thoughts = useThoughts();
  const account = useAccount();
  const existing = thoughts.get(titleId, ep);
  const [body, setBody] = useState(existing?.body ?? '');
  const [vis, setVis] = useState<Visibility>(existing?.visibility ?? 'me');
  const [spoiler, setSpoiler] = useState(existing?.spoiler ?? false);
  const box = useRef<HTMLTextAreaElement>(null);
  const canShare = Boolean(account.session) && !account.isGuest;

  useEffect(() => {
    const t = setTimeout(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }, 80);
    return () => clearTimeout(t);
  }, []);

  const save = () => {
    const text = body.trim();
    if (!text) {
      if (existing) {
        thoughts.remove(titleId, ep);
        showToast('Thoughts deleted');
      }
      return onClose();
    }
    thoughts.save({ titleId, ep, title, body: text, visibility: canShare ? vis : 'me', spoiler: vis === 'friends' && spoiler });
    showToast(vis === 'friends' && canShare ? 'Saved · Friends can see it' : 'Saved · Only you can see it');
    onClose();
  };

  return (
    <Sheet title={existing ? 'Your Thoughts' : 'Add Your Thoughts'} subtitle={epLabel ? `${title} · ${epLabel}` : title} onClose={onClose}>
      <div className="thought-sheet">
        <label className="visually-hidden" htmlFor="thought-body">
          Your thoughts
        </label>
        <textarea
          id="thought-body"
          ref={box}
          className="text-input thought-sheet__box"
          placeholder="What did you think?"
          maxLength={MAX_THOUGHT}
          rows={6}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        {body.length > MAX_THOUGHT - 200 && (
          <p className="t-caption thought-sheet__count">
            {body.length} / {MAX_THOUGHT}
          </p>
        )}

        <p className="t-eyebrow thought-sheet__label">Who can see this</p>
        <div className="kind-switch thought-sheet__vis" role="tablist" aria-label="Who can see this">
          {(['me', 'friends'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={vis === v}
              className={vis === v ? 'is-active' : undefined}
              disabled={v === 'friends' && !canShare}
              onClick={() => setVis(v)}
            >
              <Icon name={v === 'me' ? 'lock' : 'friends'} size={15} strokeWidth={2.2} /> {v === 'me' ? 'Only Me' : 'Friends'}
            </button>
          ))}
          <span className="kind-switch__thumb" data-kind={vis === 'friends' ? 'movie' : 'tv'} aria-hidden="true" />
        </div>
        <p className="t-caption thought-sheet__hint">
          {!canShare
            ? 'Sign in with an account to share thoughts with friends.'
            : vis === 'me'
              ? 'Private. Just for you.'
              : 'Your friends will see this on its page and in their feed.'}
        </p>

        {vis === 'friends' && canShare && (
          <button type="button" role="switch" aria-checked={spoiler} className="toggle-row thought-sheet__spoiler" onClick={() => setSpoiler(!spoiler)}>
            <span className="toggle-row__text">
              <span>Contains spoilers</span>
              <span className="t-caption">Blurred for friends who haven’t seen it yet</span>
            </span>
            <span className={`switch${spoiler ? ' is-on' : ''}`} aria-hidden="true">
              <span className="switch__knob" />
            </span>
          </button>
        )}

        <div className="thought-sheet__actions">
          <Button variant="primary" onClick={save} disabled={!body.trim() && !existing}>
            Save
          </Button>
          {existing && (
            <button
              type="button"
              className="section__link is-danger thought-sheet__delete"
              onClick={() => {
                thoughts.remove(titleId, ep);
                showToast('Thoughts deleted');
                onClose();
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
