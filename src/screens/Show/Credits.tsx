import { useState } from 'react';
import type { Show } from '../../data/types';
import { navigate } from '../../lib/router';
import { personIdByName } from '../../lib/tmdb';
import { showToast } from '../../lib/toast';

/** "Directed by" / "Created by" and "Starring", with every name opening that person's page. */
export function Credits({ show }: { show: Show }) {
  const people = show.people ?? [];
  // Older saved titles only have names: look the person up by name when tapped.
  const leads = people.length ? people.filter((p) => p.role !== 'cast') : show.director ? [{ id: 0, name: show.director, role: 'director' as const }] : [];
  const cast = people.length ? people.filter((p) => p.role === 'cast').slice(0, 6) : (show.cast ?? []).map((name) => ({ id: 0, name, role: 'cast' as const }));
  if (!leads.length && !cast.length) return null;
  const leadLabel = leads[0]?.role === 'creator' ? 'Created by' : 'Directed by';
  return (
    <section className="show__section credits-list">
      {leads.length > 0 && (
        <p>
          <span className="t-eyebrow">{leadLabel}</span>
          <Names list={leads} />
        </p>
      )}
      {cast.length > 0 && (
        <p>
          <span className="t-eyebrow">Starring</span>
          <Names list={cast} />
        </p>
      )}
    </section>
  );
}

function Names({ list }: { list: { id: number; name: string }[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <span className="credits-list__names">
      {list.map((p, i) => (
        <span key={`${p.id}-${p.name}`}>
          {i > 0 && ', '}
          <button
            type="button"
            className="person-link"
            disabled={busy === p.name}
            onClick={async () => {
              if (p.id) return navigate({ name: 'person', id: String(p.id) });
              setBusy(p.name);
              const id = await personIdByName(p.name);
              setBusy(null);
              if (id) navigate({ name: 'person', id: String(id) });
              else showToast(`Couldn’t find ${p.name}`);
            }}
          >
            {p.name}
          </button>
        </span>
      ))}
    </span>
  );
}
