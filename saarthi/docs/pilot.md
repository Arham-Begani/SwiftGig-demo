# Saarthi · Bengaluru pilot

A worker uses one WhatsApp thread from signup through proof of work. A family can book on the web or stay in WhatsApp. Both channels read the same job. The existing marketplace, worker app, Gig World, Gig ID and landing page stay in place.

## 01 · Flow maps

### Worker on WhatsApp

**Hi → consent and role → one voice note → draft → confirm → optional photos → available**

The first script selects Kannada, Hindi or English. A neutral “Hi” defaults to English. Send “language” at any point to switch. The worker states name, trade, neighbourhood and experience. Correct a draft by sending a replacement note. Skip the portrait and portfolio independently. A worker can send up to three work photos. The public profile shows no phone, payment handle or street address.

**Offer → accept → start trip → on the way → reached → job done → photo → amount → family rating → verified record**

An offer shows issue, area, approximate distance, price guidance and time. “Call family” explains when calling becomes available. Acceptance unlocks the name, number, street address and Maps link. Declining or waiting ten minutes moves the request to the next available candidate. The old buttons lose authority. When all three are exhausted, Operations sees the unassigned job and the family can cancel.

A rejected proof photo keeps the worker at the same step. A spoken or typed amount is in rupees. The family checks the proof and chooses a rating. That single transition creates the verified record. Publication of the proof requires a separate family choice.

**Return → my jobs / my link / busy today / free today / change area / help**

Busy pauses offers to 06:00 IST. “photos” resumes portfolio uploads. “upi name@bank” sets the private payment handle. “rank” opts into the end-of-month area list, and “rank off” leaves. “report” flags a conversation. “stop” pauses messages and “start” resumes them. “delete my data” requires a second tap, revokes sessions, removes owned media and detaches the user from confirmed history.

### Family on the web

**WhatsApp sign-in link → /family → speak, type or attach → estimate and up to three matches → Book → time and address → confirm**

Returning families can use **Book again → confirm** with a saved address and “Now”. If the preferred worker is unavailable the app shows available matches. The selected worker gets the first offer. The confirmation explains fallback to other matches.

**Requested → accepted → on the way → reached → done → check proof and amount → pay directly → rate → save**

The family can cancel while requested or accepted. The active page polls every five seconds while visible. WhatsApp notifications allow the browser to be closed. The payment goes to the worker in cash or through the worker’s UPI link. A rating confirms the work, without asserting payment settlement.

### Family on WhatsApp

**Hi → Book help → area list → voice, photo or text → problem and price → worker choices → time → address → confirm**

“Fix something” returns to the problem. The saved address is shown for confirmation on later bookings. “Cancel my 5 PM booking” asks before cancelling the one open booking. “My jobs” recovers the current state. At completion the bot sends the proof, accepts a voice review and offers a 1–5 list. The family can then save the worker. “Web” opens the same account in the browser.

## 02 · Message design

The companion message catalog gives the exact text and replies in all three languages. Each row maps to a runtime key. Curly braces are substituted at delivery. Area and worker names come from live data. The price comes from confirmed local work. Job-specific replies carry the job ID. Only server-authorized transitions change a record.

In an active chat, up to three options use reply buttons. Longer menus use a list. Outside the service window, use an approved template. Consent, locale, the last inbound timestamp and the current step survive between messages. The voice-note flow uses structured extraction only after consent.

## 03 · Screen-by-screen wireframes

| Screen | Layout from top to bottom | Main decision and recovery |
|---|---|---|
| Family home | Brand, language, Book help and Your home tabs. Area selector, Bengaluru skyline, large problem field, microphone, camera and Find help. Direct-pay note and familiar faces below. | Type and search, or send media immediately. If media is unavailable the text field remains usable. |
| Issue and matches | One diagnosis line with observed price or a quote prompt. Top-match reason followed by at most three rows. Each shows portrait, level, local verified count, smaller rating, languages, distance, joining date and work images. | Book one worker. Return to change the problem or area if none are available. |
| Confirm | Worker and issue summary, Now / Today / Pick a time, address field, privacy and handoff explanation. | Confirm booking. Future times are interpreted in IST. |
| Live job | Current stage in large type. Worker and issue above a vertical timeline with event times. | Call once accepted. Cancel before travel or report a problem. |
| Review | Proof image, final rupees, direct payment details, five rating choices, optional voice note and unchecked public-photo permission. | Confirm and rate. An invalid rating cannot create a verified job. |
| Receipt | Confirmation, worker, issue, photo, amount and rating. | Save this worker or return to Your home. |
| Your home | Address, applicable maintenance notes, saved workers and dated receipts. | Rebook a worker. Only tank cleaning after six months and a pre-monsoon check can appear, with no push campaign. |
| Public record | Portrait, trades, area, level and verified total above languages, work photos and dated confirmations. | View proof at /w/name without signing in. No worker dashboard required. |
| Operations | Today, area and trade selectors. Counts by stage, new users and unaccepted requests. Weekly figures above a compact roster. | Select a status, inspect pending requests, search the roster and review the weekly chart. Empty states stay visible. Refreshes every 30 seconds. |

### Matching and recognition

Filter by service, availability and a 10 km pilot radius. Distances approximate the separation between neighbourhood centres. A zero means the same area. Rank by level, local confirmations, total verified count, rating, distance and time to respond. Return at most three. A level improves ranking without overriding eligibility.

