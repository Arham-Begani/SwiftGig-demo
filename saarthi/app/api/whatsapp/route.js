import { pool, sandbox } from "../../../lib/store.mjs";
import { signed, persistEvents } from "../../../lib/cloud.mjs";
import { matchesSecret, bounded } from "../../../lib/security.mjs";
export function GET(request) {
  const p = new URL(request.url).searchParams;
  if (
    !sandbox &&
    p.get("hub.mode") === "subscribe" &&
    matchesSecret(p.get("hub.verify_token"), process.env.WA_VERIFY_TOKEN)
  )
    return new Response(p.get("hub.challenge"), { headers: { "Content-Type": "text/plain" } });
  return new Response(null, { status: 403 });
}
export async function POST(request) {
  if (sandbox) return new Response(null, { status: 403 });
  try {
    const raw = await bounded(request, 1024 * 1024);
    if (!signed(raw, request.headers.get("x-hub-signature-256"), process.env.WA_APP_SECRET))
      return new Response(null, { status: 403 });
    const client = await pool().connect();
    try {
      await persistEvents(client, JSON.parse(raw), process.env.WA_PHONE_ID);
    } finally {
      client.release();
    }
    return new Response(null, { status: 200 });
  } catch (e) {
    return new Response(null, { status: e.client ? 413 : e instanceof SyntaxError ? 400 : 503 });
  }
}
