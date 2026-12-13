// Exercise the production bundle on an ephemeral loopback port with no provider access.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
const require = createRequire(import.meta.url);
const socket = createServer();
await new Promise((resolve, reject) => socket.once("error", reject).listen(0, "127.0.0.1", resolve));
const { port } = socket.address();
await new Promise((resolve) => socket.close(resolve));
const origin = "https://saarthi.example";
const proc = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "-p", String(port)],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      PUBLIC_ORIGIN: origin,
      DATABASE_URL: "",
      WA_TOKEN: "",
      GEMINI_API_KEY: "",
      SAARTHI_DEMO: "1",
    },
  },
);
const base = "http://127.0.0.1:" + port;
try {
  for (let i = 0; i < 60; i++) {
    if (proc.exitCode !== null) throw Error("Server exited");
    try {
      await fetch(base + "/icon.svg", { signal: AbortSignal.timeout(1000) });
      break;
    } catch {
      await sleep(250);
    }
  }
  const nonces = new Set();
  for (const path of ["/family", "/admin"]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200);
    const csp = res.headers.get("content-security-policy");
    assert.ok(csp?.includes("frame-ancestors 'none'"));
    assert.ok(!csp.includes("unsafe-eval"));
    const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce);
    assert.ok((await res.text()).includes('nonce="' + nonce + '"'));
    nonces.add(nonce);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  }
  assert.equal(nonces.size, 2);
  for (const action of ["home", "simulate", "admin"]) {
    const res = await fetch(base + "/api/family/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json", origin, "x-saarthi": "1" },
      body: "{}",
    });
    assert.equal(res.status, 401);
    assert.match(res.headers.get("cache-control"), /no-store/);
  }
  console.log("Production smoke checks passed");
} finally {
  proc.kill();
}
