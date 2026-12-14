/** Premium themes: an accent color, and a background. Applied as data attributes on <html>. */
export interface Theme {
  id: string;
  name: string;
  accent: string;
  /** Text on top of the accent color (dark for light accents). */
  ink: string;
}
export const THEMES: Theme[] = [
  { id: 'classic', name: 'Classic', accent: '#4f7dff', ink: '#ffffff' },
  { id: 'ember', name: 'Ember', accent: '#ff7a3d', ink: '#1a0b02' },
  { id: 'rose', name: 'Rose', accent: '#ff6b9a', ink: '#1f0710' },
  { id: 'violet', name: 'Violet', accent: '#9b7bff', ink: '#ffffff' },
  { id: 'mint', name: 'Mint', accent: '#3ecf8e', ink: '#04170e' },
  { id: 'ocean', name: 'Ocean', accent: '#2ec4d6', ink: '#03161a' },
  { id: 'gold', name: 'Gold', accent: '#e8bf4f', ink: '#1d1503' },
];
export const BACKGROUNDS = [
  { id: 'night', name: 'Night', bg: '#07080b' },
  { id: 'black', name: 'True Black', bg: '#000000' },
  { id: 'slate', name: 'Slate', bg: '#121620' },
];

/** Put a theme on the page (or the default when Premium is off). */
export function applyTheme(themeId?: string, bgId?: string) {
  const t = THEMES.find((x) => x.id === themeId) ?? THEMES[0];
  const b = BACKGROUNDS.find((x) => x.id === bgId) ?? BACKGROUNDS[0];
  const root = document.documentElement.style;
  root.setProperty('--accent', t.accent);
  root.setProperty('--accent-ink', t.ink);
  root.setProperty('--bg', b.bg);
  if (b.id === 'black') {
    root.setProperty('--surface-1', '#0b0c0f');
    root.setProperty('--surface-2', '#141519');
  } else if (b.id === 'slate') {
    root.setProperty('--surface-1', '#1a1f2b');
    root.setProperty('--surface-2', '#222837');
  } else {
    root.removeProperty('--surface-1');
    root.removeProperty('--surface-2');
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', b.bg);
}
