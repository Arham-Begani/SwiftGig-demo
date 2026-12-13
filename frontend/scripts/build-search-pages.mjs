import { readFileSync, writeFileSync } from "node:fs";

const dist = new URL("../dist/", import.meta.url);
const html = readFileSync(new URL("index.html", dist), "utf8");
const head = /<!-- saarthi-metadata:start -->[\s\S]*?<!-- saarthi-metadata:end -->/;
if (!head.test(html)) throw new Error("Homepage metadata delimiters missing from build");
const homeUrl = "https://saarthi.works";
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const tag = (attribute, name, value) => `<meta ${attribute}="${name}" content="${escape(value)}" />`;

function render({ file, title, description, image, alt, canonical, indexable }) {
  const og = (name, value) => tag("property", `og:${name}`, value);
  const twitter = (name, value) => tag("name", `twitter:${name}`, value);
  const metadata = [
    `<title>${escape(title)}</title>`,
    tag("name", "description", description),
    tag("name", "robots", indexable ? "max-image-preview:large" : "noindex"),
    ...(canonical ? [`<link rel="canonical" href="${canonical}" />`, og("url", canonical)] : []),
    og("type", "website"), og("site_name", "Saarthi"), og("locale", "en_IN"),
    og("title", title), og("description", description),
    og("image", image), og("image:type", "image/jpeg"), og("image:width", "1200"),
    og("image:height", "630"), og("image:alt", alt),
    twitter("card", "summary_large_image"), twitter("title", title),
    twitter("description", description), twitter("image", image), twitter("image:alt", alt),
  ].join("\n    ");
  const fallback = `<noscript><main><h1>${escape(title)}</h1><p>${escape(description)}</p><p>Enable JavaScript to use Saarthi.</p></main></noscript>`;
  writeFileSync(new URL(file, dist), html.replace(head, () => metadata).replace(/<noscript>[\s\S]*?<\/noscript>/, () => fallback));
}

// Keep shared profile cards generic: no worker names, ratings or photos in metadata.
render({
  file: "share-gig-id.html", title: "Saarthi Gig ID | Proof of Skilled Work",
  description: "See a worker's completed jobs and customer feedback in a shareable Saarthi work profile.",
  image: `${homeUrl}/icons/share-gig-id-v1.jpg`, alt: "Carpentry in progress next to the words Proof of skilled work.",
  indexable: false,
});
render({
  file: "search-privacy.html", title: "Privacy Policy | Saarthi",
  description: "Learn how Saarthi handles account information, job records and public Gig IDs.",
  image: `${homeUrl}/icons/share-home-v1.jpg`, alt: "A carpenter at work next to the words Your work. Your proof.",
  canonical: `${homeUrl}/privacy`, indexable: true,
});
