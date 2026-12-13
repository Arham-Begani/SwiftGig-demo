"use client";
import { useEffect, useState } from "react";
import { Logo } from "../parts";
import { areas, trades, date, time } from "../../lib/common.mjs";
import { translate } from "../words";
import { RefreshCw } from "lucide-react";
const t = translate("en");
export default function Admin() {
  const [area, A] = useState(""),
    [trade, T] = useState(""),
    [token, K] = useState(""),
    [key, auth] = useState(""),
    [data, D] = useState(null),
    [error, E] = useState(""),
    [refresh, R] = useState(0);
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/family/admin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-saarthi": "1",
            Authorization: "Bearer " + key,
          },
          body: JSON.stringify({ area, trade }),
        });
        if (alive && res.ok) {
          D(await res.json());
          E("");
        } else if (alive) {
          D(null);
          E(res.status === 401 ? "Enter your admin access key." : "Could not load jobs.");
        }
      } catch {
        if (alive) E("Check your connection.");
      }
    }
    load();
    const id = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [area, trade, key, refresh]);
  const stats = (items) => (
    <div className="stats">
      {items.map(([label, value]) => (
        <div key={label} className="big">
          <small>{label}</small>
          {value}
        </div>
      ))}
    </div>
  );
  return (
    <>
      <header>
        <nav>
          <Logo />
          <span className="label">{data?.sandbox ? "Demo" : "Operations"} · Bengaluru</span>
        </nav>
      </header>
      <main className="admin">
        <div className="row justify-between">
          <h1>Today</h1>
          <button className="icon" aria-label="Refresh" onClick={() => R(refresh + 1)}>
            <RefreshCw size={19} />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {!data && error && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              auth(token);
              R(refresh + 1);
            }}
          >
            <input
              type="password"
              aria-label="Admin key"
              value={token}
              onChange={(e) => K(e.target.value)}
            />
            <button className="primary">Sign in</button>
          </form>
        )}
        {data && (
          <>
            <div className="row">
              <select
                className="filter"
                aria-label="Area"
                value={area}
                onChange={(e) => A(e.target.value)}
              >
                <option value="">All areas</option>
                {Object.keys(areas).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <select
                className="filter"
                aria-label="Trade"
                value={trade}
                onChange={(e) => T(e.target.value)}
              >
                <option value="">All trades</option>
                {trades.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </div>
            <section className="panel">
              {stats([
                ...Object.entries(data.statuses).map(([k, v]) => [
                  k === "submitted" ? "Awaiting rating" : t(k),
                  v,
                ]),
                ["New workers", data.newWorkers],
                ["New families", data.newFamilies],
              ])}
            </section>
            <h2>Waiting for a worker · {data.waiting.length}</h2>
            {data.waiting.length ? (
              data.waiting.map((j) => (
                <div className="line row" key={j.id}>
                  <strong>
                    {j.trade} · {j.area}
                  </strong>
                  <span className="warning">
                    {j.worker ? "Offered " + time(j.offered) : "No matches left"}
                  </span>
                  <small>#{j.id.slice(0, 8)}</small>
                </div>
              ))
            ) : (
              <p>No unaccepted requests.</p>
            )}
            <h2>This week</h2>
            <section className="panel">
              {stats([
                ["Confirmed jobs", data.completed],
                ["Repeat families", data.repeat],
                ["Active workers", data.active],
                ["Avg. acceptance", data.minutes + " min"],
              ])}
            </section>
            <h2>Workers · {data.workers.length}</h2>
            {data.workers.map((w, i) => (
              <div className="line row" key={i}>
                <div className="grow">
                  <strong>{w.name}</strong>
                  <small>{w.area}</small>
                </div>
                <span>{w.level}</span>
                <span>{w.n} jobs</span>
                <span>★ {w.rating || "—"}</span>
                <small>
                  Last active {date(w.last)} · {time(w.last)}
                </small>
              </div>
            ))}
            <footer>All reports · {data.reports}</footer>
          </>
        )}
      </main>
    </>
  );
}
