import { t, tn } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { WifiOff, Bell, Briefcase, Camera, ChevronsUpDown, ClipboardList, Globe, Home, IdCard, MessageSquare, UserRound, Wallet, Plus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useConversations, useNotifications } from "../lib/queries";
import { isUnread, saveProfile } from "../lib/api";
import { Avatar, Switch, Wordmark, cx } from "./ui";
import { docketNo } from "./brand";
import { LanguageSelect } from "./LanguagePicker";
import LanguageSync from "./LanguageSync";
import { whenIdle } from "../lib/loadApp";
import { useOnline } from "../lib/network";
import { preloadPages } from "../lib/pages";
import { usePageTitle } from "../lib/title";

const NAV = {
  worker: [
    { to: "/", label: "Jobs", icon: Briefcase, end: true },
    { to: "/world", label: "Work photos", icon: Globe },
    { to: "/my-work", label: "My work", icon: Wallet },
    { to: "/messages", label: "Messages", icon: MessageSquare, badge: "messages" },
    { to: "/profile", label: "Profile", icon: IdCard, mobileOnly: true },
  ],
  customer: [
    { to: "/", label: "Home", icon: Home, end: true },
    { to: "/jobs", label: "My jobs", icon: ClipboardList },
    { to: "/world", label: "Work photos", icon: Globe },
    { to: "/messages", label: "Messages", icon: MessageSquare, badge: "messages" },
    { to: "/profile", label: "Profile", icon: UserRound, mobileOnly: true },
  ],
};

/** The browser tab's name. Pages about one job or person set their own. */
function pageName(path, isWorker) {
  const names = {
    "/": isWorker ? t("Jobs") : t("Home"),
    "/my-work": t("My work"),
    "/jobs": t("My jobs"),
    "/post": t("Post a job"),
    "/world": t("Work photos"),
    "/world/new": t("Post work"),
    "/notifications": t("Notifications"),
    "/profile": t("Profile"),
    "/help": t("Help"),
  };
  return names[path] || (path.startsWith("/messages") ? t("Messages") : "");
}

