import { Icon } from '../../components/Icon';
import { chronoFor } from '../../data/chrono';
import { navigate } from '../../lib/router';
import { useAccount } from '../../state/account';

/** On a movie's or show's page: "Part of Fast & Furious in story order · 6 of 11". Premium (and admins) for now. */
export function ChronoLink({ id }: { id: string }) {
  const account = useAccount();
  if (!account.premium && !account.isAdmin) return null;
  return (
    <>
      {chronoFor(id).map(({ c, steps }) => (
        <button key={c.id} type="button" className="chrono-link" onClick={() => navigate({ name: 'chrono', id: c.id })}>
          <span className="chrono-link__icon" aria-hidden="true">
            <Icon name="calendar" size={18} strokeWidth={2.2} />
          </span>
          <span className="chrono-link__text">
            <b>{c.name} in story order</b>
            <span>
              {id.startsWith('movie-')
                ? `This is film ${steps[0]} of ${c.steps.length}`
                : steps.length === 1
                  ? `Step ${steps[0]} of ${c.steps.length}`
                  : `Steps ${steps.slice(0, -1).join(', ')} and ${steps[steps.length - 1]} of ${c.steps.length}`}
            </span>
          </span>
          <Icon name="chevronRight" size={20} strokeWidth={1.8} />
        </button>
      ))}
    </>
  );
}
