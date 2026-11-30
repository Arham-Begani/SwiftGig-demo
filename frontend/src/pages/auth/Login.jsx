import { t } from "../../i18n";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { otpMessage, startCode } from "../../lib/otp";
import { Button, Field, Input } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import AuthLayout from "./AuthLayout";
import { isNativeApp } from "../../lib/native";
import EmailCode from "./EmailCode";
import GoogleButton from "./GoogleButton";
import { authMessage } from "./authErrors";

const looksLikeEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/**
 * Sign in with a code sent to your email (default), or with a password for
 * accounts that have one. Google works for both.
 */
export default function Login() {
  const toast = useToast();
  const location = useLocation();
  const [mode, setMode] = useState("code");
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [codeStep, setCodeStep] = useState(null);

  const fail = (message, code = "") => {
    setError(message);
    setErrorCode(code);
  };

  const sendCode = async () => {
    if (!looksLikeEmail(email)) return fail(t("Enter a valid email address."));
    setLoading(true);
    try {
      const r = await startCode({ email, purpose: "login" });
      setCodeStep({ email: r.email || email.trim().toLowerCase(), resendIn: r.resendIn });
    } catch (err) {
      if (err.code === "email-typo") setSuggestion(err.data.suggestion);
      if (err.code === "not-configured") setMode("password");
      fail(otpMessage(err), err.code);
    }
    setLoading(false);
  };

  const withPassword = async () => {
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      fail(authMessage(err));
      setLoading(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    fail("");
    setSuggestion("");
    if (mode === "code") sendCode();
    else withPassword();
  };

  const reset = async () => {
    fail("");
    if (!email.trim()) return fail(t("Type your email address first, then choose “Forgot password”."));
    try {
      await sendPasswordResetEmail(auth, email.trim());
      toast(t("We've sent a reset link to {email}.", { email: email.trim() }));
    } catch (err) {
      fail(authMessage(err));
    }
  };

  if (codeStep) {
    return (
      <AuthLayout>
        <EmailCode email={codeStep.email} purpose="login" resendIn={codeStep.resendIn} onBack={() => setCodeStep(null)} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h2 className="font-display text-[44px]">{t("Sign in")}</h2>
      <p className="mt-1 text-muted">
        {t("New here?")}{" "}
        <Link to="/signup" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          {t("Create an account")}
        </Link>
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Field label={t("Email")} hint={mode === "code" && !error ? t("We'll email you a 6-digit code. No password needed.") : undefined}>
          {(id) => (
            <Input
              id={id}
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSuggestion("");
              }}
              required
            />
          )}
        </Field>
        {suggestion && (
          <button
            type="button"
            onClick={() => {
              setEmail(suggestion);
              setSuggestion("");
              fail("");
            }}
            className="-mt-2 rounded-full bg-accent-wash px-3.5 py-1.5 text-sm font-medium text-accent"
          >
            {t("Use {email}", { email: suggestion })}
          </button>
        )}
        {mode === "password" && (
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
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm text-bad">
            {error}{" "}
            {errorCode === "no-account" && (
              <Link to="/signup" state={{ email: email.trim() }} className="font-medium underline underline-offset-4">
                {t("Create an account")}
              </Link>
            )}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {mode === "code" ? t("Email me a code") : t("Sign in")}
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "code" ? "password" : "code"));
              fail("");
            }}
            className="text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink"
          >
            {mode === "code" ? t("Use a password instead") : t("Email me a code instead")}
          </button>
          {mode === "password" && (
            <button type="button" onClick={reset} className="text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">
              {t("Forgot password?")}
            </button>
          )}
        </div>
      </form>

      {!isNativeApp && (
        <div className="my-8 flex items-center gap-3 text-[13px] text-muted">
          <span className="h-px flex-1 bg-line" /> {t("or")} <span className="h-px flex-1 bg-line" />
        </div>
      )}
      <GoogleButton onError={(m) => fail(m)} />
    </AuthLayout>
  );
}
