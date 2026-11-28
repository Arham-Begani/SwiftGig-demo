import { t } from "../../i18n";
import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../lib/queries";
import { NOTIFICATION_TEXT, markNotificationsRead } from "../../lib/api";
import { dayLabel, clockTime } from "../../lib/format";
import { Avatar, Empty, Page, PageTitle, PlaceholderRows, cx } from "../../components/ui";

export default function Notifications() {
  const { me } = useAuth();
  const { data, loading } = useNotifications(me.uid);

  // Mark everything read once the page has been seen for a moment.
  const unreadIds = useMemo(() => data.filter((n) => !n.read).map((n) => n.id), [data]);
  useEffect(() => {
    if (!unreadIds.length) return undefined;
    const t = setTimeout(() => markNotificationsRead(unreadIds).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [unreadIds]);

  const groups = useMemo(() => {
    const out = [];
    for (const n of data) {
      const day = dayLabel(n.createdAt) || t("Just now");
      if (!out.length || out.at(-1).day !== day) out.push({ day, items: [] });
      out.at(-1).items.push(n);
    }
    return out;
  }, [data]);

  return (
    <Page size="narrow">
      <PageTitle title={t("Notifications")} />
      {loading ? (
        <PlaceholderRows />
      ) : !data.length ? (
        <Empty title={t("Nothing yet")} body={t("Updates about your jobs — when someone accepts, finishes or rates one — show up here.")} />
      ) : (
        groups.map((g) => (
          <section key={g.day} className="mb-8">
            <h2 className="mb-1 text-sm font-medium text-muted">{g.day}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
              {g.items.map((n) => (
                <li key={n.id}>
                  <Link to={n.link || "/"} className="flex gap-3 px-4 py-4 transition-colors hover:bg-hover">
                    <Avatar src={n.fromPhoto} name={n.fromName || "SwiftGig"} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className={cx("leading-snug", !n.read && "font-medium")}>{notifTitle(n)}</p>
                      {notifBody(n) && <p className="mt-0.5 text-sm text-muted">{notifBody(n)}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="num text-[13px] text-muted">{clockTime(n.createdAt)}</span>
                      {!n.read && <span className="size-2 rounded-full bg-accent-fill" aria-label={t("Unread")} />}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </Page>
  );
}

function notifTitle(n) {
  const tpl = NOTIFICATION_TEXT[n.type];
  if (!tpl || !n.fromName) return n.title;
  return t(tpl[0], { name: n.fromName, stars: n.stars ?? "" });
}

function notifBody(n) {
  const tpl = NOTIFICATION_TEXT[n.type];
  if (!tpl || !n.jobTitle) return n.body;
  return t(tpl[1], { job: n.jobTitle });
}
