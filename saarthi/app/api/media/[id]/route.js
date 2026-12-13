import { transaction, getMedia, sandbox } from "../../../../lib/store.mjs";
import { hash } from "../../../../lib/jobs.mjs";
export async function GET(req, { params }) {
  const { id } = await params;
  if (sandbox || !/^[-a-f0-9]{36}$/.test(id)) return new Response(null, { status: 404 });
  const url = "/api/media/" + id;
  const allowed = await transaction((s) => {
    const family = s.sessions.find(
      (x) =>
        !x.login && x.expires > Date.now() && x.id === hash(req.cookies.get("family")?.value || ""),
    )?.family;
    return (
      s.workers.some((w) => w.avatar === url || w.photos.includes(url)) ||
      s.jobs.some(
        (j) =>
          j.photo === url &&
          ((j.status === "confirmed" && j.publish) ||
            (family && family === j.family && ["submitted", "confirmed"].includes(j.status))),
      )
    );
  });
  const file = allowed && (await getMedia(id));
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.bytes, {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
