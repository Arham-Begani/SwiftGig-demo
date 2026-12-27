# Saarthi — notes for AI assistants

See README.md for the product overview, data model and job lifecycle.

## Layout
- `frontend/src/Root.jsx` — decides what loads first. Signed-out visitors get the landing page **without Firebase**; the app (`AccountApp.jsx`) loads in the background or when they go anywhere else. Nothing the landing page imports may import `firebase` (use `lib/session.js`, not `AuthContext`). `vite.config.js` has a small plugin that preloads the right chunks.
- `frontend/src/lib/pages.js` — every lazy page; add new pages here so tabs can preload them.
- `frontend/src/lib/` — `firebase.js` (init + emulator switch), `api.js` (**all writes**), `queries.js` (live read hooks), `constants.js` (services catalog, statuses), `match.js` (job matching & earnings), `format.js`
- `frontend/src/components/ui.jsx` — design-system primitives (Button, Panel, Sheet, Tabs, Choice, Chip, Field, StatusText…); `rows.jsx` — job/worker list rows and the job timeline. Colours come from tokens in `index.css` (`bg-paper`, `bg-surface`, `text-ink`, `text-muted`, `border-line`, `accent`…), which also handle dark mode.
- `frontend/src/pages/{auth,worker,customer,shared,world}` — screens. `App.jsx` routes `/` by role; workers also get `/my-work`, customers `/jobs`, `/post`. Everyone gets Gig World (`/world`, `/world?tab=workers`; workers post at `/world/new`).
- Gig ID: `pages/shared/GigId.jsx`, in the app at `/workers/:uid` and public (no login) at `/id/:uid` — the link workers share. `components/gigworld.jsx` holds the feed card, respect button, share sheet (WhatsApp, QR), work wall, data saver and offline banner.

## Design rules
- Paper & ink with hairline borders; one accent (safety orange) only for "needs attention" / live signals. Primary buttons are ink.
- No gradients, glows, emoji, decorative icon tiles or hover lifts. Icons only in navigation and where they carry meaning.
- Sentence case, plain words ("Mark as done", "Confirm and pay"). Lists over card grids.
- Brand vernacular (components/brand.jsx) — use it, don't invent new decoration:
  - `font-display` (Archivo condensed, heavy) for page titles, job titles and big money figures; `docket-label` (IBM Plex Mono caps) for small printed labels; mono for docket numbers and ledgers.
  - `Ticket` + `PriceStub`: a job as a work docket with a perforated tear-off stub. `JobDocket` for active jobs in lists.
  - `Stamp`: rubber stamp for finished states (PAID, CANCELLED, EXPIRED); animates only right after it happens.
  - `Receipt`: torn-edge slip for completed jobs. `WorkerIdCard`: the worker's badge on profiles.
  - `hazard` hi-vis tape: only for "on duty" (top of the worker header), urgent jobs and onboarding progress.
  - Worker vocabulary: "On duty" / "Off duty", "Passbook".
- `firestore.rules` / `storage.rules` — every job state transition is enforced here. If you add a field a worker writes, add it to the matching `hasOnly([...])` list and extend `frontend/tests/firestore-rules.test.mjs`.
- Privacy: a worker's `users/{uid}` doc is public (it is their Gig ID), so phone / UPI / email live in `users/{uid}/private/contact` and are only readable by the owner and the other side of a shared job. Write profiles through `saveProfile()` (it splits the fields); never put contact fields on the public doc — the rules reject it.
- Gig World posts (`work_updates`) can only claim `verified: true` for a job the worker completed, with that job's rating. Respect counts move only together with a `respects/{uid_postId}` marker.
- `backend/app.py` — optional GigBot (Flask + Gemini via `google-genai`).

## Commands
- `cd frontend && npm run dev` / `npm run dev:emulators` / `npm run lint` / `npm run build` / `npm run test:rules`

## Conventions
- Mobile first (test at 360–375px). Workers' primary action must be reachable without scrolling.
- Fonts are small subsets we host ourselves (`src/fonts/`, built by `scripts/build-fonts.sh`), not Google Fonts. If you need a character that isn't in the subset, rebuild them.
- Live lists take a cache key (`useLiveQuery(…, deps, key)`), so going back to a tab shows the last result at once instead of a placeholder. The cache is memory only and is cleared when the signed-in user changes.
- Workers' and customers' main action on a job stays pinned to the bottom on phones. `/post` and `/world/new` hide the tab bar.
- Cheap phones and 2G are the target: no `backdrop-blur`, lazy-load heavy code (`firebase/storage` via `getStorageLazy()`, the QR generator), feeds paginate, photos are compressed in the browser and shown as 480px thumbnails, and data saver (`useDataSaver`) hides photos until tapped. `public/sw.js` caches the shell, hashed assets and work photos — bump its `VERSION` if you change caching.
- Stored role values: `worker`, `customer` (legacy `employer` = customer). Worker on a job: `workerId` (legacy `acceptedBy`).
- No secrets in the repo: `.env` files and service-account keys are git-ignored.

## Translations
- Wrap every user-facing string in `t("English text")` (or `tn(n, "{n} job", "{n} jobs")`) from `src/i18n`. Interpolate with `{name}` placeholders — never concatenate translated fragments.
- English is the key. Add the translation to every file in `src/i18n/locales/` and run `npm run i18n:check` (fails on any missing key).
- Don't store translated text in Firestore. Store a type + params (see `NOTIFICATION_TEXT` in `lib/api.js`) and translate when rendering.
- Indic scripts: `index.css` drops letter-spacing and scales giant headlines for them; test long-script languages (Tamil, Telugu) at 375px.