| Level | Confirmed jobs |
|---|---|
| New | 0–4 |
| Trusted | 5–24 |
| Pro | 25–99 |
| Star | 100 or more |

With three or more matching confirmed jobs, show the observed 20th–80th percentile range for that area, trade and issue. With less evidence, ask the family and worker to agree on a quote. Sunday’s summary counts confirmed jobs, reported amounts, mean rating, a high-rated comment and consecutive active weeks. A month-end list includes only opted-in workers with work that month.

## 04 · Data and API

### Data model

Postgres stores private JSONB records keyed by kind and ID. Media has a separate binary table. Events and reviews are embedded in the same job transaction, with SQL views for reporting. The reference lists are in lib/common.mjs. All timestamps are epoch milliseconds. Calendars and schedules use India time.

| Entity | Key fields and access |
|---|---|
| Worker | Public slug, name, trade IDs, area, languages, years, avatar and portfolio. Server-only phone, UPI handle, availability pause, consent, recognition preference and last activity. |
| Family | UUID, private WhatsApp phone, display name, area, saved address, saved worker IDs, draft and language. |
| Job | UUID, family, assigned worker, fallback queue, issue, localized labels, urgency, trade, area, private address, schedule, offer and acceptance times, status, proof, amount and publication flag. |
| JobEvent | Job ID, stage, server timestamp and worker at transition. Every offer is an event. |
| Review | One per confirmed job, rating 1–5, optional translated comment and completion time. No worker write path. |
| Media | UUID, owning chat, compressed bytes, MIME type, transcript and creation time. Only linked public photos and authorized family proof are served. |
| Area and Trade | Eight Bengaluru area names with approximate coordinates. Plumber, Electrician and Carpenter. Extend the issue dictionary alongside new trades. |
| Chat and session | Phone, consent timestamp, locale, state and draft. Hashed single-use login and expiring session IDs. |
| Inbox, outbox and reports | Deduplicated inbound ID, delivery time, attempts, localized payload, job association, report reference and time. |

### Routes

| Method and path | Contract |
|---|---|
| GET /family | Family client. Exchange a private link fragment or use the current session. |
| GET /w/[slug] | Public projection of the worker’s verified history and permitted images. |
| GET /admin | Founder client. Requires a dedicated session created with an access key and authenticator code. |
| GET /api/whatsapp | Verify the configured token and return the Meta challenge. |
| POST /api/whatsapp | Verify the raw-body signature and destination number, deduplicate message IDs and enqueue. |
| POST /api/family/login | Exchange a one-time code for a secure, HttpOnly cookie. |
| POST /api/family/home | Return the signed-in family’s jobs, regulars and reminders. |
| POST /api/family/analyse | Multipart text, optional file and area. Return a draft ID, normalized issue, trade, urgency, range and matches. |
| POST /api/family/book | Draft ID, worker, schedule and address. Recheck availability and create the first offer atomically. |
| POST /api/family/cancel | Cancel the owner’s eligible job by ID. |
| POST /api/family/rate | Multipart job ID, rating, publish flag and optional audio. Finalize one submitted job. |
| POST /api/family/save | Save the worker from the family’s own confirmed job. |
| POST /api/family/preference | Update area or language. |
| POST /api/family/report | Record a report against the user’s job. |
| POST /api/family/admin-login | Exchange access key and authenticator code for a 30-minute operations session. |
| POST /api/family/admin | Session-protected operations view filtered by area and trade. |
| POST /api/family/logout, /api/family/admin-logout | Revoke the appropriate server session and clear its HttpOnly cookie. |
| GET /api/media/[id] | Authorize public or private photo access and prevent caching. |
| POST /api/family/simulate | Local demo only. Advance one worker step with sample proof. |

Family POST requests use the same origin and the X-Saarthi header set to 1. Worker transitions arrive only from signed WhatsApp events in live mode. The pilot accepts one active booking per family and worker. An offer expires after 600 seconds. The queue consumer retries failed deliveries and records exhausted failures.

### Measurement

Today uses the creation date of a request and its current stage. Unaccepted requests span all dates. This week starts Monday at 00:00 IST. A repeat family has a confirmed job this week and a prior confirmation. An active worker completed at least one confirmed job this week. Average acceptance measures minutes from first request to acceptance, including handoffs.

## 05 · Build and rollout order

| Order | Release slice | Evidence needed before widening access |
|---|---|---|
| 1 | Worker WhatsApp signup, job acceptance and proof | Use real test numbers. Time a first-time plumber in each language, aiming for under two minutes. Interrupt signup, resume, decline, time out and submit a real photo. Confirm the old offer no longer works. |
| 2 | Family booking, payment and confirmation | Time new and returning families on a low-cost phone, aiming for under one minute. Check UPI and cash handoff, private proof, address edits, cancellation and rebooking. |
| 3 | AI and matching | Evaluate code-mixed voice, noisy rooms, misleading images and ambiguous descriptions with consented samples. Review distance estimates and compare price ranges with confirmed invoices. Test delivery outside the active chat window. |
| 4 | Useful return visits | Validate weekly totals, optional recognition, pause and deletion. Test month boundaries, no repeated sends and no irrelevant reminders. |
| 5 | Founder operations and release | Reconcile counts against source events. Review incident ownership, rate limits, data retention and translations. Load-test the queue. Route only the pilot URLs after approval. |

The timing goals are usability targets. A new booking with a new address requires more actions than a saved-address repeat booking. No field timings, real payments, production provider delivery or public deployment are claimed.
