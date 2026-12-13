# Saarthi release checklist

Scope is the independent Next.js application under `saarthi/`. The existing homepage and Firebase marketplace keep their current deployment. Use a separate HTTPS hostname for the new web service. Do not replace the existing root route.

## 1 · Prepare the release

Install Node 22.20 or newer, then run these commands from `saarthi/` in a fresh checkout. Keep secrets out of the build.

```sh
npm ci
npm run verify
```

Verification runs the automated tests, dependency advisory check, production build and a loopback smoke test. The smoke test deliberately sets the demo flag on a production build, checks private API denials, checks security headers and verifies fresh per-page script nonces. A failed step blocks the command. The dependency check needs registry access.

## 2 · Set up Postgres

Use a private database with TLS certificate verification and encrypted backups. Apply `schema.sql` with a migration role before starting this version, including on existing pilots. The migration adds a unique open assignment per worker. If an existing record conflicts, reconcile real assignments before retrying. Do not discard jobs.

Provision a dedicated application role with a generated password in the database provider. Keep ownership and migration privileges separate. Substitute the actual role name below.

```sql
GRANT USAGE ON SCHEMA saarthi TO saarthi_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  saarthi.records, saarthi.media, saarthi.limits TO saarthi_app;
```

Do not grant this schema to public, anonymous or browser roles. Disable SQL bind-value logging for private data. Use a provider connection that supports transactions, table locks and row locks. Keep the application role out of superuser and BYPASSRLS roles. If your provider uses a private CA, configure `NODE_EXTRA_CA_CERTS` with its trusted certificate file. Keep certificate verification enabled.

## 3 · Configure private runtime settings

Use the platform's server-side secret store for both processes. For local staging only, copy `.env.example` to the ignored `.env`. Never paste secrets into issues, chat, screenshots or browser configuration. All entries must be server-side, with no NEXT_PUBLIC prefix.

| Setting | Required value |
|---|---|
| SAARTHI_DEMO | 0. Only npm run demo on loopback uses fixtures. |
| PUBLIC_ORIGIN | Exact HTTPS origin, with no path or trailing slash. |
| DATABASE_URL | Dedicated app connection string with a URL-encoded password and database name. Use verify-full or omit SSL parameters and rely on the app's verified TLS configuration. |
| ADMIN_TOKEN | A unique random 32-byte value encoded as Base64URL. Store in a password manager. |
| ADMIN_TOTP_SECRET | A separate random 20-byte Base32 seed, 32 uppercase characters without spaces or padding. Enrol the same seed in an authenticator using 6 digits, SHA-1 and 30-second steps. Keep an encrypted recovery copy. |
| WA_NUMBER | International WhatsApp number in digits without a plus sign. |
| WA_PHONE_ID | The Meta phone number ID, distinct from the phone number. |
| WA_VERSION | Supported Graph version including the leading v. |
| WA_APP_SECRET | Meta app secret for signed webhook verification. |
| WA_VERIFY_TOKEN | Independent high-entropy webhook verification value. Use the same value in Meta. |
| WA_TOKEN | Restricted messaging access token for the configured number. |
| WA_TEMPLATE_RESUME, WA_TEMPLATE_WEEKLY, WA_TEMPLATE_TOP | Approved localized templates with the parameter layout described in the README. |
| GEMINI_API_KEY, GEMINI_MODEL | A restricted key and a supported multimodal model enabled for your account. Confirm data processing terms and billing limits. |

Run `npm run preflight` from the runtime environment. It checks configuration, role restrictions, TLS connectivity, tables and grants. It prints setting names without secret values. It does not contact Meta or Gemini.

## 4 · Start the services

Use `npm start` for the web process and `npm run queue` for one persistent queue process. Both run preflight. Use a service supervisor with automatic restarts. Terminate TLS at the ingress, forward the original Host and Origin, enforce a 6 MiB maximum request size, and apply IP-based throttling at a trusted edge. Do not expose a development server publicly. Disable caching on API and HTML routes. Restrict /admin and its API routes to your operations network or identity gateway as an additional layer.

Subscribe the test number to `/api/whatsapp`. Check that Meta media URLs use the allowed lookaside.fbsbx.com hostname. Changes in provider hosts or template formats need explicit review. Limit who can read operational logs and never log authorization headers, cookies, sign-in links, raw webhook bodies or uploaded content.

## 5 · Validate staging before launch

- Sign in to /admin using the access key and current authenticator code. Verify refresh, area and trade filters, worker search and logout. A second successful sign-in replaces the first. Sessions expire after 30 minutes.
- With two test phones, create a worker and a family. Verify consent, Kannada and Hindi voice, photo relevance checks, fallback offers, maps, consent withdrawal and the ten-minute sign-in link. Family sessions last seven days.
- Confirm a job via the web and another via WhatsApp. Verify private proof stays private unless explicitly published. Test “stop”, resubscription, reporting and deletion with disposable test accounts. Confirm approved templates beyond the active messaging window.
- Test loss of network, queue restarts and provider outages. The queue uses leases and retries. Provider delivery is at least once, so a crash after an external send can produce a duplicate notification.
- Review submitted reports, background processing delays, database lock waits, failed deliveries and HTTP errors. Configure alerts, budget caps and an on-call contact. Load-test representative traffic before increasing volume. Business-state writes still serialize on the records table. The admin summary still reads the current dataset. Avoid assuming city-scale capacity.
- Record data-retention decisions. The consumer removes expired sessions, webhook deduplication records after eight days and unreferenced media after 30 days. Linked work images persist until removed or detached. Set an expiry policy for backups and verify a restore.
- Arrange independent security and privacy review before public launch. Local tests do not validate deployment permissions, cloud infrastructure, provider delivery or every possible defect.

## Recovery

Pause ingress and the queue if job state is uncertain. Preserve an encrypted backup and reconcile in-flight jobs before restarting. If a secret is exposed, revoke it at the provider, rotate the corresponding runtime value and invalidate affected sessions in Postgres. A token rotation alone does not clear existing sessions. Restart both processes and verify sign-in. For rollback, restore the last tested application artifact with its compatible schema. Do not replay outbound messages blindly.

## Engineering references

The implementation uses [Next.js per-request CSP nonces](https://nextjs.org/docs/app/guides/content-security-policy). Review [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [OWASP upload controls](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) alongside provider-specific deployment controls.
