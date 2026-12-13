import { pool, sandbox } from "../../../../lib/store.mjs";
import { sessionName } from "../../../../lib/security.mjs";
import { visibleImage } from "../../../../lib/reads.mjs";
import { hash } from "../../../../lib/jobs.mjs";
export async function GET(req, { params }) {
  const { id } = await params;
  if (sandbox || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))
    return new Response(null, { status: 404 });
  const file = await visibleImage(pool(), id, hash(req.cookies.get(sessionName(false))?.value || ""));
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.bytes, {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
