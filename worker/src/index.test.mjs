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

// Test 1: GET /admin serializes token safely for inline script (lines 24-42)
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

// Test 2: GET /admin avoids inline machine id interpolation in action handlers (lines 44-61)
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
  assert.doesNotMatch(html, /confirmRevoke\(this, \\\'/);
  assert.doesNotMatch(html, /saveNickname\(' \+ m\.machine_id \+ '\)/);
});

// Test 3: GET /admin renders delete button with confirmDelete handler
test("GET /admin renders delete button with confirmDelete handler", async () => {
  const token = "dev-admin-token";
  const response = await worker.fetch(
    new Request(`https://example.com/admin?token=${encodeURIComponent(token)}`),
    createEnv(token),
  );

  assert.equal(response.status, 200);

  const html = await response.text();

  assert.match(html, /onclick="confirmDelete\(this\)"/);
  assert.match(html, /data-machine-id="' \+ machineIdAttr \+ '"/);
  assert.doesNotMatch(html, /confirmDelete\(this, \'/);
});

// Test 4: POST /admin/delete without auth returns 401
test("POST /admin/delete without auth returns 401", async () => {
  const token = "dev-admin-token";
  const response = await worker.fetch(
    new Request("https://example.com/admin/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ machine_id: "test-id" }),
    }),
    createEnv(token),
  );

  assert.equal(response.status, 401);
  const json = await response.json();
  assert.deepEqual(json, { error: "unauthorized" });
});

// Test 5: POST /admin/delete removes machine from KV
test("POST /admin/delete removes machine from KV", async () => {
  const token = "dev-admin-token";
  const deleteCalls = [];

  const env = {
    LICENSE_KV: {
      get: async (key) => {
        if (key === "machine:test-delete-id") {
          return JSON.stringify({
            machine_id: "test-delete-id",
            status: "allowed",
            nickname: "",
            first_seen: "2024-01-01T00:00:00.000Z",
            last_seen: "2024-01-01T00:00:00.000Z",
          });
        }
        return null;
      },
      getWithMetadata: async () => ({ value: null, metadata: null }),
      put: async () => undefined,
      delete: async (key) => {
        deleteCalls.push(key);
      },
      list: async () => ({ keys: [], list_complete: true, cursor: "" }),
    },
    ADMIN_TOKEN: token,
    ADMIN_TOKEN_DEFAULT: "",
  };

  const response = await worker.fetch(
    new Request("https://example.com/admin/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({ machine_id: "test-delete-id" }),
    }),
    env,
  );

  assert.equal(response.status, 200);
  const json = await response.json();
  assert.deepEqual(json, { ok: true });
  assert.deepEqual(deleteCalls, ["machine:test-delete-id"]);
});

// Test 6: POST /admin/delete followed by POST /check recreates machine
test("POST /admin/delete followed by POST /check recreates machine", async () => {
  const token = "dev-admin-token";
  let machineExists = true;

  const env = {
    LICENSE_KV: {
      get: async (key) => {
        if (key === "machine:test-revive-id" && machineExists) {
          return JSON.stringify({
            machine_id: "test-revive-id",
            status: "allowed",
            nickname: "",
            first_seen: "2024-01-01T00:00:00.000Z",
            last_seen: "2024-01-01T00:00:00.000Z",
          });
        }
        return null;
      },
      getWithMetadata: async () => ({ value: null, metadata: null }),
      put: async () => undefined,
      delete: async () => {
        machineExists = false;
      },
      list: async () => ({ keys: [], list_complete: true, cursor: "" }),
    },
    ADMIN_TOKEN: token,
    ADMIN_TOKEN_DEFAULT: "",
  };

  // First, delete the machine
  const deleteResponse = await worker.fetch(
    new Request("https://example.com/admin/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({ machine_id: "test-revive-id" }),
    }),
    env,
  );

  assert.equal(deleteResponse.status, 200);

  // Then, call check endpoint which should re-register the machine
  const checkResponse = await worker.fetch(
    new Request("https://example.com/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        machine_id: "test-revive-id",
        machine_name: "Test Machine",
        timestamp: Date.now(),
      }),
    }),
    env,
  );

  assert.equal(checkResponse.status, 200);
  const checkJson = await checkResponse.json();
  assert.deepEqual(checkJson, { status: "allowed" });
});

// Test 7: POST /admin/delete for unknown machine returns 404
test("POST /admin/delete for unknown machine returns 404", async () => {
  const token = "dev-admin-token";

  const env = {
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

  const response = await worker.fetch(
    new Request("https://example.com/admin/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({ machine_id: "nonexistent-id" }),
    }),
    env,
  );

  assert.equal(response.status, 404);
  const json = await response.json();
  assert.deepEqual(json, { error: "not_found" });
});
