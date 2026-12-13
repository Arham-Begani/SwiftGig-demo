"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Mic,
  Camera,
  Square,
  MapPin,
  ChevronDown,
  Check,
  Phone,
  Languages,
  House,
  Bookmark,
  Search,
  Clock3,
  X,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { steps, areas, langs, active, date, time, local } from "../lib/common.mjs";
import { Logo, Avatar, Worker, Rating, Badge } from "./parts";
import { translate } from "./words";
import Street from "./Street";

async function api(path, data = {}) {
  const form = data instanceof FormData;
  const res = await fetch("/api/family/" + path, {
    method: "POST",
    headers: { "x-saarthi": "1", ...(!form ? { "Content-Type": "application/json" } : {}) },
    body: form ? data : JSON.stringify(data),
  });
  const result = await res.json();
  if (result.error) throw new Error(result.error);
  return result;
}
function Voice({ onFile, t, error }) {
  const ref = useRef(null),
    [recording, set] = useState(false);
  useEffect(
    () => () => {
      if (ref.current) {
        ref.current.onstop = null;
        ref.current.stream.getTracks().forEach((track) => track.stop());
      }
    },
    [],
  );
  async function toggle() {
    if (recording) {
      ref.current.stop();
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = (ref.current = new MediaRecorder(stream, { audioBitsPerSecond: 32000 })),
        chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        set(false);
        onFile(new Blob(chunks, { type: rec.mimeType }));
      };
      rec.start();
      set(true);
      setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 60000);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      error("mic");
    }
  }
  return (
    <button
      className="icon mic"
      title={t(recording ? "stop" : "voice")}
      aria-label={t(recording ? "stop" : "voice")}
      onClick={toggle}
    >
      {recording ? <Square fill="currentColor" /> : <Mic />}
    </button>
  );
}
async function photo(file) {
  if (!file || !window.createImageBitmap || file.size < 300000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1080 / Math.max(bitmap.width, bitmap.height));
    canvas.width = bitmap.width * scale;
    canvas.height = bitmap.height * scale;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b || file), "image/jpeg", 0.76));
  } catch {
    return file;
  }
}
export default function Family({ wa }) {
  const [data, setData] = useState(null),
    [screen, screenTo] = useState("home"),
    [lang, setLang] = useState("en"),
    [error, fail] = useState(""),
    [busy, loading] = useState(false);
  const [text, type] = useState(""),
    [file, attach] = useState(null),
    [result, setResult] = useState(null),
    [chosen, choose] = useState(null),
    [preferred, prefer] = useState(null);
  const [when, schedule] = useState("now"),
    [slot, setSlot] = useState(""),
    [address, edit] = useState(""),
    [rating, rate] = useState(0),
    [publish, allow] = useState(false),
    [receipt, setReceipt] = useState(null);
  const input = useRef(null),
    camera = useRef(null),
    languagePicked = useRef(false),
    init = useRef(false);
  const t = translate(lang),
    job = data?.jobs.find(active),
    done = data?.jobs.find((j) => j.id === receipt);
  function go(view) {
    screenTo(view);
    fail("");
    attach(null);
    window.scrollTo(0, 0);
  }
  async function run(fn) {
    if (busy) return;
    loading(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      loading(false);
    }
  }
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    run(async () => {
      if (location.hash) {
        const code = location.hash.slice(1);
        history.replaceState(null, "", "/family");
        await api("login", { code });
      }
      const f = await api("home");
      setData(f);
      edit(f.address || "");
      setLang(f.lang || "en");
      if (f.jobs.some(active)) go("status");
    });
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    if (!job || busy) return;
    let live = true;
    const id = setInterval(async () => {
      if (!document.hidden)
        try {
          const f = await api("home");
          if (live) {
            setData(f);
            if (!f.jobs.some(active)) {
              setReceipt(job.id);
              go("receipt");
            }
          }
        } catch (e) {
          if (live) fail(e.message);
        }
    }, 5000);
    return () => {
      clearInterval(id);
      live = false;
    };
  }, [job?.id, busy]);
  function change(k) {
    if (k === "home") {
      setResult(null);
      prefer(null);
      type("");
    }
    go(k);
  }
  function analyse(description = text, worker = preferred, upload = file) {
    run(async () => {
      const form = new FormData();
      form.set("text", description);
      form.set("area", data.area);
      if (upload) form.set("file", upload);
      const r = await api("analyse", form);
      if (!languagePicked.current && r.lang !== "en") {
        setLang(r.lang);
        languagePicked.current = true;
      }
      setResult(r);
      const p = worker && r.picks.find((w) => w.id === worker.id);
      if (p) {
        choose(p);
        go("book");
      } else go("matches");
    });
  }
  function bookAgain(w) {
    if (job) return go("status");
    const last = data.jobs.find((j) => j.worker === w.id && j.status === "confirmed");
    if (last?.labels || last?.issue) {
      type(last.labels?.[lang] || last.issue);
      analyse(last.labels?.[lang] || last.issue, w, null);
    } else {
      prefer(w);
      go("home");
      setTimeout(() => input.current?.focus(), 0);
    }
  }
  const setPreference = (d) =>
    run(async () => {
      setData(await api("preference", d));
      if (d.lang) {
        setLang(d.lang);
        languagePicked.current = true;
      }
      if (d.area) change("home");
    });
  const warning = error && (
    <p role="alert" className="warning">
      {t(error)}
    </p>
  );
  const voice = (
    <Voice
      t={t}
      error={fail}
      onFile={(f) => {
        attach(f);
        if (screen === "home") analyse(text, preferred, f);
      }}
    />
  );
  const attachment = file && (
    <button className="textbtn" onClick={() => attach(null)}>
      {t(file.type.startsWith("audio") ? "audio" : "photo")} <X size={18} />
    </button>
  );
  const regulars = (workers) =>
    workers.map((w) => (
      <div className="row line regular" key={w.id}>
        <a href={"/w/" + w.id} className="row grow">
          <Avatar person={w} />
          <div>
            <h3>{w.name}</h3>
            <div className="fine">
              {t(w.trades[0])} <span>·</span> <Rating p={w} />
            </div>
          </div>
        </a>
        <div className="desktop">
          <Badge p={w} />
        </div>
        <button className="outline" disabled={busy} onClick={() => bookAgain(w)}>
          {t("book")}
          <ArrowUpRight size={18} />
        </button>
      </div>
    ));
  const nav = (
    <div className="tabs">
      {["home", "your"].map((k) => (
        <button
          key={k}
          className={(screen === "your") === (k === "your") ? "selected" : ""}
          onClick={() => change(k)}
        >
          {k === "home" ? <Search size={19} /> : <House size={19} />}
          {t(k)}
        </button>
      ))}
    </div>
  );
  const details = (j) => (
    <p>
      {j.labels?.[lang] || t(j.trade)} · {j.area} ·{" "}
      {typeof j.when === "number" ? date(j.when, lang) + " " + time(j.when, lang) : t(j.when)}
    </p>
  );
  return (
    <>
      <header>
        <nav>
          <Logo />
          {data && nav}
          <label className="picker">
            <Languages size={20} />
            {langs[lang]}
            <ChevronDown size={15} />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) =>
                data ? setPreference({ lang: e.target.value }) : setLang(e.target.value)
              }
            >
              {Object.entries(langs).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </nav>
      </header>
      <main className={["home", "your"].includes(screen) ? "" : "narrow"} aria-busy={busy}>
        {!data ? (
          error === "login" ? (
            <section className="panel">
              <h2>{t("login")}</h2>
              {wa && (
                <a className="primary" href={"https://wa.me/" + wa + "?text=web"}>
                  {t("start")}
                </a>
              )}
            </section>
          ) : (
            warning || <p>{t("wait")}</p>
          )
        ) : (
          <>
            {screen !== "home" && screen !== "your" && (
              <button
                className="textbtn"
                onClick={() => (screen === "book" && !preferred ? go("matches") : change("home"))}
              >
                <ArrowLeft size={19} />
                {t("back")}
              </button>
            )}
            {job && ["home", "your"].includes(screen) && (
              <button className="notice" onClick={() => go("status")}>
                <Clock3 />
                {t("active")} · {t(job.status)}
                <ChevronRight />
              </button>
            )}
            {screen === "home" && (
              <>
                <div className="hero">
                  <div className="relative z-10">
                    <label className="picker area">
                      <MapPin size={18} />
                      {data.area || t("area")}
                      <ChevronDown size={16} />
                      <select
                        aria-label={t("area")}
                        value={data.area || ""}
                        onChange={(e) => setPreference({ area: e.target.value })}
                      >
                        <option disabled value="">
                          {t("area")}
                        </option>
                        {Object.keys(areas).map((a) => (
                          <option key={a}>{a}</option>
                        ))}
                      </select>
                    </label>
                    <h1>{t("title")}</h1>
                  </div>
                  <Street />
                </div>
                <section className="composer">
                  {preferred && <p>{preferred.name}</p>}
                  <textarea
                    aria-label={t("title")}
                    ref={input}
                    maxLength={350}
                    placeholder={t("hint")}
                    value={text}
                    onChange={(e) => {
                      type(e.target.value);
                      attach(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && text.trim()) {
                        e.preventDefault();
                        analyse();
                      }
                    }}
                  />
                  {attachment}
                  <div className="row">
                    {voice}
                    <button
                      className="icon"
                      title={t("camera")}
                      aria-label={t("camera")}
                      onClick={() => camera.current.click()}
                    >
                      <Camera />
                    </button>
                    <input
                      ref={camera}
                      hidden
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = await photo(e.target.files[0]);
                        e.target.value = "";
                        if (file) {
                          attach(file);
                          analyse(text, preferred, file);
                        }
                      }}
                    />
                    <button
                      disabled={busy}
                      className="primary ml-auto"
                      onClick={() =>
                        job ? go("status") : text.trim() || file ? analyse() : input.current.focus()
                      }
                    >
                      {t(busy ? "wait" : job ? "active" : "search")}
                      <ArrowRight size={20} />
                    </button>
                  </div>
                </section>
                <p className="assurance">
                  <ShieldCheck size={18} />
                  {t("direct")}
                </p>
                {warning}
                {data.regulars.length > 0 && (
                  <section className="again">
                    <h2>{t("again")}</h2>
                    {regulars(data.regulars)}
                  </section>
                )}
              </>
            )}
            {screen === "your" && (
              <>
                <h1>{t("your")}</h1>
                <p className="fine">
                  <MapPin size={18} />
                  {data.address || data.area}
                </p>
                {data.reminders.map((k) => (
                  <button
                    key={k}
                    className="notice"
                    onClick={() => analyse(k === "tank" ? "tank" : "leak", null, null)}
                  >
                    {t(k)}
                    <ArrowRight />
                  </button>
                ))}
                <h2>{t("saved")}</h2>
                {regulars(data.regulars.filter((w) => data.saved.includes(w.id)))}
                <h2>{t("past")}</h2>
                {!data.jobs.length && <p>{t("empty")}</p>}
                {data.jobs
                  .filter((j) => !active(j))
                  .map((j) => (
                    <button
                      key={j.id}
                      className="line row w-full text-left"
                      onClick={() => {
                        setReceipt(j.id);
                        go("receipt");
                      }}
                    >
                      {j.photo && <img className="thumb" alt="" src={j.photo} />}
                      <div className="grow">
                        <strong>
                          {j.name} · {t(j.trade)}
                        </strong>
                        <small>
                          {date(j.created, lang)} · {t(j.status)}
                        </small>
                      </div>
                      {j.amount && "₹" + j.amount}
                      <ChevronRight />
                    </button>
                  ))}
              </>
            )}
            {screen === "matches" && result && (
              <>
                <h1>{t("matches")}</h1>
                <p className="estimate">
                  {result.labels[lang]} ·{" "}
                  {result.range ? t("usual") + " ₹" + result.range.join("–₹") : t("quote")}{" "}
                  {result.urgent && " · " + t("urgent")}
                </p>
                {!result.picks.length && <p>{t("none")}</p>}
                {result.picks.map((p, i) => (
                  <div key={p.id}>
                    {!i && (
                      <p className="label mt-6">
                        {t("best")} · {p.level} · {p.near} {t("near")} {result.area}
                      </p>
                    )}
                    <Worker p={{ ...p, target: result.area }} t={t}>
                      <button
                        className={i ? "outline" : "primary"}
                        onClick={() => {
                          choose(p);
                          go("book");
                        }}
                      >
                        {t("book")}
                      </button>
                    </Worker>
                  </div>
                ))}
              </>
            )}
            {screen === "book" && (
              <>
                <h1>{t("when")}</h1>
                <section className="panel">
                  <div className="row">
                    <Avatar person={chosen} />
                    <div>
                      <h3>{chosen.name}</h3>
                      {result.labels[lang]} ·{" "}
                      {result.range ? "₹" + result.range.join("–₹") : t("quote")}
                    </div>
                  </div>
                  <div className="choices">
                    {["now", "today", "pick"].map((k) => (
                      <button key={k} aria-pressed={when === k} onClick={() => schedule(k)}>
                        {t(k)}
                      </button>
                    ))}
                  </div>
                  {when === "pick" && (
                    <input
                      type="datetime-local"
                      min={local(Date.now())}
                      aria-label={t("pick")}
                      value={slot}
                      onChange={(e) => setSlot(e.target.value)}
                    />
                  )}
                  <label className="field">
                    {t("address")} · {result.area}
                    <textarea maxLength={130} value={address} onChange={(e) => edit(e.target.value)} />
                  </label>
                  <p className="fine">{t("privacy")}</p>
                  <button
                    className="primary full"
                    disabled={busy || address.trim().length < 5 || (when === "pick" && !slot)}
                    onClick={() =>
                      run(async () => {
                        const f = await api("book", {
                          address,
                          draftId: result.draftId,
                          worker: chosen.id,
                          when: when === "pick" ? Date.parse(slot + ":00+05:30") : when,
                        });
                        setData(f);
                        rate(0);
                        allow(false);
                        go("status");
                      })
                    }
                  >
                    {t("confirm")}
                    <ArrowRight />
                  </button>
                </section>
              </>
            )}
            {screen === "status" && job && (
              <>
                <h1>{t(job.status === "submitted" ? "review" : job.status)}</h1>
                <section className="panel">
                  <h3>{job.name || t("none")}</h3>
                  {details(job)}
                  {job.status !== "submitted" ? (
                    <>
                      <ol>
                        {steps.slice(0, 5).map((k, i) => (
                          <li key={k} className={i <= steps.indexOf(job.status) ? "complete" : ""}>
                            <span>{i <= steps.indexOf(job.status) && <Check size={17} />}</span>
                            {t(k)}
                            <small>
                              {job.events.find((e) => e.status === k) &&
                                time(job.events.find((e) => e.status === k).at, lang)}
                            </small>
                          </li>
                        ))}
                      </ol>
                      {job.phone && (
                        <a className="primary full" href={"tel:+" + job.phone}>
                          <Phone size={17} />
                          {t("call")}
                        </a>
                      )}
                      {["requested", "accepted"].includes(job.status) && (
                        <button
                          className="textbtn"
                          onClick={() =>
                            confirm(t("cancelYes")) &&
                            run(async () => {
                              setData(await api("cancel", { id: job.id }));
                              change("your");
                            })
                          }
                        >
                          {t("cancel")}
                        </button>
                      )}
                      {data.sandbox && job.worker && (
                        <button
                          className="outline w-full"
                          onClick={() =>
                            run(async () => setData(await api("simulate", { id: job.id })))
                          }
                        >
                          Demo · {t(steps[steps.indexOf(job.status) + 1])} <ArrowRight size={18} />
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <img src={job.photo} alt={t("submitted")} className="proof" />
                      <h2>₹{job.amount}</h2>
                      <p>{t("direct")}</p>
                      {job.upi && (
                        <a
                          className="textbtn"
                          href={
                            "upi://pay?pa=" +
                            encodeURIComponent(job.upi) +
                            "&am=" +
                            job.amount +
                            "&cu=INR"
                          }
                        >
                          {t("pay")}
                        </a>
                      )}
                      <div className="choices">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button key={n} aria-pressed={rating === n} onClick={() => rate(n)}>
                            {n} ★
                          </button>
                        ))}
                      </div>
                      <div className="row">
                        {voice}
                        {attachment || (
                          <p>
                            {t("voice")} · {t("optional")}
                          </p>
                        )}
                      </div>
                      <label className="row cursor-pointer min-h-14">
                        <input
                          type="checkbox"
                          checked={publish}
                          onChange={(e) => allow(e.target.checked)}
                        />
                        {t("share")}
                      </label>
                      <button
                        disabled={!rating || busy}
                        className="primary full"
                        onClick={() =>
                          run(async () => {
                            const form = new FormData();
                            form.set("id", job.id);
                            form.set("rating", rating);
                            form.set("publish", publish);
                            if (file) form.set("file", file);
                            setData(await api("rate", form));
                            setReceipt(job.id);
                            go("receipt");
                          })
                        }
                      >
                        {t("rate")}
                      </button>
                    </>
                  )}
                  <button
                    className="textbtn"
                    onClick={() =>
                      run(async () => {
                        await api("report", { id: job.id });
                        fail("report");
                      })
                    }
                  >
                    {t("flag")}
                  </button>
                </section>
              </>
            )}
            {screen === "receipt" && done && (
              <section className="panel">
                <p className="label">{t(done.status)}</p>
                <h2>{done.name}</h2>
                {details(done)}
                {done.photo && <img className="proof" src={done.photo} alt={t("submitted")} />}
                {done.amount && (
                  <h2>
                    ₹{done.amount} · {done.rating} ★
                  </h2>
                )}
                {done.status === "confirmed" && !data.saved.includes(done.worker) ? (
                  <button
                    className="primary full"
                    onClick={() =>
                      run(async () => {
                        setData(await api("save", { id: done.id }));
                        change("your");
                      })
                    }
                  >
                    <Bookmark />
                    {t("save")}
                  </button>
                ) : (
                  <button className="outline mt-5" onClick={() => change("your")}>
                    {t("your")}
                    <ArrowRight size={18} />
                  </button>
                )}
              </section>
            )}
            {screen !== "home" && warning}
            <footer>
              {data.sandbox ? (
                <>
                  <span>Local demo</span>
                  <a href="/admin">
                    Admin <ArrowUpRight size={15} />
                  </a>
                </>
              ) : (
                wa && <a href={"https://wa.me/" + wa + "?text=book"}>{t("start")}</a>
              )}
            </footer>
          </>
        )}
      </main>
    </>
  );
}
