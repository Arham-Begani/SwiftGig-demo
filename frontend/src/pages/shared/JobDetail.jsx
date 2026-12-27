import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Copy } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useContact, useJob, useJobAddress, useUserProfile } from "../../lib/queries";
import { ContactButtons } from "../../components/contact";
import { acceptJob, cancelJob, completeJob, conversationIdFor, isExpired, jobWorkerId, submitJob, withdrawJob } from "../../lib/api";
import { getService, PAY_TYPES, urgencyLabel } from "../../lib/constants";
import { formatDate, money, timeAgo, toDate } from "../../lib/format";
import { usePageTitle } from "../../lib/title";
import { Avatar, BackLink, Button, ButtonLink, Empty, Field, Input, Meta, Page, Panel, Placeholder, Rating, Sheet, StarInput, StatusText, Tag, Textarea, cx } from "../../components/ui";
import { Price, Timeline, UrgentTag, isUrgent, placeOf } from "../../components/rows";
import { PriceStub, Receipt, Stamp, Ticket, docketNo, jobStamp } from "../../components/brand";

export default function JobDetail() {
  const { jobId } = useParams();
  const [params, setParams] = useSearchParams();
  const { me } = useAuth();
  const { data: job, loading, exists } = useJob(jobId);
  const workerId = jobWorkerId(job);
  const worker = useUserProfile(workerId);
  const customer = useUserProfile(job?.employerId);
  const [photo, setPhoto] = useState(null);
  usePageTitle(job?.jobTitle);
  const fallback = me.role === "worker" ? "/" : "/jobs";
  // The exact address is private: only the customer and the worker on the job can read it.
  const canSeeAddress = Boolean(job && (job.employerId === me.uid || workerId === me.uid));
  const exactAddress = useJobAddress(canSeeAddress ? jobId : null).data?.address;

  if (loading) {
    return (
      <Page>
        <Placeholder className="mb-6 h-4 w-20" />
        <Placeholder className="mb-3 h-9 w-2/3" />
        <Placeholder className="mb-10 h-4 w-1/3" />
        <Placeholder className="h-40" />
      </Page>
    );
  }
  if (!exists || !job) {
    return (
      <Page size="narrow">
        <BackLink fallback={fallback} className="mb-6" />
        <Empty title={t("This job isn't available")} body={t("The customer may have removed it.")} action={<ButtonLink to={fallback} variant="secondary">{t("Back to jobs")}</ButtonLink>} />
      </Page>
    );
  }

  const service = getService(job.service);
  const isOwner = job.employerId === me.uid;
  const isAssigned = workerId === me.uid;
  const expired = isExpired(job);
  const images = (job.images || []).filter(Boolean);
  const stamp = jobStamp(job, expired);
  // Play the stamping animation only when the job was finished in the last minute.
  const justFinished = job.status === "completed" && Date.now() - (toDate(job.completedAt)?.getTime() || 0) < 60000;

  return (
    <Page className="max-lg:pb-20">
      <BackLink fallback={fallback} className="mb-3 sm:mb-5" />

      <Ticket
        as="header"
        className="mb-5 sm:mb-10"
        tone={isUrgent(job) && job.status === "open" && !expired ? "urgent" : undefined}
        stub={<PriceStub job={job} label={isAssigned ? t("You'll earn") : isOwner ? t("Your budget") : t("Pays")} />}
      >
        <div className="relative px-5 pb-4 pt-5 sm:px-7 sm:pb-6 sm:pt-7">
          <p className="docket-label flex items-center gap-2">
            <service.icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
            {t(service.label)} · {t("Posted {when}", { when: timeAgo(job.createdAt) })}
          </p>
          <h1 className="mt-2 max-w-[18ch] font-display text-[34px] sm:text-[50px]">{job.jobTitle || t(service.label)}</h1>
          <p className="mt-2 text-[16px] text-ink-2">{placeOf(job) || t("Shared in chat")}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            {expired ? <StatusText tone="neutral" label={t("Expired")} /> : <StatusText status={job.status} />}
            {isUrgent(job) && job.status === "open" && !expired && <UrgentTag />}
          </div>
          {stamp && (
            <Stamp tone={stamp.tone} size="lg" fresh={justFinished} className="mt-5 sm:absolute sm:right-8 sm:top-8 sm:mt-0">
              {stamp.text}
            </Stamp>
          )}
        </div>
      </Ticket>

      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Actions first on phones, on the right on desktop */}
        <aside className="space-y-4 lg:order-2">
          <div className="lg:sticky lg:top-8 lg:space-y-4">
            <ActionPanel
              job={job}
              me={me}
              isOwner={isOwner}
              isAssigned={isAssigned}
              expired={expired}
              worker={worker.data}
              autoDone={params.get("done") === "1"}
              clearAutoDone={() => setParams({}, { replace: true })}
            />
            <div className="mt-4 lg:mt-0">
              {isOwner && workerId && (
                <Person title={t("Your worker")} person={worker.data} fallbackName={job.workerName} chat={conversationIdFor(me.uid, workerId)} showPhone={job.status !== "completed"} jobTitle={job.jobTitle} profileLink />
              )}
              {!isOwner && (
                <Person
                  title={t("Customer")}
                  person={customer.data}
                  fallbackName={job.employerName}
                  chat={isAssigned ? conversationIdFor(job.employerId, me.uid) : null}
                  showPhone={isAssigned && job.status !== "completed"}
                  jobTitle={job.jobTitle}
                />
              )}
            </div>
            {job.status === "completed" && (isOwner || isAssigned) && (
              <Receipt
                className="mt-4 lg:mt-0"
                lines={[
                  [t("Job no."), docketNo(job.id)],
                  [t("Work"), t(service.label)],
                  [t("Worker"), job.workerName || "—"],
                  [t("Customer"), job.employerName || "—"],
                  [t("Date"), formatDate(job.completedAt) || "—"],
                  [t("Rating"), job.rating ? `${job.rating} / 5` : "—"],
                ]}
                total={[t("Paid"), money(job.amountPaid || job.price)]}
              />
            )}
          </div>
        </aside>

        <div className="min-w-0 space-y-10 lg:order-1">
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <Meta label={t("Where")}>{placeOf(job) || t("Shared in chat")}</Meta>
            {exactAddress && <Meta label={t("Exact address")}><span className="whitespace-pre-wrap">{exactAddress}</span></Meta>}
            <Meta label={t("When")}>{urgencyLabel(job.urgency)}{job.when ? `, ${job.when}` : job.duration ? `, ${job.duration}` : ""}</Meta>
            <Meta label={t("Payment")}>{job.paymentMethod === "cod" ? t("Cash when the job is done") : t("Paid directly to the worker when it's done")}</Meta>
            <Meta label={t("Posted by")}>{isOwner ? t("You") : job.employerName || t("Customer")}</Meta>
          </dl>

          {job.description && (
            <section>
              <h2 className="mb-2 text-[17px] font-semibold">{t("Details")}</h2>
              <p className="max-w-prose whitespace-pre-wrap leading-relaxed text-ink-2">{job.description}</p>
            </section>
          )}

          {images.length > 0 && (
            <section>
              <h2 className="mb-3 text-[17px] font-semibold">{t("Photos")}</h2>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {images.map((src, i) => (
                  <button key={src} onClick={() => setPhoto(src)} className="aspect-square overflow-hidden rounded-lg border border-line bg-sunken">
                    <img src={src} alt={t("Job photo {n}", { n: i + 1 })} className="size-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {job.completionNote && (
            <section>
              <h2 className="mb-2 text-[17px] font-semibold">{t("Note from {name}", { name: job.workerName || t("the worker") })}</h2>
              <p className="max-w-prose leading-relaxed text-ink-2">{job.completionNote}</p>
            </section>
          )}

          {job.status === "completed" && job.rating ? (
            <section>
              <h2 className="mb-2 text-[17px] font-semibold">{t("Review")}</h2>
              <Rating value={job.rating} />
              {job.review && <p className="mt-2 max-w-prose leading-relaxed">“{job.review}”</p>}
              <p className="mt-1 text-sm text-muted">{isOwner ? t("You") : job.employerName}, {timeAgo(job.completedAt)}</p>
            </section>
          ) : null}

          <section>
            <h2 className="mb-4 text-[17px] font-semibold">{t("History")}</h2>
            <Timeline job={job} />
          </section>
        </div>
      </div>

      <Sheet open={!!photo} onClose={() => setPhoto(null)} title={t("Photo")} wide>
        {photo && <img src={photo} alt="" className="w-full rounded-lg" />}
      </Sheet>
    </Page>
  );
}

function Person({ title, person, fallbackName, chat, showPhone, profileLink, jobTitle }) {
  const name = person?.name || fallbackName || t("Saarthi user");
  return (
    <Panel className="p-4">
      <p className="mb-3 text-[13px] text-muted">{title}</p>
      <div className="flex items-center gap-3">
        <Avatar src={person?.photo} name={name} size={44} />
        <div className="min-w-0">
          {profileLink && person ? (
            <Link to={`/workers/${person.uid}`} className="block truncate font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">{name}</Link>
          ) : (
            <p className="truncate font-medium">{name}</p>
          )}
          {person?.role === "worker" ? <Rating value={person.rating} count={person.totalRatings} /> : person?.city ? <p className="text-[13px] text-muted">{person.city}</p> : null}
        </div>
      </div>
      {(chat || showPhone) && (
        <div className="mt-4 grid grid-cols-2 gap-2 empty:hidden">
          {chat && <ButtonLink to={`/messages/${chat}`} variant="secondary" className="col-span-2">{t("Message")}</ButtonLink>}
          {showPhone && person && <ContactButtons uid={person.uid} name={name} jobTitle={jobTitle} />}
        </div>
      )}
    </Panel>
  );
}

/* ----------------------------------------------------------------------------
 * The single place that decides "what can I do next?" for each role and status.
 * ------------------------------------------------------------------------- */
function ActionPanel({ job, me, isOwner, isAssigned, expired, worker, autoDone, clearAutoDone }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(null); // done | confirm | cancel | withdraw

  useEffect(() => {
    if (autoDone && isAssigned && job.status === "accepted") setSheet("done");
  }, [autoDone, isAssigned, job.status]);

  const close = () => {
    setSheet(null);
    if (autoDone) clearAutoDone();
  };

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
      close();
    } catch (e) {
      console.error(e);
      toast(e?.message && e.message.length < 90 && !e.code ? t(e.message) : t("That didn't work. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  };

  const repostUrl = `/post?service=${encodeURIComponent(job.service || "")}&title=${encodeURIComponent(job.jobTitle || "")}`;
  const customerName = job.employerName || t("the customer");
  const workerName = job.workerName || t("Your worker");
  let content = null;
  let bar = null; // the main button, always in reach above the tab bar on phones

  if (isOwner) {
    if (job.status === "open" && expired) {
      content = (
        <Box title={t("Nobody took this job")} body={t("Jobs close after 7 days. You can post it again, maybe with a higher budget.")}>
          <ButtonLink to={repostUrl} className="w-full">{t("Post it again")}</ButtonLink>
        </Box>
      );
    } else if (job.status === "open") {
      content = (
        <Box title={t("Waiting for a worker")} body={t("Workers with the right skills near you can see this job. We'll notify you as soon as someone accepts it.")}>
          <ButtonLink to="/world?tab=workers" variant="secondary" className="w-full">{t("Ask a worker directly")}</ButtonLink>
          <Button variant="ghost" className="w-full !text-bad" onClick={() => setSheet("cancel")}>{t("Cancel job")}</Button>
        </Box>
      );
    } else if (job.status === "accepted") {
      content = (
        <Box title={t("{name} is doing this job", { name: workerName })} body={t("Use Message to agree a time and share your address. Once the work is done, confirm it here.")}>
          <Button className="w-full" onClick={() => setSheet("confirm")}>{t("The work is done")}</Button>
          <Button variant="ghost" className="w-full !text-bad" onClick={() => setSheet("cancel")}>{t("Cancel job")}</Button>
        </Box>
      );
    } else if (job.status === "submitted") {
      bar = <Button size="lg" className="w-full" onClick={() => setSheet("confirm")}>{t("Confirm and pay")}</Button>;
      content = (
        <Box strong title={t("{name} says the job is done", { name: workerName })} body={t("Check the work, pay them, then confirm and leave a rating.")}>
          <div className="hidden lg:block">{bar}</div>
          <ButtonLink to={`/messages/${conversationIdFor(me.uid, jobWorkerId(job))}`} variant="ghost" className="w-full">{t("Something's not right? Message them")}</ButtonLink>
        </Box>
      );
    } else if (job.status === "completed") {
      content = (
        <Box title={t("Job complete")} body={t("Finished {when}.", { when: timeAgo(job.completedAt) })}>
          <ButtonLink to={`/post?service=${encodeURIComponent(job.service || "")}${jobWorkerId(job) ? `&worker=${jobWorkerId(job)}` : ""}`} variant="secondary" className="w-full">
            {job.workerName ? t("Book {name} again", { name: job.workerName.split(" ")[0] }) : t("Book them again")}
          </ButtonLink>
        </Box>
      );
    } else if (job.status === "cancelled") {
      content = (
        <Box title={t("You cancelled this job")} body={t("Workers can no longer see it.")}>
          <ButtonLink to={repostUrl} variant="secondary" className="w-full">{t("Post it again")}</ButtonLink>
        </Box>
      );
    }
  } else if (isAssigned) {
    if (job.status === "accepted") {
      content = (
        <Box strong title={t("This is your job")} body={t("Message {name} to agree on a time and get the exact address. When you've finished, mark it as done.", { name: customerName })}>
          <Button size="lg" className="w-full" onClick={() => setSheet("done")}>{t("Mark as done")}</Button>
          <ButtonLink to={`/messages/${conversationIdFor(job.employerId, me.uid)}`} variant="secondary" className="w-full">{t("Message {name}", { name: customerName.split(" ")[0] })}</ButtonLink>
          <Button variant="ghost" className="w-full" onClick={() => setSheet("withdraw")}>{t("I can't do this job")}</Button>
        </Box>
      );
    } else if (job.status === "submitted") {
      content = (
        <Box title={t("Waiting for {name}", { name: customerName })} body={t("They'll pay you and confirm the job. You'll get a notification when they do.")}>
          {!me.upiId && <ButtonLink to="/profile" variant="secondary" className="w-full">{t("Add your UPI ID")}</ButtonLink>}
        </Box>
      );
    } else if (job.status === "completed") {
      content = (
        <Box title={t("You earned {amount}", { amount: money(job.amountPaid || job.price) })} body={job.rating ? t("{name} rated you {stars} out of 5.", { name: customerName, stars: job.rating }) : t("Job complete.")}>
          <ButtonLink to={`/world/new?job=${job.id}`} variant="secondary" className="w-full">{t("Add a photo of this job")}</ButtonLink>
        </Box>
      );
    } else if (job.status === "cancelled") {
      content = <Box title={t("{name} cancelled this job", { name: customerName })} body={t("Sorry about that. There are more jobs waiting for you.")} ><ButtonLink to="/" variant="secondary" className="w-full">{t("Find another job")}</ButtonLink></Box>;
    }
  } else if (job.status === "open" && !expired) {
    if (me.role === "worker") {
      bar = (
        <Button
          size="lg"
          className="w-full"
          loading={busy}
          onClick={() => run(() => acceptJob(job, me), t("The job is yours. Message {name} to agree a time.", { name: customerName }))}
        >
          {t("Accept job")} · {money(job.price)}{PAY_TYPES[job.paymentType]?.suffix ? t(PAY_TYPES[job.paymentType].suffix) : ""}
        </Button>
      );
    }
    content =
      me.role === "worker" ? (
        <Box strong title={t("Interested?")} body={t("If you accept, the job is yours and you can message the customer straight away.")}>
          <div className="hidden lg:block">{bar}</div>
        </Box>
      ) : (
        <Box title={t("Open job")} body={t("Switch to work mode in your profile to accept jobs.")} />
      );
  } else if (expired) {
    content = <Box title={t("This job has expired")} />;
  } else {
    content = <Box title={t("Someone else took this job")} body={t("It's no longer available.")}>{me.role === "worker" && <ButtonLink to="/" variant="secondary" className="w-full">{t("See other jobs")}</ButtonLink>}</Box>;
  }

  return (
    <>
      {content}
      {bar && (
        <div className="fixed inset-x-0 bottom-[calc(69px+env(safe-area-inset-bottom))] z-20 border-t border-line bg-paper px-4 py-2.5 sm:px-6 lg:hidden">{bar}</div>
      )}

      <DoneSheet open={sheet === "done"} onClose={close} busy={busy} customerName={customerName} onSubmit={(note) => run(() => submitJob(job, me, note), t("Marked as done. We've asked {name} to confirm.", { name: customerName }))} />
      <ConfirmSheet open={sheet === "confirm"} onClose={close} busy={busy} job={job} worker={worker} onSubmit={(data) => run(() => completeJob(job, me, data), t("Done. Thanks for leaving a rating."))} />
      <Sheet
        open={sheet === "cancel"}
        onClose={close}
        title={t("Cancel this job?")}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={close}>{t("Keep job")}</Button>
            <Button variant="danger" className="flex-1" loading={busy} onClick={() => run(() => cancelJob(job, me), t("Job cancelled."))}>{t("Cancel job")}</Button>
          </div>
        }
      >
        <p className="text-ink-2">{jobWorkerId(job) ? t("We'll let {name} know.", { name: job.workerName || t("the worker") }) : t("Workers will no longer see it.")}</p>
      </Sheet>
      <Sheet
        open={sheet === "withdraw"}
        onClose={close}
        title={t("Give this job back?")}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={close}>{t("Keep it")}</Button>
            <Button variant="danger" className="flex-1" loading={busy} onClick={() => run(() => withdrawJob(job, me).then(() => navigate("/", { replace: true })), t("You've given the job back."))}>{t("Give it back")}</Button>
          </div>
        }
      >
        <p className="text-ink-2">{t("The job goes back on the list for other workers and {name} is told. Please message them too, so they're not left waiting.", { name: customerName })}</p>
      </Sheet>
    </>
  );
}

function Box({ title, body, strong, children }) {
  return (
    <Panel className={cx("p-4", strong && "border-ink")}>
      <p className="text-[17px] font-semibold leading-snug">{title}</p>
      {body && <p className="mt-1 text-[15px] text-ink-2">{body}</p>}
      {children && <div className="mt-4 space-y-2 max-lg:has-[>:only-child.hidden]:hidden">{children}</div>}
    </Panel>
  );
}

function DoneSheet({ open, onClose, onSubmit, busy, customerName }) {
  const [note, setNote] = useState("");
  return (
    <Sheet open={open} onClose={onClose} title={t("Mark the job as done")} footer={<Button size="lg" className="w-full" loading={busy} onClick={() => onSubmit(note)}>{t("Mark as done")}</Button>}>
      <p className="mb-5 text-ink-2">{t("We'll ask {name} to check the work, pay you and confirm.", { name: customerName })}</p>
      <Field label={t("Note for the customer")} optional hint={t("What you did, and any parts you paid for.")}>
        {(id) => <Textarea id={id} value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} />}
      </Field>
    </Sheet>
  );
}

function ConfirmSheet({ open, onClose, onSubmit, busy, job, worker }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [amount, setAmount] = useState(String(job.price || ""));
  const [error, setError] = useState("");
  const name = worker?.name || job.workerName || t("the worker");
  const first = name.split(" ")[0];
  const upiId = useContact(open ? worker?.uid : null).data?.upiId;
  const upi = upiId
    ? `upi://pay?${new URLSearchParams({ pa: upiId, pn: name, am: String(Number(amount) || job.price || ""), cu: "INR", tn: `Saarthi: ${job.jobTitle}`.slice(0, 50) })}`
    : null;

  const submit = () => {
    if (!rating) return setError(t("Choose a rating for {name}.", { name: first }));
    onSubmit({ rating, comment, amountPaid: amount });
  };

  return (
    <Sheet open={open} onClose={onClose} title={t("Confirm and pay")} footer={<Button size="lg" className="w-full" loading={busy} onClick={submit}>{t("Confirm job is done")}</Button>}>
      <ol className="space-y-8">
        <li>
          <p className="font-semibold">1. {t("Pay {name}", { name: first })}</p>
          {upiId ? (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-line p-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-muted">{t("UPI ID")}</p>
                <p className="truncate font-medium">{upiId}</p>
              </div>
              <Button variant="secondary" size="sm" icon={Copy} onClick={() => navigator.clipboard?.writeText(upiId).then(() => toast(t("UPI ID copied.")))}>{t("Copy")}</Button>
              <a href={upi} className="inline-flex h-8 items-center rounded-lg bg-ink px-3 text-[13px] font-medium text-on-ink sm:hidden">{t("Pay")}</a>
            </div>
          ) : (
            <p className="mt-1 text-ink-2">{t("Pay in cash, or ask {name} for their UPI ID in Messages.", { name: first })}</p>
          )}
          <Field label={t("Amount you paid")} className="mt-4 max-w-[220px]">
            {(id) => <Input id={id} type="number" inputMode="numeric" min="0" prefix="₹" value={amount} onChange={(e) => setAmount(e.target.value)} className="num" />}
          </Field>
        </li>
        <li>
          <p className="mb-2 font-semibold">2. {t("Rate {name}", { name: first })}</p>
          <StarInput value={rating} onChange={(r) => { setRating(r); setError(""); }} />
          {error && <p className="text-[13px] text-bad">{error}</p>}
          <Field label={t("Review")} optional className="mt-4">
            {(id) => <Textarea id={id} value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} placeholder={t("Was it done well? Would you hire them again?")} />}
          </Field>
        </li>
      </ol>
    </Sheet>
  );
}
