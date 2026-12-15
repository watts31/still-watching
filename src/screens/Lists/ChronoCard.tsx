import { Artwork } from '../../components/Artwork';
import type { ChronoCollection } from '../../data/chrono';
import { navigate } from '../../lib/router';
import { useCatalog } from '../../state/catalog';
import { countLabel } from '../../lib/chronoSteps';
import { useChronoProgress } from './ChronoPage';

/** A collection on the Lists page: its art, and how far through you are. */
export function ChronoCard({ c }: { c: ChronoCollection }) {
  const { get } = useCatalog();
  const { done, next } = useChronoProgress(c);
  const art = c.steps[next ?? c.steps.length - 1];
  const total = c.steps.length;
  return (
    <button type="button" className="chrono-card" onClick={() => navigate({ name: 'chrono', id: c.id })}>
      <Artwork art={get(art.id)?.artwork ?? { tone: '#1a1c22' }} kind="backdrop" size="w780" className="chrono-card__art" />
      <span className="chrono-card__text">
        <span className="chrono-card__name">{c.name}</span>
        <span className="chrono-card__sub">{done === total ? 'Complete' : done ? `${done} of ${total} watched · Up next: ${get(c.steps[next!].id)?.title ?? c.steps[next!].title}` : `${countLabel(c.steps)} in story order`}</span>
      </span>
      <span className="chrono-card__bar" aria-hidden="true">
        <i style={{ width: `${(done / total) * 100}%` }} />
      </span>
    </button>
  );
}
