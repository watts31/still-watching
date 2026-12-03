# Still Watching?

Track every episode. Share every opinion.

A TV and movie tracker for friends: log what you watch, rate it, share lists, chat without spoilers, and let **Flick Pick** decide what to watch tonight. It's built as a web app you can install from Chrome, and it will be packaged for the Play Store later.

## Status

| Area | State |
|---|---|
| Home: Up Next, Your Shows, Friends feed | ✅ Working |
| Mark Watched (saved on this device) | ✅ Working |
| Real shows, episodes, artwork (TMDB) | ✅ Working, cached on device |
| Where to Watch (JustWatch via TMDB) | ✅ Working (US) |
| Search shows and movies together (Show / Movie tags) | ✅ Working |
| Movies: pages, Mark Watched → rate, director & cast, Movies to Watch on Home | ✅ Working |
| Show pages: seasons, episodes, catch-up marking | ✅ Working |
| Back button / swipe-back between screens | ✅ Working |
| Ratings: 5 stars with halves on the Arc (drag along a curve) | ✅ Working (friends' scores arrive with accounts) |
| Episode details (still, description) and episode ratings | ✅ Working |
| Lists: Watching / Want to Watch / Watched / Dropped (automatic, shows and movies) | ✅ Working |
| Custom lists: create, rename, delete, mix shows and movies, All · Shows · Movies filter | ✅ Working |
| Discover: Shows / Movies switch, trending, airing / in theaters, top rated, genres, quick add | ✅ Working |
| Profile: stats, all-time Top 10 (drag to rank), favorite genres, how you rate | ✅ Working |
| Coming Up: new episodes and movie release days, by day (Home + full screen) | ✅ Working |
| Badges: 8 tiered (Bronze → Platinum) + 3 one-off, progress rings, unlock pop-ups | ✅ Working |
| Friends tab | Placeholder (needs accounts) |
| Trailers (YouTube via TMDB) | ✅ Working (tap to play) |
| First-time rating tutorial (slide the arc, tap the number to lock) | ✅ Working |
| Works offline (app + posters saved on the phone) | ✅ Working |
| Accounts: email sign-in link (no password), library saved to your account, works across devices | ✅ Working (needs the Supabase setup in supabase/) |
| Friends: invite links, search, requests, friend profiles, activity feed, friends’ ratings | ✅ Working (needs supabase/02_friends.sql) |
| Shared lists: make with friends, everyone adds/removes, "added by", members, rename/leave/delete | ✅ Working (needs supabase/03_shared_lists.sql) |
| Chat: one-on-one and groups, live, unread badges, spoiler tags that blur for friends not caught up | ✅ Working (needs supabase/04_chat.sql) |
| Flick Pick: mood / rewatch / time questions, deck from your lists + popular picks, swipe Flick it / Ice it / Nope, live matches, results | ✅ Working (needs supabase/06_flick_pick.sql) |
| Chat, Flick Pick | Phase 2 |

Shows are real (a starter library with sample progress). Friends and their activity are placeholders until accounts exist.

## Run it

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev      # opens a local test version; add it to your phone over Wi-Fi with the "Network" link
npm run build    # production build in dist/
```

Every push to `main` also publishes a test version to GitHub Pages (see `.github/workflows/deploy.yml`).

**TMDB token:** the build reads `VITE_TMDB_TOKEN`. On GitHub it comes from the `TMDB_TOKEN` Actions secret. To run locally, create `.env.local` (git-ignored) with `VITE_TMDB_TOKEN=<your API Read Access Token>`. Without it the app runs, but shows a notice instead of real data.

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data comes from JustWatch.

## How it's organized

```
src/
  styles/tokens.css     Design tokens (colors, type, spacing). Change the look here.
  styles/*.css          Global, component and screen styles. They only use tokens.
  components/           Reusable pieces: Button, Artwork, ShowCard, TabBar…
  screens/              Home, Search and Show page.
  lib/router.ts         Screen addresses (#/search, #/show/tv-123) so the back button works.
  state/library.tsx     Your watch history (instant updates, saved locally).
  lib/progress.ts       "What's next" logic: next episode, progress, labels.
  data/                 Types and sample data.
```

## Rules of the road

- **Looks come from tokens.** No hex codes or pixel sizes in components. Use the variables in `tokens.css`, which mirror the *Still Watching?* design system.
- **Tracking, never playback.** Primary buttons log, rate, add or share. There are no play buttons.
- **Snappy.** Images fade into placeholders of the exact same size, rails scroll with snap, taps respond instantly, and the data catches up underneath.
- **Accessible.** 44px tap targets, real buttons, labels on icon buttons, 4.5:1 text contrast.

## To revisit
- **Install prompt** ("Get the app" card / install after accepting an invite): didn't appear in a quick test. Note Chrome never offers installs in Incognito, so retest in a normal tab on a phone without the app installed (or on a friend's phone).
- **Guest accounts (Supabase anonymous sign-in)** so everyone's library is saved online from first open, even without signing in. Signing in later upgrades the guest account in place. Needs "Allow anonymous sign-ins" turned on in Supabase; plus a cleanup for guest accounts unused 6+ months and a gentle "sign in to keep this safe" nudge. Do this before a domain move or wide sharing.
- **Domain move handoff**: when moving off watts31.github.io, the old address passes your sign-in to the new domain and redirects, so guests and signed-in people keep everything. Also update Supabase Site URL / Redirect URLs and Google's authorized origins.
- **Photo screening before the Play Store**: profile photos are friends-only with a Report button today (reports land in the `reports` table in Supabase; delete a photo from Storage → avatars/<user id>). Before launch, add automatic image screening (e.g. a Supabase Edge Function calling an image-moderation API) and a way to review reports.
