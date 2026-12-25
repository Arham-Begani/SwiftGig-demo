// Landing-page effect components: the custom cursor, links that open pages with a
// circular reveal, and word-by-word headlines. Hooks live in fx.js.
import { forwardRef, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { reducedMotion, useInView } from "./motion";
import { preloadApp } from "../../lib/loadApp";
import { canTransition, finePointer, runTransition, setOrigin } from "./fx";

/**
 * A router Link whose navigation plays the circular page reveal. The new page is
 * captured only once the landing page has really left the screen (navigations
 * run as React transitions, so flushSync can't force them).
 */
export const TransitionLink = forwardRef(function TransitionLink({ to, onClick, ...rest }, ref) {
  const navigate = useNavigate();
  const handle = (e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!canTransition()) return;
    const root = e.currentTarget.closest("[data-vt-root]");
    if (!root) return;
    e.preventDefault();
    setOrigin(e);
    runTransition("page", () => new Promise((resolve) => {
      navigate(to);
      // Animation frames are paused during the transition, so poll with timers.
      const started = performance.now();
      const check = () => (!root.isConnected || performance.now() - started > 1500 ? resolve() : setTimeout(check, 16));
      setTimeout(check, 16);
    }));
  };
  return <Link ref={ref} to={to} onClick={handle} onPointerEnter={preloadApp} onPointerDown={preloadApp} onFocus={preloadApp} {...rest} />;
});

/**
 * Custom pointer: a dot that tracks exactly and a ring that follows with a little
 * lag. Over links and buttons the ring swells into an inverting lens; over
 * `[data-cursor="Label"]` it becomes an orange disc with that label.
 * Mouse and trackpad only — touch screens never see it.
 */
export function Cursor() {
  const dot = useRef(null);
  const ring = useRef(null);
  const label = useRef(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!finePointer() || reducedMotion()) return undefined;
    setOn(true);
    const html = document.documentElement;
    html.classList.add("has-cursor");
    const pos = { x: -100, y: -100 };
    const lag = { x: -100, y: -100 };
    let raf = 0;
    let visible = false;
    const tick = () => {
      lag.x += (pos.x - lag.x) * 0.2;
      lag.y += (pos.y - lag.y) * 0.2;
      const tr = `translate3d(${lag.x}px, ${lag.y}px, 0)`;
      if (ring.current) ring.current.style.transform = tr;
      if (label.current) label.current.style.transform = tr;
      raf = Math.abs(pos.x - lag.x) + Math.abs(pos.y - lag.y) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    const setState = (state, text = "") => {
      html.dataset.cursorState = state;
      if (label.current) label.current.firstChild.textContent = text;
    };
    const move = (e) => {
      if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (dot.current) dot.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      if (!visible) {
        visible = true;
        lag.x = pos.x;
        lag.y = pos.y;
        html.classList.add("cursor-in");
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const over = (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (t.closest("input, textarea, select, [contenteditable]")) return setState("text");
      const lab = t.closest("[data-cursor]");
      if (lab) return setState("label", lab.dataset.cursor);
      if (t.closest("a, button, [role='button'], label, summary")) return setState("link");
      setState("");
    };
    const out = (e) => {
      if (!e.relatedTarget) {
        visible = false;
        html.classList.remove("cursor-in");
      }
    };
    const down = () => html.classList.add("cursor-down");
    const up = () => html.classList.remove("cursor-down");
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerout", out, { passive: true });
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      html.classList.remove("has-cursor", "cursor-in", "cursor-down");
      delete html.dataset.cursorState;
    };
  }, []);

  if (!on) return null;
  return (
    <div aria-hidden="true">
      <div ref={ring} className="cursor-ring"><span /></div>
      <div ref={dot} className="cursor-dot"><span /></div>
      <div ref={label} className="cursor-label"><span /></div>
    </div>
  );
}

/** Splits a headline into words that rise in, one after another, when it scrolls into view. */
export function Words({ as: Tag = "span", text, delay = 0, className, ...rest }) {
  const [ref, inView] = useInView({ threshold: 0.3 });
  const words = String(text).split(/\s+/).filter(Boolean);
  return (
    <Tag ref={ref} className={["words", inView && "in", className].filter(Boolean).join(" ")} style={{ "--d": `${delay}ms` }} {...rest}>
      {words.map((w, i) => (
        <span key={i}>
          <span className="w" style={{ "--i": i }}>{w}</span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}
