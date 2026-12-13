import { publicProfile } from "../../../lib/reads.mjs";
import { notFound } from "next/navigation";
import { transaction, sandbox, pool } from "../../../lib/store.mjs";
import { profile, date, langs } from "../../../lib/common.mjs";
import { Logo, Avatar, Badge, Photos } from "../../parts";
import { MapPin, Languages, Clock3, ShieldCheck, Star, ArrowLeft } from "lucide-react";
import Share from "./Share";
export const dynamic = "force-dynamic";
export default async function Page({ params, searchParams }) {
  const { slug } = await params;
  const page = Math.max(1, Math.min(100000, parseInt((await searchParams).page) || 1));
  const p = !sandbox
    ? await publicProfile(pool(), slug)
    : await transaction((s) => {
        const w = s.workers.find((w) => w.id === slug);
        return w ? profile(s, w) : null;
      }, true);
  if (!p) notFound();
  const rows = p.history.slice((page - 1) * 8, page * 8);
  return (
    <>
      <header>
        <nav>
          <Logo />
          <span className="label">{sandbox ? "Demo · " : ""}Gig ID</span>
        </nav>
      </header>
      <main className="profile">
        <div className="between">
          <a href="/family" className="textbtn">
            <ArrowLeft size={18} />
            Book help
          </a>
          <Share name={p.name} />
        </div>
        <div className="profileGrid">
          <section className="identity panel">
            <div className="row">
              <Avatar person={p} size={88} />
              <div>
                <h1>{p.name}</h1>
                <div className="row flex-wrap">
                  <Badge p={p} />
                  <span>{p.trades.join(" · ")}</span>
                </div>
              </div>
            </div>
            <div className="score">
              <div>
                <strong>{p.n}</strong>
                <small>
                  <ShieldCheck size={17} />
                  Verified jobs
                </small>
              </div>
              <div>
                <strong>{p.rating || "—"}</strong>
                <small>
                  <Star size={16} />
                  Rating
                </small>
              </div>
            </div>
            <p>
              <MapPin size={18} />
              {p.area}, Bengaluru
            </p>
            <p>
              <Languages size={18} />
              {p.langs.map((l) => langs[l]).join(" · ")}
            </p>
            <p>
              <Clock3 size={18} />
              Member since {date(p.created)}
            </p>
            {p.photos.length > 0 && (
              <>
                <h2>Work photos</h2>
                <Photos p={p} />
              </>
            )}
          </section>
          <section className="workBook">
            <h2>Verified work</h2>
            <p className="fine">Jobs confirmed by families on Saarthi</p>
            {!rows.length && <p className="line">No jobs to display.</p>}
            {rows.map((j, i) => (
              <article key={i} className="line row">
                {j.photo && (
                  <a href={j.photo} target="_blank" rel="noreferrer">
                    <img className="thumb" alt={j.trade + " work"} loading="lazy" src={j.photo} />
                  </a>
                )}
                <div className="grow">
                  <strong>{j.issue || j.trade}</strong>
                  <small>
                    {j.area} · {date(j.at)}
                  </small>
                </div>
                <span className="rating">
                  <Star size={14} fill="currentColor" />
                  {j.rating}
                </span>
              </article>
            ))}
            {p.n > 8 && (
              <div className="between">
                <a
                  className="textbtn"
                  aria-disabled={page === 1}
                  href={page > 1 ? "?page=" + (page - 1) : undefined}
                >
                  Previous
                </a>
                <small>
                  {page} / {Math.ceil(p.n / 8)}
                </small>
                <a
                  className="textbtn"
                  aria-disabled={page * 8 >= p.n}
                  href={page * 8 < p.n ? "?page=" + (page + 1) : undefined}
                >
                  Next
                </a>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
