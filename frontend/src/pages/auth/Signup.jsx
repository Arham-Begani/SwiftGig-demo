import { t } from "../../i18n";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { saveProfile } from "../../lib/api";
import { Button, Field, Input } from "../../components/ui";
import AuthLayout from "./AuthLayout";
import GoogleButton from "./GoogleButton";
import RolePicker from "./RolePicker";
import { authMessage } from "./authErrors";

export default function Signup() {
  const [params] = useSearchParams();
  // "Find work" / "Hire someone" on the landing page preselect the role.
  const [role, setRole] = useState(params.get("role") === "worker" ? "worker" : "customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (name.trim().length < 2) next.name = t("Enter your name as you'd like others to see it.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = t("Enter a valid email address.");
    if (password.length < 6) next.password = t("Use at least 6 characters.");
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
      await saveProfile(cred.user.uid, { username: name.trim(), email: email.trim(), role, available: true }, { create: true });
      // City (and skills, for workers) are asked next, on the onboarding screen.
    } catch (err) {
      setErrors({ form: authMessage(err) });
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="font-display text-[44px]">{t("Create an account")}</h2>
      <p className="mt-1 text-muted">
        Already have one?{" "}
        <Link to="/login" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          {t("Sign in")}
        </Link>
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">{t("What brings you here?")}</legend>
          <RolePicker value={role} onChange={setRole} />
        </fieldset>
        <Field label={t("Your name")} error={errors.name}>
          {(id, bad) => <Input id={id} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} invalid={bad} />}
        </Field>
        <Field label={t("Email")} error={errors.email}>
          {(id, bad) => <Input id={id} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={bad} />}
        </Field>
        <Field label={t("Password")} hint={t("At least 6 characters.")} error={errors.password}>
          {(id, bad) => <Input id={id} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={bad} />}
        </Field>
        {errors.form && <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm text-bad">{errors.form}</p>}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {t("Continue")}
        </Button>
      </form>

      <div className="my-8 flex items-center gap-3 text-[13px] text-muted">
        <span className="h-px flex-1 bg-line" /> {t("or")} <span className="h-px flex-1 bg-line" />
      </div>
      <GoogleButton onError={(m) => setErrors(m ? { form: m } : {})} label={t("Sign up with Google")} />
    </AuthLayout>
  );
}
