# Learnings - License Kill System

## Session: ses_29a437e87ffe2HpbCaFVDqf8ZK

### Codebase Context
- `requirements.txt` does NOT exist - only `requirements_build.txt`. Must CREATE requirements.txt.
- `src/main.py` killswitch at lines 20-21, QApplication at line 23. LicenseGuard inserts between.
- `killswitch_persistence.py` uses QSettings (PyQt6) - license_check.py must NOT follow this pattern.
- Existing killswitch uses `urllib.request` (stdlib). New LicenseGuard will use `requests` library.
- `worker/` directory does not exist yet.
- `src/core/` exists with `__init__.py`.

### Key Design Decisions
- `machineid.id()` returns opaque string already - no extra hashing needed.
- New machines are allowed by default until explicitly revoked.
- Cache duration: 7 days.
- Silent exit: `sys.exit(0)`, no error messages.
- Admin page: self-contained inline HTML/CSS/JS, dark theme.

## Session: LicenseGuard Creation

### Implementation Details
- Created src/core/license_check.py (157 lines)
- Package name is py-machineid (pip), imports as machineid, API is machineid.id()`n- LicenseResult is a @dataclass with ction and status fields
- Cache stored at %APPDATA%\PhantastLab\.license_cache (Windows) / ~/.phantastlab/.license_cache (others)
- Cache schema: {status: str, cached_at: ISO timestamp}`n- Timeouts: 5s connect, 10s read via equests.post(timeout=(5, 10))`n- Fail-open: network errors return PROCEED, no retry logic
- LSP diagnostics: clean (no errors)
- Verified: imports work, evaluate() returns PROCEED on network error, machine_id returns opaque UUID

## Session: Cloudflare Worker Deployment

### Worker Structure
- worker/package.json: wrangler 3.99+, @cloudflare/workers-types 4.x, typescript 5.7+
- worker/tsconfig.json: ES2022 target/module, bundler moduleResolution, workers-types
- worker/wrangler.toml: KV binding LICENSE_KV, ADMIN_TOKEN_DEFAULT for local dev
- worker/src/index.ts: ~400 lines, all endpoints + inline admin HTML

### Endpoints Implemented
- POST /check: auto-registers new machines, anti-replay (60s window), rate limit 100/hr per machine_id
- GET /admin?token=XXX: serves inline HTML admin dashboard, token verified before serving
- GET /admin/machines: returns JSON array of all registered machines
- POST /admin/revoke: sets status to "revoked", Bearer token auth
- POST /admin/unrevoke: sets status back to "allowed", Bearer token auth
- POST /admin/nickname: sets optional 50-char max nickname, Bearer token auth

### KV Schema
- Key pattern: machine:{machine_id} -> JSON {machine_id, status, nickname, first_seen, last_seen}
- Rate limit keys: rl:check:{machine_id} and rl:admin:{ip} with 1hr TTL

### Admin Page Design
- Dark theme matching PhantastLab: BG #121415, cards #1a1d21, accent #00B884, text #E8EAED
- Self-contained: ALL CSS/JS inline, no external dependencies
- Stats bar: Total / Active / Revoked machine counts
- Table columns: Nickname (editable) | Machine ID (truncated) | First Seen | Last Check (relative) | Status (badge) | Actions
- Revoke button requires confirmation click (3s timeout to revert)
- Nickname set via Enter key in input field

### Key Implementation Notes
- Rate limiting uses KV with JSON {count, windowStart} and expirationTtl: 3600
- Anti-replay: Math.abs(Date.now() - body.timestamp) > 60_000 rejects stale requests
- CORS headers on all JSON responses + OPTIONS preflight handler
- Machine list handles KV pagination (cursor-based)
- Errors: generic 500, no details leaked to client
- TypeScript compiles clean with 
px tsc --noEmit

### Deployment Steps (for user)
1. cd worker && npm install
2. 
px wrangler kv namespace create LICENSE_KV -> copy ID to wrangler.toml
3. 
px wrangler secret put ADMIN_TOKEN -> set production admin password
4. 
px wrangler deploy
5. Access admin at https://license.phantastlab.com/admin?token=YOUR_TOKEN

## LicenseGuard Integration (main.py)
- Date: 2026-04-07
- Pattern: Killswitch and license checks follow identical if X: sys.exit(0) pattern before QApplication creation
- LicenseGuard() uses default worker_url (https://license.phantastlab.com), no args needed
- evaluate() is synchronous (blocking HTTP call) — runs before event loop starts
- Fail-open: network errors return PROCEED, only explicit 'revoked' server response triggers EXIT
- Import placed after killswitch import, check placed after killswitch block — both exit before QApplication



## E2E Test Verification (Task 5)
- Date: 2026-04-07
- All 5 tests PASSED without any source modifications
- Test 1: Import of LicenseGuard, get_machine_id, LicenseResult - PASS
- Test 2: get_machine_id() returns consistent UUID (f1f3a397-3cb0-4131-a3eb-6b4bac007faa) - PASS
- Test 3: Fail-open confirmed - unreachable server returns action=PROCEED, status=network_error - PASS
- Test 4: main.py integration correct - import at line 12, check at lines 24-28, between killswitch and QApplication - PASS
- Test 5: No PyQt6 imports in license_check.py (only in comment on line 4) - PASS
- Evidence saved to .sisyphus/evidence/task-5-e2e.txt
