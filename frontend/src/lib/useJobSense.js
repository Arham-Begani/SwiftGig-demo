import { useEffect, useState } from "react";
import { getJobSense, predict } from "./jobsense";
import { guessService } from "./constants";

/**
 * Job Sense for a piece of text as the customer types. Falls back to the old keyword guess
 * until the model has loaded (or if it can't load, e.g. first visit while offline).
 *   { ready, service, serviceP, top, urgency, urgencyP, why }
 */
export function useJobSense(text) {
  const [model, setModel] = useState(null);
  useEffect(() => {
    let alive = true;
    getJobSense()
      .then((m) => alive && setModel(m))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const trimmed = String(text || "").trim();
  if (!trimmed) return { ready: !!model, service: null };
  if (!model) {
    const service = guessService(trimmed);
    return { ready: false, service, serviceP: service ? 1 : 0, top: service ? [{ id: service, p: 1 }] : [], urgency: null, why: [] };
  }
  return { ready: true, ...predict(model, trimmed) };
}
