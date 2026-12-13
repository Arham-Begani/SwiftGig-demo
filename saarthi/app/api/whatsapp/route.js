import { transaction, sandbox } from "../../../lib/store.mjs";
import { signed, enqueue } from "../../../lib/cloud.mjs";
export function GET(request) {
  const p = new URL(request.url).searchParams;
  if (
    !sandbox &&
    process.env.WA_VERIFY_TOKEN &&
    p.get("hub.mode") === "subscribe" &&
    p.get("hub.verify_token") === process.env.WA_VERIFY_TOKEN
  )
    return new Response(p.get("hub.challenge"));
  return new Response(null, { status: 403 });
}
export async function POST(request) {
  const raw = await request.text();
  if (sandbox || !signed(raw, request.headers.get("x-hub-signature-256"), process.env.WA_APP_SECRET))
    return new Response(null, { status: 403 });
  await transaction((s) => enqueue(s, JSON.parse(raw), process.env.WA_PHONE_ID));
  return new Response(null, { status: 200 });
}
