// Landing-page effect hooks: magnetic buttons, spotlights, scroll parallax, scroll
// spy and section jumps. Each switches itself off for touch screens and reduced
// motion, so low-end phones pay nothing. Components live in effects.jsx.
import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "./motion";

export const finePointer = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: fine)").matches;
export const canTransition = () => typeof document !== "undefined" && !!document.startViewTransition && !reducedMotion();

/** Where the circular reveal starts: the click point, or the middle of the clicked element. */
export function setOrigin(e) {
  let x = e.clientX;
  let y = e.clientY;
  if (!x && !y && e.currentTarget?.getBoundingClientRect) {
    const r = e.currentTarget.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const radius = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const s = document.documentElement.style;
  s.setProperty("--vx", `${x}px`);
  s.setProperty("--vy", `${y}px`);
  s.setProperty("--vr", `${Math.ceil(radius)}px`);
}

export function runTransition(kind, update) {
  const html = document.documentElement;
  html.dataset.vt = kind;
  const vt = document.startViewTransition(update);
  vt.finished.finally(() => {
    if (html.dataset.vt === kind) delete html.dataset.vt;
  });
  return vt;
}

/**
 * Jumps to a section with a circular reveal from the click point, then plays the
 * section's "arrived" flourish. Without View Transitions: a smooth scroll instead.
 */
export function goToSection(id, e) {
  const el = document.getElementById(id);
  if (!el) return;
  const header = document.querySelector("[data-lp-header]")?.offsetHeight ?? 64;
  const top = el.getBoundingClientRect().top + window.scrollY - header + 1;
  const arrive = () => {
    el.classList.remove("lp-arrive");
    void el.offsetWidth; // restart the animation if it's the same section twice
    el.classList.add("lp-arrive");
    setTimeout(() => el.classList.remove("lp-arrive"), 1600);
  };
  history.replaceState(null, "", `#${id}`);
  if (canTransition()) {
    if (e) setOrigin(e);
    runTransition("section", () => window.scrollTo({ top, behavior: "instant" })).updateCallbackDone.then(arrive);
  } else {
    window.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
    arrive();
  }
}

/** Pulls an element a little toward the pointer while it's over it. */
export function useMagnetic(strength = 0.3) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !finePointer() || reducedMotion()) return undefined;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * strength;
      const y = (e.clientY - (r.top + r.height / 2)) * strength;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    const leave = () => {
      el.style.transform = "";
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [strength]);
  return ref;
}

/** Which section is in the middle of the screen. */
export function useScrollSpy(ids) {
  const [active, setActive] = useState(null);
  const key = ids.join(",");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const els = key.split(",").map((id) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting) setActive(en.target.id);
          else setActive((cur) => (cur === en.target.id ? null : cur));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [key]);
  return active;
}

/** Page scroll as 0..1 plus whether the page has scrolled at all, rAF-throttled. */
export function useScrollState() {
  const bar = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      setScrolled(window.scrollY > 8);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return [bar, scrolled];
}

/**
 * One listener each for the whole landing page:
 * - `.spot` elements get --mx/--my for a spotlight that follows the pointer;
 * - `[data-parallax="0.12"]` elements drift with scroll by that factor.
 */
export function useLandingEffects(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion()) return undefined;
    const cleanups = [];

    if (finePointer()) {
      const move = (e) => {
        const el = e.target.closest?.(".spot");
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      };
      root.addEventListener("pointermove", move, { passive: true });
      cleanups.push(() => root.removeEventListener("pointermove", move));
    }

    let raf = 0;
    const layers = [...root.querySelectorAll("[data-parallax]")];
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      for (const el of layers) {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) continue;
        const offset = (r.top + r.height / 2 - vh / 2) * Number(el.dataset.parallax);
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    if (layers.length) {
      update();
      window.addEventListener("scroll", onScroll, { passive: true });
      cleanups.push(() => {
        cancelAnimationFrame(raf);
        window.removeEventListener("scroll", onScroll);
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [rootRef]);
}

/** Pointer position over an element as --px/--py in -1..1 (for mouse parallax). */
export function usePointerVars() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !finePointer() || reducedMotion()) return undefined;
    let raf = 0;
    let last = null;
    const apply = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--px", (((last.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      el.style.setProperty("--py", (((last.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    };
    const move = (e) => {
      last = e;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const leave = () => {
      el.style.setProperty("--px", "0");
      el.style.setProperty("--py", "0");
    };
    el.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);
  return ref;
}

