import { t, tn } from "../../i18n";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Phone, Search } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useOpenJobs, useWorkerJobs } from "../../lib/queries";
import { jobsForWorker, matchScore, earningsSummary } from "../../lib/match";
import { conversationIdFor, saveProfile } from "../../lib/api";
import { getService } from "../../lib/constants";
import { firstName, formatDate, money, timeAgo, toDate } from "../../lib/format";
import { Button, ButtonLink, Empty, Input, Page, PlaceholderRows, Rating, Section, Select, StatusText, Tabs, cx } from "../../components/ui";
import { List, OpenJobRow, placeOf } from "../../components/rows";
import { PriceStub, Ticket } from "../../components/brand";
import { ContactButtons } from "../../components/contact";

export default function WorkerJobs() {
  const { me } = useAuth();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "all" ? "all" : "matching";
  const open = useOpenJobs();
  const mine = useWorkerJobs(me.uid);
  const [service, setService] = useState("");
  const [sort, setSort] = useState("best");
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const active = useMemo(() => mine.data.filter((j) => j.status === "accepted" || j.status === "submitted"), [mine.data]);
  const week = useMemo(() => earningsSummary(mine.data.filter((j) => j.status === "completed")), [mine.data]);
  const matching = useMemo(() => jobsForWorker(open.data, me), [open.data, me]);
  const all = useMemo(() => open.data.filter((j) => j.employerId !== me.uid), [open.data, me.uid]);

  const base = view === "all" ? all : matching;
  const services = useMemo(() => [...new Set(base.map((j) => getService(j.service).id))].map(getService), [base]);
  const list = useMemo(() => {
    const text = q.trim().toLowerCase();
    let l = base.filter((j) => !service || getService(j.service).id === service);
    if (text) l = l.filter((j) => [j.jobTitle, j.description, j.location, j.jobCity].some((v) => String(v || "").toLowerCase().includes(text)));
    l = [...l];
    if (sort === "pay") l.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    else if (sort === "new") l.sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));
    else l.sort((a, b) => matchScore(b, me) - matchScore(a, me) || (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));
    return l;
  }, [base, service, sort, q, me]);

  const switchView = (v) => {
    setService("");
    setParams(v === "all" ? { view: "all" } : {}, { replace: true });
  };

  return (
    <Page size="wide">
      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {/* Shift board */}
          <header className="mb-8">
            <p className="docket-label">
              {formatDate(new Date(), { weekday: "short", day: "numeric", month: "short" })}
              {me.city ? ` · ${me.city}` : ""}
            </p>
            <h1 className="mt-2 font-display text-[44px] sm:text-[60px]">
              {active.length
                ? t("You're on a job, {name}.", { name: firstName(me.name) })
                : open.loading
                  ? t("Hi {name}.", { name: firstName(me.name) })
                  : matching.length
                    ? tn(matching.length, "{n} job for you today.", "{n} jobs for you today.")
                    : t("Quiet for now.")}
            </h1>
            <Link to="/my-work" className="mt-3 inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm lg:hidden">
              <span><span className="text-muted">{t("This week")} </span><span className="num font-semibold">{money(week.thisWeek)}</span></span>
              <Rating value={me.rating} count={me.totalRatings} />
              <span className="text-muted underline decoration-line-strong underline-offset-4">{t("My work")}</span>
            </Link>
          </header>

          {!me.available && (
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-4 shadow-card">
              <p className="text-[15px]">
                <span className="font-medium">{t("You're off duty.")}</span> <span className="text-ink-2">{t("Customers can't find you or ask you for jobs.")}</span>
              </p>
              <Button size="sm" onClick={() => saveProfile(me.uid, { available: true })}>{t("Go on duty")}</Button>
            </div>
          )}

          {active.length > 0 && (
            <Section title={tn(active.length, "Your current job", "Your current jobs ({n})")}>
              <div className="space-y-3">
                {active.map((job) => <CurrentJob key={job.id} job={job} me={me} />)}
              </div>
            </Section>
          )}

          <Section title={t("Available jobs")} hint={view === "matching" ? (me.city ? t("Jobs that need your skills in {city}.", { city: me.city }) : t("Jobs that need your skills.")) : t("Every open job. Best matches first.")} className="mb-0">
            <Tabs
              value={view}
              onChange={switchView}
              className="mb-4"
              options={[
                { value: "matching", label: t("Matching you"), count: matching.length },
                { value: "all", label: t("All jobs"), count: all.length },
              ]}
            />
            <div className="mb-4 grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-[1fr_180px_160px]">
              <div className={cx("col-span-3 sm:col-span-1 sm:block", searchOpen || q ? "block" : "hidden")}>
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search by area or keyword")} aria-label={t("Search jobs")} type="search" autoFocus={searchOpen} />
              </div>
              <Select value={service} onChange={(e) => setService(e.target.value)} aria-label={t("Type of work")}>
                <option value="">{t("All work")}</option>
                {services.map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}
              </Select>
              <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t("Sort")}>
                <option value="best">{t("Best match")}</option>
                <option value="new">{t("Newest first")}</option>
                <option value="pay">{t("Highest pay")}</option>
              </Select>
              <button type="button" onClick={() => setSearchOpen((o) => !o)} aria-label={t("Search jobs")} aria-expanded={searchOpen} className={cx("flex size-11 items-center justify-center rounded-lg border border-line-strong bg-surface sm:hidden", (searchOpen || q) && "hidden")}>
                <Search className="size-4.5" strokeWidth={1.75} />
              </button>
            </div>

            {open.loading ? (
              <PlaceholderRows rows={4} />
            ) : list.length ? (
              <List>{list.map((job) => <OpenJobRow key={job.id} job={job} me={me} />)}</List>
            ) : view === "matching" && !me.skills.length ? (
              <Empty title={t("Tell us what work you do")} body={t("Add your skills and we'll show you jobs that match.")} action={<ButtonLink to="/profile" variant="secondary">{t("Add skills")}</ButtonLink>} />
            ) : view === "matching" && !q && !service ? (
              <Empty
                title={t("No matching jobs right now")}
                body={all.length ? tn(all.length, "There is 1 other open job you could look at. New jobs show up here as soon as they're posted.", "There are {n} other open jobs you could look at. New jobs show up here as soon as they're posted.") : t("New jobs show up here as soon as they're posted.")}
                action={all.length ? <Button variant="secondary" onClick={() => switchView("all")}>{t("See all jobs")}</Button> : null}
              />
            ) : (
              <Empty title={t("Nothing matches your search")} action={<Button variant="secondary" onClick={() => { setQ(""); setService(""); }}>{t("Clear search")}</Button>} />
            )}
          </Section>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-8 space-y-4">
            <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
              <h2 className="mb-1 docket-label">{t("This week")}</h2>
              <dl className="divide-y divide-line text-[15px]">
                <Stat label={t("Earned")} value={<span className="font-display text-[26px]">{money(week.thisWeek)}</span>} />
                <Stat label={t("This month")} value={money(week.thisMonth)} />
                <Stat label={t("Rating")} value={<Rating value={me.rating} count={me.totalRatings} />} />
              </dl>
              <Link to="/my-work" className="mt-3 inline-block text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">
                {t("Earnings and past jobs")}
              </Link>
            </div>
            <ProfileNudge me={me} />
          </div>
        </aside>
      </div>
    </Page>
  );
}

