// Where each screen's code comes from. Shared by the routes and by the shell, which
// fetches the screens in the tab bar ahead of time so tabs open at once.
export const pages = {
  workerJobs: () => import("../pages/worker/Jobs"),
  myWork: () => import("../pages/worker/MyWork"),
  customerHome: () => import("../pages/customer/Home"),
  myJobs: () => import("../pages/customer/MyJobs"),
  postJob: () => import("../pages/customer/PostJob"),
  gigWorld: () => import("../pages/world/GigWorld"),
  newPost: () => import("../pages/world/NewPost"),
  jobDetail: () => import("../pages/shared/JobDetail"),
  messages: () => import("../pages/shared/Messages"),
  profile: () => import("../pages/shared/Profile"),
  gigId: () => import("../pages/shared/GigId"),
  landing: () => import("../pages/Landing"),
  welcome: () => import("../pages/auth/Welcome"),
  notifications: () => import("../pages/shared/Notifications"),
  help: () => import("../pages/shared/Help"),
  privacy: () => import("../pages/shared/Privacy"),
  deleteAccount: () => import("../pages/shared/DeleteAccountPage"),
};

const LIKELY = {
  worker: ["workerJobs", "jobDetail", "messages", "myWork", "gigWorld", "profile", "newPost", "notifications", "gigId"],
  customer: ["customerHome", "jobDetail", "myJobs", "messages", "postJob", "gigWorld", "profile", "notifications", "gigId"],
};

/** Fetches the screens this person is likely to open next, one at a time. */
export async function preloadPages(role) {
  for (const name of LIKELY[role] || []) {
    try {
      await pages[name]();
    } catch {
      return; // offline or a new release: the real visit will deal with it
    }
  }
}
