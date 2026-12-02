import { test } from "node:test";
import assert from "node:assert/strict";
const reply = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
test("CSRF rejection refreshes token and retries the rejected mutation once", async () => {
  let tokens = 0,
    mutations = 0;
  const original = global.fetch;
  global.fetch = async (path, options) => {
    if (path === "/api/auth/csrf")
      return reply({ csrf_token: `token-${++tokens}` });
    mutations++;
    assert.equal(options.headers.get("X-CSRF-Token"), `token-${tokens}`);
    return mutations === 1
      ? reply({ code: "csrf_failed", error: "Session expired" }, 403)
      : reply({ success: true });
  };
  try {
    const { api } = await import("../src/lib/api.js?refresh");
    assert.deepEqual(
      await api("/api/appointments", {
        method: "POST",
        body: { pet_name: "Pip" },
      }),
      { success: true },
    );
    assert.equal(tokens, 2);
    assert.equal(mutations, 2);
  } finally {
    global.fetch = original;
  }
});
test("ordinary failed mutations are never retried", async () => {
  let mutations = 0;
  const original = global.fetch;
  global.fetch = async (path) =>
    path === "/api/auth/csrf"
      ? reply({ csrf_token: "token" })
      : (mutations++, reply({ error: "Database unavailable" }, 503));
  try {
    const { api } = await import("../src/lib/api.js?failure");
    await assert.rejects(
      api("/api/appointments", { method: "POST", body: {} }),
      /Database unavailable/,
    );
    assert.equal(mutations, 1);
  } finally {
    global.fetch = original;
  }
});
test("persistent CSRF rejection stops after one retry", async () => {
  let mutations = 0;
  const original = global.fetch;
  global.fetch = async (path) =>
    path === "/api/auth/csrf"
      ? reply({ csrf_token: "token" })
      : (mutations++,
        reply({ code: "csrf_failed", error: "Session expired" }, 403));
  try {
    const { api } = await import("../src/lib/api.js?bounded");
    await assert.rejects(
      api("/api/appointments", { method: "POST", body: {} }),
      /Session expired/,
    );
    assert.equal(mutations, 2);
  } finally {
    global.fetch = original;
  }
});
