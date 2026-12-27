import { useEffect, useMemo, useRef, useState } from "react";
import {
  Play, ArrowDown, ArrowRight, ArrowUp, BadgeCheck, Check, CheckCheck, Copy, HandCoins, Lock,
  Menu, MessageSquare, ShieldCheck, Sparkles, Star, ThumbsUp, X,
} from "lucide-react";
import { Wordmark, cx } from "../components/ui";
import { Receipt, Stamp, Ticket, PriceStub, WorkerIdCard, docketNo } from "../components/brand";
import QrCode from "../components/QrCode";
import { LanguageRow, LanguageSelect } from "../components/LanguagePicker";
import { SERVICES, getService, serviceLabel } from "../lib/constants";
import { money, timeAgo } from "../lib/format";
import LaunchFilm from "../components/landing/LaunchFilm";
import { useCountUp, useFitScale, useInView, useTilt, useTyping, reducedMotion } from "../components/landing/motion";
import { Cursor, TransitionLink, Words } from "../components/landing/effects";
import { goToSection, useLandingEffects, useMagnetic, usePointerVars, useScrollSpy, useScrollState } from "../components/landing/fx";
import { t } from "../i18n";
import { SURESH, SURESH_LINK_ID } from "../lib/demo";

const wrap = "mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8";
const ctaPrimary =
  "shine group inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[16px] font-medium text-on-ink shadow-lift transition-[background-color,transform,box-shadow] duration-300 ease-out hover:bg-ink/90 hover:shadow-pop active:scale-[0.97]";
const ctaSecondary =
  "group inline-flex h-12 items-center gap-2 rounded-full border border-line-strong bg-surface px-6 text-[16px] font-medium text-ink shadow-card transition-[border-color,background-color,transform] duration-300 ease-out hover:border-ink hover:bg-hover active:scale-[0.97]";
const arrow = "size-4 transition-transform duration-300 ease-out group-hover:translate-x-1";

/** A call-to-action that leans toward the pointer and opens its page with a reveal. */
function Cta({ to, primary, children }) {
  const ref = useMagnetic(0.22);
  return (
    <span className="inline-flex">
      <TransitionLink ref={ref} to={to} className={cx(primary ? ctaPrimary : ctaSecondary, "magnetic")}>
        {children}
        {primary && <ArrowRight className={arrow} />}
      </TransitionLink>
    </span>
  );
}

