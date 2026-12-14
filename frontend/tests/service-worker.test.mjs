import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const code = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const origin = "https://saarthi.works";

function browser() {
  const handlers = {};
  let shell = "old homepage";
  const self = {
    location: { origin },
    addEventListener(type, listener) { handlers[type] = listener; },
  };
  const caches = {
    async match(key) {
      if (key === "/") return new Response(shell);
    },
    async open() {
      return { async put(key, res) { if (key === "/") shell = await res.text(); } };
    },
  };
  const fetch = async ({ url }) => {
    const path = new URL(url).pathname;
    if (path === "/offline") throw new TypeError("offline");
    return new Response(path === "/" ? "new homepage" : "profile");
  };
  runInNewContext(code, { self, caches, fetch, URL, Response });
  return async (path) => {
    let response;
    const pending = [];
    handlers.fetch({
      request: { mode: "navigate", method: "GET", url: origin + path },
      respondWith(promise) { response = promise; },
      waitUntil(promise) { pending.push(promise); },
    });
    const body = await (await response).text();
    await Promise.all(pending);
    return body;
  };
}

test("returning visitors see the latest homepage and keep it for offline visits", async () => {
  const visit = browser();
  assert.equal(await visit("/offline"), "old homepage");
  assert.equal(await visit("/"), "new homepage");
  assert.equal(await visit("/offline"), "new homepage");
});

test("profile navigation gets its own response without replacing the offline homepage", async () => {
  const visit = browser();
  assert.equal(await visit("/id/suresh"), "profile");
  assert.equal(await visit("/offline"), "old homepage");
});
