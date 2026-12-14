import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { LANGUAGES, t, useI18n } from "../../i18n";

export default function LaunchFilm() {
  const { lang } = useI18n();
  const video = useRef(null);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  function watch() {
    // Defer even the first media request until the viewer taps Play.
    const player = video.current;
    player.src = "/film/saarthi-v6.mp4";
    player.controls = true;
    setStarted(true);
    player.focus({ preventScroll: true });
    player.play().catch(() => {
      if (player.error) setFailed(true);
    });
  }

  return (
    <section id="watch" aria-labelledby="film-title" className="mx-auto w-full max-w-[1200px] scroll-mt-20 px-4 pb-12 sm:px-6 lg:px-8">
      <div className="grid items-center gap-6 rounded-[32px] bg-ink p-5 text-on-ink sm:p-8 lg:grid-cols-[0.84fr_1.6fr] lg:gap-10">
        <div className="sm:px-2">
          <p className="docket-label !text-on-ink/75">{t("How it works")} · 0:30</p>
          <h2 id="film-title" className="lp-h mt-3 font-display text-[36px] leading-tight sm:text-[48px]">{t("See how Suresh gets work.")}</h2>
          <p className="mt-3 text-sm text-on-ink/80">{t("Hindi audio · Captions in six languages")}</p>
        </div>
        <div className="relative isolate aspect-video overflow-hidden rounded-2xl bg-black shadow-card">
          <video ref={video} className="size-full" playsInline preload="none" poster="/film/cover.jpg"
            aria-labelledby="film-title" onError={() => setFailed(true)}>
            {LANGUAGES.map(({ code, name }) => (
              <track key={code} kind="captions" srcLang={code} label={name} default={code === lang} src={`/film/${code}.vtt`} />
            ))}
          </video>
          {!started && (
            <button type="button" onClick={watch} aria-label={t("Watch video")}
              className="group absolute inset-0 flex items-end justify-start rounded-2xl pb-[4%] pl-[19%] focus-visible:outline-offset-[-4px]">
              <span className="grid size-10 place-items-center rounded-full bg-accent-fill text-white shadow-pop transition-transform group-hover:scale-110 motion-reduce:transition-none sm:size-16">
                <Play aria-hidden="true" className="ml-1 size-6 fill-current" />
              </span>
            </button>
          )}
          {failed && <a href="/film/saarthi-v6.mp4" className="absolute inset-0 grid place-items-center bg-black/85 text-white underline">{t("Watch video")}</a>}
        </div>
      </div>
    </section>
  );
}
