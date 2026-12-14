/**
 * Premium: one switch (set by an admin for now), one look. Every premium feature uses these:
 * `usePremium()` to check, <PremiumTag/> to mark it, `openPremium()` to explain it.
 */
import { useSyncExternalStore } from 'react';
import { useAccount } from '../state/account';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export const usePremium = () => useAccount().premium;

/** The small gold "Premium" mark. */
export function PremiumTag({ label = 'Premium', onClick }: { label?: string; onClick?: () => void }) {
  return onClick ? (
    <button type="button" className="premium-tag" onClick={onClick}>
      <Icon name="star" size={11} strokeWidth={2.6} />
      {label}
    </button>
  ) : (
    <span className="premium-tag">
      <Icon name="star" size={11} strokeWidth={2.6} />
      {label}
    </span>
  );
}

/** What Premium includes. Status is honest about what exists yet. */
const FEATURES: { title: string; body: string; ready?: boolean }[] = [
  { title: 'Rewatch history', body: 'Every rewatch in one place, and your biggest rating swings. On your profile.', ready: true },
  { title: 'Insights', body: 'Your rhythm and streaks, taste by genre and decade, you vs. everyone as a critic, your people, your best episodes. On your profile.', ready: true },
  { title: 'Chrono Collections', body: 'Hand-built story-order watch lists for big franchises, tracked as you go.' },
  { title: 'Themes', body: 'Seven accent colors and three backgrounds for the whole app. Settings → Appearance.', ready: true },
  { title: 'Smart lists and filters', body: 'Lists that fill themselves from rules you pick, and Filter & Sort on every list. In Lists.', ready: true },
  { title: 'Year in Review', body: 'Your year in watching, slide by slide, ready to share. On your profile.', ready: true },
  { title: 'Premium badge', body: 'A gold mark on your profile.', ready: true },
  { title: 'Early access', body: 'Try new features before everyone else.' },
];

let open = false;
const subs = new Set<() => void>();
const set = (v: boolean) => {
  open = v;
  subs.forEach((f) => f());
};
export const openPremium = () => set(true);

/** Mount once in the app. */
export function PremiumHost() {
  const isOpen = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => open,
  );
  return isOpen ? <PremiumSheet onClose={() => set(false)} /> : null;
}

function PremiumSheet({ onClose }: { onClose: () => void }) {
  const premium = usePremium();
  return (
    <Sheet title="Still Watching? Premium" subtitle={premium ? 'You have Premium' : 'Extras for people who live in this app'} onClose={onClose}>
      <div className="premium-sheet">
        {premium && (
          <p className="premium-sheet__have">
            <PremiumTag label="Premium" /> Thanks for being here early. New Premium features show up for you as they’re ready.
          </p>
        )}
        <ul className="premium-sheet__list">
          {FEATURES.map((f) => (
            <li key={f.title}>
              <span className="premium-sheet__dot" aria-hidden="true">
                <Icon name={f.ready ? 'check' : 'star'} size={14} strokeWidth={2.4} />
              </span>
              <span>
                <strong>
                  {f.title}
                  {!f.ready && <span className="premium-sheet__soon">Coming</span>}
                </strong>
                <span className="t-caption">{f.body}</span>
              </span>
            </li>
          ))}
        </ul>
        {!premium && <p className="premium-sheet__foot t-caption">Premium isn’t available to buy yet. Everything you use today stays free.</p>}
      </div>
    </Sheet>
  );
}
