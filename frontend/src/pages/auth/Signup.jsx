import { t } from "../../i18n";
import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { saveProfile } from "../../lib/api";
import { otpMessage, startCode } from "../../lib/otp";
import { Button, Field, Input } from "../../components/ui";
import AuthLayout from "./AuthLayout";
import { isNativeApp } from "../../lib/native";
import EmailCode from "./EmailCode";
import GoogleButton from "./GoogleButton";
import RolePicker from "./RolePicker";
import { authMessage } from "./authErrors";
import { rememberSignupRole } from "./signupRole";

const looksLikeEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/**
 * Sign-up: role, name, email → we email a 6-digit code → account created.
 * The code proves the address is real and theirs. If codes can't be sent at
 * all (service down), a password field appears so nobody is stuck.
 */
export default function Signup() {
  const [params] = useSearchParams();
  const location = useLocation();
  // "I want work" / "I want to hire" on the landing page preselect the role.
  const [role, setRole] = useState(params.get("role") === "worker" ? "worker" : "customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [suggestion, setSuggestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [codeStep, setCodeStep] = useState(null);

  const createProfile = async (user) => {
    await saveProfile(user.uid, { username: name.trim(), email: email.trim().toLowerCase(), role, available: true }, { create: true });
    // City (and skills, for workers) are asked next, on the onboarding screen.
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (name.trim().length < 2) next.name = t("Enter your name as you'd like others to see it.");
    if (!looksLikeEmail(email)) next.email = t("Enter a valid email address.");
    if (usePassword && password.length < 6) next.password = t("Use at least 6 characters.");
    setErrors(next);
    setSuggestion("");
    if (Object.keys(next).length) return;
    setLoading(true);
    rememberSignupRole(role);

    if (usePassword) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
        await createProfile(cred.user);
      } catch (err) {
        setErrors({ form: authMessage(err) });
        setLoading(false);
      }
      return;
    }

    try {
      const r = await startCode({ email, purpose: "signup", name: name.trim() });
      setCodeStep({ email: r.email || email.trim().toLowerCase(), resendIn: r.resendIn });
    } catch (err) {
      if (err.code === "email-typo") setSuggestion(err.data.suggestion);
      if (err.code === "not-configured") setUsePassword(true);
      const field = ["email-invalid", "email-typo", "email-disposable", "email-domain"].includes(err.code) ? "email" : err.code === "name-invalid" ? "name" : "form";
      setErrors({ [field]: otpMessage(err), accountExists: err.code === "account-exists" });
    }
    setLoading(false);
  };

  if (codeStep) {
    return (
      <AuthLayout>
        <EmailCode
          email={codeStep.email}
          purpose="signup"
          name={name.trim()}
          resendIn={codeStep.resendIn}
          onBack={() => setCodeStep(null)}
          // If this email already had an account, the code signed them in to it: leave that profile alone.
          onSignedIn={({ user, isNew }) => (isNew ? createProfile(user) : undefined)}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h2 className="font-display text-[44px]">{t("Create an account")}</h2>
      <p className="mt-1 text-muted">
        {t("Already have one?")}{" "}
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
          {(id, bad) => <Input id={id} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} invalid={bad} />}
        </Field>
        <Field label={t("Email")} error={errors.email} hint={!errors.email && !usePassword && t("We'll email you a code to confirm it's yours. No password needed.")}>
          {(id, bad) => (
            <Input
              id={id}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSuggestion("");
                if (errors.email) setErrors((x) => ({ ...x, email: undefined }));
              }}
              invalid={bad}
            />
          )}
        </Field>
        {suggestion && (
          <button
            type="button"
            onClick={() => {
              setEmail(suggestion);
              setSuggestion("");
              setErrors({});
            }}
            className="-mt-2 rounded-full bg-accent-wash px-3.5 py-1.5 text-sm font-medium text-accent"
          >
            {t("Use {email}", { email: suggestion })}
          </button>
        )}
        {usePassword && (
          <Field label={t("Password")} hint={t("At least 6 characters.")} error={errors.password}>
            {(id, bad) => <Input id={id} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={bad} />}
          </Field>
        )}
        {errors.form && (
          <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm text-bad">
            {errors.form}{" "}
            {errors.accountExists && (
              <Link to="/login" state={{ email: email.trim() }} className="font-medium underline underline-offset-4">
                {t("Sign in")}
              </Link>
            )}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {usePassword ? t("Create account") : t("Email me a code")}
        </Button>
        {!usePassword && (
          <button type="button" onClick={() => setUsePassword(true)} className="text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">
            {t("Use a password instead")}
          </button>
        )}
      </form>

      {!isNativeApp && (
        <div className="my-8 flex items-center gap-3 text-[13px] text-muted">
          <span className="h-px flex-1 bg-line" /> {t("or")} <span className="h-px flex-1 bg-line" />
        </div>
      )}
      <GoogleButton onStart={() => rememberSignupRole(role)} onError={(m) => setErrors(m ? { form: m } : {})} label={t("Sign up with Google")} />
    </AuthLayout>
  );
}
