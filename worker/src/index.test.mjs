import assert from "node:assert/strict";
import test from "node:test";

import worker from "./index.ts";

function createEnv(token) {
  return {
    LICENSE_KV: {
      get: async () => null,
      getWithMetadata: async () => ({ value: null, metadata: null }),
      put: async () => undefined,
      delete: async () => undefined,
      list: async () => ({ keys: [], list_complete: true, cursor: "" }),
    },
    ADMIN_TOKEN: token,
    ADMIN_TOKEN_DEFAULT: "",
  };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("GET /admin serializes token safely for inline script", async () => {
  const token = 'admin"token\\with</script>\u2028\u2029&chars';
  const response = await worker.fetch(
    new Request(`https://example.com/admin?token=${encodeURIComponent(token)}`),
    createEnv(token),
  );

  assert.equal(response.status, 200);

  const html = await response.text();
  const expectedLiteral = JSON.stringify(token)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

  assert.match(html, new RegExp(`const TOKEN = ${escapeRegExp(expectedLiteral)};`));
  assert.doesNotMatch(html, /const TOKEN = ".*&quot;.*";/);
  assert.doesNotMatch(html, /<\/script><\/script>/);
});

test("GET /admin avoids inline machine id interpolation in action handlers", async () => {
  const token = "dev-admin-token";
  const response = await worker.fetch(
    new Request(`https://example.com/admin?token=${encodeURIComponent(token)}`),
    createEnv(token),
  );

  assert.equal(response.status, 200);

  const html = await response.text();

  assert.match(html, /onclick="confirmRevoke\(this\)"/);
  assert.match(html, /onclick="unrevoke\(this\)"/);
  assert.match(html, /onclick="saveNickname\(this\)"/);
  assert.match(html, /data-machine-id="' \+ machineIdAttr \+ '"/);
  assert.doesNotMatch(html, /confirmRevoke\(this, \\\\'/);
  assert.doesNotMatch(html, /saveNickname\(' \+ m\.machine_id \+ '\)/);
});
