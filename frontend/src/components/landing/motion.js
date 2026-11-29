// Small motion helpers for the landing page. No animation library: CSS keyframes
// (index.css, "Landing") plus these hooks. Everything respects reduced motion.
import { useEffect, useRef, useState } from "react";

export const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** `once`: becomes true the first time the element is on screen. Otherwise tracks visibility. */
export function useInView({ threshold = 0.2, once = true, rootMargin = "0px 0px -8% 0px" } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { threshold, rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, once, rootMargin]);
  return [ref, inView];
}

/** Counts from 0 to `target` (ease-out) once `run` turns true. */
export function useCountUp(target, run, { duration = 1400, decimals = 0 } = {}) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) return undefined;
    if (reducedMotion()) {
      setValue(target);
      return undefined;
    }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, target, duration]);
  return decimals ? value.toFixed(decimals) : Math.round(value).toLocaleString("en-IN");
}

/** Types each phrase, holds it, deletes it, moves on. Pauses while `active` is false. */
export function useTyping(phrases, active) {
  const [s, setS] = useState({ i: 0, n: 0, del: false });
  useEffect(() => {
    if (!active) return undefined;
    const phrase = phrases[s.i];
    let delay;
    let next;
    if (reducedMotion()) {
      delay = 2800;
      next = { i: (s.i + 1) % phrases.length, n: 0, del: false };
    } else if (!s.del && s.n < phrase.length) {
      delay = 48 + Math.random() * 40;
      next = { ...s, n: s.n + 1 };
    } else if (!s.del) {
      delay = 1900;
      next = { ...s, del: true };
    } else if (s.n > 0) {
      delay = 18;
      next = { ...s, n: s.n - 1 };
    } else {
      delay = 380;
      next = { i: (s.i + 1) % phrases.length, n: 0, del: false };
    }
    const id = setTimeout(() => setS(next), delay);
    return () => clearTimeout(id);
  }, [s, active, phrases]);
  const phrase = phrases[s.i];
  const full = reducedMotion();
  return { text: full ? phrase : phrase.slice(0, s.n), index: s.i, done: full || (s.n >= phrase.length && !s.del) };
}

/** Steps through 0..count-1 every `ms` while `active`. */
export function useCycle(count, ms, active) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active || reducedMotion()) return undefined;
    const id = setInterval(() => setI((x) => (x + 1) % count), ms);
    return () => clearInterval(id);
  }, [count, ms, active]);
  return i;
}

/** Scales a fixed-size scene down to fit its container. Returns [ref, scale]. */
export function useFitScale(baseWidth) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setScale(Math.min(1, el.clientWidth / baseWidth));
    update();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [baseWidth]);
  return [ref, scale];
}

/** Gentle 3D tilt toward the pointer — mouse/trackpad only, off for reduced motion. */
export function useTilt(max = 7) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !window.matchMedia?.("(pointer: fine)").matches) return undefined;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty("--ry", `${(x * max * 2).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${(-y * max * 2).toFixed(2)}deg`);
    };
    const leave = () => {
      el.style.setProperty("--ry", "0deg");
      el.style.setProperty("--rx", "0deg");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [max]);
  return ref;
}

/**
 * Sizes a headline so its widest line fits the column — in any language — up to `max` px.
 * The headline's direct children are its lines (set white-space: nowrap on them).
 */
export function useFitText(max, min = 30) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      el.style.fontSize = `${max}px`;
      const widest = Math.max(...[...el.children].map((c) => c.scrollWidth));
      const avail = el.clientWidth;
      if (widest > avail) el.style.fontSize = `${Math.max(min, Math.floor((max * avail) / widest) - 1)}px`;
    };
    fit();
    document.fonts?.ready?.then(fit);
    if (typeof ResizeObserver === "undefined") return undefined;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== w) {
        w = el.clientWidth;
        fit();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [max, min]);
  return ref;
}
