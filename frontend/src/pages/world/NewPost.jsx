import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Camera, Check } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useWorkerJobs, useWorkerPosts } from "../../lib/queries";
import { compressImage, createPost } from "../../lib/api";
import { SERVICES, getService, serviceLabel } from "../../lib/constants";
import { formatDate } from "../../lib/format";
import { BackLink, Button, Chip, Field, Input, Page, Textarea, cx, useBack } from "../../components/ui";
import { useOnline } from "../../components/gigworld";
import { t } from "../../i18n";

const kb = (bytes) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function NewPost() {
  const { me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const back = useBack("/world");
  const online = useOnline();
  const [params] = useSearchParams();
  const jobs = useWorkerJobs(me.uid);
  const posts = useWorkerPosts(me.uid);
  const fileRef = useRef(null);

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [sizes, setSizes] = useState(null); // { before, after }
  const [jobId, setJobId] = useState(params.get("job") || "");
  const [trade, setTrade] = useState(getService(me.skills[0] || "Other").id);
  const [area, setArea] = useState("");
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  // Completed jobs that don't have a post yet can be linked for a verified tick.
  const postedJobIds = useMemo(() => new Set(posts.data.map((p) => p.jobId).filter(Boolean)), [posts.data]);
  const linkable = useMemo(() => jobs.data.filter((j) => j.status === "completed" && !postedJobIds.has(j.id)), [jobs.data, postedJobIds]);
  const job = linkable.find((j) => j.id === jobId) || null;

  // When a job is chosen, take its trade and area.
  useEffect(() => {
    if (!job) return;
    setTrade(getService(job.service).id);
    if (job.location) setArea(job.location);
  }, [job]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const pick = async (f) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError(t("Choose a photo (JPG or PNG)."));
    setError("");
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setSizes({ before: f.size, after: null });
    const { blob } = await compressImage(f, 1280, 0.78);
    setSizes({ before: f.size, after: blob.size });
  };

  const tradeOptions = useMemo(() => {
    const mine = me.skills.map((s) => getService(s).id);
    return mine.length ? [...new Set([...mine, trade])] : SERVICES.filter((s) => s.id !== "Other").map((s) => s.id);
  }, [me.skills, trade]);

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError(t("Add a photo of your work first."));
    if (!online) return setError(t("You're offline. Connect to the internet to post."));
    setError("");
    setProgress(0);
    try {
      await createPost(me, { file, caption, trade, area, job }, setProgress);
      toast(job ? t("Posted with a verified tick. Nice work!") : t("Posted to Gig World."));
      navigate("/world", { replace: true });
    } catch (err) {
      console.error(err);
      setProgress(null);
      setError(t("Your post didn't go through. Check your connection and try again."));
    }
  };

  const uploading = progress !== null;

  return (
    <Page size="narrow">
      <BackLink fallback="/world" className="mb-5" />
      <p className="docket-label">{t("Gig World")} · {t("New post")}</p>
      <h1 className="mt-2 font-display text-[44px] sm:text-[56px]">{t("Show your work.")}</h1>
      <p className="mt-2 text-muted">{t("One good photo of a finished job. It goes on Gig World and on your Gig ID.")}</p>

      <form onSubmit={submit} className="mt-8 space-y-8" noValidate>
        {/* Photo */}
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {preview ? (
            <div>
              <div className="overflow-hidden rounded-3xl border border-line bg-sunken">
                <img src={preview} alt={t("Your photo")} className="max-h-[60vh] w-full object-contain" />
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 text-[13px] text-muted">
                <span>
                  {sizes?.after ? t("Shrunk from {before} to {after} to save data", { before: kb(sizes.before), after: kb(sizes.after) }) : t("Preparing photo…")}
                </span>
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="shrink-0 font-medium text-ink underline underline-offset-4">
                  {t("Change")}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-line-strong bg-surface text-center transition-colors hover:border-ink"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-ink text-on-ink">
                <Camera className="size-6" />
              </span>
              <span className="font-display text-[24px]">{t("Take or choose a photo")}</span>
              <span className="max-w-xs px-4 text-sm text-muted">{t("Show the finished job. Good light, close enough to see the work.")}</span>
            </button>
          )}
        </div>

        {/* Verified job */}
        {linkable.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium">{t("Is this from a SwiftGig job?")}</legend>
            <p className="mb-3 text-[13px] text-muted">{t("Link it and your post gets a green verified tick with the customer's rating.")}</p>
            <div className="space-y-2">
              <JobOption selected={!jobId} onSelect={() => setJobId("")} title={t("No, it's other work")} />
              {linkable.slice(0, 6).map((j) => (
                <JobOption
                  key={j.id}
                  selected={jobId === j.id}
                  onSelect={() => setJobId(j.id)}
                  title={j.jobTitle}
                  meta={`${serviceLabel(j.service)} · ${formatDate(j.completedAt, { day: "numeric", month: "short" })}${j.rating ? ` · ${j.rating}★` : ""}`}
                  verified
                />
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <p className="mb-2 text-sm font-medium">{t("Type of work")}</p>
          <div className="flex flex-wrap gap-2">
            {tradeOptions.map((id) => (
              <Chip key={id} on={trade === id} onClick={() => setTrade(id)} disabled={!!job}>
                {serviceLabel(id)}
              </Chip>
            ))}
          </div>
        </div>

        <Field label={t("Area")} optional hint={t("Just the area, never a house address.")}>
          {(id) => <Input id={id} value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} placeholder={t("e.g. Andheri West")} />}
        </Field>

        <Field label={t("What did you do?")} optional>
          {(id) => (
            <Textarea
              id={id}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder={t("e.g. Replaced the kitchen tap and fixed the leak under the sink.")}
            />
          )}
        </Field>

        {error && <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm text-bad">{error}</p>}

        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-line bg-paper px-4 py-3 sm:mx-0 sm:px-0 lg:static lg:border-0 lg:p-0">
          {uploading ? (
            <div aria-live="polite">
              <div className="mb-1.5 flex justify-between text-sm">
                <span>{t("Uploading…")}</span>
                <span className="num font-medium">{Math.round(progress * 100)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-sunken">
                <div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${Math.max(4, progress * 100)}%` }} />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Button type="button" variant="ghost" onClick={back}>{t("Cancel")}</Button>
              <Button type="submit" size="lg" className="ml-auto min-w-44" disabled={!file}>
                {t("Post to Gig World")}
              </Button>
            </div>
          )}
        </div>
      </form>
    </Page>
  );
}

function JobOption({ selected, onSelect, title, meta, verified }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cx(
        "flex w-full items-center gap-3 rounded-2xl border bg-surface px-4 py-3.5 text-left shadow-card transition-colors",
        selected ? "border-ink ring-1 ring-ink" : "border-line-strong hover:border-ink/50"
      )}
    >
      <span className={cx("flex size-5 shrink-0 items-center justify-center rounded-full border-2", selected ? "border-ink bg-ink text-on-ink" : "border-line-strong")}>
        {selected && <Check className="size-3" strokeWidth={3.5} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        {meta && <span className="block truncate text-[13px] text-muted">{meta}</span>}
      </span>
      {verified && <span className="shrink-0 text-[12px] font-medium text-good">✓ {t("Verified")}</span>}
    </button>
  );
}
