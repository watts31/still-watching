# Still Watching? — Roadmap

## Main (free)
1. **Importer**: ✅ Letterboxd + IMDb (Settings → Import from Another App; What's New slide queued for release 5). Next: TV Time, then Trakt, Netflix.
2. ~~Push notifications~~ — done.
3. ~~Diary dates~~ — done (recorded automatically; editable on episodes and movies).
4. ~~Thoughts~~ — done (private notes + shared reviews, spoiler blur).
5. ~~Cast & crew pages~~ — done.
6. **Move hidden suggestions to private storage** (friends can read the library).
7. **Go Quiet also hides progress** (undecided).
8. **Close Friends tier** — when the app goes public.
9. **Pull ratings toward whole/half stars** — only if needed.
10. **Top 10 picker search**: search box in Profile → Top 10 → Add (your titles first, then search everything).
11. **Rename "Add to a List" → "Add to Top 10 or a List"** (hold menu and ⋯ menu).
12. **Before going public**: captcha; Terms checkbox; state in the Terms; contact email + copyright agent; photo screening; username profanity filter.
13. **Google Play, then the App Store**; optional domain.

## Housekeeping
- Swap email sender from personal Gmail to stillwatchingapp@gmail.com once Google allows an app password; then delete the "Supabase" app password from the personal account.
- Remove the temporary Sign-in Log (Account & Privacy) once sign-outs stay fixed.
- SQL to run if not done: `18_thoughts.sql`, `19_lower_ratings.sql`.

## Premium (only if it takes off)
- ~~Year in Review / Wrapped~~ — 2026 preview done (Profile card; story slides; share). Later years use diary dates. **Decided: Premium only** (no free version).
- ~~Deeper stats~~ — done as **Insights** (Profile → Insights): rhythm (12-week heatmap, streaks, weekday, time of day, binges), taste (genres by hours + ratings, decades), critic (spread, vs everyone, disagreements), people, shows (top episodes)
- ~~Rewatch history page + biggest swings~~ — done (Profile → Rewatch History)
- ~~Themes~~ — done (Settings → Appearance: 7 accents × 3 backgrounds). App icons need the Play Store version.
- Profile extras + ~~badge~~ (badge done)
- ~~Advanced filters + smart lists~~ — done (Lists → Made for You → Smart List; Filter & Sort on every list). Idea: Discover filters next.
- **Chrono Collections** — ✅ live: Fast & Furious, Wizarding World, Alien, Middle-earth, The Hunger Games (movies only; Lists → Chrono Collections; link on each film's page; data in `src/data/chrono.ts`). Episode support ✅ (steps can be a movie, whole show, season or single episode). Next (paused, owner to say go): Star Wars, MCU, MonsterVerse. Also Conjuring, Indiana Jones, Saw, Hannibal, Transformers, Planet of the Apes. Original plan: pick a collection we've curated (e.g. MCU, Star Wars, Star Trek) and get the exact story-order watch list — movies and episodes — with tracking and Thoughts as you go.
  - Lists are made and checked by us; official orders where published (e.g. Disney+ MCU timeline), source named on each.
  - Marking a step marks it watched everywhere; spoiler note for first-time viewers.
  - Later, maybe: single-series story orders from TMDB "episode groups" (fan-made, labeled as such).
- Early access
- Founding Member lifetime price

## Promotion (when it's time)
- **Reddit**, posted from the owner's account through Claude in Chrome. Claude reads each sub's rules, writes a post that fits that sub, and posts only after the owner OKs that exact post. One at a time, never the same post copied across subs.
- Big movie/TV subs (r/movies, r/television) usually ban self-promotion: check, but expect no.
- Better fits: r/SideProject, r/androidapps, r/alphaandbetausers, r/IMadeThis.
- Strongest angle: people leaving other trackers ("imports your TV Time history"). Wait until the TV Time importer is done.
- Build the account's history first (genuine comments in those subs for a few weeks) so posts read as a person, not an ad.
- Start by drafting posts in chat for review.

## Always free
Tracking, rating, Rate More, importing, friends, chats, Swap Lists, Flick Pick, Rewatch / Then vs Now, people pages, Thoughts.

## Premium notes
- Premium is set per account in Admin (no payments yet). Premium features don't get What's New slides until Premium launches; then one launch announcement covers them.
- **Premium Welcome** slides are built and queued (`src/components/PremiumWelcome.tsx`, `LIVE = false`): all Premium features + Coming Soon. Shows once per account to Premium accounts when turned on. Preview: Admin → Preview Premium Welcome.

## How What's New works
New feature slides are queued (`release: RELEASE + 1` in `src/components/Tour.tsx`) and released only when the owner says so. Fixes and small tweaks don't get slides.