function OfflineBar() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-warn-wash px-4 py-2 text-center text-sm text-ink">
      <WifiOff className="size-4 shrink-0 text-warn" />
      {t("You're offline. Showing what was saved on this phone.")}
    </div>
  );
}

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

  // On a phone, a chat gets the whole screen, and a form gives its own button the tab bar's place.
  const immersive = /^\/messages\/.+/.test(location.pathname);
  const composing = location.pathname === "/post" || location.pathname === "/world/new";

  usePageTitle(pageName(location.pathname, isWorker));

  // Get the other tabs' code ready while the phone has nothing else to do.
  useEffect(() => whenIdle(() => preloadPages(me.role), 1200), [me.role]);

  const primary = isWorker
    ? { to: "/world/new", label: t("Post work"), icon: Camera }
    : { to: "/post", label: t("Post a job"), icon: Plus };

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only z-[70] rounded-xl bg-ink px-4 py-3 text-on-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        {t("Skip to content")}
      </a>
      {/* --------------------- Desktop: sidebar, like a workbench --------------------- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line bg-rail lg:flex" aria-label={t("Main")}>
        <div className="flex h-16 shrink-0 items-center px-5">
          <Link to="/" aria-label={t("Saarthi home")} className="rounded-lg">
            <Wordmark />
          </Link>
        </div>
        <div className="px-3">
          <button
            onClick={() => navigate(primary.to)}
            className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-ink px-3.5 text-[15px] font-medium text-on-ink shadow-card transition-[background-color,transform] hover:bg-ink/88 active:scale-[0.985]"
          >
            <primary.icon className="size-[18px]" /> {primary.label}
          </button>
        </div>
        <nav className="mt-4 flex flex-col gap-0.5 px-3">
          {nav.filter((n) => !n.mobileOnly).map((item) => (
            <SideLink key={item.to} item={item} badge={item.badge && badges[item.badge]} />
          ))}
          <SideLink item={{ to: "/notifications", label: "Notifications", icon: Bell }} badge={unreadNotifs} />
        </nav>

        <div className="mt-auto space-y-3 p-3">
          {isWorker && <SideIdCard me={me} />}
          {isWorker && <AvailabilityCard me={me} />}
          <AccountMenu me={me} />
        </div>
      </aside>

      {/* ---------------------------- Phone & tablet: top bar ---------------------------- */}
      <header className={cx("sticky top-0 z-30 border-b border-line bg-paper lg:hidden", immersive && "hidden")}>
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" aria-label={t("Saarthi home")}>
            <Wordmark />
          </Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {isWorker ? (
              <AvailabilityToggle me={me} />
            ) : composing ? null : (
              <button
                onClick={() => navigate("/post")}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-on-ink shadow-card transition-colors hover:bg-ink/88"
              >
                <Plus className="size-4" /> {t("Post a job")}
              </button>
            )}
            <Link
              to="/notifications"
              aria-label={unreadNotifs ? t("Notifications, {n} unread", { n: unreadNotifs }) : t("Notifications")}
              className="relative inline-flex size-11 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-hover hover:text-ink"
            >
              <Bell className="size-5" strokeWidth={1.75} />
              {unreadNotifs ? <span className="absolute right-2 top-2 size-2 rounded-full bg-accent-fill ring-2 ring-paper" /> : null}
            </Link>
          </div>
        </div>
      </header>

      <LanguageSync />
      {/* ------------------------------ Content ------------------------------ */}
      <main id="main" tabIndex={-1} className={cx("outline-none lg:pl-[264px]", !immersive && !composing && "pb-24 lg:pb-0")}>
        <OfflineBar />
        <Outlet />
      </main>

      {/* ---------------------------- Bottom tabs ---------------------------- */}
      {!immersive && !composing && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-safe lg:hidden" aria-label={t("Main")}>
          <div className="mx-auto flex h-[68px] max-w-lg px-0.5">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cx("relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-tight transition-colors", isActive ? "font-semibold text-ink" : "text-muted")}
              >
                {({ isActive }) => (
                  <>
                    <span className={cx("flex h-8 w-14 items-center justify-center rounded-full transition-colors", isActive && "bg-sunken")}>
                      <item.icon className="size-[21px]" strokeWidth={isActive ? 2.1 : 1.6} />
                    </span>
                    <span className="max-w-full truncate tracking-[-0.01em]">{t(item.label)}</span>
                    {item.badge && badges[item.badge] ? (
                      <span className="num absolute left-1/2 top-1.5 ml-2.5 min-w-[18px] rounded-full bg-accent-fill px-1 text-center text-[10px] font-semibold leading-[18px] text-white ring-2 ring-surface">{badges[item.badge]}</span>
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

function SideLink({ item, badge }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cx(
          "group flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors",
          isActive ? "bg-surface font-medium text-ink shadow-card ring-1 ring-line" : "text-ink-2 hover:bg-hover hover:text-ink"
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className={cx("size-[18px] shrink-0", isActive ? "text-ink" : "text-muted group-hover:text-ink")} strokeWidth={isActive ? 2 : 1.75} />
          <span className="truncate">{t(item.label)}</span>
          {badge ? <span className="num ml-auto min-w-5 rounded-full bg-accent-fill px-1.5 text-center text-[11px] font-semibold leading-5 text-white">{badge}</span> : null}
        </>
      )}
    </NavLink>
  );
}

/** The worker's badge, small, always in reach — their identity is the point. */
function SideIdCard({ me }) {
  return (
    <Link to={`/workers/${me.uid}`} className="block overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-shadow hover:shadow-lift">
      <div className="flex items-center justify-between bg-ink px-3 py-1.5 text-on-ink">
        <span className="font-display text-[13px] tracking-wide">{t("saarthi worker")}</span>
        <span className="font-mono text-[10px] opacity-80">SA-{docketNo(me.uid)}</span>
      </div>
      <div className="flex items-center gap-3 p-3">
        <Avatar src={me.photo} name={me.name} size={40} className="!rounded-xl" />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold">{me.name}</p>
          <p className="truncate text-[12px] text-muted">
            {tn(me.completedGigs, "{n} job done", "{n} jobs done")}
            {me.totalRatings ? ` · ${me.rating.toFixed(1)}★` : ""}
          </p>
        </div>
      </div>
    </Link>
  );
}

function AvailabilityCard({ me }) {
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
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-card">
      <span className="min-w-0 flex-1">
        <span className={cx("block font-mono text-[12px] font-medium uppercase tracking-wide", me.available ? "text-good" : "text-muted")}>{me.available ? t("On duty") : t("Off duty")}</span>
        <span className="block text-[12px] leading-snug text-muted">{me.available ? t("Customers can find you") : t("Hidden from new requests")}</span>
      </span>
      <Switch checked={me.available} onChange={set} disabled={saving} label={t("On duty — customers can find you and ask you for jobs")} />
    </label>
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
    <label className="mr-1 inline-flex cursor-pointer items-center gap-2.5 rounded-full px-2.5 py-1.5 text-sm hover:bg-hover">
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

  const item = "block w-full rounded-lg px-3 py-2 text-left text-[15px] hover:bg-hover";
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={cx("flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-hover", open && "bg-hover")}
      >
        <Avatar src={me.photo} name={me.name} size={34} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium">{me.name}</span>
          <span className="block truncate text-[12px] text-muted">{me.role === "worker" ? t("Working") : t("Hiring")} · {me.city}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted" />
      </button>
      {open && (
        <div role="menu" className="absolute bottom-full left-0 right-0 mb-2 animate-sheet rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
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
