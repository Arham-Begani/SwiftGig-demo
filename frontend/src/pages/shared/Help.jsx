import { t } from "../../i18n";
import { useState } from "react";
import { auth } from "../../lib/firebase";
import { useAuth } from "../../context/AuthContext";
import { Button, Page, PageTitle, Section, Textarea } from "../../components/ui";

const BACKEND = import.meta.env.VITE_BACKEND_URL;

const faq = () => ({
  worker: [
    [t("How do I get jobs?"), t("Keep yourself set to Available and make sure your skills and city are right on your profile. Jobs that match show up under Jobs → Matching you. Tap a job and choose Accept job — it's yours straight away.")],
    [t("How do I get paid?"), t("The customer pays you directly, in cash or by UPI, once you've finished. Add your UPI ID on your profile so they can pay you in one tap when they confirm the job.")],
    [t("What if I can't do a job I accepted?"), t("Open the job and choose “I can't do this job”. It goes back on the list for other workers. Please message the customer too, so they aren't left waiting.")],
    [t("How do ratings work?"), t("After confirming a job, the customer rates you from 1 to 5. Your rating and reviews appear on your public profile. Photos of past work help as well.")],
    [t("Does SwiftGig take a commission?"), t("No. You keep everything the customer pays you.")],
  ],
  customer: [
    [t("How do I hire someone?"), t("Choose Post a job, describe the work, your area and your budget. Workers nearby with the right skills see it and can accept it. You can also open Workers and ask someone specific.")],
    [t("When do I pay?"), t("Only when the job is done. Pay the worker directly in cash or by UPI, then choose Confirm and pay on the job and leave a rating.")],
    [t("How do I share my address safely?"), t("Only put your area on the job. Once a worker has accepted, share the exact address with them in Messages.")],
    [t("What if the worker doesn't turn up?"), t("Message them first. If it still doesn't work out, cancel the job from the job page and post it again.")],
    [t("Why did my job close?"), t("Jobs that nobody accepts within 7 days close automatically. You can post them again from My jobs → Cancelled or expired.")],
  ],
});

export default function Help() {
  const { me } = useAuth();
  const items = faq()[me.role === "worker" ? "worker" : "customer"];
  return (
    <Page size="narrow">
      <PageTitle title={t("Help")} subtitle={t("Answers to the questions people ask most.")} back={{ fallback: "/profile" }} />
      <Section>
        <div className="divide-y divide-line px-5 rounded-2xl border border-line bg-surface shadow-card">
          {items.map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium [&::-webkit-details-marker]:hidden">
                {q}
                <span className="text-xl leading-none text-muted transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 max-w-prose leading-relaxed text-ink-2">{a}</p>
            </details>
          ))}
        </div>
      </Section>
      {BACKEND && <Ask role={me.role} />}
    </Page>
  );
}

function Ask({ role }) {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    setAnswer("");
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(`${BACKEND.replace(/\/$/, "")}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: q.trim(), role }),
      });
      const data = await res.json().catch(() => ({}));
      setAnswer(data.reply || t("Sorry, there's no answer right now. Try again later."));
    } catch {
      setAnswer(t("We couldn't reach the assistant. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title={t("Ask a question")} hint={t("Answered automatically by our assistant.")}>
      <form onSubmit={ask}>
        <Textarea value={q} onChange={(e) => setQ(e.target.value)} rows={3} maxLength={500} aria-label={t("Your question")} placeholder={t("e.g. Can I accept two jobs on the same day?")} />
        <Button type="submit" className="mt-3" loading={busy} disabled={!q.trim()}>{t("Ask")}</Button>
      </form>
      {answer && <p className="mt-5 whitespace-pre-wrap rounded-2xl bg-sunken p-5 leading-relaxed">{answer}</p>}
    </Section>
  );
}
