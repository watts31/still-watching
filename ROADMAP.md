# Still Watching? — Roadmap

## Main (free)
1. **Importer**: Letterboxd, IMDb, TV Time first; then Trakt, Netflix.
2. ~~Push notifications~~ — done.
3. **Diary dates**: when you watched something.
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
- Year in Review / Wrapped
- Deeper stats
- Rewatch history page + biggest swings
- Themes and app icons
- Profile extras + badge
- Advanced filters + smart lists
- **Chrono Watch**: guided story-order runs with tracking and Thoughts.
  - Single series: TMDB "episode groups" (Story Arc orders) where they exist, labeled fan-made.
  - Franchises (MCU, Star Wars, Star Trek…): hand-curated lists, official orders where published (e.g. Disney+ MCU timeline), source named on every list.
  - Marking a step marks it watched everywhere; Thoughts prompt as you go; spoiler warning for first-timers.
  - Keep one franchise free as a taste.
- Early access
- Founding Member lifetime price

## Always free
Tracking, rating, Rate More, importing, friends, chats, Swap Lists, Flick Pick, Rewatch / Then vs Now, people pages, Thoughts.

## How What's New works
New feature slides are queued (`release: RELEASE + 1` in `src/components/Tour.tsx`) and released only when the owner says so. Fixes and small tweaks don't get slides.