function Stat({ label, value }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="num font-medium">{value}</dd>
    </div>
  );
}

function ProfileNudge({ me }) {
  const todo = [
    !me.photo && t("a profile photo"),
    me.bio.length < 20 && t("a few lines about yourself"),
    !me.upiId && t("your UPI ID"),
    !me.skills.length && t("your skills"),
  ].filter(Boolean);
  if (!todo.length) return null;
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
      <p className="font-display text-xl">{t("Get picked more often")}</p>
      <p className="mt-1 text-sm text-muted">{t("Customers are more likely to hire you once you add:")} {todo.join(", ")}.</p>
      <ButtonLink to="/profile" variant="secondary" size="sm" className="mt-3">{t("Edit profile")}</ButtonLink>
    </div>
  );
}

function CurrentJob({ job, me }) {
  const navigate = useNavigate();
  const submitted = job.status === "submitted";
  const chat = `/messages/${conversationIdFor(job.employerId, me.uid)}`;
  return (
    <Ticket as="article" tone={submitted ? undefined : "strong"} stub={<PriceStub job={job} label={submitted ? t("Due to you") : t("You'll earn")} />}>
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
          <StatusText status={job.status} label={submitted ? t("Waiting for {name} to confirm", { name: job.employerName || t("the customer") }) : undefined} />
          <span>· {t("accepted {when}", { when: timeAgo(job.acceptedAt) })}</span>
        </div>
        <h3 className="mt-2 font-display text-[28px]">
          <Link to={`/jobs/${job.id}`} className="hover:underline hover:decoration-line-strong hover:decoration-2 hover:underline-offset-4">{job.jobTitle}</Link>
        </h3>
        <p className="mt-1.5 text-[15px] text-ink-2">{placeOf(job) || t("Ask the customer for the address")}</p>
        <p className="mt-0.5 text-sm text-muted">{t("For {name}", { name: job.employerName || t("the customer") })}{job.when ? ` · ${job.when}` : ""}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!submitted && <Button onClick={() => navigate(`/jobs/${job.id}?done=1`)}>{t("Mark as done")}</Button>}
          <ButtonLink to={chat} variant="secondary">{t("Message")}</ButtonLink>
          <ContactButtons uid={job.employerId} name={job.employerName} jobTitle={job.jobTitle} />
          <ButtonLink to={`/jobs/${job.id}`} variant="ghost">{t("Details")}</ButtonLink>
        </div>
      </div>
    </Ticket>
  );
}

