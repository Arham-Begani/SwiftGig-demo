import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * New pages open at the top; going back returns to where you were in the list.
 * The page may still be loading when we go back, so keep trying for a moment,
 * and stop as soon as the person scrolls themselves.
 */
export function useScrollMemory() {
  const location = useLocation();
  const type = useNavigationType();
  const positions = useRef(new Map());
  const current = useRef(location.key);
  const lastPath = useRef(location.pathname);
  const restoring = useRef(false);

  useEffect(() => {
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const save = () => {
      if (!restoring.current) positions.current.set(current.current, window.scrollY);
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      window.removeEventListener("scroll", save);
      window.history.scrollRestoration = before;
    };
  }, []);

  useLayoutEffect(() => {
    if (current.current === location.key) return undefined;
    current.current = location.key;
    const samePage = lastPath.current === location.pathname; // e.g. switching a tab within the page
    lastPath.current = location.pathname;
    if (type !== "POP") {
      if (!samePage) window.scrollTo(0, 0);
      return undefined;
    }
    const target = positions.current.get(location.key) || 0;
    const started = performance.now();
    let frame;
    const stop = () => {
      cancelAnimationFrame(frame);
      restoring.current = false;
      ["wheel", "touchstart", "keydown"].forEach((e) => window.removeEventListener(e, stop));
    };
    const attempt = () => {
      window.scrollTo(0, target);
      if (Math.abs(window.scrollY - target) < 2 || performance.now() - started > 1500) stop();
      else frame = requestAnimationFrame(attempt);
    };
    restoring.current = true;
    ["wheel", "touchstart", "keydown"].forEach((e) => window.addEventListener(e, stop, { passive: true }));
    attempt();
    return stop;
  }, [location.key, location.pathname, type]);
}
