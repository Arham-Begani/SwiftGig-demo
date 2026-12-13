import { BadgeCheck, Star, MapPin, Languages } from "lucide-react";
import { date, langs } from "../lib/common.mjs";
export function Logo() {
  return (
    <a className="logo" href="/family">
      <img src="/icon.svg" alt="" width="35" height="35" />
      Saarthi
    </a>
  );
}
export function Avatar({ person: p, size = 56 }) {
  const box = { width: size, height: size };
  if (typeof p.avatar === "string") return <img className="face" src={p.avatar} style={box} alt="" />;
  return (
    <span
      className="face"
      style={
        typeof p.avatar === "number"
          ? {
              ...box,
              backgroundImage: "url(/people.webp)",
              backgroundPosition: (p.avatar % 2) * 100 + "% " + Math.floor(p.avatar / 2) * 100 + "%",
            }
          : box
      }
    >
      {p.avatar == null && p.name[0]}
    </span>
  );
}
export function Badge({ p }) {
  return (
    <span className="badge">
      <BadgeCheck size={16} />
      {p.level}
    </span>
  );
}
export function Rating({ p }) {
  return (
    p.rating > 0 && (
      <span className="rating">
        <Star size={15} fill="currentColor" /> {p.rating}
      </span>
    )
  );
}
export function Photos({ p }) {
  return (
    <div className="photos">
      {p.photos.map((src, i) => (
        <a key={src} href={src} target="_blank" rel="noreferrer">
          <img alt={p.trades[0] + " " + (i + 1)} loading="lazy" src={src} />
        </a>
      ))}
    </div>
  );
}
export function Worker({ p, children, t = (x) => x }) {
  return (
    <section className="panel worker">
      <div className="row">
        <Avatar person={p} size={68} />
        <div className="grow">
          <h3>{p.name}</h3>
          <div className="row flex-wrap">
            <Badge p={p} />
            <Rating p={p} />
          </div>
        </div>
        {children}
      </div>
      <p className="record">
        <strong>{p.near}</strong> {t("near")} {p.target || p.area}
      </p>
      <div className="fine">
        <MapPin size={16} />
        {p.distance} km · {t("since")} {date(p.created)}
      </div>
      <div className="fine">
        <Languages size={16} />
        {p.langs.map((l) => langs[l]).join(" · ")}
      </div>
      <Photos p={p} />
    </section>
  );
}