/** In-page link that jumps to a section with a transition. */
function SectionLink({ id, onClick, ...rest }) {
  return (
    <a
      href={`#${id}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onClick?.();
        goToSection(id, e);
      }}
      {...rest}
    />
  );
}
const hoursAgo = (h) => new Date(Date.now() - h * 3600e3);

/* -------------------------------------------------------------------------- */

export default function Landing() {
  const root = useRef(null);
  useLandingEffects(root);
  return (
    <div ref={root} id="top" data-vt-root className="min-h-dvh overflow-x-clip bg-paper text-ink">
      <Cursor />
      <LandingHeader />
      <main>
        <div className={cx(wrap, "pt-2 md:hidden")}><LanguageRow /></div>
        <Hero />
        <LaunchFilm />
        <TradeMarquee />
        <GigIdShowcase />
        <GigWorldShowcase />
        <HowItWorks />
        <ForCustomers />
        <FairAndPrivate />
        <Validation />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}

function Reveal({ as: Tag = "div", delay = 0, className, children, style, ...rest }) {
  const [ref, inView] = useInView();
  return (
    <Tag ref={ref} style={{ "--d": `${delay}ms`, ...style }} className={cx("reveal", inView && "in", className)} {...rest}>
      {children}
    </Tag>
  );
}

function SectionHead({ eyebrow, title, sub, className, light }) {
  return (
    <div className={cx("max-w-3xl", className)}>
      <Reveal as="p" className={cx("docket-label", light && "!text-on-ink/60")}>{eyebrow}</Reveal>
      <Words as="h2" text={title} delay={80} className="lp-h mt-3 font-display text-[44px] leading-[0.95] sm:text-[60px] lg:text-[72px]" />
      {sub && (
        <Reveal as="p" delay={160} className={cx("mt-4 max-w-2xl text-[18px] leading-relaxed", light ? "text-on-ink/75" : "text-ink-2")}>
          {sub}
        </Reveal>
      )}
    </div>
  );
}

/* --------------------------------- Header --------------------------------- */

function LandingHeader() {
  const links = [
    ["watch", t("Watch video")],
    ["gig-id", t("Work profile")],
    ["gig-world", t("Work photos")],
    ["hire", t("Hire")],
  ];
  const active = useScrollSpy(links.map(([id]) => id));
  const [bar, scrolled] = useScrollState();
  const [hover, setHover] = useState(null);
  const [menu, setMenu] = useState(false);
  const nav = useRef(null);
  const [pill, setPill] = useState(null);
  const [mark, setMark] = useState(null);
  const measure = (id) => {
    const el = id && nav.current?.querySelector(`[data-id="${id}"]`);
    return el ? { left: el.offsetLeft, width: el.offsetWidth } : null;
  };
  useEffect(() => setPill(measure(hover)), [hover]);
  useEffect(() => setMark(measure(active)), [active]);
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);

  return (
    <header
      data-lp-header
      className={cx(
        "lp-header sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-300",
        scrolled || menu ? "border-line bg-paper shadow-card" : "border-transparent bg-paper"
      )}
    >
      <div className={cx(wrap, "flex h-16 items-center gap-6")}>
        <a
          href="#top"
          aria-label="Saarthi"
          className="logo-hover rounded-lg"
          onClick={(e) => {
            e.preventDefault();
            setMenu(false);
            window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
          }}
        >
          <Wordmark />
        </a>
        <nav ref={nav} className="relative hidden items-center gap-0.5 lg:flex" aria-label={t("Sections")} onPointerLeave={() => setHover(null)}>
          <span
            aria-hidden="true"
            className="nav-pill pointer-events-none absolute inset-y-0 rounded-full bg-hover"
            style={pill ? { left: pill.left, width: pill.width, opacity: 1 } : { opacity: 0, left: mark?.left ?? 0, width: mark?.width ?? 0 }}
          />
          <span
            aria-hidden="true"
            className="nav-mark pointer-events-none absolute -bottom-[13px] h-[3px] rounded-full bg-accent-fill"
            style={mark ? { left: mark.left + 14, width: mark.width - 28, opacity: 1 } : { opacity: 0 }}
          />
          {links.map(([id, label]) => (
            <SectionLink
              key={id}
              id={id}
              data-id={id}
              onPointerEnter={() => setHover(id)}
              aria-current={active === id ? "true" : undefined}
              className={cx("relative rounded-full px-3.5 py-2 text-[14px] transition-colors duration-200", active === id ? "text-ink" : "text-ink-2 hover:text-ink")}
            >
              {label}
            </SectionLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <LanguageSelect className="!hidden !h-10 !w-36 !rounded-full text-sm md:!block" />
          <TransitionLink to="/login" className="inline-flex h-10 items-center whitespace-nowrap rounded-full border border-line-strong px-4 text-[14px] font-medium transition-colors hover:bg-hover sm:border-transparent sm:px-3">
            {t("Sign in")}
          </TransitionLink>
          <TransitionLink to="/signup" className="shine hidden h-10 items-center whitespace-nowrap rounded-full bg-ink px-4 text-[14px] font-medium text-on-ink shadow-card transition-[background-color,transform] duration-300 hover:-translate-y-px hover:bg-ink/90 sm:inline-flex">
            {t("Join Saarthi")}
          </TransitionLink>
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            aria-expanded={menu}
            aria-controls="lp-menu"
            aria-label={menu ? t("Close") : t("Menu")}
            className="flex size-11 items-center justify-center rounded-full border border-line-strong transition-colors hover:bg-hover lg:hidden"
          >
            {menu ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />}
          </button>
        </div>
      </div>
      {/* Reading progress */}
      <div aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[2px] overflow-hidden">
        <div ref={bar} className="h-full origin-left bg-accent-fill" style={{ transform: "scaleX(0)" }} />
      </div>
      {menu && (
        <div id="lp-menu" className="menu-panel border-t border-line lg:hidden">
          <nav className={cx(wrap, "py-5")} aria-label={t("Sections")}>
            <ul className="space-y-1">
              {links.map(([id, label], i) => (
                <li key={id} className="menu-item" style={{ "--i": i }}>
                  <SectionLink
                    id={id}
                    onClick={() => setMenu(false)}
                    className="group flex items-center justify-between rounded-2xl px-3 py-3 font-display text-[34px] leading-none transition-colors hover:bg-hover"
                  >
                    {label}
                    <ArrowRight className="size-5 -translate-x-2 text-accent-fill opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                  </SectionLink>
                </li>
              ))}
            </ul>
            <div className="menu-item mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5" style={{ "--i": links.length }}>
              <LanguageSelect className="!h-11 !w-44 !rounded-full text-sm" />
              <TransitionLink to="/signup" className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-[15px] font-medium text-on-ink">
                {t("Join Saarthi")}
              </TransitionLink>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

/* ---------------------------------- Hero ---------------------------------- */

function Hero() {
  const points = [t("Free for workers"), t("Keep all your earnings"), t("Uses less data")];
  const pointer = usePointerVars();
  return (
    <section ref={pointer} className="hero relative isolate">
      <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden="true" className="hero-glow pointer-events-none absolute -z-10" />
      <div className={cx(wrap, "grid grid-cols-1 items-center gap-12 pb-10 pt-6 sm:pt-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8 lg:pb-14 lg:pt-16")}>
        <div className="min-w-0 [container-type:inline-size]">
          <p className="docket-label fade-up">{t("Saarthi · Made for India's skilled workers")}</p>
          <h1 className="fade-up mt-4 font-display leading-[0.99]" style={{ "--d": "90ms" }}>
            <span className="block w-fit max-w-full">{t("Show your work.")}</span>
            <span className="relative block w-fit max-w-full">
              {t("Get more customers.")}
              <svg className="absolute -bottom-3 left-0 h-5 w-full text-accent-fill sm:-bottom-4" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true">
                <path className="draw" style={{ "--len": 420, "--d": "900ms" }} d="M4 14 C 90 4, 180 18, 260 9 S 360 6, 396 11" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="fade-up mt-8 max-w-[34rem] text-[18px] leading-relaxed text-ink-2 sm:text-[20px]" style={{ "--d": "180ms" }}>
            {t("Create a free profile. Add photos of your work and collect customer reviews. Share it on WhatsApp.")}
          </p>
          <div className="fade-up mt-8 flex flex-wrap gap-3" style={{ "--d": "260ms" }}>
            <Cta to="/signup?role=worker" primary>{t("I want work")}</Cta>
            <Cta to="/signup?role=customer">{t("I want to hire")}</Cta>
          </div>
          <div className="fade-up mt-4 flex flex-wrap items-center gap-x-6 text-[15px] font-medium" style={{ "--d": "320ms" }}>
            <SectionLink id="watch" className="group inline-flex min-h-11 items-center gap-2">
              <Play className="size-4 fill-current text-accent-fill" aria-hidden="true" />
              <span className="link-sweep">{t("Watch video")}</span>
            </SectionLink>
            <SectionLink id="gig-id" className="group inline-flex min-h-11 items-center gap-1.5">
              <span className="link-sweep">{t("See Suresh’s profile")}</span>
              <ArrowDown className="size-4 transition-transform duration-300 group-hover:translate-y-1" aria-hidden="true" />
            </SectionLink>
          </div>
          <ul className="fade-up mt-6 sm:mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted" style={{ "--d": "380ms" }}>
            {points.map((p) => (
              <li key={p} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-good" strokeWidth={3} />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <HeroScene />
      </div>
    </section>
  );
}

/** Suresh's ID card taped up, a phone with his verified post, and the receipt printing. */
function HeroScene() {
  const [box, scale] = useFitScale(600);
  const [respect, setRespect] = useState(47);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const id = setInterval(() => {
      setRespect((r) => r + 1);
      setBump((b) => b + 1);
    }, 3600);
    return () => clearInterval(id);
  }, []);
  return (
    <div ref={box} className="relative mx-auto w-full max-w-[600px]" style={{ height: 640 * scale }} aria-hidden="true">
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: 600, height: 640, transform: `scale(${scale})` }}>
        {/* ID card on the board */}
        <div className="par absolute inset-0" style={{ "--k": "-16px" }}>
        <div className="drop-in absolute -left-2 top-10 w-[330px]" style={{ "--d": "380ms" }}>
          <div className="float-slow" style={{ "--d": "1.2s" }}>
            <div className="relative -rotate-[5deg]">
              <span className="tape" />
              <WorkerIdCard worker={SURESH} />
            </div>
          </div>
        </div>
        </div>

        {/* Receipt */}
        <div className="par absolute inset-0" style={{ "--k": "-8px" }}>
        <div className="absolute left-10 top-[408px] w-[236px] rotate-[3deg]">
          <div className="h-2.5 rounded-full bg-ink shadow-card" />
          <div className="-mt-1 overflow-hidden px-2">
            <div className="print-out" style={{ "--d": "1.9s" }}>
              <Receipt
                title={t("Receipt")}
                lines={[
                  [t("Job"), t("Dining table")],
                  [t("Worker"), "Suresh Y."],
                  [t("Rating"), "5 / 5"],
                ]}
                total={[t("Paid"), money(6500)]}
              />
            </div>
          </div>
        </div>
        </div>

        {/* Phone */}
        <div className="par absolute inset-0" style={{ "--k": "10px" }}>
        <div className="fade-up absolute right-0 top-0" style={{ "--d": "200ms" }}>
          <div className="w-[290px] rounded-[46px] bg-ink p-[10px] shadow-pop">
            <div className="relative h-[600px] overflow-hidden rounded-[36px] bg-paper">
              <div className="flex items-center justify-between px-6 pb-1 pt-3 font-mono text-[11px] font-semibold">
                <span>9:41</span>
                <span className="h-5 w-20 rounded-full bg-ink" />
                <span>4G</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <Wordmark className="!text-[18px]" />
                <span className="rounded-full bg-good-wash px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide text-good">{t("On duty")}</span>
              </div>
              <p className="docket-label px-4">{t("Work photos")} · Mumbai</p>
              <div className="mx-3 mt-2 overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                <div className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-sunken text-[13px] font-semibold">SY</span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold">Suresh Yadav</p>
                    <p className="truncate text-[11px] text-muted">{serviceLabel("Carpenter")} · Andheri West · {t("just now")}</p>
                  </div>
                </div>
                <div className="relative mx-2.5 aspect-[4/3.4] overflow-hidden rounded-2xl bg-sunken">
                  <img src="/landing/table.webp" alt="" className="kenburns size-full object-cover" />
                  <span className="absolute bottom-2.5 left-2.5">
                    <span className="stamp animate-stamp bg-surface/95 text-[10px] text-good" style={{ animationDelay: "1.25s" }}>
                      <Check className="size-3" strokeWidth={3} /> {t("Customer confirmed")}
                    </span>
                  </span>
                </div>
                <div className="px-3.5 pt-2.5">
                  <p className="text-[12.5px] leading-snug">{t("Teak dining table for six. Sanded, oiled, delivered.")}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-muted">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} className="star-in size-3 fill-accent-fill text-accent-fill" strokeWidth={0} style={{ "--d": `${1600 + i * 120}ms` }} />
                    ))}
                    <span className="ml-1">{t("Rated by the customer")}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 px-3.5 pb-3.5 pt-2.5">
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-accent/30 bg-accent-wash px-3 text-[12px] font-medium text-accent">
                    <ThumbsUp className="size-3.5 fill-current" />
                    <span key={bump} className="pop num inline-block">{respect}</span>
                  </span>
                  <span className="ml-auto inline-flex h-8 items-center rounded-full bg-ink px-3.5 text-[12px] font-medium text-on-ink">{t("Hire")}</span>
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 flex h-14 items-center justify-around border-t border-line bg-surface text-muted">
                {["Jobs", "Work photos", "My work", "Profile"].map((x, i) => (
                  <span key={x} className={cx("text-[10px]", i === 1 && "font-semibold text-ink")}>{t(x)}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
        </div>

        {/* Annotation */}
        <div className="fade-up absolute left-[92px] top-[350px] flex items-end gap-1" style={{ "--d": "2.2s" }}>
          <span className="max-w-[170px] -rotate-[3deg] text-right font-mono text-[11.5px] leading-tight text-accent">{t("Customer confirmed")}</span>
          <svg width="62" height="40" viewBox="0 0 62 40" className="text-accent" aria-hidden="true">
            <path className="draw" style={{ "--len": 110, "--d": "2.4s" }} d="M2 34 C 22 36, 40 28, 56 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M48 7 L57 6 L57 15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- Marquee -------------------------------- */

function TradeMarquee() {
  const trades = SERVICES.filter((s) => s.id !== "Other");
  const row = (copy) => (
    <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy ? "true" : undefined}>
      {trades.map((s) => (
        <span key={s.id} className="marquee-item inline-flex items-center gap-3 px-6">
          <s.icon className="size-5 text-accent-fill" strokeWidth={1.8} />
          {t(s.label)}
          <span className="ml-6 size-1.5 rounded-full bg-on-ink/25" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="marquee-wrap overflow-hidden bg-ink py-4 text-on-ink">
      <div className="marquee flex w-max font-display text-[26px] sm:text-[30px]">
        {row(0)}
        {row(1)}
      </div>
    </div>
  );
}

function HowItWorks() {
  const [ref, inView] = useInView({ threshold: 0.3 });
  const steps = [
    {
      who: t("Customer"),
      head: t("Post the job"),
      body: t("Say what needs doing, where, and what you'll pay. It takes seconds."),
      docket: (
        <Ticket stubSide="bottom" stub={<PriceStub job={{ id: "lp-1", price: 300, paymentType: "fixed" }} label={t("Pays")} />}>
          <div className="px-4 py-3.5">
            <p className="docket-label">{serviceLabel("Plumber")} · Andheri West</p>
            <p className="mt-1 font-display text-[24px] leading-tight">{t("Kitchen tap is leaking")}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-medium text-info">
              <span className="size-1.5 rounded-full bg-info" /> {t("Looking for a worker")}
            </p>
          </div>
        </Ticket>
      ),
    },
    {
      who: t("Worker"),
      head: t("Choose a nearby job"),
      body: t("Check the pay before you accept. Call the customer to agree on a time."),
      docket: (
        <Ticket stubSide="bottom" tone="strong" stub={<PriceStub job={{ id: "lp-2", price: 300, paymentType: "fixed" }} label={t("You'll earn")} />}>
          <div className="px-4 py-3.5">
            <p className="docket-label">{t("Accepted")} · 1.2 km</p>
            <p className="mt-1 font-display text-[24px] leading-tight">{t("Ravi is on it")}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-medium text-good">
              <span className="size-1.5 rounded-full bg-good" /> {t("In progress")}
            </p>
          </div>
        </Ticket>
      ),
    },
    {
      who: t("Both"),
      head: t("Get paid and reviewed"),
      body: t("The customer pays you directly and rates your work. The review appears on your profile."),
      docket: (
        <Ticket
          stubSide="bottom"
          stubClassName={cx("tear bg-good-wash", inView && "in")}
          stub={
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="docket-label !text-good">{t("Work profile")}</p>
                <p className="font-display text-[26px] leading-none text-good">+1</p>
              </div>
              <p className="text-right text-[12px] text-good">{t("On Ravi’s profile")}</p>
            </div>
          }
        >
          <div className="relative px-4 py-3.5">
            <p className="docket-label">{t("Complete")} · {t("No.")} {docketNo("lp-3")}</p>
            <p className="mt-1 font-display text-[24px] leading-tight">{t("Kitchen tap is leaking")}</p>
            <p className="mt-1 flex items-center gap-0.5 text-accent-fill">
              {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-3.5 fill-current" strokeWidth={0} />)}
            </p>
            {inView && (
              <span className="absolute right-3 top-3">
                <Stamp fresh size="md">{t("Paid {amount}", { amount: money(300) })}</Stamp>
              </span>
            )}
          </div>
        </Ticket>
      ),
    },
  ];
  return (
    <section id="how" className="scroll-mt-20">
      <div className={cx(wrap, "py-14 lg:py-20")}>
        <SectionHead
          eyebrow={t("How it works")}
          title={t("Find work near you.")}
          sub={t("See how Ravi gets a plumbing job.")}
        />
        <div ref={ref} className="mt-12 rounded-[36px] bg-sunken p-5 pt-10 sm:p-8 sm:pt-12 lg:p-10 lg:pt-14">
          <ol className="grid gap-12 lg:grid-cols-3 lg:gap-8">
            {steps.map((s, i) => (
              <li key={s.head} className="relative min-w-0">
                <div className={cx("reveal", inView && "in")} style={{ "--d": `${i * 220}ms` }}>
                  <div className={cx("docket-hover relative", i % 2 ? "tilt-r" : "tilt-l")}>
                    <span className={cx("tape", i % 2 && "tilt-r")} aria-hidden="true" />
                    {s.docket}
                  </div>
                  <p className="docket-label mt-6">0{i + 1} · {s.who}</p>
                  <h3 className="mt-1.5 font-display text-[28px] leading-tight">{s.head}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{s.body}</p>
                </div>
                {i < 2 && (
                  <svg className="absolute -right-7 top-14 hidden h-8 w-10 text-line-strong lg:block" viewBox="0 0 40 32" aria-hidden="true">
                    <path d="M2 16 H 34 M 26 8 L 35 16 L 26 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 4" />
                  </svg>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- Gig World -------------------------------- */

const feedPosts = () => [
  { id: "f1", name: "Suresh Yadav", trade: "Carpenter", area: "Andheri West", h: 2, img: "/landing/shelf.webp", ratio: "4/3", caption: t("Three teak shelves, fixed into the wall. Each holds 40 kg."), verified: true, stars: 5, respect: 48 },
  { id: "f2", name: "Arjun Patil", trade: "Electrician", area: "Powai", h: 3, img: "/landing/fan.webp", ratio: "4/3", caption: t("Three ceiling fans in a new flat. Balanced, no wobble."), verified: true, stars: 5, respect: 34 },
  { id: "f3", name: "Vikram Singh", trade: "Plumber", area: "Bandra West", h: 9, img: "/landing/tap.webp", ratio: "4/3", caption: t("New mixer tap and the old pipe under the sink replaced."), verified: false, stars: 0, respect: 9 },
  { id: "f4", name: "Meena Shetty", trade: "Cleaner", area: "Andheri East", h: 20, img: "/landing/bath.webp", ratio: "1/1", caption: t("Deep clean of a bathroom before the family moved in."), verified: true, stars: 5, respect: 21 },
  { id: "f5", name: "Salim Qureshi", trade: "Painter", area: "Juhu", h: 30, img: "/landing/paint.webp", ratio: "3/2", caption: t("Charcoal grey on the bedroom wall, two coats."), verified: false, stars: 0, respect: 12 },
];
const livePosts = () => [
  { id: "l1", name: "Ravi Kumar", trade: "Plumber", area: "Andheri West", h: 0, img: "/landing/sink.webp", ratio: "4/3", caption: t("New washer and tap cartridge. Dry now."), verified: true, stars: 5, respect: 0 },
  { id: "l2", name: "Arjun Patil", trade: "Electrician", area: "Andheri West", h: 0, img: "/landing/switch.webp", ratio: "4/3", caption: t("Moved a switchboard to the new wall and earthed every socket."), verified: true, stars: 4, respect: 0 },
];
const FEED_TRADES = ["Carpenter", "Plumber", "Electrician", "Painter", "Cleaner"];

function GigWorldShowcase() {
  const FEED = useMemo(feedPosts, []);
  const LIVE = useMemo(livePosts, []);
  const [trade, setTrade] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [live, setLive] = useState([]);
  const [ref, visible] = useInView({ once: false, threshold: 0.25 });
  const filtering = !!trade || verifiedOnly;

  // While the feed is on screen, new verified work arrives at the top.
  useEffect(() => {
    if (!visible || filtering || reducedMotion() || live.length >= LIVE.length) return undefined;
    const id = setTimeout(() => setLive((l) => [{ ...LIVE[l.length], at: new Date() }, ...l]), live.length ? 7000 : 2600);
    return () => clearTimeout(id);
  }, [visible, filtering, live.length, LIVE]);

  const posts = [...live, ...FEED].filter((p) => (!trade || p.trade === trade) && (!verifiedOnly || p.verified));
  const points = [
    { icon: BadgeCheck, head: t("Customer confirmed"), body: t("A green tick means the customer confirmed the job was done and paid for.") },
    { icon: MessageSquare, head: t("Hire someone nearby"), body: t("See their work and send a message.") },
  ];

  return (
    <section id="gig-world" className="scroll-mt-20 border-t border-line" aria-labelledby="gw-h">
      <div className={cx(wrap, "grid gap-12 py-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14 lg:py-20")}>
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <Reveal as="p" className="docket-label">{t("Work photos")}</Reveal>
          <Words as="h2" id="gw-h" delay={80} className="lp-h mt-3 font-display text-[56px] leading-[0.9] sm:text-[80px]" text={t("Show your work.")} />
          <Reveal as="p" delay={160} className="mt-5 max-w-xl text-[18px] leading-relaxed text-ink-2">
            {t("Add photos of jobs you’ve finished so new customers can see what you do.")}
          </Reveal>
          <ul className="mt-10 space-y-6">
            {points.map((p, i) => (
              <Reveal as="li" key={p.head} delay={200 + i * 120} className="group flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-on-ink transition-[transform,background-color] duration-300 ease-out group-hover:-rotate-[8deg] group-hover:scale-110 group-hover:bg-accent-fill">
                  <p.icon className="size-5" strokeWidth={1.9} />
                </span>
                <div>
                  <p className="text-[17px] font-semibold">{p.head}</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-ink-2">{p.body}</p>
                </div>
              </Reveal>
            ))}
          </ul>
          <Reveal delay={560} className="mt-10">
            <Cta to="/signup?role=worker" primary>{t("Post your first job photo")}</Cta>
          </Reveal>
        </div>

        <Reveal className="min-w-0" delay={120}>
          <div ref={ref} className="overflow-hidden rounded-[36px] border border-line bg-rail shadow-lift">
            <div className="border-b border-line bg-surface px-5 pb-4 pt-5 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <p className="docket-label">{t("Work photos")} · Mumbai</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-wash px-2.5 py-1 text-[12px] font-medium text-accent">
                  <span className="live-dot size-1.5 rounded-full bg-accent-fill" /> {t("Live")}
                </span>
              </div>
              <div className="scrollbar-none -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
                <FeedChip on={!trade} onClick={() => setTrade("")} icon={Sparkles}>{t("All work")}</FeedChip>
                {FEED_TRADES.map((id) => (
                  <FeedChip key={id} on={trade === id} onClick={() => setTrade(trade === id ? "" : id)} icon={getService(id).icon}>
                    {serviceLabel(id)}
                  </FeedChip>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setVerifiedOnly((v) => !v)}
                aria-pressed={verifiedOnly}
                className="mt-3 inline-flex items-center gap-2 text-[13px] font-medium text-ink-2"
              >
                <span className={cx("relative h-5 w-9 rounded-full transition-colors", verifiedOnly ? "bg-good" : "bg-line-strong")}>
                  <span className={cx("absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-[left]", verifiedOnly ? "left-[18px]" : "left-0.5")} />
                </span>
                {t("Verified only")}
              </button>
            </div>
            <div className="scrollbar-none h-[640px] space-y-4 overflow-y-auto p-4 sm:p-5">
              {posts.length ? (
                posts.map((p) => <FeedPost key={p.id} post={p} fresh={!!p.at} />)
              ) : (
                <p className="rounded-3xl border border-dashed border-line-strong p-8 text-center text-muted">{t("Nothing here yet. Try another trade.")}</p>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function FeedChip({ on, onClick, icon: Icon, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cx(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
        on ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink-2 hover:border-ink/40"
      )}
    >
      <Icon className="size-3.5" strokeWidth={1.8} />
      {children}
    </button>
  );
}

function FeedPost({ post, fresh }) {
  const [on, setOn] = useState(false);
  const [bump, setBump] = useState(0);
  const [burst, setBurst] = useState(0);
  const count = post.respect + (on ? 1 : 0);
  const initials = post.name.split(" ").map((w) => w[0]).join("");
  return (
    <article className={cx("lift overflow-hidden rounded-3xl border border-line bg-surface shadow-card", fresh && "slide-in")}>
      <header className="flex items-center gap-3 px-4 pb-3 pt-4">
        <span className="flex size-10 items-center justify-center rounded-xl bg-sunken text-[14px] font-semibold">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{post.name}</p>
          <p className="truncate text-[13px] text-muted">
            {serviceLabel(post.trade)} · {post.area} · {fresh ? t("just now") : timeAgo(hoursAgo(post.h))}
          </p>
        </div>
        {fresh && <span className="rounded-full bg-accent-fill px-2 py-0.5 text-[11px] font-semibold text-white">{t("New")}</span>}
        <span className="hidden rounded-full bg-sunken px-2.5 py-1 font-mono text-[11px] text-muted sm:inline">SA-{docketNo(post.name)}</span>
      </header>
      <div className="px-3">
        <div
          className="zoom-img relative overflow-hidden rounded-2xl bg-sunken"
          style={{ aspectRatio: post.ratio }}
          data-cursor={t("Double-click")}
          onDoubleClick={() => {
            if (!on) {
              setOn(true);
              setBump((b) => b + 1);
            }
            setBurst((b) => b + 1);
          }}
        >
          <img src={post.img} alt={post.caption} loading="lazy" decoding="async" draggable="false" className="size-full select-none object-cover" />
          {burst > 0 && (
            <span key={burst} className="burst pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
              <span className="flex size-20 items-center justify-center rounded-full bg-accent-fill text-white shadow-pop">
                <ThumbsUp className="size-9 fill-current" />
              </span>
            </span>
          )}
          {post.verified && (
            <span className="pointer-events-none absolute bottom-3 left-3">
              <span className={cx("stamp bg-surface/95 text-[11px] text-good", fresh && "animate-stamp")} style={fresh ? { animationDelay: "0.45s" } : undefined}>
                <Check className="size-3" strokeWidth={3} /> {t("Customer confirmed")}
              </span>
            </span>
          )}
        </div>
      </div>
      <div className="px-4 pt-3">
        <p className="text-[15px] leading-relaxed">{post.caption}</p>
        {post.verified && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] text-muted">
            <span className="inline-flex gap-0.5 text-accent-fill">
              {Array.from({ length: post.stars }, (_, i) => <Star key={i} className="size-3 fill-current" strokeWidth={0} />)}
            </span>
            {t("Customer rated this job {stars} out of 5", { stars: post.stars })}
          </p>
        )}
      </div>
      <footer className="flex flex-wrap items-center gap-2 px-4 pb-4 pt-3">
        <button
          type="button"
          aria-pressed={on}
          onClick={() => {
            setOn((v) => !v);
            setBump((b) => b + 1);
          }}
          className={cx(
            "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium transition-colors active:scale-95",
            on ? "border-accent/30 bg-accent-wash text-accent" : "border-line text-ink-2 hover:border-ink/30"
          )}
        >
          <ThumbsUp className={cx("size-4", on && "fill-current")} strokeWidth={1.9} />
          <span key={bump} className={cx("num inline-block", bump && "pop")}>{count || ""}</span>
          {t("Likes")}
        </button>
        <TransitionLink to="/signup?role=customer" className="ml-auto inline-flex h-9 items-center rounded-full bg-ink px-4 text-[14px] font-medium text-on-ink shadow-card hover:bg-ink/88">
          {t("Hire")}
        </TransitionLink>
      </footer>
    </article>
  );
}

/* --------------------------------- Gig ID --------------------------------- */

function GigIdShowcase() {
  const [ref, inView] = useInView({ threshold: 0.3 });
  const tilt = useTilt(6);
  const jobs = useCountUp(128, inView);
  const rating = useCountUp(4.9, inView, { decimals: 1 });
  const respect = useCountUp(342, inView, { duration: 1800 });
  const photos = useCountUp(46, inView);
  const history = [
    { d: "26 Nov", job: t("Teak dining table for six"), who: "Priya", stars: 5 },
    { d: "14 Nov", job: t("Wardrobe hinges and sliding doors"), who: "Rohan", stars: 5 },
    { d: "02 Nov", job: t("Kitchen shelves, polished"), who: "Sara", stars: 4 },
  ];
  return (
    <section id="gig-id" className="scroll-mt-20 bg-rail" aria-label={t("Work profile")}>
      <div className={cx(wrap, "py-14 lg:py-20")}>
        <SectionHead
          eyebrow={t("Work profile")}
          title={t("Suresh’s work profile")}
          sub={t("Start with your name, your area and the work you do. Here’s an example.")}
        />
        <div ref={ref} className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10">
          <div className="min-w-0">
            <Reveal>
              <div ref={tilt} className="tilt">
                <WorkerIdCard worker={SURESH} />
              </div>
            </Reveal>
            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [t("Jobs done"), jobs],
                [t("Rating"), rating],
                [t("Likes"), respect],
                [t("Verified photos"), photos],
              ].map(([label, value], i) => (
                <Reveal key={label} delay={120 + i * 90} className="rounded-2xl border border-line bg-surface px-4 py-3.5 shadow-card">
                  <dt className="docket-label">{label}</dt>
                  <dd className="num mt-2 font-display text-[36px] leading-none">{value}</dd>
                </Reveal>
              ))}
            </dl>
            <Reveal delay={420} className="mt-3 flex gap-2.5 rounded-2xl bg-good-wash px-4 py-3 text-[14px] text-ink-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-good" />
              {t("Only customers can confirm finished jobs and give ratings.")}
            </Reveal>
            <Reveal delay={480} className="mt-5 rounded-3xl border border-line bg-surface p-5 shadow-card">
              <div className="mb-4 flex items-center justify-between gap-2">
                <p className="docket-label">{t("Past work")}</p>
                <TransitionLink to="/id/suresh" className="link-sweep inline-flex items-center gap-1 text-sm font-medium">{t("View profile")} <ArrowRight className="size-4" /></TransitionLink>
              </div>
              <div className="mb-3 grid grid-cols-2 gap-2">
                {["table", "shelf"].map((photo) => <img key={photo} className="aspect-[5/3] w-full rounded-xl object-cover" loading="lazy" src={`/landing/${photo}.webp`} alt={photo === "table" ? t("Dining table") : t("Kitchen shelves, polished")} />)}
              </div>
              <ol className="divide-y divide-line">
                {history.map((h) => (
                  <li key={h.d} className="grid grid-cols-[60px_1fr_auto] items-baseline gap-3 py-3">
                    <span className="font-mono text-[12px] text-muted">{h.d}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{h.job}</span>
                      <span className="block text-[13px] text-muted">{t("for {name}", { name: h.who })}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[13px] font-medium">
                      <Star className="size-3.5 fill-current" strokeWidth={0} /> {h.stars}.0
                    </span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>

          <SharePanel inView={inView} />
        </div>
      </div>
    </section>
  );
}

function SharePanel({ inView }) {
  const [sent, setSent] = useState(0);
  const [copied, setCopied] = useState(false);
  const url = `saarthi.works/id/${SURESH_LINK_ID}`;
  useEffect(() => {
    if (inView && !sent) {
      const id = setTimeout(() => setSent(1), reducedMotion() ? 0 : 900);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [inView, sent]);
  const copy = () => {
    navigator.clipboard?.writeText(`https://${url}`).then(() => setCopied(true), () => setCopied(true));
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <Reveal delay={150} className="min-w-0">
      <div className="rounded-[36px] border border-line bg-surface p-5 shadow-lift sm:p-7">
        <p className="docket-label">{t("Share")}</p>
        <h3 className="lp-h mt-2 font-display text-[34px] leading-tight">{t("Send your profile on WhatsApp")}</h3>
        <p className="mt-2 text-[15px] text-ink-2">{t("Anyone can open the link without signing in.")}</p>

        {/* A WhatsApp-style thread with the shared link */}
        <div className="mt-6 rounded-3xl bg-sunken p-4">
          <div className="flex items-center gap-2 border-b border-line pb-3 text-[13px] font-medium">
            <span className="flex size-8 items-center justify-center rounded-full bg-surface text-[12px]">PS</span>
            {t("{name} (new customer)", { name: "Priya" })}
          </div>
          <div className="min-h-[148px] pt-3">
            {sent > 0 && (
              <div key={sent} className="slide-in ml-auto w-[86%] rounded-2xl rounded-br-md bg-[#d9f2df] p-2.5 text-[#1a1a17] shadow-card dark:bg-[#1f3b29] dark:text-[#edebe4]">
                <div className="overflow-hidden rounded-xl bg-white/80 dark:bg-black/25">
                  <div className="flex items-center justify-between bg-[#1a1a17] px-3 py-1.5 text-[#f7f6f2]">
                    <span className="font-display text-[12px]">{t("saarthi worker")}</span>
                    <span className="font-mono text-[9px] opacity-80">SA-{docketNo(SURESH.uid)}</span>
                  </div>
                  <div className="px-3 py-2">
                    <p className="text-[13px] font-semibold">Suresh Yadav</p>
                    <p className="text-[11px] opacity-70">{t("128 jobs · 4.9★ · 46 verified photos")}</p>
                  </div>
                </div>
                <p className="mt-1.5 text-[13px] leading-snug">{t("My work, ratings and reviews on Saarthi:")} <span className="underline">{url}</span></p>
                <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] opacity-70">
                  9:42 <CheckCheck className="size-3.5 text-[#2b7de9]" />
                </p>
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSent((s) => s + 1)}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#1f7a4d] font-medium text-white shadow-card transition-transform hover:brightness-95 active:scale-[0.98]"
        >
          <MessageSquare className="size-5" /> {t("Send on WhatsApp")}
        </button>

        <div className="mt-6 grid items-center gap-5 sm:grid-cols-[auto_1fr]">
          <QrCode value={`https://${url}`} size={148} />
          <div className="min-w-0">
            <p className="docket-label">{t("Or let them scan this")}</p>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-line p-1.5 pl-3.5">
              <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink-2">{url}</span>
              <button type="button" onClick={copy} className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line-strong px-3 text-[13px] font-medium hover:bg-hover">
                <Copy className="size-3.5" /> {copied ? t("Copied") : t("Copy")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

/* ------------------------------ For customers ------------------------------ */

function ForCustomers() {
  const [ref, visible] = useInView({ once: false, threshold: 0.35 });
  const jobs = useMemo(
    () => [
      { text: t("Kitchen tap is leaking"), trade: "Plumber", price: 300, area: "Andheri West" },
      { text: t("Install 3 ceiling fans"), trade: "Electrician", price: 900, area: "Powai" },
      { text: t("Build a dining table"), trade: "Carpenter", price: 6500, area: "Bandra West" },
      { text: t("Deep clean a 2BHK"), trade: "Cleaner", price: 1500, area: "Andheri East" },
    ],
    []
  );
  const phrases = useMemo(() => jobs.map((j) => j.text), [jobs]);
  const { text, index, done } = useTyping(phrases, visible);
  const job = jobs[index];
  const guessed = text.length > 3 ? job.trade : "";
  const quick = ["Plumber", "Electrician", "Carpenter", "Cleaner", "Painter"];
  const points = [
    [HandCoins, t("Pay the worker directly"), t("By UPI or cash, when the job is done. No middleman holding your money.")],
    [Star, t("Rate the work"), t("Your review helps the next customer choose.")],
    [ArrowRight, t("Book again in one tap"), t("The people you trust are a tap away next time.")],
  ];
  return (
    <section id="hire" className="scroll-mt-20" aria-label={t("For customers")}>
      <div className={cx(wrap, "py-14 lg:py-20")}>
        <SectionHead eyebrow={t("For customers")} title={t("Need someone for a job?")} sub={t("Look at photos and reviews, or post a job for workers nearby.")} />
        <div ref={ref} className="mt-12 grid items-start gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <Reveal className="min-w-0">
            <div className="rounded-[30px] border border-line bg-surface p-2 shadow-lift">
              <div className="flex items-center justify-between gap-3 px-4 pt-3">
                <p className="docket-label">{t("Job details")} · Mumbai</p>
                <p className="hidden text-[12px] text-muted sm:block">{t("Free to post. Pay the worker only when it's done.")}</p>
              </div>
              <p className="min-h-[84px] px-4 pb-2 pt-3 text-[22px] leading-snug sm:text-[26px]" aria-live="off">
                {text}
                <span className="caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] bg-accent-fill" aria-hidden="true" />
              </p>
              <div className="flex items-end gap-2 px-2 pb-1">
                <div className="scrollbar-none flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)]">
                  {quick.map((id) => {
                    const Icon = getService(id).icon;
                    const on = guessed === id;
                    return (
                      <span key={id} className={cx("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors duration-300", on ? "border-ink bg-ink text-on-ink" : "border-line text-ink-2")}>
                        <Icon className="size-3.5" strokeWidth={1.8} />
                        {serviceLabel(id)}
                      </span>
                    );
                  })}
                </div>
                <span className={cx("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium transition-colors duration-300", done ? "bg-accent-fill text-white" : "bg-ink text-on-ink")}>
                  {t("Post job")} <ArrowUp className="size-4" strokeWidth={2.4} />
                </span>
              </div>
            </div>
            <ul className="mt-8 grid gap-5 sm:grid-cols-3">
              {points.map(([Icon, head, body], i) => (
                <Reveal as="li" key={head} delay={120 + i * 100}>
                  <Icon className="size-5 text-accent-fill" strokeWidth={1.9} />
                  <p className="mt-2 font-semibold">{head}</p>
                  <p className="mt-0.5 text-[14px] leading-relaxed text-ink-2">{body}</p>
                </Reveal>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={150} className="min-w-0">
            <div key={index} className={cx("relative pt-3", done ? "slide-in" : "opacity-45 transition-opacity")}>
              <span className="tape" aria-hidden="true" />
              <Ticket stubSide="bottom" tone="strong" stub={<PriceStub job={{ id: "preview", price: job.price, paymentType: "fixed" }} label={t("Your budget")} />}>
                <div className="px-5 py-4">
                  <p className="docket-label">{serviceLabel(job.trade)} · {job.area}</p>
                  <p className="mt-1.5 font-display text-[30px] leading-tight">{done ? job.text : text || "…"}</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-info">
                    <span className="live-dot size-1.5 rounded-full bg-info" /> {t("Sent to workers nearby")}
                  </p>
                </div>
              </Ticket>
            </div>
            <p className="mt-4 text-center text-[13px] text-muted">{t("Workers see these details.")}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function FairAndPrivate() {
  const cards = [
    [HandCoins, t("Free for workers"), t("Saarthi takes no share of your pay.")],
    [Lock, t("Numbers stay private"), t("Phone numbers and UPI IDs show only when two people share a job.")],
    [ShieldCheck, t("Uses less data"), t("On slow connections, tap a photo to load it. You can still see saved jobs offline.")],
  ];
  return (
    <section id="every-phone" className="scroll-mt-20" aria-label={t("Fair by design")}>
      <div className={cx(wrap, "py-14 lg:py-20")}>
        <SectionHead eyebrow={t("Fair by design")} title={t("Built to be trusted.")} />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {cards.map(([Icon, head, body], i) => (
            <Reveal key={head} delay={i * 110} className="h-full">
              <div className="spot lift group h-full rounded-[32px] border border-line bg-surface p-7 shadow-card hover:border-line-strong">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-sunken transition-[transform,background-color,color] duration-300 ease-out group-hover:-rotate-6 group-hover:bg-ink group-hover:text-on-ink">
                  <Icon className="size-5" strokeWidth={1.9} />
                </span>
                <h3 className="mt-5 font-display text-[28px] leading-tight">{head}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- Validation ------------------------------- */

function Validation() {
  const [ref, inView] = useInView({ threshold: 0.5 });
  return (
    <section aria-label={t("Recognition")}>
      <div className="hazard h-2" aria-hidden="true" />
      <div ref={ref} className="bg-ink text-on-ink">
        <div className={cx(wrap, "flex flex-col items-start gap-6 py-12 sm:flex-row sm:items-center sm:gap-10")}>
          <span className="shrink-0">
            {inView ? (
              <span className="stamp animate-stamp text-[22px] !text-accent-fill" style={{ boxShadow: "none" }}>{t("Finalist")}</span>
            ) : (
              <span className="stamp text-[22px] opacity-0">{t("Finalist")}</span>
            )}
          </span>
          <div className="min-w-0">
            <p className="font-display text-[34px] leading-tight sm:text-[44px]">IIT Madras · BITS Hyderabad · BITS Goa</p>
            <p className="mt-1 text-on-ink/70">{t("Startup finales. Pressure-tested by judges, investors and founders.")}</p>
          </div>
        </div>
      </div>
      <div className="hazard h-2" aria-hidden="true" />
    </section>
  );
}

/* --------------------------------- Final CTA ------------------------------- */

function FinalCta() {
  return (
    <section aria-labelledby="cta-h">
      <div className={cx(wrap, "py-14 lg:py-20")}>
        <div className="spot relative overflow-hidden rounded-[40px] border border-line bg-rail px-6 py-16 sm:px-12 lg:px-16 lg:py-24">
          <div className="pointer-events-none absolute -right-6 top-10 hidden w-[300px] lg:block" aria-hidden="true">
            <div data-parallax="-0.12">
            <div className="rotate-[6deg] float-slow">
            <span className="tape tilt-r" />
            <Ticket stubSide="bottom" stub={<PriceStub job={{ id: "lp-9", price: 6500, paymentType: "fixed" }} label={t("Paid")} />}>
              <div className="relative px-4 py-3.5">
                <p className="docket-label">{serviceLabel("Carpenter")} · Andheri</p>
                <p className="mt-1 font-display text-[22px] leading-tight">{t("Dining table")}</p>
                <span className="absolute right-3 top-3"><Stamp size="sm">{t("Done")}</Stamp></span>
              </div>
            </Ticket>
            </div>
            </div>
          </div>
          <Words as="h2" id="cta-h" className="lp-h max-w-3xl font-display text-[52px] leading-[0.92] sm:text-[80px] lg:text-[96px]" text={t("Create your free profile.")} />
          <Reveal delay={150} className="mt-10 flex flex-wrap gap-3">
            <Cta to="/signup?role=worker" primary>{t("I want work")}</Cta>
            <Cta to="/signup?role=customer">{t("I want to hire")}</Cta>
          </Reveal>
          <Reveal delay={250} as="p" className="mt-6 text-[14px] text-muted">
            {t("Keep all your earnings")}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className={cx(wrap, "flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between")}>
        <div>
          <Wordmark />
          <p className="mt-2 text-[13px] text-muted">{t("Show your work. Get more customers.")} © 2026 Saarthi</p>
          <p className="mt-1 max-w-xs text-[13px] text-muted">{t("Free for workers")}</p>
        </div>
        <LanguageRow />
        <div className="flex flex-wrap gap-2">
          <TransitionLink to="/privacy" className="rounded-full px-3.5 py-2 text-[14px] text-muted transition-colors hover:bg-hover"><span className="link-sweep">{t("Privacy policy")}</span></TransitionLink>
          <TransitionLink to="/login" className="rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors hover:bg-hover"><span className="link-sweep">{t("Sign in")}</span></TransitionLink>
          <TransitionLink to="/signup" className="shine rounded-full bg-ink px-4 py-2 text-[14px] font-medium text-on-ink transition-transform duration-300 hover:-translate-y-px">{t("Join Saarthi")}</TransitionLink>
        </div>
      </div>
    </footer>
  );
}
