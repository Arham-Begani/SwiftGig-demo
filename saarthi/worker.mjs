import { cycle } from "./lib/cloud.mjs";
import { setTimeout as sleep } from "node:timers/promises";
import "./preflight.mjs";
import { pool } from "./lib/store.mjs";
let running = true;
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    running = false;
  });
while (running) {
  try {
    if (!(await cycle())) await sleep(2000);
  } catch (error) {
    console.error("Queue unavailable", error.name);
    await sleep(5000);
  }
}
await pool().end();
