#!/usr/bin/env bash
# Puts SwiftGig live on your own Firebase project — app, security rules, indexes,
# storage rules, hosting — and fills it with demo data. Safe to run again.
#
#   npx firebase-tools login                                   # once
#   bash deploy/firebase-demo.sh <project-id>                  # then open https://<project-id>.web.app
#   bash deploy/firebase-demo.sh <project-id> --no-demo-data   # existing project with real users: skip the demo accounts
#
# First create the project in the Firebase console — see deploy/README.md.
set -euo pipefail
PROJECT="${1:?Usage: bash deploy/firebase-demo.sh <firebase-project-id> [--no-demo-data]}"
SEED=1
[ "${2:-}" = "--no-demo-data" ] && SEED=0
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FB=(npx -y firebase-tools@15)
cd "$ROOT"

json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);$1})"; }

echo "1/5  Getting the web app config for $PROJECT"
APP_ID=$("${FB[@]}" apps:list WEB --project "$PROJECT" --json | json "process.stdout.write(((j.result||[])[0]||{}).appId||'')")
if [ -z "$APP_ID" ]; then
  APP_ID=$("${FB[@]}" apps:create WEB "SwiftGig" --project "$PROJECT" --json | json "process.stdout.write((j.result||{}).appId||'')")
fi
"${FB[@]}" apps:sdkconfig WEB "$APP_ID" --project "$PROJECT" --json | json "
  const find = (o) => {
    if (typeof o === 'string') {
      const m = o.match(/\{[\s\S]*\}/);
      if (!m) return null;
      for (const text of [m[0], m[0].replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '\$1\"\$2\":')]) {
        try { return find(JSON.parse(text)); } catch (e) { /* try the next form */ }
      }
      return null;
    }
    if (!o || typeof o !== 'object') return null;
    if (o.apiKey && o.projectId) return o;
    for (const v of Object.values(o)) { const f = find(v); if (f) return f; }
    return null;
  };
  const c = find(j);
  if (!c) { console.error('Could not read the web app config.'); process.exit(1); }
  if (!c.storageBucket) console.error('Warning: no Storage bucket yet — turn on Storage in the console (see deploy/README.md).');
  const env = [['API_KEY', c.apiKey], ['AUTH_DOMAIN', c.authDomain], ['PROJECT_ID', c.projectId], ['STORAGE_BUCKET', c.storageBucket], ['MESSAGING_SENDER_ID', c.messagingSenderId], ['APP_ID', c.appId]]
    .map(([k, v]) => 'VITE_FIREBASE_' + k + '=' + (v || ''));
  env.push('VITE_USE_EMULATORS=false', 'VITE_BACKEND_URL=');
  require('fs').writeFileSync('frontend/.env.production.local', env.join('\n') + '\n');
"

echo "2/5  Building the app"
cd "$ROOT/frontend"
[ -d node_modules ] || npm ci
npx vite build --mode production
cd "$ROOT"

echo "3/5  Deploying rules, indexes and hosting"
"${FB[@]}" deploy --project "$PROJECT" --only firestore:rules,firestore:indexes,storage,hosting --non-interactive

if [ "$SEED" = 1 ]; then
  echo "4/5  Adding demo data"
  node frontend/scripts/seed-firebase.mjs
else
  echo "4/5  Skipping demo data (--no-demo-data)"
fi

echo "5/5  Done"
echo
echo "  SwiftGig is live:  https://$PROJECT.web.app"
[ "$SEED" = 1 ] && echo "  Demo logins (password: swiftgig):  ravi@demo.in (worker) · priya@demo.in (customer)"
true
