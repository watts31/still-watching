# Still Watching?

Track every episode. Share every opinion.

A TV and movie tracker for friends: log what you watch, rate it, share lists, chat without spoilers, and let **Flick Pick** decide what to watch tonight. It's built as a web app you can install from Chrome, and it will be packaged for the Play Store later.

## Status

| Area | State |
|---|---|
| Home: Up Next, Your Shows, Friends feed | ✅ Working with sample data |
| Mark Watched (saved on this device) | ✅ Working |
| Discover, Lists, Friends tabs | Placeholders |
| Real show data (TMDB) | Next |
| Accounts, friends, sharing (Supabase) | After TMDB |
| Chat, Flick Pick | Phase 2 |

All show titles, names and numbers are placeholders until TMDB is connected.

## Run it

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # opens a local test version; add it to your phone over Wi-Fi with the "Network" link
npm run build    # production build in dist/
```

Every push to `main` also publishes a test version to GitHub Pages (see `.github/workflows/deploy.yml`).

## How it's organized

```
src/
  styles/tokens.css     Design tokens (colors, type, spacing). Change the look here.
  styles/*.css          Global, component and screen styles. They only use tokens.
  components/           Reusable pieces: Button, Artwork, ShowCard, TabBar…
  screens/Home/         The Home screen.
  state/library.tsx     Your watch history (instant updates, saved locally).
  lib/progress.ts       "What's next" logic: next episode, progress, labels.
  data/                 Types and sample data.
```

## Rules of the road

- **Looks come from tokens.** No hex codes or pixel sizes in components. Use the variables in `tokens.css`, which mirror the *Still Watching?* design system.
- **Tracking, never playback.** Primary buttons log, rate, add or share. There are no play buttons.
- **Snappy.** Images fade into placeholders of the exact same size, rails scroll with snap, taps respond instantly, and the data catches up underneath.
- **Accessible.** 44px tap targets, real buttons, labels on icon buttons, 4.5:1 text contrast.
