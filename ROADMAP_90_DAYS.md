# SwiftGig 10x-20x Improvement Plan

## Goal
Transform SwiftGig from a strong prototype into a secure, scalable, conversion-optimized platform in 90 days.

## Priority Framework
- **P0**: Security + reliability blockers
- **P1**: Architecture + scalability core
- **P2**: UX polish + growth systems

---

## P0 (Week 1-2): Secure + Unblock Core Reliability

### SEC-01 - Rotate Secrets + Remove Tracked Credentials
- **Priority**: P0
- **Effort**: M
- **Owner**: Backend/DevOps
- **Scope**:
  - Rotate all exposed keys
  - Remove tracked secrets
  - Replace with environment variables + `.env.example`
- **References**:
  - `backend/.env`
  - `frontend/.env`
  - `backend/serviceAccountKey.json`
- **Acceptance Criteria**:
  - No live secrets in repo
  - App boots only from env vars
  - Rotated keys validated in staging/prod

### SEC-02 - Add Secret Scanning in CI
- **Priority**: P0
- **Effort**: S
- **Owner**: DevOps
- **Scope**:
  - Add CI secret scan
  - Add local pre-commit guard
- **Acceptance Criteria**:
  - PR fails on secret detection

### INF-01 - Fix Flask/Render Port Contract
- **Priority**: P0
- **Effort**: S
- **Owner**: Backend
- **Scope**:
  - Flask reads `PORT` first
  - Validate Render service startup
- **References**:
  - `backend/app.py:221`
  - `render.yaml:18`
- **Acceptance Criteria**:
  - Clean deploy starts successfully
  - `/chat` responds healthy

### AUTHZ-01 - Firestore Rules Parity
- **Priority**: P0
- **Effort**: L
- **Owner**: Backend/Firebase
- **Scope**:
  - Add rules for all active collections
  - Enforce ownership-based read/write
- **References**:
  - `firestore.rules`
- **Acceptance Criteria**:
  - Core flows pass without permission errors
  - No broad open rules

### AUTHZ-02 - Tighten Storage Rules
- **Priority**: P0
- **Effort**: M
- **Owner**: Backend/Firebase
- **Scope**:
  - Restrict chat attachments and job images to authorized users
- **References**:
  - `storage.rules:15`
  - `storage.rules:32`
- **Acceptance Criteria**:
  - Unauthorized access denied
  - Authorized flow unaffected

### CHAT-01 - Unify Conversation ID Strategy
- **Priority**: P0
- **Effort**: M
- **Owner**: Frontend
- **Scope**:
  - Single deterministic conversation ID logic across app
- **References**:
  - `frontend/src/pages/worker_dashboard/Messages.jsx:255`
  - `frontend/src/pages/worker_dashboard/Requests.jsx:541`
- **Acceptance Criteria**:
  - No duplicate threads for same participants/job

### QA-01 - Critical Smoke Suite
- **Priority**: P0
- **Effort**: M
- **Owner**: QA/Fullstack
- **Scope**:
  - Smoke tests: auth, post job, apply, chat, GigBot, payment init
- **Acceptance Criteria**:
  - >95% pass rate on CI main

---

## P1 (Week 3-6): Architecture + Scale Readiness

### ARCH-01 - Choose Canonical Realtime Architecture
- **Priority**: P1
- **Effort**: L
- **Owner**: Tech Lead
- **Scope**:
  - Choose Firestore realtime **or** Socket.IO as single source
  - Deprecate unused path
- **References**:
  - `backend/server.js`
  - Frontend chat modules
- **Acceptance Criteria**:
  - One realtime architecture in production

### ARCH-02 - Server-Side Workflow Enforcement
- **Priority**: P1
- **Effort**: L
- **Owner**: Backend
- **Scope**:
  - Move job/payment transitions to trusted backend logic
- **Acceptance Criteria**:
  - Invalid transitions blocked server-side
  - Transition audit logs available

### PAY-01 - Production-Grade Payment Lifecycle
- **Priority**: P1
- **Effort**: L
- **Owner**: Backend/Payments
- **Scope**:
  - Replace broken/dead payment route
  - Add signed intents + webhook verification + reconciliation
