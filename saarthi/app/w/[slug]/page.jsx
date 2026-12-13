import { notFound } from "next/navigation";
import { transaction, sandbox } from "../../../lib/store.mjs";
import { profile, date, langs } from "../../../lib/common.mjs";
import { Logo, Avatar, Badge, Rating, Photos } from "../../parts";
export const dynamic = "force-dynamic";
export default async function Page({ params }) {
  const { slug } = await params;
  const p = await transaction((s) => {
    const w = s.workers.find((w) => w.id === slug);
    return w ? profile(s, w) : null;
  });
  if (!p) notFound();
  return (
    <>
      <header>
        <nav>
          <Logo />
          <span className="label">{sandbox ? "Demo · " : ""}Gig ID</span>
        </nav>
      </header>
      <main className="narrow">
        <section className="panel">
          <div className="row">
            <Avatar person={p} size={90} />
            <div>
              <h2>{p.name}</h2>
              <p>
                {p.trades.join(" · ")} · {p.area}
              </p>
              <div className="row">
                <Badge p={p} />
                <Rating p={p} />
              </div>
            </div>
          </div>
          <p className="record">
            <strong>{p.n}</strong> Verified jobs
          </p>
          <p>
            {p.langs.map((l) => langs[l]).join(" · ")} · Since {date(p.created)}
          </p>
          <Photos p={p} />
        </section>
        <h2>Verified work</h2>
        {p.history.map((j, i) => (
          <article key={i} className="line row">
            {j.photo && <img className="thumb" alt="" loading="lazy" src={j.photo} />}
            <div className="grow">
              {j.trade} · {j.area}
              <small>{date(j.at)}</small>
            </div>
            ★ {j.rating}
          </article>
        ))}
      </main>
    </>
  );
}
