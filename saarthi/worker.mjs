import { cycle } from "./lib/cloud.mjs";
import { setTimeout as sleep } from "node:timers/promises";
for (const key of [
  "DATABASE_URL",
  "PUBLIC_ORIGIN",
  "WA_VERSION",
  "WA_PHONE_ID",
  "WA_TOKEN",
  "GEMINI_API_KEY",
  "WA_TEMPLATE_RESUME",
  "WA_TEMPLATE_WEEKLY",
  "WA_TEMPLATE_TOP",
]) {
  if (!process.env[key] || process.env.SAARTHI_DEMO === "1")
    throw new Error("Check live configuration: " + key);
}
while (true) {
  try {
    if (!(await cycle())) await sleep(2000);
  } catch (error) {
    console.error("Queue unavailable", error.name);
    await sleep(5000);
  }
}