- **References**:
  - `backend/routes/payment.js`
  - `backend/server.js`
- **Acceptance Criteria**:
  - Payment state is webhook-verified and immutable/auditable

### PERF-01 - Unread Counter Optimization
- **Priority**: P1
- **Effort**: M
- **Owner**: Frontend
- **Scope**:
  - Replace expensive unread scans with counters
- **References**:
  - `frontend/src/components/NotificationCenter.jsx:73`
- **Acceptance Criteria**:
  - Significant read reduction per session

### PERF-02 - Batch Seen Updates + Pagination
- **Priority**: P1
- **Effort**: M
- **Owner**: Frontend
- **Scope**:
  - Batch message `seen` writes
  - Paginate message/search/feed reads
- **References**:
  - `Messages.jsx:344`
  - `SearchOverlay.jsx:41`
  - `SearchOverlay.jsx:69`
- **Acceptance Criteria**:
  - Lower p95 latency and read costs

### OBS-01 - Observability Baseline
- **Priority**: P1
- **Effort**: M
- **Owner**: Fullstack
- **Scope**:
  - Structured logs, error tracking, request IDs
- **Acceptance Criteria**:
  - Dashboard for errors + latency by route/service

---

## P2 (Week 7-12): UX Quality + Growth Systems

### UX-01 - Replace Blocking Alerts/Confirms
- **Priority**: P2
- **Effort**: M
- **Owner**: Frontend
- **Scope**:
  - Use resilient modals/toasts + retryable errors
- **Acceptance Criteria**:
  - No blocking browser dialogs in key flows

### UX-02 - Route + Message Handoff Consistency
- **Priority**: P2
- **Effort**: M
- **Owner**: Frontend
- **Scope**:
  - Fix route mismatches and entry context handoff
- **References**:
  - `SearchOverlay.jsx:181`
  - `PublicProfile.jsx:219`
- **Acceptance Criteria**:
  - Navigation and prefill behavior are consistent

### A11Y-01 - Accessibility Pass
- **Priority**: P2
- **Effort**: M
- **Owner**: Frontend
- **Scope**:
  - Keyboard nav, labels, focus states, contrast
- **Acceptance Criteria**:
  - Lighthouse accessibility > 90 for core dashboards

### DATA-01 - Data Model + Index Hardening
- **Priority**: P2
- **Effort**: L
- **Owner**: Fullstack
- **Scope**:
  - Document schema/state model
  - Add index strategy + migration plan
- **Acceptance Criteria**:
  - Predictable query performance and documented schema evolution

### ENG-01 - CI/CD Hard Gates + Rollback
- **Priority**: P2
- **Effort**: M
- **Owner**: DevOps
- **Scope**:
  - Lint/test/security/build gates, preview envs, rollback runbook
- **Acceptance Criteria**:
  - Controlled releases with documented rollback and low MTTR

---

## Sprint Cadence (90 Days)
1. **Sprint 1**: SEC-01, SEC-02, INF-01, CHAT-01  
2. **Sprint 2**: AUTHZ-01, AUTHZ-02, QA-01  
3. **Sprint 3**: ARCH-01, PERF-01, PERF-02  
4. **Sprint 4**: ARCH-02, PAY-01, OBS-01  
5. **Sprint 5**: UX-01, UX-02, A11Y-01  
6. **Sprint 6**: DATA-01, ENG-01

---

## KPIs

### By Day 30
- 0 tracked secrets
- 100% clean boot from env-only config
- >95% smoke pass rate
- 0 authz failures in supported core flows

### By Day 60
- >=40% reduction in Firestore reads/session
- Chat p95 latency improved (targeted and monitored)
- Critical-flow test coverage >=70%
- P0/P1 production error rate <1%

### By Day 90
- +25% post->accept conversion
- +20% accepted->completed gigs
- +15% D30 retention
- Payment ambiguity/failure <0.5%
- Release rollback MTTR <30 minutes

---

## Global Definition of Done
- Least-privilege security is enforced
- Critical user journeys are stable and tested
- Realtime and payment architecture are coherent and auditable
- Performance and reliability metrics are measurable and improving
