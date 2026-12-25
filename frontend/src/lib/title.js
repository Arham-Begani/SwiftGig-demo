import { useEffect } from "react";

const original = typeof document !== "undefined" ? document.title : "";

/** Names the browser tab after the screen. An empty title leaves the current one alone. */
export function usePageTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    document.title = `${title} | Saarthi`;
    return () => {
      document.title = original;
    };
  }, [title]);
}
