/**
 * PhantastLab License Worker
 * Cloudflare Worker handling license check API and admin dashboard.
 */

// ── Types ────────────────────────────────────────────────────────────────────

interface Env {
  LICENSE_KV: KVNamespace;
  ADMIN_TOKEN: string;
  ADMIN_TOKEN_DEFAULT: string;
}

interface MachineRecord {
  machine_id: string;
  status: "allowed" | "revoked";
  nickname: string;
  first_seen: string;
  last_seen: string;
}

interface CheckRequest {
  machine_id: string;
  timestamp: number;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getAdminToken(env: Env): string {
  return env.ADMIN_TOKEN || env.ADMIN_TOKEN_DEFAULT || "dev-admin-token-change-me";
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html;charset=UTF-8" },
  });
}

function serializeJsString(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Check rate limit using KV. Returns true if rate limited. */
async function isRateLimited(
  kv: KVNamespace,
  key: string,
  limit: number,
): Promise<boolean> {
  const now = Date.now();
  const windowMs = 3600_000; // 1 hour
  const raw = await kv.get(`rl:${key}`);
  let count = 0;
  let windowStart = now - windowMs;

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { count: number; windowStart: number };
      count = parsed.count;
      windowStart = parsed.windowStart;
    } catch {
      count = 0;
    }
  }

  // Reset window if expired
  if (now - windowStart > windowMs) {
    count = 0;
    windowStart = now;
  }

  count++;

  await kv.put(`rl:${key}`, JSON.stringify({ count, windowStart }), {
    expirationTtl: 3600,
  });

  return count > limit;
}

