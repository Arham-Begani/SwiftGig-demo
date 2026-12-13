import { writeFileSync } from "node:fs";
import { messages, msg } from "../lib/messages.mjs";
import { langs } from "../lib/common.mjs";

let md =
  "# WhatsApp copy\n\nUse the same key across languages. The last column contains reply buttons in order. Area and worker lists are generated at runtime. Five ratings use a list. Outside the service window, use approved templates.\n";
for (const [lang, title] of Object.entries(langs)) {
  md += "\n## " + title + "\n\n| Key | Message | Replies |\n|---|---|---|\n";
  for (const key of Object.keys(messages)) {
    const { body, buttons } = msg(key, lang);
    let replies = buttons.map((x) => "[" + x.title + "]").join(" ");
    if (key === "area") replies = msg("list", lang).body + " · {areas}";
    if (key === "choose") replies = "[{name 1}] [{name 2}] [{name 3}]";
    if (key === "rate") replies = msg("list", lang).body + " · " + replies;
    md += "| " + key + " | " + body + " | " + replies + " |\n";
  }
}
writeFileSync(new URL("./messages.md", import.meta.url), md);
