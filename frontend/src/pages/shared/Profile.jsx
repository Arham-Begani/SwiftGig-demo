import { t } from "../../i18n";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { saveProfile, uploadImage } from "../../lib/api";
import { CITIES, SERVICES } from "../../lib/constants";
import { Avatar, Button, Chip, Choice, Field, Input, Page, PageTitle, Section, Sheet, Textarea, cx } from "../../components/ui";
import { MyGigId } from "../../components/WorkerExtras";
import { WorkerIdCard } from "../../components/brand";
import { LanguageSelect } from "../../components/LanguagePicker";
import DeleteAccount from "../../components/DeleteAccount";

export default function Profile() {
  const { me, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const isWorker = me.role === "worker";
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  const initial = useMemo(
    () => ({ name: me.name, phone: me.phone || "", city: me.city, bio: me.bio, skills: me.skills, rate: me.rate ? String(me.rate) : "", upiId: me.upiId || "" }),
    [me.name, me.phone, me.city, me.bio, me.skills, me.rate, me.upiId]
  );
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (p) => {
    setForm((f) => ({ ...f, ...p }));
    setErrors({});
  };

  const save = async () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = t("Enter your name.");
    if (form.city.trim().length < 2) next.city = t("Enter your city.");
    if (form.upiId.trim() && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(form.upiId.trim())) next.upiId = t("That doesn't look like a UPI ID. It should look like name@bank.");
    if (isWorker && !form.skills.length) next.skills = t("Choose at least one kind of work.");
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const patch = { username: form.name.trim(), phone: form.phone.trim(), city: form.city.trim(), bio: form.bio.trim() };
      if (isWorker) Object.assign(patch, { skills: form.skills, rate: Number(form.rate) || 0, upiId: form.upiId.trim() });
      await saveProfile(me.uid, patch);
      toast(t("Changes saved."));
    } catch (e) {
      console.error(e);
      toast(t("Your changes weren't saved. Try again."), "error");
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage("profile-pictures", me.uid, file, 600);
      await saveProfile(me.uid, { profilePicture: url });
      toast(t("Photo updated."));
    } catch (e) {
      console.error(e);
      toast(t("That photo didn't upload. Try a different one."), "error");
    } finally {
      setUploading(false);
    }
  };

  const switchRole = async () => {
    setSwitching(true);
    try {
      await saveProfile(me.uid, { role: isWorker ? "customer" : "worker", ...(isWorker ? {} : { available: true }) });
      toast(isWorker ? t("You're now in hiring mode.") : t("You're now in work mode."));
      setSwitchOpen(false);
    } catch (e) {
      console.error(e);
      toast(t("Couldn't switch. Try again."), "error");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <Page size="narrow">
      <PageTitle
        title={t("Profile")}
        action={isWorker && <Link to={`/workers/${me.uid}`} className="text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">{t("View my profile")}</Link>}
      />

      {isWorker ? (
        <div className="mb-10">
          <WorkerIdCard worker={me} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-muted">{me.email}</span>
            <button onClick={() => fileRef.current?.click()} disabled={uploading} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink disabled:opacity-50">
              {uploading ? t("Uploading…") : me.photo ? t("Change photo") : t("Add a photo")}
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-10 flex items-center gap-4">
          <Avatar src={me.photo} name={me.name} size={72} />
          <div className="min-w-0">
            <p className="truncate font-display text-[28px]">{me.name}</p>
            <p className="truncate text-sm text-muted">{me.email}</p>
            <button onClick={() => fileRef.current?.click()} disabled={uploading} className="mt-1 text-sm underline decoration-line-strong underline-offset-4 hover:decoration-ink disabled:opacity-50">
              {uploading ? t("Uploading…") : me.photo ? t("Change photo") : t("Add a photo")}
            </button>
          </div>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = ""; }} />

      <Section title={t("Your details")}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("Name")} error={errors.name}>{(id, bad) => <Input id={id} value={form.name} onChange={(e) => set({ name: e.target.value })} invalid={bad} autoComplete="name" />}</Field>
          <Field label={t("Phone")} optional hint={t("Only people you have a job with see it. They can call or WhatsApp you.")}>{(id) => <Input id={id} type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+91" autoComplete="tel" />}</Field>
          <Field label={t("City")} error={errors.city}>{(id, bad) => <Input id={id} value={form.city} onChange={(e) => set({ city: e.target.value })} list="profile-cities" invalid={bad} />}</Field>
          <datalist id="profile-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
          {isWorker && (
            <Field label={t("Usual rate per hour")} optional>{(id) => <Input id={id} type="number" inputMode="numeric" min="0" prefix="₹" value={form.rate} onChange={(e) => set({ rate: e.target.value })} className="num" />}</Field>
          )}
        </div>

        {isWorker && (
          <>
            <Field label={t("UPI ID")} optional error={errors.upiId} hint={!errors.upiId && t("Shown to customers when they pay you, so they can pay in one tap.")} className="mt-5 sm:max-w-[calc(50%-10px)]">
              {(id, bad) => <Input id={id} value={form.upiId} onChange={(e) => set({ upiId: e.target.value })} placeholder={t("yourname@okaxis")} autoCapitalize="off" autoCorrect="off" invalid={bad} />}
            </Field>
            <fieldset className="mt-6">
              <legend className="mb-2 text-sm font-medium">{t("Work you do")}</legend>
              <div className="flex flex-wrap gap-2">
                {SERVICES.filter((s) => s.id !== "Other").map((s) => {
                  const on = form.skills.includes(s.id);
                  return (
                    <Chip key={s.id} on={on} onClick={() => set({ skills: on ? form.skills.filter((x) => x !== s.id) : [...form.skills, s.id] })}>
                      {t(s.label)}
                    </Chip>
                  );
                })}
              </div>
              {errors.skills && <p className="mt-2 text-[13px] text-bad">{errors.skills}</p>}
            </fieldset>
          </>
        )}

        <Field label={isWorker ? t("About you") : t("About you")} optional className="mt-6" hint={isWorker ? t("Your experience, the areas you cover, and whether you bring your own tools.") : undefined}>
          {(id) => <Textarea id={id} value={form.bio} onChange={(e) => set({ bio: e.target.value })} rows={4} maxLength={500} />}
        </Field>

        <div className={cx("sticky bottom-[calc(69px+env(safe-area-inset-bottom))] z-10 -mx-4 mt-6 flex items-center justify-end gap-2 border-t border-line bg-paper px-4 py-3 sm:mx-0 sm:px-0 lg:bottom-0", !dirty && "hidden")}>
          <span className="mr-auto text-sm text-muted">{t("You have unsaved changes")}</span>
          <Button variant="ghost" onClick={() => { setForm(initial); setErrors({}); }}>{t("Discard")}</Button>
          <Button loading={saving} onClick={save}>{t("Save")}</Button>
        </div>
      </Section>

      {isWorker && <MyGigId me={me} />}

      <Section title={t("Settings")}>
        <div className="divide-y divide-line px-5 rounded-2xl border border-line bg-surface shadow-card">
          <div className="py-4">
            <label htmlFor="profile-lang" className="mb-2.5 block text-[15px]">{t("Language")}</label>
            <LanguageSelect id="profile-lang" className="max-w-md" />
          </div>
          <div className="py-4">
            <p className="mb-2.5 text-[15px]">{t("Appearance")}</p>
            <Choice
              value={theme}
              onChange={setTheme}
              className="max-w-md"
              options={[
                { value: "light", label: t("Light") },
                { value: "dark", label: t("Dark") },
                { value: "system", label: t("Automatic") },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <p className="text-[15px]">{isWorker ? t("Hire someone instead") : t("Earn money with Saarthi")}</p>
              <p className="text-sm text-muted">{isWorker ? t("Switch to hiring mode to post jobs. Your reviews are kept.") : t("Switch to work mode to find jobs that match your skills.")}</p>
            </div>
            <Button variant="secondary" onClick={() => setSwitchOpen(true)}>{isWorker ? t("Switch to hiring") : t("Switch to work mode")}</Button>
          </div>
          <Link to="/help" className="flex items-center justify-between py-4 text-[15px] hover:text-ink">
            {t("Help and common questions")} <span className="text-muted">→</span>
          </Link>
          <Link to="/privacy" className="flex items-center justify-between py-4 text-[15px] hover:text-ink">
            {t("Privacy policy")} <span className="text-muted">→</span>
          </Link>
          <button onClick={signOut} className="block w-full py-4 text-left text-[15px] text-bad">{t("Sign out")}</button>
          <div className="py-4">
            <DeleteAccount />
          </div>
          <p className="py-3 text-[13px] text-muted">Saarthi v{__APP_VERSION__}</p>
        </div>
      </Section>

      <Sheet
        open={switchOpen}
        onClose={() => setSwitchOpen(false)}
        title={isWorker ? t("Switch to hiring mode?") : t("Switch to work mode?")}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setSwitchOpen(false)}>{t("Not now")}</Button>
            <Button className="flex-1" loading={switching} onClick={switchRole}>{t("Switch")}</Button>
          </div>
        }
      >
        <p className="text-ink-2">
          {isWorker
            ? t("You'll see the hiring screens. Jobs you're doing stay as they are, and you can switch back any time.")
            : me.skills.length
              ? t("You'll see jobs that match your skills, and customers can find you.")
              : t("After switching, choose the work you do on this page so we can show you matching jobs.")}
        </p>
      </Sheet>
    </Page>
  );
}
