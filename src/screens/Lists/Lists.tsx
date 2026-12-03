import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { navigate } from '../../lib/router';
import { countTitles } from '../../state/catalog';
import { ListMosaic } from './ListMosaic';
import { NewListSheet } from './NewListSheet';
import { useAllLists } from './useListContents';

/** The Lists tab: four built-in lists that fill themselves, then your own lists. */
export function Lists() {
  const { builtIn, custom } = useAllLists();
  const [creating, setCreating] = useState(false);

  return (
    <main className="screen lists">
      <header className="page-head">
        <h1 className="t-page-title">Lists</h1>
        <button type="button" className="icon-btn page-head__action" aria-label="New list" onClick={() => setCreating(true)}>
          <Icon name="plus" size={22} strokeWidth={2} />
        </button>
      </header>

      <div className="list-tiles">
        {builtIn.map((l) => (
          <button key={l.id} type="button" className="list-tile" onClick={() => navigate({ name: 'list', id: l.id })}>
            <span className={`list-tile__count${l.id === 'watching' ? ' is-accent' : ''}`}>{l.showIds.length}</span>
            <span className="list-tile__name">{l.name}</span>
          </button>
        ))}
      </div>

      <section className="lists__section" aria-labelledby="your-lists">
        <h2 id="your-lists" className="t-section-title">
          Your Lists
        </h2>
        {custom.length === 0 ? (
          <div className="lists__empty">
            <p>Make lists like “Comfort shows” or “Watch with Jess.”</p>
            <Button variant="secondary" icon={<Icon name="plus" size={18} strokeWidth={2.2} />} onClick={() => setCreating(true)}>
              New List
            </Button>
          </div>
        ) : (
          <ul className="list-rows">
            {custom.map((l) => (
              <li key={l.id}>
                <button type="button" className="list-row" onClick={() => navigate({ name: 'list', id: l.id })}>
                  <ListMosaic showIds={l.showIds} />
                  <span className="list-row__text">
                    <span className="list-row__name">{l.name}</span>
                    <span className="t-caption">
                      {countTitles(l.showIds)}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={18} strokeWidth={2} className="list-row__chev" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="lists__section" aria-labelledby="shared-lists">
        <h2 id="shared-lists" className="t-section-title">
          Shared with Friends
        </h2>
        <p className="lists__note">Shared lists, like a Movie Night list with friends, arrive with accounts.</p>
      </section>

      {creating && <NewListSheet onClose={() => setCreating(false)} />}
    </main>
  );
}
