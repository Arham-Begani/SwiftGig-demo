import { t } from "../i18n";

/**
 * Suresh, the sample worker on the landing page. The landing page shares his
 * Gig ID as saarthi.works/id/suresh, so that link opens this profile instead of
 * looking him up in Firestore (where he doesn't exist).
 */
export const SURESH = {
  uid: "suresh-demo",
  name: "Suresh Yadav",
  photo: null,
  role: "worker",
  skills: ["Carpenter", "Painter"],
  rating: 4.9,
  totalRatings: 112,
  completedGigs: 128,
  rate: 450,
  available: true,
  createdAt: new Date(Date.now() - 2.2 * 365 * 864e5),
};

/** The public link the landing page shows for Suresh. */
export const SURESH_LINK_ID = "suresh";

export const isDemoWorker = (uid) => uid === SURESH_LINK_ID || uid === SURESH.uid;

/** The most recent date with this day and month that isn't in the future. */
function lastDate(month, day) {
  const now = new Date();
  const d = new Date(now.getFullYear(), month, day, 12);
  if (d > now) d.setFullYear(d.getFullYear() - 1);
  return d;
}

/** Everything the Gig ID page needs for Suresh, matching the landing page. */
export function demoGigId() {
  return {
    worker: SURESH,
    // Same figures as the landing page's Gig ID section.
    stats: { respect: 342, postCount: 46, verifiedPhotos: 46 },
    reviews: [
      { id: "d1", createdAt: lastDate(10, 26), jobTitle: t("Teak dining table for six"), service: "Carpenter", employerName: "Priya", rating: 5 },
      { id: "d2", createdAt: lastDate(10, 14), jobTitle: t("Wardrobe hinges and sliding doors"), service: "Carpenter", employerName: "Rohan", rating: 5 },
      { id: "d3", createdAt: lastDate(10, 2), jobTitle: t("Kitchen shelves, polished"), service: "Carpenter", employerName: "Sara", rating: 4 },
    ],
    posts: [
      {
        id: "dp2",
        trade: "Carpenter",
        area: "Andheri West",
        thumb: "/landing/table.webp",
        full: "/landing/table.webp",
        ratio: 4 / 3,
        caption: t("Teak dining table for six"),
        verified: true,
        jobRating: 5,
        respectCount: 31,
        timestamp: new Date(Date.now() - 6 * 3600e3),
      },
      {
        id: "dp1",
        trade: "Carpenter",
        area: "Andheri West",
        thumb: "/landing/shelf.webp",
        full: "/landing/shelf.webp",
        ratio: 4 / 3,
        caption: t("Three teak shelves, fixed into the wall. Each holds 40 kg."),
        verified: true,
        jobRating: 5,
        respectCount: 48,
        timestamp: new Date(Date.now() - 2 * 3600e3),
      },
    ],
  };
}
