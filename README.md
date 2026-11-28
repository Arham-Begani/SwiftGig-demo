# SwiftGig

Local help, fast — and steady work close to home.

SwiftGig is a two-sided marketplace: **customers** post small local jobs (plumbing, electrical, cleaning, tutoring…), and nearby **workers** with matching skills accept them, chat, do the work and get paid directly.

Every job a worker finishes builds their **Gig ID** — a digital work identity for blue-collar gig workers that they own and can share with anyone.

## What's in the app

**Gig World & the Gig ID** (the heart of the app)
- **Gig ID** — a worker's public work identity at `/id/<worker>`: ID badge, a *verified record* (jobs done, rating, respect, verified photos), trades with job counts and ratings, a wall of work photos and a dated work history from customer reviews. Opens for anyone, no account or app needed. Jobs and ratings are written by SwiftGig when a customer confirms a job — workers can't edit them.
- **Share** — one tap to WhatsApp, the phone's share sheet, copy link, or a QR code to show a customer in person.
- **Gig World feed** (`/world`) — workers post photos of finished work. A post linked to a SwiftGig job gets a **verified tick** with the customer's rating (enforced in `firestore.rules`, can't be faked). Others give *Respect* (one per person), customers can *Message* or *Hire* straight from a post, anyone can report a post. Filter by trade, by city and verified only; the *Workers* tab is the directory.
- **Built for cheap phones and bad networks** — photos are shrunk in the browser before upload (a 3 MB camera photo becomes ~25 KB), the feed loads 480 px thumbnails a page at a time, *Data saver* (automatic on 2G / Save-Data) shows photos only when tapped, an offline banner shows what's saved on the phone, and a service worker keeps the app and photos cached. On a throttled 360 px phone (6× slower CPU, slow 3G) Gig World shows its first post ~1 s after tapping the tab, and opens with no connection at all.
- **Privacy** — phone, UPI ID and email live in a private sub-document, readable only by the owner and the other side of a job they share.

**Workers** (phone-first, five tabs: Jobs · Gig World · My work · Messages · My ID)
- Jobs: an On duty / Off duty switch (hi-vis tape on the header while on duty), the job you're on with *Mark as done*, *Message* and *Call*, then open jobs matching your skills and city (or all jobs), with filters and sorting
- My work: earnings this week / month / all time, an 8-week chart, jobs in progress, and a passbook of completed jobs
- My ID: their ID badge, *Share my Gig ID*, their work wall, and profile details (photo, skills, hourly rate, UPI ID, about)
- After a job is confirmed: *Show this work on Gig World* posts it with the verified tick

**Employers / customers** (Home · My jobs · Gig World · Messages · Profile) — a "site office":
- Work-order composer on the home page (type the job, pick the trade, post), stats strip, a job board with three columns (check & pay · looking for a worker · in progress), "your regulars" with one-tap *Book again*, and a printed rate card
- Post a job as a work order with a live preview of the docket workers will see
- Browse proof of work and the worker directory in Gig World, open any worker's Gig ID; payments ledger with a running total

- Confirm and pay: the worker's UPI ID with copy and pay-link, amount paid, 1–5 rating and review, then a receipt

**Languages**: English, हिन्दी, मराठी, বাংলা, தமிழ், తెలుగు — picked on the sign-in screen (before any English is needed), saved to the profile, switchable any time. Dates and "5 min ago" are localised by the browser; notifications are stored as type + params so each person reads them in their own language.

**Shared**: real-time chat with photos, a notifications page, help & FAQ (with optional AI answers), light/dark/automatic theme, switch between hiring and working.

### Job lifecycle

```
open ──accept──▶ accepted ──mark done──▶ submitted ──confirm & rate──▶ completed
  │                 │  ▲                                    
  └──cancel──▶ cancelled   └──worker withdraws (back to open)
```

Every transition is enforced by `firestore.rules` — e.g. only the assigned worker can mark a job done, only the customer can complete it, and a worker's rating can only change in the same atomic write that creates a review for a job that customer owns.

## Stack

- **Frontend** — React 19, Vite 7, Tailwind CSS 4, React Router, lucide icons (`frontend/`)
- **Backend** — Firebase Auth, Firestore, Storage (no server needed for the core app)
- **GigBot (optional)** — Flask + Gemini (`backend/app.py`). The chat bubble only appears when `VITE_BACKEND_URL` is set.

## Getting started

```bash
cd frontend
cp .env.example .env   # fill in your Firebase web config
npm install
npm run dev
```

### Try the demo (one command, nothing to configure)

```bash
bash demo/start.sh        # needs Node 20+ and Java 21+; then open http://localhost:4300
```

Runs the app with the Firebase emulators and demo data: workers, open jobs and Gig World posts.
Sign in as **ravi@demo.in** (worker) or **priya@demo.in** (customer), password `swiftgig`.
Use two browsers (or a private window) to be both at once. Nothing touches a real Firebase project.

### Local development without touching production

```bash
# terminal 1 — from the repo root
npx firebase-tools emulators:start --project demo-swiftgig --only auth,firestore,storage
# terminal 2
cd frontend && npm run dev:emulators
```

### Tests

```bash
cd frontend
npm run lint
npm run test:rules   # 70 allow/deny checks against firestore.rules in the emulator
npm run i18n:check   # every UI string translated in every language
```

### Deploy

```bash
cd frontend && npm run build && cd ..
npx firebase-tools deploy --only hosting,firestore:rules,firestore:indexes,storage
```

GigBot: deploy `backend/` (see `render.yaml`) with `GEMINI_API_KEY` and `FIREBASE_SERVICE_ACCOUNT` set, then set `VITE_BACKEND_URL` in `frontend/.env`.

## Data model

| Collection | Purpose |
|---|---|
| `users/{uid}` | public profile / Gig ID: `username, role (worker/customer), city, skills[], rate, bio, available, profilePicture, rating, totalRatings, completedGigs` |
| `users/{uid}/private/contact` | `phone, upiId, email` — owner and job partners only |
| `jobs/{id}` | `service, jobTitle, description, images[], jobCity, location, price, paymentType, urgency, status, employerId, workerId, invitedWorkerId, expiresAt…` |
| `reviews/{jobId}` | one review per job |
| `conversations/{customerId_workerId}` + `/messages` | one chat thread per customer/worker pair |
| `notifications/{id}` | in-app notifications |
| `work_updates/{id}` | Gig World posts: `workerId, imageUrl, thumbUrl, trade, cityKey, area, description, jobId, jobRating, verified, respectCount, timestamp` (indexes in `firestore.indexes.json`) |
| `respects/{uid_postId}` | one respect per person per post |
| `reports/{id}` | reported posts (write-only; review with the admin SDK) |

Older documents (`acceptedBy`, role `employer`, lowercase cities) are still read correctly.
