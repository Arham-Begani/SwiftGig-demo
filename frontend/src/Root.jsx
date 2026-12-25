import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { FullScreenLoader } from "./components/ui";
import LoadFailed, { PageBoundary } from "./components/LoadFailed";
import { loadApp, reloadOnce, whenIdle } from "./lib/loadApp";
import { useScrollMemory } from "./lib/scroll";
import { startsAtLanding } from "./lib/session";

const loadLanding = () => import("./pages/Landing");
const Landing = lazy(loadLanding);

// Ask for the first screen's code straight away, before React has rendered anything.
if (startsAtLanding()) loadLanding().catch(() => {});
else loadApp().catch(() => {});

let openedApp = null;

/**
 * Visitors who aren't signed in get the landing page without downloading the app.
 * The app takes over as soon as they go anywhere else.
 */
export default function Root() {
  const { pathname } = useLocation();
  useScrollMemory();
  // This component starts afresh when the language changes, so both of these are worked out
  // again: someone may have signed in or out since the page opened.
  const [landingOnly] = useState(startsAtLanding);
  const [AccountApp, setAccountApp] = useState(() => openedApp);
  const [failed, setFailed] = useState(false);
  const [needed, setNeeded] = useState(!landingOnly);
  const wanted = needed || pathname !== "/";

  useEffect(() => {
    if (wanted) setNeeded(true); // once the app is open it stays open, also back at "/"
  }, [wanted]);

  useEffect(() => {
    if (!wanted || AccountApp || failed) return undefined;
    let stopped = false;
    loadApp()
      .then((m) => {
        openedApp = m.default;
        if (!stopped) setAccountApp(() => openedApp);
      })
      .catch(() => !reloadOnce() && !stopped && setFailed(true));
    return () => {
      stopped = true;
    };
  }, [wanted, AccountApp, failed]);

  // Get the app ready in the background. If this visitor does have a saved sign-in
  // (the hint was missing), go straight to it.
  useEffect(() => {
    if (!landingOnly) return undefined;
    return whenIdle(
      () =>
        loadApp()
          .then(() => import("./lib/restore"))
          .then((m) => m.restoresSession())
          .then((signedIn) => signedIn && setNeeded(true))
          .catch(() => {}),
      1500
    );
  }, [landingOnly]);

  if (!wanted) {
    return (
      <PageBoundary>
        <Suspense fallback={<FullScreenLoader />}>
          <Landing />
        </Suspense>
      </PageBoundary>
    );
  }
  if (AccountApp) return <AccountApp />;
  if (failed) {
    return <LoadFailed onRetry={() => setFailed(false)} />;
  }
  return <FullScreenLoader />;
}
