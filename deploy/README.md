# Put Saarthi live on Firebase

You get a permanent link like `https://swiftgig-demo.web.app`, filled with demo workers, jobs and Gig World posts.

## 1. Create the project (Firebase console, about 5 minutes)

A **new** project is cleanest. To keep your **existing** project (`swiftgig-84927`) instead, skip to step 2 — but first delete the old service-account key from Google Cloud (**IAM & Admin → Service accounts → Keys**), because it is in this repo's git history. Then make sure steps 1.2–1.4 are done for that project.

1. Go to https://console.firebase.google.com → **Add project** → name it, for example `swiftgig-demo`. Google Analytics isn't needed.
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
   Optional: also enable **Google**.
3. **Build → Firestore Database → Create database** → *Start in production mode* → location **asia-south1 (Mumbai)**.
4. **Build → Storage → Get started** → production mode → same location.
   Storage asks you to switch to the pay-as-you-go **Blaze** plan. A demo stays well inside the free allowance; set a budget alert of ₹100 under **Usage and billing** if you'd like peace of mind.

Note the **project ID** shown under the project name (for example `swiftgig-demo` or `swiftgig-demo-1a2b3`).

## 2. Deploy (one command)

On a computer with Node 20+:

```bash
npx firebase-tools login
```

```bash
bash deploy/firebase-demo.sh YOUR-PROJECT-ID
```

Existing project with real users? Add `--no-demo-data` to skip the demo accounts:

```bash
bash deploy/firebase-demo.sh swiftgig-84927 --no-demo-data
```

The script builds the app, deploys the security rules, indexes, storage rules and hosting, then adds demo data through the same rules real users go through. It's safe to run again (it only redeploys and skips the demo data if it's already there).

**Demo logins** (password `swiftgig`): `ravi@demo.in` (worker) · `priya@demo.in` (customer).

## If something goes wrong

The script stops with a plain-language hint. The usual causes:
- **Email/Password sign-in not enabled** → step 1.2
- **Firestore database not created** → step 1.3
- **Storage not set up** → step 1.4

## Or host the website on Vercel

The website is a static build, so Vercel can serve it while Firebase stays the backend (sign-in, database, photos).

1. Vercel → **Add New → Project** → import the repo → **Root Directory: `frontend`** (it picks up `frontend/vercel.json`).
2. Add these environment variables, using the values from Firebase console → Project settings → Your apps → Web app:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.
3. Deploy the security rules to Firebase once (the website on Vercel needs them):

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project YOUR-PROJECT-ID
```

4. For Google sign-in, add the Vercel domain under Firebase → **Authentication → Settings → Authorized domains**.

## Email sign-in codes (Vercel)

Sign-up and sign-in send a 6-digit code by email (`frontend/api/otp`). Add these in Vercel → the project → **Settings → Environment Variables** (Production), then redeploy:

| Name | Value |
| --- | --- |
| `GMAIL_USER` | the Gmail address the codes come from |
| `GMAIL_APP_PASSWORD` | a Google **app password** for that account (Google Account → Security → 2-Step Verification → App passwords). Mark it **Sensitive**. |
| `FIREBASE_SERVICE_ACCOUNT` | the whole JSON file from Firebase → Project settings → Service accounts → **Generate new private key**. Mark it **Sensitive**. Never commit it. |

Until these are set, the site falls back to password sign-up and sign-in.

Tests (with the emulators running): `node tests/otp-stress.test.mjs` (see the header for the dev-server command) and `node tests/race.test.mjs`.

## Play Store listing links

- Privacy policy: `https://saarthi.works/privacy`
- Account deletion: `https://saarthi.works/delete-account` (in the app: Profile → Delete account)
- Support email shown in the app: `support@saarthi.works` — set up forwarding to your inbox in name.com.

Account deletion uses the same `FIREBASE_SERVICE_ACCOUNT` variable as the email codes; until it is set, the app tells people to email support instead.
