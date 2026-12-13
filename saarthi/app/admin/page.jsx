"use client";
import { useEffect, useState } from "react";
import Tour from "../Tour";
import { Logo, Avatar, Badge } from "../parts";
import { areas, trades, date, time, steps } from "../../lib/common.mjs";
import {
  RefreshCw,
  LogOut,
  Search,
  Clock3,
  CheckCircle2,
  ChevronDown,
  ArrowUpRight,
  UsersRound,
  MapPin,
  LockKeyhole,
  BriefcaseBusiness,
} from "lucide-react";
const names = {
  requested: "Requested",
  accepted: "Accepted",
  travelling: "On the way",
  reached: "Reached",
  submitted: "Awaiting rating",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};
async function post(action, fields = {}) {
  const response = await fetch("/api/family/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-saarthi": "1" },
    body: JSON.stringify(fields),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok)
    throw Error(
      response.status === 401
        ? "auth"
        : response.status === 429
          ? "Too many attempts. Try again in a minute."
          : "Can’t load operations. Try again.",
    );
  return response.json();
}
function Filter({ label, value, change, items, Icon }) {
  return (
    <label className="opsFilter">
      <Icon size={17} />
      <span>{value || "All " + label.toLowerCase() + "s"}</span>
      <ChevronDown size={15} />
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        <option value="">All {label.toLowerCase()}s</option>
        {items.map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
    </label>
  );
}
function Weekly({ data: d }) {
  const peak = Math.max(1, ...d.days.map((x) => x.n));
  return (
    <section className="opsBox weekly">
      <div className="opsTitle">
        <h2>This week</h2>
        <span className="label">Mon – Sun</span>
      </div>
      <div className="chartHead">
        <strong>{d.completed}</strong>confirmed jobs
      </div>
      <div className="bars">
        {d.days.map(({ at, n }, i) => (
          <div key={at} className={at > d.now ? "future" : ""}>
            <span>{at > d.now ? "" : n}</span>
            <i style={{ height: at > d.now ? 0 : Math.max(2, (54 * n) / peak) }} />
            <small>{["M", "T", "W", "T", "F", "S", "S"][i]}</small>
          </div>
        ))}
      </div>
      {[
        [UsersRound, "Repeat families", d.repeat],
        [BriefcaseBusiness, "Active workers", d.active],
        [Clock3, "Average acceptance", d.minutes ? d.minutes + " min" : "—"],
      ].map(([Icon, label, n]) => (
        <div className="weeklyRow" key={label}>
          <Icon size={17} />
          {label}
          <strong>{n}</strong>
        </div>
      ))}
    </section>
  );
}
function Board({ data: d }) {
  const [filter, setFilter] = useState("waiting");
  const items =
    filter === "waiting" ? d.waiting : d.today.filter((j) => filter === "all" || filter === j.status);
  const total = d.today.length;
  return (
    <section className="opsBox board">
      <div className="opsTitle">
        <h2>
          Today’s jobs <span>{total}</span>
        </h2>
        <button className="textbtn" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
          View all
        </button>
      </div>
      <div className="dayLine">
        {[...steps, "cancelled"].map((k) => (
          <span key={k} className={k} style={{ flexGrow: d.statuses[k] }} />
        ))}
      </div>
      <div className="breakdown">
        {[...steps, "cancelled"]
          .filter((k) => d.statuses[k] > 0 || filter === k)
          .map((k) => (
            <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              <i className={k} />
              {names[k]}
              <strong>{d.statuses[k]}</strong>
            </button>
          ))}
      </div>
      <div className="opsDivider" />
      <button
        className="attention"
        aria-pressed={filter === "waiting"}
        onClick={() => setFilter("waiting")}
      >
        <Clock3 size={18} />
        Waiting for a worker <strong>{d.waiting.length}</strong>
      </button>
      {filter !== "waiting" && (
        <h3 className="opsSub">
          {names[filter] || "All jobs today"} · {items.length}
        </h3>
      )}
      {!items.length ? (
        <p className="emptyOps">
          <CheckCircle2 size={20} />
          {filter === "waiting" ? "No requests waiting for a worker." : "No jobs in this view."}
        </p>
      ) : (
        <div className="queueList">
          {items.map((j) => (
            <div key={j.id} className="queueJob">
              <div>
                <strong>
                  {j.trade} · {j.area}
                </strong>
                <small>
                  #{j.id.slice(0, 8)} · {time(j.created)}
                </small>
              </div>
              <div>
                {filter === "waiting" ? (
                  <>
                    <strong className={!j.worker ? "late" : ""}>
                      {j.worker ? "Offer sent" : "Unassigned"}
                    </strong>
                    <small>{Math.max(0, Math.floor((d.now - j.created) / 60000))} min waiting</small>
                  </>
                ) : (
                  <>
                    <strong>{names[j.status]}</strong>
                    <small>{j.worker || "—"}</small>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
function Roster({ data }) {
  const [query, setQuery] = useState("");
  const workers = data.workers
    .filter((w) =>
      [w.name, w.area, ...w.trades].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => b.last - a.last);
  return (
    <section className="opsBox roster">
      <div className="opsTitle">
        <h2>
          Workers <span>{workers.length}</span>
        </h2>
        <label className="rosterSearch">
          <Search size={17} />
          <input
            aria-label="Search workers"
            type="search"
            placeholder="Search workers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="person headings">
        <span>Name & area</span>
        <span>Level</span>
        <span>Verified jobs</span>
        <span>Rating</span>
        <span>Availability</span>
        <span>Last active</span>
      </div>
      {workers.map((w) => (
        <div className="person" key={w.id}>
          <a href={"/w/" + w.id} className="personName">
            <Avatar person={w} size={44} />
            <div>
              <strong>
                {w.name}
                <ArrowUpRight size={14} />
              </strong>
              <small>
                {w.trades[0]} · {w.area}
              </small>
            </div>
          </a>
          <Badge p={w} />
          <span>
            {w.n} <em>jobs</em>
          </span>
          <span>★ {w.rating || "—"}</span>
          <span className={"availability " + (w.available ? "ready" : "")}>
            {w.available ? "Available" : "Unavailable"}
          </span>
          <small>
            {date(w.last)} · {time(w.last)}
          </small>
        </div>
      ))}
      {!workers.length && (
        <p className="emptyOps">No matching workers. Try a different name or filter.</p>
      )}
    </section>
  );
}
export default function Admin() {
  const [area, setArea] = useState(""),
    [trade, setTrade] = useState(""),
    [data, setData] = useState(null),
    [error, fail] = useState(""),
    [refresh, reload] = useState(0),
    [locked, lock] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (locked) return;
    let alive = true,
      timer;
    async function load() {
      try {
        const result = await post("admin", { area, trade });
        if (alive) {
          setData(result);
          fail("");
        }
      } catch (e) {
        if (!alive) return;
        if (e.message === "auth") {
          setData(null);
          lock(true);
        } else fail("Connection interrupted. Refresh to retry.");
      } finally {
        if (alive) timer = setTimeout(load, 30000);
      }
    }
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [area, trade, refresh, locked]);
  async function login(event) {
    event.preventDefault();
    setBusy(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    event.currentTarget.reset();
    try {
      await post("admin-login", fields);
      fail("");
      lock(false);
    } catch (e) {
      fail(e.message === "auth" ? "Check your key and current authenticator code." : e.message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    try {
      await post("admin-logout");
      setData(null);
      lock(true);
      fail("");
    } catch {
      fail("Sign-out failed. Retry before leaving.");
    }
  }
  return (
    <>
      <header>
        <nav className="opsNav">
          <Logo />
          <span className="label">Operations</span>
          <span className="grow" />
          {data && <Tour mode="ops" />}
          {data?.sandbox ? (
            <span className="label">Demo</span>
          ) : (
            data && (
              <button onClick={logout} className="textbtn">
                <LogOut size={16} />
                Sign out
              </button>
            )
          )}
        </nav>
      </header>
      <main className="ops">
        {error && (
          <div className="warning row" role="alert">
            {error}
            {!locked && <button onClick={() => reload(refresh + 1)}>Retry</button>}
          </div>
        )}
        {locked ? (
          <form className="opsBox login" onSubmit={login}>
            <LockKeyhole />
            <h1>Operations sign-in</h1>
            <label>
              Access key
              <input name="key" type="password" autoComplete="current-password" required />
            </label>
            <label>
              Authenticator code
              <input
                name="otp"
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
              />
            </label>
            <button className="primary full" disabled={busy}>
              Sign in
            </button>
          </form>
        ) : (
          <>
            <div className="opsHead">
              <div>
                <p className="label">Bengaluru · {data ? date(data.now) : "Today"}</p>
                <h1>Job overview</h1>
              </div>
              <div className="toolsOps">
                <Filter
                  Icon={MapPin}
                  value={area}
                  change={(v) => {
                    setData(null);
                    setArea(v);
                  }}
                  label="Area"
                  items={Object.keys(areas)}
                />
                <Filter
                  Icon={BriefcaseBusiness}
                  value={trade}
                  change={(v) => {
                    setData(null);
                    setTrade(v);
                  }}
                  label="Trade"
                  items={trades}
                />
                <button className="icon" aria-label="Refresh" onClick={() => reload(refresh + 1)}>
                  <RefreshCw size={18} />
                </button>
              </div>
            </div>
            {data ? (
              <>
                <div className="opsColumns">
                  <Board data={data} />
                  <Weekly data={data} />
                </div>
                <div className="newCounts">
                  <span>Joined today</span>
                  <strong>{data.newWorkers} workers</strong>
                  <strong>{data.newFamilies} families</strong>
                  <small>Updated {time(data.now)} IST</small>
                </div>
                <Roster data={data} />
                <footer>Reports across all areas · {data.reports}</footer>
              </>
            ) : (
              !error && <p role="status">Loading today’s jobs…</p>
            )}
          </>
        )}
      </main>
    </>
  );
}
