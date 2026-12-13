BEGIN;
-- Private application schema. Only the server connection may access these tables.
CREATE SCHEMA IF NOT EXISTS saarthi;
REVOKE ALL ON SCHEMA saarthi FROM PUBLIC;
CREATE TABLE IF NOT EXISTS saarthi.records (
 kind text NOT NULL CHECK (kind IN ('workers','families','jobs','chats','outbox','seen','reports','sessions','inbox')),
 id text NOT NULL,
 doc jsonb NOT NULL CHECK (doc->>'id' = id),
 PRIMARY KEY(kind,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS unique_phone ON saarthi.records ((doc->>'phone')) WHERE kind IN ('workers','families');
CREATE UNIQUE INDEX IF NOT EXISTS unique_chat ON saarthi.records ((doc->>'phone')) WHERE kind='chats';
CREATE UNIQUE INDEX IF NOT EXISTS open_job ON saarthi.records ((doc->>'family')) WHERE kind='jobs' AND doc->>'status' NOT IN ('confirmed','cancelled');
CREATE TABLE IF NOT EXISTS saarthi.media (
 id uuid PRIMARY KEY, owner text NOT NULL, mime text NOT NULL, bytes bytea NOT NULL,
 transcript text, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS owner_media ON saarthi.media(owner);
CREATE OR REPLACE VIEW saarthi.job_events AS
 SELECT id AS job_id, event FROM saarthi.records CROSS JOIN LATERAL jsonb_array_elements(doc->'events') AS event WHERE kind='jobs';
CREATE OR REPLACE VIEW saarthi.reviews AS
 SELECT id AS job_id, doc->>'rating' AS rating, doc->>'comment' AS comment FROM saarthi.records WHERE kind='jobs' AND doc->>'status'='confirmed';
CREATE UNIQUE INDEX IF NOT EXISTS one_assignment ON saarthi.records ((doc->>'worker'))
 WHERE kind='jobs' AND doc->>'status' NOT IN ('confirmed','cancelled');
CREATE TABLE IF NOT EXISTS saarthi.limits (
 key text PRIMARY KEY, bucket bigint NOT NULL, hits integer NOT NULL, expires timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS limits_expiry ON saarthi.limits(expires);
CREATE INDEX IF NOT EXISTS job_worker ON saarthi.records ((doc->>'worker')) WHERE kind='jobs';
CREATE INDEX IF NOT EXISTS job_family ON saarthi.records ((doc->>'family')) WHERE kind='jobs';
REVOKE ALL ON ALL TABLES IN SCHEMA saarthi FROM PUBLIC;
CREATE INDEX IF NOT EXISTS message_due ON saarthi.records (((doc->>'due')::bigint)) WHERE kind IN ('inbox','outbox');
CREATE INDEX IF NOT EXISTS proof_lookup ON saarthi.records ((doc->>'photo')) WHERE kind='jobs';
CREATE INDEX IF NOT EXISTS portfolio_lookup ON saarthi.records USING gin ((doc->'photos')) WHERE kind='workers';
COMMIT;
