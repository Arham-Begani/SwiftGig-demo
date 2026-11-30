import { t } from "../../i18n";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { saveProfile } from "../../lib/api";
import { CITIES, SERVICES } from "../../lib/constants";
import { Button, Chip, Field, Input, Wordmark } from "../../components/ui";
import RolePicker from "./RolePicker";
import { clearSignupRole, signupRole } from "./signupRole";
import { LanguageRow } from "../../components/LanguagePicker";

export default function Onboarding() {
  const { authUser, me, signOut } = useAuth();
  const toast = useToast();
  const picked = signupRole();
  const [role, setRole] = useState(me?.role || picked || "customer");
  const [city, setCity] = useState(me?.city || "");
  const [phone, setPhone] = useState(me?.phone || "");
  const [skills, setSkills] = useState(me?.skills || []);
  const [rate, setRate] = useState(me?.rate ? String(me.rate) : "");
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const effectiveRole = me?.role || role;
  // Only ask "how will you use Saarthi?" when nobody has told us yet (e.g. a new Google sign-in).
  const steps = [...(!me?.role && !picked ? ["role"] : []), "city", ...(effectiveRole === "worker" ? ["skills"] : [])];
  const current = steps[Math.min(step, steps.length - 1)];
  const isLast = step >= steps.length - 1;

  const validate = () => {
    if (current === "city" && city.trim().length < 2) return t("Enter the city you live or work in.");
    if (current === "skills" && skills.length === 0) return t("Choose at least one kind of work.");
    return "";
  };

  const finish = async () => {
    setSaving(true);
    try {
      const patch = {
        username: me?.name || authUser.displayName || authUser.email?.split("@")[0] || "Saarthi user",
        email: authUser.email || null,
        role: effectiveRole,
        city: city.trim(),
        phone: phone.trim(),
      };
      if (!me?.photo && authUser.photoURL) patch.profilePicture = authUser.photoURL;
      if (effectiveRole === "worker") Object.assign(patch, { skills, rate: Number(rate) || 0, available: true });
      await saveProfile(authUser.uid, patch, { create: !me?.role });
      clearSignupRole();
      toast(t("You're all set."));
    } catch (e) {
      console.error(e);
      setError(t("We couldn't save that. Check your connection and try again."));
      setSaving(false);
    }
  };

  const next = (e) => {
    e.preventDefault();
    const msg = validate();
    setError(msg);
    if (msg) return;
    if (isLast) finish();
    else setStep((s) => s + 1);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-8">
        <Wordmark />
        <LanguageRow className="order-3 w-full sm:order-none sm:w-auto" />
        <button onClick={signOut} className="text-sm text-muted hover:text-ink">{t("Sign out")}</button>
      </header>

      <form onSubmit={next} className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-5 py-10" noValidate>
        <div className="flex items-center gap-3">
          <p className="docket-label">{t("Step {n} of {total}", { n: step + 1, total: steps.length })}</p>
          <div className="flex flex-1 gap-1">{steps.map((s, i) => <span key={s} className={i <= step ? "h-1 flex-1 rounded-full bg-accent-fill" : "h-1 flex-1 rounded-full bg-line"} />)}</div>
        </div>

        {current === "role" && (
          <>
            <h1 className="mb-6 mt-2 font-display text-[44px]">{t("How will you use Saarthi?")}</h1>
            <RolePicker value={role} onChange={setRole} />
            <p className="mt-3 text-[13px] text-muted">{t("You can switch between hiring and working later in your profile.")}</p>
          </>
        )}

        {current === "city" && (
          <>
            <h1 className="mt-2 font-display text-[44px]">{t("Where are you?")}</h1>
            <p className="mb-6 mt-1 text-muted">
              {effectiveRole === "worker" ? t("You'll see jobs in this city first.") : t("We'll show you workers in this city first.")}
            </p>
            <Field label={t("City")} error={error}>
              {(id, bad) => <Input id={id} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" invalid={bad} />}
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              {CITIES.map((c) => (
                <Chip key={c} on={city.trim().toLowerCase() === c.toLowerCase()} onClick={() => { setCity(c); setError(""); }}>
                  {c}
                </Chip>
              ))}
            </div>
            <Field label={t("Phone number")} optional hint={t("Only shown to the people you're doing a job with.")} className="mt-8">
              {(id) => <Input id={id} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91" />}
            </Field>
          </>
        )}

        {current === "skills" && (
          <>
            <h1 className="mt-2 font-display text-[44px]">{t("What work do you do?")}</h1>
            <p className="mb-6 mt-1 text-muted">{t("Choose everything you're good at. Jobs for these come first.")}</p>
            <div className="flex flex-wrap gap-2">
              {SERVICES.filter((s) => s.id !== "Other").map((s) => {
                const on = skills.includes(s.id);
                return (
                  <Chip key={s.id} on={on} onClick={() => { setSkills((p) => (on ? p.filter((x) => x !== s.id) : [...p, s.id])); setError(""); }}>
                    {t(s.label)}
                  </Chip>
                );
              })}
            </div>
            {error && <p className="mt-3 text-[13px] text-bad">{error}</p>}
            <Field label={t("Your usual rate per hour")} optional hint={t("Customers see this on your profile. You can change it any time.")} className="mt-8 max-w-[220px]">
              {(id) => <Input id={id} type="number" inputMode="numeric" min="0" prefix="₹" value={rate} onChange={(e) => setRate(e.target.value)} />}
            </Field>
          </>
        )}

        {error && current === "role" && <p className="mt-3 text-[13px] text-bad">{error}</p>}

        <div className="mt-auto flex gap-3 pt-10">
          {step > 0 && (
            <Button type="button" variant="secondary" size="lg" onClick={() => { setError(""); setStep((s) => s - 1); }}>
              {t("Back")}
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" loading={saving}>
            {isLast ? t("Finish") : t("Continue")}
          </Button>
        </div>
      </form>
    </div>
  );
}
