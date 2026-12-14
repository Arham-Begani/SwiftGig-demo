import { useState } from "react";
import { Plus, Share2 } from "lucide-react";
import { t, tn } from "../i18n";
import { useWorkerPosts } from "../lib/queries";
import { Button, ButtonLink, Section } from "./ui";
import { PostViewer, ShareSheet, WorkWall } from "./gigworld";

/** The worker's own Gig ID tools on the Profile page: share it, and their work wall. */
export function MyGigId({ me }) {
  const posts = useWorkerPosts(me.uid);
  const [viewing, setViewing] = useState(null);
  const [sharing, setSharing] = useState(false);
  const respect = posts.data.reduce((s, p) => s + p.respectCount, 0);

  return (
    <Section
      title={t("Your work profile")}
      hint={posts.data.length ? `${tn(posts.data.length, "{n} post", "{n} posts")} · ${tn(respect, "{n} like", "{n} likes")}` : undefined}
    >
      <p className="mb-4 text-[15px] text-ink-2">
        {t("Send customers your photos and reviews. They can open the link without the app.")}
      </p>
      <div className="mb-5 flex flex-wrap gap-2">
        <Button icon={Share2} onClick={() => setSharing(true)}>{t("Share my profile")}</Button>
        <ButtonLink to="/world/new" variant="secondary" icon={Plus}>{t("Post work")}</ButtonLink>
        <ButtonLink to={`/workers/${me.uid}`} variant="ghost">{t("View my profile")}</ButtonLink>
      </div>
      <WorkWall posts={posts.data} onOpen={setViewing} emptyText={t("Post photos of your work. Customers trust what they can see.")} />
      <PostViewer post={viewing} onClose={() => setViewing(null)} />
      <ShareSheet open={sharing} onClose={() => setSharing(false)} workerId={me.uid} name={me.name} mine />
    </Section>
  );
}