/** Parse Bearer token from Authorization header. */
function extractBearerToken(req: Request): string | null {
  const auth = req.headers.get("Authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  return auth.slice(7);
}

// ── Rate Limit Key Extraction ────────────────────────────────────────────────

/** Get client IP from Cloudflare headers or fallback. */
function getClientIP(req: Request): string {
  return req.headers.get("CF-Connecting-IP") || "unknown";
}

// ── Admin Page HTML ──────────────────────────────────────────────────────────

function renderAdminPage(token: string): string {
  const tokenLiteral = serializeJsString(token);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>PhantastLab License Admin</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    background: #121415;
    color: #E8EAED;
    min-height: 100vh;
    padding: 32px 24px;
  }
  .container { max-width: 1100px; margin: 0 auto; }
  h1 {
    font-size: 24px;
    font-weight: 600;
    margin-bottom: 8px;
    color: #E8EAED;
  }
  .subtitle {
    font-size: 13px;
    color: #9ca3af;
    margin-bottom: 32px;
    font-family: 'Consolas', 'Courier New', monospace;
    text-transform: uppercase;
    letter-spacing: 1px;
  }
  .card {
    background: #1a1d21;
    border: 1px solid #2a2e33;
    border-radius: 8px;
    padding: 20px;
    margin-bottom: 20px;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 16px;
    margin-bottom: 24px;
  }
  .stat-box {
    background: #1a1d21;
    border: 1px solid #2a2e33;
    border-radius: 8px;
    padding: 16px;
    text-align: center;
  }
  .stat-box .value {
    font-size: 28px;
    font-weight: 700;
    color: #00B884;
  }
  .stat-box .label {
    font-size: 11px;
    color: #9ca3af;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-top: 4px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th {
    text-align: left;
    padding: 12px 10px;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: #9ca3af;
    border-bottom: 1px solid #2a2e33;
    font-family: 'Consolas', 'Courier New', monospace;
  }
  td {
    padding: 12px 10px;
    border-bottom: 1px solid #2a2e33;
    font-size: 13px;
    vertical-align: middle;
  }
  tr:hover { background: rgba(255,255,255,0.02); }
  .badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .badge-allowed { background: rgba(0,184,132,0.15); color: #00B884; }
  .badge-revoked { background: rgba(239,68,68,0.15); color: #ef4444; }
  .btn {
    padding: 5px 12px;
    border: 1px solid #2a2e33;
    border-radius: 4px;
    background: transparent;
    color: #9ca3af;
    font-size: 11px;
    cursor: pointer;
    margin-right: 4px;
    transition: all 0.15s;
  }
  .btn:hover { border-color: #00B884; color: #00B884; }
  .btn-danger:hover { border-color: #ef4444; color: #ef4444; }
  .btn-confirm {
    border-color: #ef4444;
    color: #ef4444;
    background: rgba(239,68,68,0.1);
  }
  .btn-confirm:hover { background: #ef4444; color: #fff; }
  .btn-delete svg { vertical-align: middle; }
  .nickname-input {
    background: #121415;
    border: 1px solid #2a2e33;
    border-radius: 4px;
    color: #E8EAED;
    padding: 4px 8px;
    font-size: 12px;
    width: 110px;
    outline: none;
    transition: border-color 0.15s;
  }
  .nickname-input:focus { border-color: #00B884; }
  .nickname-input::placeholder { color: #555; }
  .nickname-save-btn {
    background: #00B884;
    border: none;
    border-radius: 4px;
    color: #121415;
    padding: 4px 8px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    margin-left: 4px;
    transition: background 0.15s;
  }
  .nickname-save-btn:hover { background: #00d69a; }
  .actions-cell { white-space: nowrap; }
  .empty-state {
    text-align: center;
    padding: 40px;
    color: #9ca3af;
    font-size: 14px;
  }
  .refresh-btn {
    padding: 6px 16px;
    background: transparent;
    border: 1px solid #2a2e33;
    border-radius: 4px;
    color: #9ca3af;
    cursor: pointer;
    font-size: 12px;
    float: right;
    transition: all 0.15s;
  }
  .refresh-btn:hover { border-color: #00B884; color: #00B884; }
  .monospace { font-family: 'Consolas', 'Courier New', monospace; font-size: 12px; }
</style>
</head>
<body>
<div class="container">
  <h1>PhantastLab License Admin</h1>
  <p class="subtitle">Machine Management Dashboard</p>

  <div class="stats" id="stats"></div>

  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <span style="font-size:13px;font-weight:600">Registered Machines</span>
      <button class="refresh-btn" onclick="loadMachines()">&#x21bb; Refresh</button>
    </div>
    <table>
      <thead>
        <tr>
          <th>Nickname</th>
          <th>Machine ID</th>
          <th>First Seen</th>
          <th>Last Check</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody id="machine-table-body">
        <tr><td colspan="6" class="empty-state">Loading...</td></tr>
      </tbody>
    </table>
  </div>
</div>

<script>
const TOKEN = ${tokenLiteral};
const API_BASE = "";

async function api(path, method, body) {
  const opts = {
    method,
    headers: {
      "Authorization": "Bearer " + TOKEN,
      "Content-Type": "application/json"
    }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API_BASE + path, opts);
  return res;
}

function formatDate(iso) {
  if (!iso) return "\u2014";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function timeAgo(iso) {
  if (!iso) return "\u2014";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return mins + "m ago";
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + "h ago";
  const days = Math.floor(hrs / 24);
  return days + "d ago";
}

function esc(str) {
  const el = document.createElement("span");
  el.textContent = str;
  return el.innerHTML;
}

function escAttr(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function loadMachines() {
  const res = await api("/admin/machines", "GET");
  if (!res.ok) {
    document.getElementById("machine-table-body").innerHTML =
      '<tr><td colspan="6" class="empty-state" style="color:#ef4444">Failed to load machines</td></tr>';
    return;
  }
  const data = await res.json();
  const machines = data.machines || [];

  // Stats
  const total = machines.length;
  const allowed = machines.filter(m => m.status === "allowed").length;
  const revoked = total - allowed;
  document.getElementById("stats").innerHTML =
    '<div class="stat-box"><div class="value">' + total + '</div><div class="label">Total Machines</div></div>' +
    '<div class="stat-box"><div class="value">' + allowed + '</div><div class="label">Active</div></div>' +
    '<div class="stat-box"><div class="value">' + revoked + '</div><div class="label">Revoked</div></div>';

  if (machines.length === 0) {
    document.getElementById("machine-table-body").innerHTML =
      '<tr><td colspan="6" class="empty-state">No machines registered yet</td></tr>';
    return;
  }

  // Sort: allowed first, then by last_seen descending
  machines.sort((a, b) => {
    if (a.status === "allowed" && b.status !== "allowed") return -1;
    if (a.status !== "allowed" && b.status === "allowed") return 1;
    return new Date(b.last_seen) - new Date(a.last_seen);
  });

  let html = "";
  for (const m of machines) {
    const badgeClass = m.status === "allowed" ? "badge-allowed" : "badge-revoked";
    const machineId = String(m.machine_id || "");
    const machineIdAttr = escAttr(machineId);
    const mid = esc(machineId.substring(0, 8)) + "...";
    const nick = escAttr(m.nickname || "");
    const actionBtn = m.status === "allowed"
      ? '<button class="btn btn-danger" data-machine-id="' + machineIdAttr + '" onclick="confirmRevoke(this)">Revoke</button>'
      : '<button class="btn" data-machine-id="' + machineIdAttr + '" onclick="unrevoke(this)">Unrevoke</button>';
    const deleteBtn = '<button class="btn btn-danger btn-delete" data-machine-id="' + machineIdAttr + '" onclick="confirmDelete(this)"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4h10M5 4V2.5h4V4M6 6.5v3.5M8 6.5v3.5M3.5 4l.5 8h6l.5-8"/></svg></button>';

    html += '<tr>' +
      '<td>' +
        '<input class="nickname-input" data-machine-id="' + machineIdAttr + '" placeholder="Set name..." value="' + nick + '">' +
        '<button class="nickname-save-btn" data-machine-id="' + machineIdAttr + '" onclick="saveNickname(this)">Save</button>' +
      '</td>' +
      '<td class="monospace" title="' + machineIdAttr + '">' + mid + '</td>' +
      '<td>' + formatDate(m.first_seen) + '</td>' +
      '<td title="' + esc(m.last_seen || '') + '">' + timeAgo(m.last_seen) + '</td>' +
      '<td><span class="badge ' + badgeClass + '">' + esc(m.status) + '</span></td>' +
      '<td class="actions-cell">' + actionBtn + deleteBtn + '</td>' +
    '</tr>';
  }
  document.getElementById("machine-table-body").innerHTML = html;
}

async function confirmRevoke(btn) {
  const machineId = btn.dataset.machineId;
  if (!machineId) return;
  if (btn.dataset.confirming === "true") {
    await revoke(machineId);
    return;
  }
  btn.dataset.confirming = "true";
  const origText = btn.textContent;
  btn.textContent = "Confirm?";
  btn.className = "btn btn-confirm";
  setTimeout(() => {
    btn.dataset.confirming = "false";
    btn.textContent = origText;
    btn.className = "btn btn-danger";
  }, 3000);
}

async function confirmDelete(btn) {
  const machineId = btn.dataset.machineId;
  if (!machineId) return;
  if (btn.dataset.confirming === "true") {
    await deleteMachine(machineId);
    return;
  }
  btn.dataset.confirming = "true";
  const origHTML = btn.innerHTML;
  btn.innerHTML = "✕";
  btn.className = "btn btn-confirm";
  setTimeout(() => {
    btn.dataset.confirming = "false";
    btn.innerHTML = origHTML;
    btn.className = "btn btn-danger btn-delete";
  }, 3000);
}

async function revoke(machineId) {
  await api("/admin/revoke", "POST", { machine_id: machineId });
  loadMachines();
}

async function deleteMachine(machineId) {
  await api("/admin/delete", "POST", { machine_id: machineId });
  loadMachines();
}

async function unrevoke(btn) {
  const machineId = btn.dataset.machineId;
  if (!machineId) return;
  await api("/admin/unrevoke", "POST", { machine_id: machineId });
  loadMachines();
}

async function saveNickname(btn) {
  const machineId = btn.dataset.machineId;
  if (!machineId) return;
  const input = btn.parentElement ? btn.parentElement.querySelector('.nickname-input') : null;
  const nickname = input ? input.value : '';
  await api("/admin/nickname", "POST", { machine_id: machineId, nickname: nickname });
  loadMachines();
}

loadMachines();
</script>
</body>
</html>`;
}

// ── Route Handlers ───────────────────────────────────────────────────────────

/** POST /check — License check with auto-registration and anti-replay. */
async function handleCheck(req: Request, env: Env): Promise<Response> {
  // Rate limit: 100/hr per machine_id
  const body = await req.json<CheckRequest>();
  if (!body.machine_id || !body.timestamp) {
    return jsonResponse({ status: "revoked" }, 400);
  }

  const rlKey = `check:${body.machine_id}`;
  if (await isRateLimited(env.LICENSE_KV, rlKey, 100)) {
    return jsonResponse({ status: "revoked" }, 429);
  }

  // Anti-replay: reject if timestamp >60s old
  const now = Date.now();
  const diff = Math.abs(now - body.timestamp);
  if (diff > 60_000) {
    return jsonResponse({ status: "revoked" }, 403);
  }

  // Lookup or auto-register
  const existing = await env.LICENSE_KV.get(`machine:${body.machine_id}`);
  let record: MachineRecord;

  if (existing) {
    record = JSON.parse(existing) as MachineRecord;
    record.last_seen = new Date().toISOString();
  } else {
    // Auto-register new machine as "allowed"
    record = {
      machine_id: body.machine_id,
      status: "allowed",
      nickname: "",
      first_seen: new Date().toISOString(),
      last_seen: new Date().toISOString(),
    };
  }

  await env.LICENSE_KV.put(`machine:${body.machine_id}`, JSON.stringify(record));

  return jsonResponse({ status: record.status });
}

/** GET /admin — Serve admin page. */
async function handleAdminPage(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  const adminToken = getAdminToken(env);
  if (!token || token !== adminToken) {
    return new Response("Unauthorized", { status: 401 });
  }

  return htmlResponse(renderAdminPage(token));
}

/** Verify admin auth for API endpoints. */
function verifyAdminAuth(req: Request, env: Env): boolean {
  const token = extractBearerToken(req);
  return token === getAdminToken(env);
}

/** GET /admin/machines — List all machines. */
async function handleAdminMachines(req: Request, env: Env): Promise<Response> {
  // Rate limit: 20/hr per IP
  const ip = getClientIP(req);
  if (await isRateLimited(env.LICENSE_KV, `admin:${ip}`, 20)) {
    return jsonResponse({ error: "rate_limited" }, 429);
  }

  if (!verifyAdminAuth(req, env)) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  // List all keys with "machine:" prefix
  const list = await env.LICENSE_KV.list({ prefix: "machine:" });
  const machines: MachineRecord[] = [];

  for (const key of list.keys) {
    const raw = await env.LICENSE_KV.get(key.name);
    if (raw) {
      machines.push(JSON.parse(raw) as MachineRecord);
    }
  }

  // Handle pagination if KV list is paginated
  let cursor = list.list_complete ? null : list.cursor;
  while (cursor) {
    const nextList = await env.LICENSE_KV.list({ prefix: "machine:", cursor });
    for (const key of nextList.keys) {
      const raw = await env.LICENSE_KV.get(key.name);
      if (raw) {
        machines.push(JSON.parse(raw) as MachineRecord);
      }
    }
    cursor = nextList.list_complete ? null : nextList.cursor;
  }

  return jsonResponse({ machines });
}

/** POST /admin/revoke — Revoke a machine. */
async function handleRevoke(req: Request, env: Env): Promise<Response> {
  const ip = getClientIP(req);
  if (await isRateLimited(env.LICENSE_KV, `admin:${ip}`, 20)) {
    return jsonResponse({ error: "rate_limited" }, 429);
  }

  if (!verifyAdminAuth(req, env)) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  const body = await req.json<{ machine_id: string }>();
  if (!body.machine_id) {
    return jsonResponse({ error: "invalid" }, 400);
  }

  const raw = await env.LICENSE_KV.get(`machine:${body.machine_id}`);
  if (!raw) {
    return jsonResponse({ error: "not_found" }, 404);
  }

  const record = JSON.parse(raw) as MachineRecord;
  record.status = "revoked";
  await env.LICENSE_KV.put(`machine:${body.machine_id}`, JSON.stringify(record));

  return jsonResponse({ ok: true });
}

/** POST /admin/unrevoke — Unrevoke a machine. */
async function handleUnrevoke(req: Request, env: Env): Promise<Response> {
  const ip = getClientIP(req);
  if (await isRateLimited(env.LICENSE_KV, `admin:${ip}`, 20)) {
    return jsonResponse({ error: "rate_limited" }, 429);
  }

  if (!verifyAdminAuth(req, env)) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  const body = await req.json<{ machine_id: string }>();
  if (!body.machine_id) {
    return jsonResponse({ error: "invalid" }, 400);
  }

  const raw = await env.LICENSE_KV.get(`machine:${body.machine_id}`);
  if (!raw) {
    return jsonResponse({ error: "not_found" }, 404);
  }

  const record = JSON.parse(raw) as MachineRecord;
  record.status = "allowed";
  await env.LICENSE_KV.put(`machine:${body.machine_id}`, JSON.stringify(record));

  return jsonResponse({ ok: true });
}

/** POST /admin/nickname — Set machine nickname. */
async function handleNickname(req: Request, env: Env): Promise<Response> {
  const ip = getClientIP(req);
  if (await isRateLimited(env.LICENSE_KV, `admin:${ip}`, 20)) {
    return jsonResponse({ error: "rate_limited" }, 429);
  }

  if (!verifyAdminAuth(req, env)) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  const body = await req.json<{ machine_id: string; nickname: string }>();
  if (!body.machine_id) {
    return jsonResponse({ error: "invalid" }, 400);
  }

  const raw = await env.LICENSE_KV.get(`machine:${body.machine_id}`);
  if (!raw) {
    return jsonResponse({ error: "not_found" }, 404);
  }

  const record = JSON.parse(raw) as MachineRecord;
  record.nickname = (body.nickname || "").substring(0, 50); // Cap at 50 chars
  await env.LICENSE_KV.put(`machine:${body.machine_id}`, JSON.stringify(record));

  return jsonResponse({ ok: true });
}

/** POST /admin/delete — Delete a machine record. */
async function handleDelete(req: Request, env: Env): Promise<Response> {
  const ip = getClientIP(req);
  if (await isRateLimited(env.LICENSE_KV, `admin:${ip}`, 20)) {
    return jsonResponse({ error: "rate_limited" }, 429);
  }

  if (!verifyAdminAuth(req, env)) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  const body = await req.json<{ machine_id: string }>();
  if (!body.machine_id) {
    return jsonResponse({ error: "invalid" }, 400);
  }

  const raw = await env.LICENSE_KV.get(`machine:${body.machine_id}`);
  if (!raw) {
    return jsonResponse({ error: "not_found" }, 404);
  }

  await env.LICENSE_KV.delete(`machine:${body.machine_id}`);

  return jsonResponse({ ok: true });
}

// ── Router ───────────────────────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method;

    // CORS preflight
    if (method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    try {
      // Route: POST /check
      if (url.pathname === "/check" && method === "POST") {
        return await handleCheck(request, env);
      }

      // Route: GET /admin (HTML page)
      if (url.pathname === "/admin" && method === "GET") {
        return await handleAdminPage(request, env);
      }

      // Route: GET /admin/machines
      if (url.pathname === "/admin/machines" && method === "GET") {
        return await handleAdminMachines(request, env);
      }

      // Route: POST /admin/revoke
      if (url.pathname === "/admin/revoke" && method === "POST") {
        return await handleRevoke(request, env);
      }

      // Route: POST /admin/unrevoke
      if (url.pathname === "/admin/unrevoke" && method === "POST") {
        return await handleUnrevoke(request, env);
      }

      // Route: POST /admin/nickname
      if (url.pathname === "/admin/nickname" && method === "POST") {
        return await handleNickname(request, env);
      }

      // Route: POST /admin/delete
      if (url.pathname === "/admin/delete" && method === "POST") {
        return await handleDelete(request, env);
      }

      // 404 for everything else
      return new Response("Not Found", { status: 404 });
    } catch (err) {
      // Generic error — no details leaked to client
      return new Response(null, { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;
