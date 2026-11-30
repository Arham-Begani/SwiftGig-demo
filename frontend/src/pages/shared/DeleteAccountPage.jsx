import { Link } from "react-router-dom";
import { t } from "../../i18n";
import { Wordmark } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { SUPPORT_EMAIL } from "../../lib/constants";
import DeleteAccount from "../../components/DeleteAccount";

/** Public page explaining how to delete a Saarthi account (required by app stores). */
export default function DeleteAccountPage() {
  const { authUser } = useAuth();
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-2xl items-center px-5">
          <Link to="/" aria-label="Saarthi"><Wordmark /></Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-10">
        <h1 className="font-display text-[44px] leading-tight">{t("Delete your Saarthi account")}</h1>
        <ol className="mt-6 list-decimal space-y-2 pl-5 text-[17px] leading-relaxed text-ink-2">
          <li>{t("Open the Saarthi app or saarthi.works and sign in.")}</li>
          <li>{t("Go to Profile, scroll to the bottom and tap Delete account.")}</li>
          <li>{t("Tick the box to confirm, then tap Delete my account.")}</li>
        </ol>
        <p className="mt-6 text-[16px] leading-relaxed text-ink-2">
          {t("This removes your profile, Gig ID, Gig World posts and photos, and your login. It can't be undone.")}{" "}
          {t("Jobs and chats the other person still needs are kept, with your name replaced by “Deleted user”.")}
        </p>
        <div className="mt-8 rounded-2xl border border-line bg-surface p-5">
          {authUser ? (
            <DeleteAccount />
          ) : (
            <p className="text-[16px]">
              <Link to="/login" className="font-medium underline underline-offset-4">{t("Sign in")}</Link>{" "}
              {t("to delete your account here.")}
            </p>
          )}
        </div>
        <p className="mt-6 text-[15px] text-muted">
          {t("Can't sign in? Email {email} from the address on your account and we'll delete it within 30 days.", { email: SUPPORT_EMAIL })}
        </p>
        <p className="mt-2 text-[15px]"><Link to="/privacy" className="underline underline-offset-4">{t("Privacy policy")}</Link></p>
      </main>
    </div>
  );
}
