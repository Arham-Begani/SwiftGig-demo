import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCustomerJobs } from "../../lib/queries";
import { isExpired } from "../../lib/api";
import { ButtonLink, Empty, Page, PageTitle, PlaceholderRows, Tabs, cx } from "../../components/ui";
import { List, MyJobRow } from "../../components/rows";
import { JobBoard, PaymentsLedger, StatsStrip, employerStats } from "../../components/employer";
import { t } from "../../i18n";

export default function MyJobs() {
  const { me } = useAuth();
  const jobs = useCustomerJobs(me.uid);
  const [params, setParams] = useSearchParams();
  const tab = ["board", "payments", "closed"].includes(params.get("tab")) ? params.get("tab") : "board";

  const groups = useMemo(() => {
    const g = { board: [], payments: [], closed: [] };
    for (const j of jobs.data) {
      if (j.status === "completed") g.payments.push(j);
      else if (j.status === "cancelled" || isExpired(j)) g.closed.push(j);
      else g.board.push(j);
    }
    return g;
  }, [jobs.data]);
  const stats = useMemo(() => employerStats(jobs.data), [jobs.data]);

  return (
    <Page size="wide">
      <PageTitle title={t("My jobs")} subtitle={t("Everything you've posted, from first call to final payment.")} className="!mb-6 sm:!mb-8" />
      {jobs.data.length > 0 && <StatsStrip stats={stats} className={cx("mb-6 sm:mb-10", tab !== "payments" && "max-sm:hidden")} />}
      <Tabs
        value={tab}
        onChange={(v) => setParams(v === "board" ? {} : { tab: v }, { replace: true })}
        className="mb-6 sm:mb-8"
        options={[
          { value: "board", label: t("Job board"), count: groups.board.length },
          { value: "payments", label: t("Payments"), count: groups.payments.length },
          { value: "closed", label: t("Cancelled or expired"), count: groups.closed.length },
        ]}
      />
      {jobs.loading ? (
        <PlaceholderRows />
      ) : tab === "board" ? (
        groups.board.length ? (
          <JobBoard jobs={groups.board} />
        ) : (
          <Empty title={t("Your board is empty")} body={t("Post a job and workers nearby with the right skills will see it.")} action={<ButtonLink to="/post">{t("Post a job")}</ButtonLink>} />
        )
      ) : tab === "payments" ? (
        groups.payments.length ? <PaymentsLedger jobs={groups.payments} /> : <Empty title={t("No payments yet")} body={t("Finished jobs and what you paid appear here.")} />
      ) : groups.closed.length ? (
        <List>{groups.closed.map((j) => <MyJobRow key={j.id} job={j} viewer="customer" />)}</List>
      ) : (
        <Empty title={t("Nothing here")} body={t("Jobs you cancel, or that nobody took within 7 days, end up here.")} />
      )}
    </Page>
  );
}
