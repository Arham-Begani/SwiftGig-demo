import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { t } from "../../i18n";
import { cx } from "../../components/ui";
import { OtpError, otpMessage, startCode, verifyCode } from "../../lib/otp";

/**
 * Step two of sign-up and sign-in: type the 6-digit code we emailed.
 * One real input (so paste and the phone's "code from email" autofill work)
 * drawn as six boxes. Submits by itself on the sixth digit.
 */
export default function EmailCode({ email, purpose, name, resendIn: firstWait = 45, onBack, onSignedIn }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(firstWait);
  const [focused, setFocused] = useState(true);
  const [sent, setSent] = useState(0);
  const input = useRef(null);
  const lastTried = useRef("");

  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const submit = async (value = code) => {
    if (busy) return;
    if (!/^\d{6}$/.test(value)) {
      setError(otpMessage(new OtpError("code-invalid")));
      return;
    }
    lastTried.current = value;
    setBusy(true);
    setError("");
    try {
      const result = await verifyCode({ email, purpose, code: value });
      await onSignedIn?.(result);
    } catch (e) {
      setError(otpMessage(e));
      setCode("");
      setBusy(false);
      input.current?.focus();
    }
  };

  const change = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (error) setError("");
    if (digits.length === 6 && digits !== lastTried.current) submit(digits);
  };

  const resend = async () => {
    setError("");
    setCode("");
    lastTried.current = "";
    try {
      const r = await startCode({ email, purpose, name });
      setWait(r.resendIn || 45);
      setSent((n) => n + 1);
      input.current?.focus();
    } catch (e) {
      if (e?.data?.retryIn) setWait(Math.min(e.data.retryIn, 3600));
      setError(otpMessage(e));
    }
  };

  return (
    <div className="animate-sheet">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-good-wash text-good">
        <MailCheck className="size-6" strokeWidth={1.9} />
      </span>
      <h2 className="mt-5 font-display text-[40px] leading-tight">{t("Check your email")}</h2>
      <p className="mt-2 text-ink-2">
        {t("We sent a 6-digit code to")} <span className="font-semibold text-ink [overflow-wrap:anywhere]">{email}</span>
      </p>
      {sent > 0 && <p className="mt-1 text-[13px] text-good">{t("New code sent.")}</p>}

      <form
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <label htmlFor="otp" className="mb-2 block text-sm font-medium">{t("Code")}</label>
        <div className="relative" onClick={() => input.current?.focus()}>
          <input
            ref={input}
            id="otp"
            name="otp"
            value={code}
            onChange={change}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            autoFocus
            disabled={busy}
            aria-invalid={!!error}
            aria-describedby={error ? "otp-error" : undefined}
            className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none"
            style={{ fontSize: 16 }}
          />
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => {
              const active = focused && !busy && i === Math.min(code.length, 5);
              return (
                <span
                  key={i}
                  className={cx(
                    "flex h-14 items-center justify-center rounded-xl border bg-surface font-mono text-[26px] font-semibold transition-[border-color,box-shadow] sm:h-16",
                    error ? "border-bad" : active ? "border-ink shadow-[0_0_0_3px_var(--hover)]" : code[i] ? "border-line-strong" : "border-line",
                    i === 2 && "mr-1.5 sm:mr-2"
                  )}
                >
                  {code[i] || (active ? <span className="caret h-7 w-[2px] bg-ink" /> : "")}
                </span>
              );
            })}
          </div>
        </div>
        {error && (
          <p id="otp-error" role="alert" className="mt-3 rounded-xl bg-bad-wash px-4 py-3 text-sm text-bad">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || code.length < 6}
          className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-xl bg-ink text-[16px] font-medium text-on-ink transition-opacity disabled:opacity-40"
        >
          {busy ? t("Checking…") : t("Continue")}
        </button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> {t("Change email")}
        </button>
        {wait > 0 ? (
          <span className="text-muted">{t("Send a new code in {s}s", { s: wait })}</span>
        ) : (
          <button type="button" onClick={resend} className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            {t("Send a new code")}
          </button>
        )}
      </div>
      <p className="mt-6 text-[13px] text-muted">{t("Can't find it? Check your spam or promotions folder. The code works for 10 minutes.")}</p>
    </div>
  );
}
