import { Icon } from '../../components/Icon';
import { PremiumTag, openPremium, usePremium } from '../../components/Premium';
import { BACKGROUNDS, THEMES } from '../../lib/themes';
import { useLibrary } from '../../state/library';

/** Premium: pick an accent color and a background. Changes the whole app right away. */
export function Appearance() {
  const premium = usePremium();
  const lib = useLibrary();
  const theme = lib.theme ?? 'classic';
  const bg = lib.background ?? 'night';

  if (!premium) {
    return (
      <section className="settings__section rwh-locked">
        <PremiumTag />
        <p className="t-section-title">Make it yours</p>
        <p className="t-caption">Pick an accent color and a background for the whole app. Part of Premium.</p>
        <button type="button" className="admin-btn is-primary" onClick={openPremium}>
          About Premium
        </button>
      </section>
    );
  }

  return (
    <div className="appear">
      <div className="appear-preview" aria-hidden="true">
        <div className="appear-preview__row">
          <span className="appear-preview__poster" />
          <span className="appear-preview__lines">
            <b>Severance</b>
            <span>Next: S2 · E3</span>
            <span className="appear-preview__bar">
              <i />
            </span>
          </span>
        </div>
        <div className="appear-preview__row">
          <span className="appear-preview__chip is-on">Shows</span>
          <span className="appear-preview__chip">Movies</span>
          <span className="appear-preview__bubble">See you at 8!</span>
        </div>
      </div>

      <p className="ins-sub">Accent</p>
      <div className="appear-swatches" role="radiogroup" aria-label="Accent color">
        {THEMES.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} className={`appear-swatch${theme === t.id ? ' is-on' : ''}`} onClick={() => lib.setPrefs({ theme: t.id })}>
            <span className="appear-swatch__dot" style={{ background: t.accent }}>
              {theme === t.id && <Icon name="check" size={18} strokeWidth={3} />}
            </span>
            <span>{t.name}</span>
          </button>
        ))}
      </div>

      <p className="ins-sub">Background</p>
      <div className="appear-bgs" role="radiogroup" aria-label="Background">
        {BACKGROUNDS.map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={bg === b.id} className={`appear-bg${bg === b.id ? ' is-on' : ''}`} onClick={() => lib.setPrefs({ background: b.id })}>
            <span className="appear-bg__tile" style={{ background: b.bg }} />
            <span>{b.name}</span>
          </button>
        ))}
      </div>
      <p className="t-caption appear-note">Saved to your account, so it follows you to any phone.</p>
    </div>
  );
}
