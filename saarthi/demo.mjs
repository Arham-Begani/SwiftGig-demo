import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const child = spawn(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "dev",
    "--webpack",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3327",
  ],
  { stdio: "inherit", env: { ...process.env, SAARTHI_DEMO: "1", NEXT_TELEMETRY_DISABLED: "1" } },
);
console.log("Family demo at http://127.0.0.1:3327/family");
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
