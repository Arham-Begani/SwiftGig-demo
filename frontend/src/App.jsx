import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { maybeSignedIn, useAuth } from "./context/AuthContext";
import { FullScreenLoader, Spinner } from "./components/ui";
import AppShell from "./components/AppShell";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import Onboarding from "./pages/auth/Onboarding";
import { isNativeApp } from "./lib/native";
import NotFound from "./pages/shared/NotFound";
import { clearDestination, pendingDestination, rememberDestination } from "./lib/redirect";

const WorkerJobs = lazy(() => import("./pages/worker/Jobs"));
const MyWork = lazy(() => import("./pages/worker/MyWork"));
const CustomerHome = lazy(() => import("./pages/customer/Home"));
const MyJobs = lazy(() => import("./pages/customer/MyJobs"));
const PostJob = lazy(() => import("./pages/customer/PostJob"));
const GigWorld = lazy(() => import("./pages/world/GigWorld"));
const NewPost = lazy(() => import("./pages/world/NewPost"));
const JobDetail = lazy(() => import("./pages/shared/JobDetail"));
const Messages = lazy(() => import("./pages/shared/Messages"));
const Profile = lazy(() => import("./pages/shared/Profile"));
const GigId = lazy(() => import("./pages/shared/GigId"));
const Landing = lazy(() => import("./pages/Landing"));
const Welcome = lazy(() => import("./pages/auth/Welcome"));
const Notifications = lazy(() => import("./pages/shared/Notifications"));
const Help = lazy(() => import("./pages/shared/Help"));
const Privacy = lazy(() => import("./pages/shared/Privacy"));
const DeleteAccountPage = lazy(() => import("./pages/shared/DeleteAccountPage"));

function RequireAuth({ children }) {
  const { me, authUser, needsOnboarding, signedOutOnPurpose } = useAuth();
  const location = useLocation();
  const signedIn = Boolean(authUser && me && !needsOnboarding);

  useEffect(() => {
    if (signedIn) clearDestination();
  }, [signedIn]);

  if (!authUser) {
    // Signed out on purpose: back to the front door (welcome screen in the app, landing page on the web).
    if (signedOutOnPurpose()) return <Navigate to="/" replace />;
    rememberDestination(location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  if (needsOnboarding) return <Navigate to="/onboarding" replace />;
  if (!me) return <FullScreenLoader />;
  return children;
}

/** Wraps a lazy page so each route shows a quiet loader while its code downloads. */
const page = (el) => (
  <Suspense
    fallback={
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Spinner />
      </div>
    }
  >
    {el}
  </Suspense>
);

function ByRole({ worker, customer }) {
  const { me } = useAuth();
  return me.role === "worker" ? worker : customer;
}

// Running as an app: the Android build, or the web app installed to the home screen.
const appMode =
  isNativeApp || (typeof window !== "undefined" && !!window.matchMedia?.("(display-mode: standalone)").matches);

// Start downloading the landing page right away for web visitors at "/", instead of after sign-in is checked.
if (!appMode && typeof window !== "undefined" && window.location.pathname === "/") import("./pages/Landing");

export default function App() {
  const { loading, authUser, needsOnboarding, leaving, signedOutOnPurpose } = useAuth();
  const location = useLocation();
  // On the web, a visitor who wasn't signed in last time sees the landing page while
  // Firebase checks the session. If they turn out to be signed in, the app takes over.
  if (loading && !leaving && !appMode && location.pathname === "/" && !maybeSignedIn()) return page(<Landing />);
  if (loading || leaving) return <FullScreenLoader />;

  // The front door: signed-out visitors at "/" get the landing page. Every other
  // signed-out deep link still goes to sign-in and comes back afterwards.
  // In the Android app (or the installed web app) it's a short welcome screen instead.
  if (!authUser && location.pathname === "/") return page(appMode ? <Welcome /> : <Landing />);

  // Signed-in visitors on auth pages go wherever they were originally heading.
  const afterAuth = <Navigate to={pendingDestination()} replace />;

  return (
    <Routes>
      <Route path="/login" element={authUser ? afterAuth : <Login />} />
      <Route path="/signup" element={authUser ? afterAuth : <Signup />} />
      <Route path="/id/:uid" element={<PublicGigId />} />
      <Route path="/privacy" element={page(<Privacy />)} />
      <Route path="/delete-account" element={page(<DeleteAccountPage />)} />
      <Route path="/onboarding" element={!authUser ? <Navigate to={signedOutOnPurpose() ? "/" : "/login"} replace /> : needsOnboarding ? <Onboarding /> : afterAuth} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={page(<ByRole worker={<WorkerJobs />} customer={<CustomerHome />} />)} />

        {/* Worker */}
        <Route path="my-work" element={page(<ByRole worker={<MyWork />} customer={<Navigate to="/jobs" replace />} />)} />

        {/* Customer */}
        <Route path="jobs" element={page(<ByRole worker={<Navigate to="/my-work" replace />} customer={<MyJobs />} />)} />
        <Route path="post" element={page(<ByRole worker={<Navigate to="/" replace />} customer={<PostJob />} />)} />
        <Route path="world" element={page(<GigWorld />)} />
        <Route path="world/new" element={page(<ByRole worker={<NewPost />} customer={<Navigate to="/world" replace />} />)} />
        <Route path="workers" element={<Navigate to="/world?tab=workers" replace />} />

        {/* Everyone */}
        <Route path="jobs/:jobId" element={page(<JobDetail />)} />
        <Route path="workers/:uid" element={page(<GigId />)} />
        <Route path="messages" element={page(<Messages />)} />
        <Route path="messages/:conversationId" element={page(<Messages />)} />
        <Route path="notifications" element={page(<Notifications />)} />
        <Route path="profile" element={page(<Profile />)} />
        <Route path="help" element={page(<Help />)} />

        {/* Addresses used by earlier versions of Saarthi */}
        <Route path="earnings" element={<Navigate to="/my-work" replace />} />
        <Route path="job-details" element={<LegacyJobRedirect />} />
        <Route path="job/:jobId" element={<LegacyJobIdRedirect />} />
        <Route path="employer/jobs" element={<Navigate to="/jobs" replace />} />
        <Route path="employer/messages" element={<Navigate to="/messages" replace />} />
        <Route path="employer/profile" element={<Navigate to="/profile" replace />} />
        <Route path="employer/gig-world" element={<Navigate to="/world" replace />} />
        <Route path="gig-world" element={<Navigate to="/world" replace />} />
        <Route path="requests" element={<Navigate to="/" replace />} />
        <Route path="settings" element={<Navigate to="/profile" replace />} />
        <Route path="public-profile" element={<Navigate to="/profile" replace />} />
        <Route path="payment" element={<Navigate to="/jobs" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

function LegacyJobRedirect() {
  const id = new URLSearchParams(useLocation().search).get("jobId");
  return <Navigate to={id ? `/jobs/${id}` : "/"} replace />;
}

function LegacyJobIdRedirect() {
  const { jobId } = useParams();
  return <Navigate to={`/jobs/${jobId}`} replace />;
}

/** The shareable link. Members see the in-app Gig ID; everyone else sees the public one. */
function PublicGigId() {
  const { uid } = useParams();
  const { authUser, me, needsOnboarding } = useAuth();
  if (authUser && me && !needsOnboarding) return <Navigate to={`/workers/${uid}`} replace />;
  return page(<GigId publicView />);
}
