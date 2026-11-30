import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { t } from "../i18n";
import { auth } from "../lib/firebase";
import { API_BASE, API_FALLBACK } from "../lib/native";
import { SUPPORT_EMAIL } from "../lib/constants";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Button, Sheet } from "./ui";

async function callDelete(token) {
  let res;
  for (const base of [API_BASE, API_FALLBACK].filter((b) => b !== null)) {
    try {
      res = await fetch(`${base}/api/account/delete`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: "{}" });
      break;
    } catch {
      /* try the backup address */
    }
  }
  if (!res) return { error: "network" };
  try {
    return await res.json();
  } catch {
    return { error: res.status === 404 ? "not-configured" : "server" };
  }
}

/** "Delete account" with a clear confirmation. Used in Profile and on /delete-account. */
export default function DeleteAccount() {
  const { signOut, setLeaving } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    const user = auth.currentUser;
    if (!user) return navigate("/login");
    const token = await user.getIdToken(true).catch(() => null);
    if (!token) {
      setBusy(false);
      setError(t("Can't reach the server. Check your connection."));
      return;
    }
    setLeaving(true);
    const r = await callDelete(token);
    if (r.ok) {
      await signOut().catch(() => {});
      setLeaving(false);
      navigate("/", { replace: true });
      return;
    }
    setLeaving(false);
    setBusy(false);
    const message =
      r.error === "sign-in-again" || r.error === "signed-out"
        ? t("For your safety, sign out and sign in again, then delete your account.")
        : r.error === "network"
          ? t("Can't reach the server. Check your connection.")
          : t("We couldn't delete your account right now. Email {email} and we'll do it for you.", { email: SUPPORT_EMAIL });
    setError(message);
    toast(message, "error");
  };

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setSure(false); setError(""); }} className="inline-flex items-center gap-2 text-[15px] font-medium text-bad hover:underline">
        <Trash2 className="size-4" /> {t("Delete account")}
      </button>
      <Sheet
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={t("Delete your account?")}
        footer={
          <Button size="lg" className="w-full !bg-bad !text-white" disabled={!sure} loading={busy} onClick={run}>
            {t("Delete my account")}
          </Button>
        }
      >
        <div className="space-y-3 text-ink-2">
          <p>{t("This removes your profile, Gig ID, Gig World posts and photos, and your login. It can't be undone.")}</p>
          <p>{t("Jobs and chats the other person still needs are kept, with your name replaced by “Deleted user”.")}</p>
          <label className="mt-2 flex items-start gap-3 rounded-xl border border-line p-3">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--bad)]" checked={sure} onChange={(e) => setSure(e.target.checked)} />
            <span className="text-ink">{t("I understand my work record will be gone for good.")}</span>
          </label>
          {error && <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm text-bad">{error}</p>}
        </div>
      </Sheet>
    </>
  );
}
