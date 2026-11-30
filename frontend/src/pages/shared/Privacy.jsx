import { Link } from "react-router-dom";
import { Wordmark } from "../../components/ui";
import { SUPPORT_EMAIL } from "../../lib/constants";

/**
 * Privacy policy, in plain English. Public (no sign-in), linked from the app,
 * the website footer and the Play Store listing.
 */
const UPDATED = "30 November 2026";

function Section({ title, children }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-[28px] leading-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-[16px] leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

export default function Privacy() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <Link to="/" aria-label="Saarthi"><Wordmark /></Link>
          <Link to="/delete-account" className="text-sm text-muted underline underline-offset-4 hover:text-ink">Delete your account</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-10">
        <p className="docket-label">Last updated {UPDATED}</p>
        <h1 className="mt-2 font-display text-[44px] leading-tight sm:text-[56px]">Privacy policy</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-2">
          Saarthi (saarthi.works and the Saarthi app) helps people hire skilled workers nearby, and gives every worker a
          verified record of the jobs they finish. This page explains what we collect, who can see it, and how to delete it.
          Questions: <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>

        <Section title="What we collect">
          <p><b>Your account:</b> your name, email address, whether you hire or work, and your city. If you choose to add them: a phone number, a UPI ID, a profile photo, the kinds of work you do, your usual rate and a short bio.</p>
          <p><b>Jobs:</b> the jobs you post or accept — title, details, area, price, photos, status — and the ratings and reviews customers leave when a job is done.</p>
          <p><b>Messages</b> you send to the other person on a job, and <b>Gig World posts</b> (a photo, a caption and an area).</p>
          <p><b>Sign-in codes:</b> when you ask for a code we keep a scrambled copy of it for 10 minutes, and a scrambled form of your internet address for a short time to stop abuse. We never see or store your email password.</p>
          <p>We do <b>not</b> collect your exact location, your contacts, or advertising identifiers, and we don’t track you across other apps or websites.</p>
        </Section>

        <Section title="Who can see what">
          <p><b>Public:</b> a worker’s Gig ID — name, photo, kinds of work, city, rate, rating, number of jobs done, reviews and Gig World posts. That is the point of a Gig ID: it is meant to be shared.</p>
          <p><b>Only the people you do a job with:</b> your phone number and UPI ID. They are never shown publicly.</p>
          <p><b>Private:</b> your email address and your messages, which only you and the other person in the conversation can read.</p>
        </Section>

        <Section title="How we use it">
          <p>To run Saarthi: show jobs to the right workers, connect people, keep the work record accurate, send sign-in codes and notifications, and stop fraud and abuse.</p>
          <p>We do not sell your data and we do not show ads.</p>
          <p>In future we may let workers share their verified work record with a bank or insurer to get a loan or cover. That will only ever happen if the worker chooses it, each time.</p>
        </Section>

        <Section title="Where it’s stored">
          <p>Your data is stored with Google Firebase (Google Cloud). Our sign-in code service runs on Vercel, and code emails are sent through Google’s Gmail. These companies process data for us under their own security and privacy terms.</p>
          <p>The app also keeps a copy of what you have seen on your phone, so it works with a weak or no connection. Signing out or deleting the app removes it.</p>
        </Section>

        <Section title="Your choices and rights">
          <p>You can see and change your details any time in <b>Profile</b>. You can stop being shown for new work by turning off <b>On duty</b>.</p>
          <p>You can ask us for a copy of your data, or to correct it, by emailing <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
        </Section>

        <Section title="Deleting your account">
          <p>In the app: <b>Profile → Delete account</b>. Or follow the steps at <Link className="underline" to="/delete-account">saarthi.works/delete-account</Link>.</p>
          <p>Deleting removes your profile, contact details, Gig ID, Gig World posts and photos, respects and notifications, and your login, straight away. Jobs and chats that the other person still needs for their own records are kept, but your name on them is replaced with “Deleted user”.</p>
          <p>If you can’t sign in, email us from the address on your account and we will delete it within 30 days.</p>
        </Section>

        <Section title="Children">
          <p>Saarthi is for people aged 18 and over.</p>
        </Section>

        <Section title="Changes">
          <p>If we change this policy we will update the date at the top, and tell you in the app if the change matters.</p>
        </Section>
      </main>
    </div>
  );
}
