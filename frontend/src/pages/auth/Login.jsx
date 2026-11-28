import { t } from "../../i18n";
import { useState } from "react";
import { Link } from "react-router-dom";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { Button, Field, Input } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import AuthLayout from "./AuthLayout";
import GoogleButton from "./GoogleButton";
import { authMessage } from "./authErrors";

export default function Login() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(authMessage(err));
      setLoading(false);
    }
  };

  const reset = async () => {
    setError("");
    if (!email.trim()) return setError(t("Type your email address first, then choose “Forgot password”."));
    try {
      await sendPasswordResetEmail(auth, email.trim());
      toast(t("We've sent a reset link to {email}.", { email: email.trim() }));
    } catch (err) {
      setError(authMessage(err));
    }
  };

  return (
    <AuthLayout>
      <h2 className="font-display text-[44px]">{t("Sign in")}</h2>
      <p className="mt-1 text-muted">
        New here?{" "}
        <Link to="/signup" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          {t("Create an account")}
        </Link>
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Field label={t("Email")}>
          {(id) => <Input id={id} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}
        </Field>
        <Field label={t("Password")}>
          {(id) => (
            <div className="relative">
              <Input id={id} type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required className="pr-16" />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[13px] text-muted hover:text-ink">
                {show ? t("Hide") : t("Show")}
              </button>
            </div>
          )}
        </Field>
        {error && <p role="alert" className="rounded-lg bg-bad-wash px-3 py-2.5 text-sm text-bad">{error}</p>}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {t("Sign in")}
        </Button>
        <button type="button" onClick={reset} className="text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">
          {t("Forgot password?")}
        </button>
      </form>

      <div className="my-8 flex items-center gap-3 text-[13px] text-muted">
        <span className="h-px flex-1 bg-line" /> {t("or")} <span className="h-px flex-1 bg-line" />
      </div>
      <GoogleButton onError={setError} />
    </AuthLayout>
  );
}
