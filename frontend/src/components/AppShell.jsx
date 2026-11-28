import { t } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, Briefcase, ClipboardList, Globe, Home, IdCard, MessageSquare, UserRound, Wallet, Plus, ChevronDown } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useConversations, useNotifications } from "../lib/queries";
import { isUnread, saveProfile } from "../lib/api";
import { Avatar, Switch, Wordmark, cx } from "./ui";
import { LanguageSelect, LanguageSync } from "./LanguagePicker";

const NAV = {
  worker: [
    { to: "/", label: "Jobs", icon: Briefcase, end: true },
    { to: "/world", label: "Gig World", icon: Globe },
    { to: "/my-work", label: "My work", icon: Wallet },
    { to: "/messages", label: "Messages", icon: MessageSquare, badge: "messages" },
    { to: "/profile", label: "My ID", icon: IdCard, mobileOnly: true },
  ],
  customer: [
    { to: "/", label: "Home", icon: Home, end: true },
    { to: "/jobs", label: "My jobs", icon: ClipboardList },
    { to: "/world", label: "Gig World", icon: Globe },
    { to: "/messages", label: "Messages", icon: MessageSquare, badge: "messages" },
    { to: "/profile", label: "Profile", icon: UserRound, mobileOnly: true },
  ],
};

export default function AppShell() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isWorker = me.role === "worker";
  const nav = NAV[isWorker ? "worker" : "customer"];

  const conversations = useConversations(me.uid);
  const notifications = useNotifications(me.uid);
  const unreadMessages = useMemo(() => conversations.data.filter((c) => isUnread(c, me.uid)).length, [conversations.data, me.uid]);
  const unreadNotifs = useMemo(() => notifications.data.filter((n) => !n.read).length, [notifications.data]);
  const badges = { messages: unreadMessages };

  // A chat thread on a phone gets the whole screen.
  const immersive = /^\/messages\/.+/.test(location.pathname);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh">
      {/* ------------------------------ Top bar ------------------------------ */}
      <header className={cx("sticky top-0 z-30 border-b border-line bg-paper", immersive && "hidden lg:block")}>
        {isWorker && me.available && <div className="hazard h-[3px]" title={t("You're on duty")} aria-hidden="true" />}
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-8 px-4 sm:px-6 lg:h-16 lg:px-8">
          <Link to="/" aria-label={t("SwiftGig home")}>
            <Wordmark />
          </Link>

          <nav className="hidden h-full items-stretch gap-6 lg:flex" aria-label={t("Main")}>
            {nav.filter((n) => !n.mobileOnly).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cx("relative flex items-center gap-1.5 text-[15px] transition-colors", isActive ? "font-medium text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-ink" : "text-muted hover:text-ink")
                }
              >
                {t(item.label)}
                {item.badge && badges[item.badge] ? <span className="num rounded bg-accent-fill px-1.5 text-[11px] font-semibold leading-[18px] text-white">{badges[item.badge]}</span> : null}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {isWorker ? (
              <AvailabilityToggle me={me} />
            ) : (
              <button
                onClick={() => navigate("/post")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3 text-sm font-medium text-on-ink transition-colors hover:bg-ink/88 sm:px-3.5"
              >
                <Plus className="size-4" /> {t("Post a job")}
              </button>
            )}
            <Link
              to="/notifications"
              aria-label={unreadNotifs ? t("Notifications, {n} unread", { n: unreadNotifs }) : t("Notifications")}
              className="relative inline-flex size-10 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-hover hover:text-ink"
            >
              <Bell className="size-5" strokeWidth={1.75} />
              {unreadNotifs ? <span className="absolute right-2 top-2 size-2 rounded-full bg-accent-fill ring-2 ring-paper" /> : null}
            </Link>
            <AccountMenu me={me} />
          </div>
        </div>
      </header>

      <LanguageSync />
      {/* ------------------------------ Content ------------------------------ */}
      <main className={cx(immersive ? "" : "pb-20 lg:pb-0")}>
        <Outlet />
      </main>

      {/* ---------------------------- Bottom tabs ---------------------------- */}
      {!immersive && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-safe lg:hidden" aria-label={t("Main")}>
          <div className="mx-auto flex h-16 max-w-lg">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cx("relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] transition-colors", isActive ? "font-medium text-ink" : "text-muted")}
              >
                {({ isActive }) => (
                  <>
                    <item.icon className="size-[22px]" strokeWidth={isActive ? 2.1 : 1.6} />
                    {t(item.label)}
                    {item.badge && badges[item.badge] ? (
                      <span className="num absolute left-1/2 top-2 ml-2 rounded bg-accent-fill px-1 text-[10px] font-semibold leading-4 text-white">{badges[item.badge]}</span>
                    ) : null}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

function AvailabilityToggle({ me }) {
  const [saving, setSaving] = useState(false);
  const set = async (v) => {
    setSaving(true);
    try {
      await saveProfile(me.uid, { available: v });
    } finally {
      setSaving(false);
    }
  };
  return (
    <label className="mr-1 inline-flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-hover">
      <span className={cx("font-mono text-[12px] font-medium uppercase tracking-wide", me.available ? "text-ink" : "text-muted")}>{me.available ? t("On duty") : t("Off duty")}</span>
      <Switch checked={me.available} onChange={set} disabled={saving} label={t("On duty — customers can find you and ask you for jobs")} />
    </label>
  );
}

function AccountMenu({ me }) {
  const [open, setOpen] = useState(false);
  const { signOut } = useAuth();
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = "block w-full rounded-md px-3 py-2 text-left text-[15px] hover:bg-hover";
  return (
    <div ref={ref} className="relative hidden lg:block">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex items-center gap-1.5 rounded-lg p-1 pr-1.5 hover:bg-hover">
        <Avatar src={me.photo} name={me.name} size={30} />
        <ChevronDown className="size-4 text-muted" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-2 w-60 animate-sheet rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          <div className="border-b border-line px-3 pb-2.5 pt-1.5">
            <p className="truncate font-medium">{me.name}</p>
            <p className="truncate text-[13px] text-muted">{me.email}</p>
          </div>
          <div className="pt-1.5">
            <Link to="/profile" className={item} role="menuitem">{t("Profile & settings")}</Link>
            {me.role === "worker" && <Link to={`/workers/${me.uid}`} className={item} role="menuitem">{t("Public profile")}</Link>}
            <Link to="/help" className={item} role="menuitem">{t("Help")}</Link>
            <button onClick={signOut} className={cx(item, "text-bad")} role="menuitem">{t("Sign out")}</button>
          </div>
          <div className="mt-1.5 border-t border-line px-1.5 pb-1 pt-2.5">
            <LanguageSelect className="!h-9 text-sm" />
          </div>
        </div>
      )}
    </div>
  );
}
