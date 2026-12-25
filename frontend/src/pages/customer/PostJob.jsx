import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useUserProfile } from "../../lib/queries";
import { postJob, uploadImage } from "../../lib/api";
import { CITIES, PAY_TYPES, SERVICES, URGENCY, getService, guessService, serviceLabel } from "../../lib/constants";
import { clearJobDraft, readJobDraft, saveJobDraft } from "../../lib/draft";
import { money } from "../../lib/format";
import { Avatar, Button, Chip, Choice, Field, Input, Page, Select, StatusText, Textarea, BackLink, useBack } from "../../components/ui";
import { PriceStub, Ticket } from "../../components/brand";
import { UrgentTag } from "../../components/rows";
import ImagePicker from "../../components/ImagePicker";
import { t } from "../../i18n";

export default function PostJob() {
  const { me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const back = useBack("/");
  const [params] = useSearchParams();
  const invited = useUserProfile(params.get("worker"));

  const initialTitle = params.get("title") || "";
  const initialService = params.get("service") ? getService(params.get("service")).id : guessService(initialTitle) || "";
  const blank = {
    service: initialService,
    title: initialTitle,
    description: "",
    photos: [],
    city: me.city || "",
    address: "",
    exactAddress: "",
    urgency: "soon",
    when: "",
    paymentType: "fixed",
    price: "",
  };
  // Arriving with a job already described (from the home screen, "post again" or a worker's
  // profile) starts fresh; otherwise pick up where this person left off.
  const [draft] = useState(() => (params.size ? null : readJobDraft(me.uid)));
  const [restored, setRestored] = useState(Boolean(draft));
  const [form, setForm] = useState({ ...blank, ...draft });
  const autoService = useRef(!form.service); // true while we, not they, choose the type of work
  const posted = useRef(false);
  useEffect(() => {
    const id = setTimeout(() => !posted.current && saveJobDraft(me.uid, form), 400);
    return () => clearTimeout(id);
  }, [form, me.uid]);
  const startOver = () => {
    clearJobDraft(me.uid);
    autoService.current = !blank.service;
    setForm(blank);
    setErrors({});
    setRestored(false);
  };
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const refs = { service: useRef(null), title: useRef(null), city: useRef(null), address: useRef(null), price: useRef(null) };

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => {
      const n = { ...e };
      Object.keys(patch).forEach((k) => delete n[k]);
      return n;
    });
  };
  // "Kitchen tap is leaking" → Plumbing, unless they've picked the type of work themselves.
  const setTitle = (title) => {
    const guess = autoService.current ? guessService(title) : null;
    set(guess ? { title, service: guess } : { title });
  };
  const service = form.service ? getService(form.service) : null;
  const typical = useMemo(() => {
    const title = form.title.trim().toLowerCase();
    return service?.tasks.find(([n]) => n.toLowerCase() === title || t(n).toLowerCase() === title)?.[1];
  }, [service, form.title]);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.service) next.service = t("Choose the type of work.");
    if (form.title.trim().length < 3) next.title = t("Give the job a short title, like “Fix leaking kitchen tap”.");
    if (form.city.trim().length < 2) next.city = t("Enter your city.");
    if (form.address.trim().length < 3) next.address = t("Enter your area or locality.");
    if (!(Number(form.price) > 0)) next.price = t("Enter how much you'll pay.");
    setErrors(next);
    const first = ["service", "title", "city", "address", "price"].find((k) => next[k]);
    if (first) {
      refs[first].current?.scrollIntoView({ behavior: "smooth", block: "center" });
      refs[first].current?.querySelector("input,select,button")?.focus({ preventScroll: true });
      return;
    }
    setSaving(true);
    try {
      const images = await Promise.all(form.photos.map((p) => uploadImage("job-images", me.uid, p.file)));
      const id = await postJob(me, { ...form, images }, invited.data);
      posted.current = true;
      clearJobDraft(me.uid);
      toast(t("Your job is live. We'll let you know when someone accepts it."));
      navigate(`/jobs/${id}`, { replace: true });
    } catch (err) {
      console.error(err);
      toast(t("Your job wasn't posted. Check your connection and try again."), "error");
      setSaving(false);
    }
  };

  const preview = {
    id: "preview",
    service: form.service,
    jobTitle: form.title.trim() || (service ? serviceLabel(service.id) : t("Your job title")),
    location: form.address.trim(),
    jobCity: form.city.trim(),
    price: Number(form.price) || 0,
    paymentType: form.paymentType,
    urgency: form.urgency,
  };

  return (
    <Page size="wide">
      <BackLink fallback="/" className="mb-5" />
      <header className="mb-6 sm:mb-10">
        <p className="docket-label">{t("Job details")} · {t("New")}</p>
        <h1 className="mt-2 font-display text-[40px] sm:text-[60px]">{t("Post a job")}</h1>
        <p className="mt-2 max-w-xl text-muted">{t("Workers nearby with the right skills will see it straight away.")}</p>
      </header>

      <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_380px]">
        <form onSubmit={submit} noValidate className="min-w-0 space-y-10 sm:space-y-14">
          {restored && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 shadow-card" role="status">
              <p className="text-[15px]">{t("We kept what you wrote last time.")}</p>
              <Button type="button" variant="secondary" size="sm" onClick={startOver}>{t("Start over")}</Button>
            </div>
          )}
          {invited.data && (
            <div className="flex items-center gap-3 rounded-xl border border-ink bg-surface p-3">
              <Avatar src={invited.data.photo} name={invited.data.name} size={36} className="!rounded-md" />
              <p className="text-[15px]">
                <span className="font-medium">{invited.data.name}</span> <span className="text-muted">{t("will be asked first. Other workers can still see it.")}</span>
              </p>
            </div>
          )}

          <Part n="01" title={t("The job")}>
            <div ref={refs.service}>
              <Field label={t("Type of work")} error={errors.service}>
                {(id, bad) => (
                  <Select id={id} value={form.service} onChange={(e) => { autoService.current = !e.target.value; set({ service: e.target.value }); }} className={bad ? "!border-bad" : ""}>
                    <option value="">{t("Choose…")}</option>
                    {SERVICES.map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}
                  </Select>
                )}
              </Field>
            </div>
            <div ref={refs.title}>
              <Field label={t("Title")} error={errors.title} hint={!errors.title && t("What a worker will see first.")}>
                {(id, bad) => <Input id={id} value={form.title} onChange={(e) => setTitle(e.target.value)} maxLength={80} invalid={bad} placeholder={t("e.g. Fix leaking kitchen tap")} />}
              </Field>
              {service?.tasks.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {service.tasks.map(([name, price]) => (
                    <Chip key={name} on={form.title === t(name)} onClick={() => set({ title: t(name), ...(form.price ? {} : { price: String(price) }) })}>
                      {t(name)}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
            <Field label={t("Details")} optional hint={t("Anything that helps a worker come prepared: size of the job, materials, parking, pets.")}>
              {(id) => <Textarea id={id} value={form.description} onChange={(e) => set({ description: e.target.value })} rows={4} maxLength={1000} />}
            </Field>
            <Field label={t("Photos")} optional hint={t("Up to 4. Photos help workers judge the job.")}>
              <ImagePicker value={form.photos} onChange={(photos) => set({ photos })} />
            </Field>
          </Part>

          <Part n="02" title={t("Where and when")}>
            <div className="grid gap-6 sm:grid-cols-2">
              <div ref={refs.city}>
                <Field label={t("City")} error={errors.city}>
                  {(id, bad) => <Input id={id} value={form.city} onChange={(e) => set({ city: e.target.value })} list="post-cities" invalid={bad} />}
                </Field>
                <datalist id="post-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              <div ref={refs.address}>
                <Field label={t("Area or locality")} error={errors.address} hint={!errors.address && t("Workers see this before they accept.")}>
                  {(id, bad) => <Input id={id} value={form.address} onChange={(e) => set({ address: e.target.value })} maxLength={80} invalid={bad} placeholder={t("e.g. Andheri West")} />}
                </Field>
              </div>
            </div>
            <Field label={t("Exact address")} optional hint={t("Only the worker who takes your job sees this.")}>
              {(id) => <Textarea id={id} value={form.exactAddress} onChange={(e) => set({ exactAddress: e.target.value })} rows={2} maxLength={300} autoComplete="street-address" />}
            </Field>
            <div>
              <p className="mb-1.5 text-sm font-medium">{t("When do you need it?")}</p>
              <Choice value={form.urgency} onChange={(urgency) => set({ urgency })} options={Object.entries(URGENCY).map(([value, u]) => ({ value, label: t(u.label), hint: t(u.hint) }))} className="max-sm:!grid-cols-1" />
            </div>
            <Field label={t("Preferred day or time")} optional>
              {(id) => <Input id={id} value={form.when} onChange={(e) => set({ when: e.target.value })} placeholder={t("e.g. Saturday morning, or after 6pm")} />}
            </Field>
          </Part>

          <Part n="03" title={t("Budget")}>
            <div>
              <p className="mb-1.5 text-sm font-medium">{t("How will you pay?")}</p>
              <Choice value={form.paymentType} onChange={(paymentType) => set({ paymentType })} options={Object.entries(PAY_TYPES).map(([value, p]) => ({ value, label: t(p.label) }))} />
            </div>
            <div ref={refs.price}>
              <Field
                label={form.paymentType === "fixed" ? t("Amount for the whole job") : form.paymentType === "hourly" ? t("Amount per hour") : t("Amount per day")}
                error={errors.price}
                hint={!errors.price && (typical ? t("Usually around {amount} for this kind of job.", { amount: money(typical) }) : t("Workers see this before they accept."))}
                className="max-w-[260px]"
              >
                {(id, bad) => <Input id={id} type="number" inputMode="numeric" min="1" prefix="₹" value={form.price} onChange={(e) => set({ price: e.target.value })} invalid={bad} className="num text-lg font-medium" />}
              </Field>
            </div>
            <p className="text-sm text-ink-2">{t("You don't pay anything now. When the work is done, you pay the worker directly in cash or by UPI, then confirm it here.")}</p>
          </Part>

          {/* On phones the preview sits just above the button. */}
          <div className="lg:hidden">
            <Preview job={preview} />
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t border-line bg-paper px-4 pt-3 pb-safe-pad sm:mx-0 sm:px-0 lg:static lg:border-0 lg:bg-transparent lg:p-0">
            <Button type="button" variant="ghost" onClick={back}>{t("Cancel")}</Button>
            <Button type="submit" size="lg" className="ml-auto min-w-40" loading={saving}>
              {t("Post job")}
              {Number(form.price) > 0 ? ` · ${money(form.price)}${t(PAY_TYPES[form.paymentType].suffix)}` : ""}
            </Button>
          </div>
        </form>

        <aside className="hidden lg:block">
          <div className="sticky top-8">
            <Preview job={preview} />
          </div>
        </aside>
      </div>
    </Page>
  );
}

function Part({ n, title, children }) {
  return (
    <fieldset className="space-y-6">
      <legend className="mb-6 flex w-full items-baseline gap-3 border-b-2 border-ink pb-2">
        <span className="font-mono text-[13px] text-muted">{n}</span>
        <span className="font-display text-[28px]">{title}</span>
      </legend>
      {children}
    </fieldset>
  );
}

function Preview({ job }) {
  return (
    <div>
      <p className="docket-label mb-3">{t("What workers will see")}</p>
      <div className="relative">
        <span className="tape" aria-hidden="true" />
        <Ticket stubSide="bottom" tone={job.urgency === "urgent" ? "urgent" : undefined} stub={<PriceStub job={job} />}>
          <div className="px-4 pb-4 pt-6">
            <p className="docket-label">{job.service ? serviceLabel(job.service) : t("Type of work")}</p>
            <p className="mt-1.5 font-display text-[26px]">{job.jobTitle}</p>
            <p className="mt-1 text-[14px] text-ink-2">{[job.location, job.jobCity].filter(Boolean).join(", ") || t("Your area")}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <StatusText status="open" />
              {job.urgency === "urgent" && <UrgentTag />}
            </div>
          </div>
        </Ticket>
      </div>
    </div>
  );
}
