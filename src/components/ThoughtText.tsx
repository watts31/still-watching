import { useState } from 'react';

/** A thought's text. Spoilers stay blurred until you tap, unless you've already seen it. */
export function ThoughtText({ body, spoiler, seen, clamp = false }: { body: string; spoiler: boolean; seen: boolean; clamp?: boolean }) {
  const [shown, setShown] = useState(false);
  const hidden = spoiler && !seen && !shown;
  return (
    <div className={`thought-text${clamp ? ' is-clamped' : ''}${hidden ? ' is-hidden' : ''}`}>
      <p aria-hidden={hidden}>{body}</p>
      {hidden && (
        <button type="button" className="thought-text__reveal" onClick={() => setShown(true)}>
          Spoilers · Tap to show
        </button>
      )}
    </div>
  );
}
