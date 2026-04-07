# Remote License Kill System (Keyless)

## TL;DR

> **Quick Summary**: Keyless remote kill system for PhantastLab. Copy the .exe to a friend — on every launch it silently phones home with its machine ID. Web admin page shows all connected machines; click "revoke" to kill access. Revoked machines silently exit.
> 
> **Deliverables**:
> - Cloudflare Worker with KV storage (API + admin web page)
> - Python `LicenseGuard` class integrated into startup
> - Admin web page to view/revoke/unrevoke machines
> - Updated `requirements.txt` with `machineid` and `requests`
> 
> **Estimated Effort**: Short (2-3 hours)
> **Parallel Execution**: YES - 3 waves
> **Critical Path**: Worker → LicenseGuard → Integration → E2E Test

---

## Context

### Original Request
User wants to copy the .exe to friends and remotely kill their access after distribution — no keys, no setup, just copy and go.

### Interview Summary
**Key Discussions**:
- **Keyless approach**: No license keys at all. Machine ID is the only identifier.
- **Admin interface**: Web page served from same Cloudflare Worker
- **New machines**: Allowed by default until explicitly revoked
- **No extra hashing**: `machineid.id()` already returns opaque string
- **Silent exit**: No error messages, just `sys.exit(0)`

**Codebase Discovery**:
- Existing killswitch: `src/services/killswitch.py` — already phones home with HMAC
- Entry point: `src/main.py:20-21` — already calls `is_startup_allowed()` before QApplication
- Optimal insertion point: After existing killswitch check, before QApplication creation

### Metis Review
**Identified Gaps** (addressed):
- Need "unrevoke" on admin page (accidental revocations) → Added to plan
- Machine nicknames help identify friends → Added as optional field
- Offline first-launch behavior → Fail open (allow, since new machines default-allowed)
- Admin endpoint rate limiting → Added to guardrails
- KV eventual consistency (up to 60s) → Acceptable for this use case

---

## Work Objectives

### Core Objective
Add a keyless remote kill system: app phones home with machine ID on every launch, admin web page shows all machines and allows one-click revocation.

### Concrete Deliverables
1. Cloudflare Worker at `license.phantastlab.com` with:
   - `POST /check` — app phone-home endpoint
   - `GET /admin` — web admin page (inline HTML/CSS/JS)
   - `POST /admin/revoke` — revoke a machine
   - `POST /admin/unrevoke` — undo accidental revocation
   - `POST /admin/nickname` — assign friendly name to machine
2. Python `LicenseGuard` class in `src/core/license_check.py`
3. Integration into `src/main.py` startup flow
4. Updated `requirements.txt`

### Definition of Done
- [ ] Worker deployed and responding to all endpoints
- [ ] App calls license check on every launch before UI appears
- [ ] Revoked machine causes silent exit (sys.exit(0))
- [ ] Allowed machine proceeds normally, caches result for 7 days
- [ ] Offline mode fails open (proceeds with cached or new-machine default)
- [ ] Admin page shows all machines with revoke/unrevoke/nickname

### Must Have
- Silent phone-home check on every app launch (before UI)
- Silent exit (no error message) when revoked
- 7-day offline cache for lab network outages
- Web admin page listing all machines
- Revoke and unrevoke functionality
- Rate limiting on all endpoints
- Admin token authentication

### Must NOT Have (Guardrails)
- NO user-facing error messages on license failure
- NO blocking modal dialogs or popups
- NO hard failures when network unavailable (must fail open)
- NO storing raw hardware serials (machineid already returns opaque hash)
- NO license keys or activation flows
- NO analytics/telemetry beyond check/revoke events
- NO multi-admin support (single token)
- NO external CSS/JS dependencies for admin page (must be self-contained)
- NO automatic re-check intervals (only at startup)
- NO trial periods or time-bombs

---

## Verification Strategy

> **ZERO HUMAN INTERVENTION** - ALL verification is agent-executed.

### Test Decision
- **Infrastructure exists**: NO (Cloudflare Worker needs to be created)
- **Automated tests**: Tests-after (pytest + pytest-mock for mocking)
- **Framework**: pytest + pytest-mock
- **Agent QA**: Each task includes explicit QA scenarios with exact commands

### QA Policy
- **API Testing**: Use `curl` to verify Worker endpoints
- **Python Testing**: Use `python -c "..."` to test functions directly
- **Integration Testing**: Run app and verify behavior

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Start Immediately - independent):
├── Task 1: Deploy Cloudflare Worker (API + Admin Page) [quick]
├── Task 2: Create Python LicenseGuard class [quick]
└── Task 3: Add machineid and requests to requirements [quick]

Wave 2 (After Wave 1 - integration):
├── Task 4: Integrate into main.py startup flow [quick]
└── Task 5: Test full flow end-to-end [quick]

Wave FINAL (After ALL tasks - 4 parallel reviews):
├── Task F1: Plan compliance audit (oracle)
├── Task F2: Code quality review (unspecified-high)
├── Task F3: Real manual QA (unspecified-high)
└── Task F4: Scope fidelity check (deep)
-> Present results -> Get explicit user okay
```

### Dependency Matrix

| Task | Depends On | Blocks |
|------|-----------|--------|
| T1 (Worker) | - | T4, T5 |
| T2 (LicenseGuard) | - | T4, T5 |
| T3 (Requirements) | - | - |
| T4 (Integration) | T1, T2 | T5 |
| T5 (E2E Test) | T1, T2, T4 | F1-F4 |

### Agent Dispatch Summary

- **Wave 1**: **3 tasks** → T1 `quick`, T2 `quick`, T3 `quick`
- **Wave 2**: **2 tasks** → T4 `quick`, T5 `quick`
- **FINAL**: **4 tasks** → F1 `oracle`, F2 `unspecified-high`, F3 `unspecified-high`, F4 `deep`

---

## TODOs

- [x] 1. Deploy Cloudflare Worker (API + Admin Page)

  **What to do**:
  - Create `worker/` directory with Cloudflare Worker TypeScript project
  - Implement `POST /check` endpoint: receives `machine_id` + `timestamp`, returns `{status: "allowed"|"revoked"}`. If machine not seen before, auto-register as "allowed". Update `last_seen` in KV.
  - Implement `GET /admin` endpoint: serves inline HTML admin page (single file, dark theme matching PhantastLab aesthetic). Page fetches machine list from KV and renders a table: Nickname | Machine ID (truncated) | First Seen | Last Check | Status | Actions (Revoke/Unrevoke/Set Nickname buttons).
  - Implement `POST /admin/revoke` endpoint: sets machine status to "revoked" in KV. Requires `Authorization: Bearer <ADMIN_TOKEN>` header.
  - Implement `POST /admin/unrevoke` endpoint: sets machine status back to "allowed". Same auth.
  - Implement `POST /admin/nickname` endpoint: sets optional `nickname` field on machine record. Same auth.
  - Add rate limiting: 100 req/hour per machine_id on `/check`, 20 req/hour per IP on admin endpoints.
  - Add anti-replay: reject `/check` requests with timestamp >60s old.
  - KV record schema: `{machine_id, status, nickname, first_seen, last_seen}`
  - Deploy via `wrangler deploy`

  **Must NOT do**:
  - Do NOT store raw hardware serials (machineid already returns opaque hash)
  - Do NOT return detailed error messages to client (just status codes)
  - Do NOT use external CSS/JS libraries (admin page must be self-contained)
  - Do NOT add email notifications, trial periods, or multi-admin support
  - Do NOT add usage analytics beyond basic check/revoke logging

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Cloudflare Worker is straightforward TypeScript with well-documented patterns
  - **Skills**: []
  - **Skills Evaluated but Omitted**:
    - No specialized skills needed; Worker API + inline HTML is standard web dev

  **Parallelization**:
  - **Can Run In Parallel**: YES (with Tasks 2 and 3)
  - **Parallel Group**: Wave 1
  - **Blocks**: Task 4, Task 5
  - **Blocked By**: None

  **References**:

  **Pattern References**:
  - `src/services/killswitch.py:43-58` — existing server check pattern to follow for the Python side
  - KV docs: https://developers.cloudflare.com/kv/
  - Worker docs: https://developers.cloudflare.com/workers/

  **Why Each Reference Matters**:
  - The killswitch shows how the app currently talks to a server — the new `/check` endpoint should return a similar response shape so integration is clean.
  - KV docs explain read/write operations and eventual consistency behavior.

  **Acceptance Criteria**:

  - [ ] `POST /check` with new machine_id → returns `{status: "allowed"}`, KV stores new record
  - [ ] `POST /check` with existing allowed machine → returns `{status: "allowed"}`, updates `last_seen`
  - [ ] `POST /check` with revoked machine → returns `{status: "revoked"}`
  - [ ] `GET /admin?token=XXX` → returns HTML page with machine table
  - [ ] `POST /admin/revoke` with valid token → sets status to "revoked"
  - [ ] `POST /admin/unrevoke` with valid token → sets status back to "allowed"
  - [ ] `POST /admin/nickname` with valid token → sets nickname on machine record
  - [ ] Requests with timestamp >60s old → HTTP 400
  - [ ] Admin endpoints without valid token → HTTP 401

  **QA Scenarios**:

  ```
  Scenario: New machine phone-home
    Tool: Bash (curl)
    Steps:
      1. curl -s -X POST https://license.phantastlab.com/check \
           -H "Content-Type: application/json" \
           -d '{"machine_id":"test_e2e_machine_001","timestamp":'$(date +%s%3N)'}'
    Expected Result: HTTP 200, body contains "allowed"
    Failure Indicators: Non-200 status, body contains "revoked" or "error"
    Evidence: .sisyphus/evidence/task-1-new-machine.json

  Scenario: Admin page loads
    Tool: Bash (curl)
    Steps:
      1. curl -s https://license.phantastlab.com/admin?token=TEST_ADMIN_TOKEN
    Expected Result: HTTP 200, body contains "<table" or machine listing HTML
    Failure Indicators: 401, 404, or empty response
    Evidence: .sisyphus/evidence/task-1-admin-page.html

  Scenario: Revoke then verify blocked
    Tool: Bash (curl)
    Preconditions: Machine "test_e2e_machine_001" is currently allowed
    Steps:
      1. curl -s -X POST https://license.phantastlab.com/admin/revoke \
           -H "Authorization: Bearer TEST_ADMIN_TOKEN" \
           -H "Content-Type: application/json" \
           -d '{"machine_id":"test_e2e_machine_001"}'
      2. curl -s -X POST https://license.phantastlab.com/check \
           -H "Content-Type: application/json" \
           -d '{"machine_id":"test_e2e_machine_001","timestamp":'$(date +%s%3N)'}'
    Expected Result: Step 1 returns 200 OK, Step 2 returns {status: "revoked"}
    Failure Indicators: Step 2 returns "allowed" after revocation
    Evidence: .sisyphus/evidence/task-1-revoke-flow.json

  Scenario: Anti-replay rejects old timestamp
    Tool: Bash (curl)
    Steps:
      1. OLD_TS=$(($(date +%s%3N) - 120000))
      2. curl -s -X POST https://license.phantastlab.com/check \
           -H "Content-Type: application/json" \
           -d "{\"machine_id\":\"test_replay\",\"timestamp\":$OLD_TS}"
    Expected Result: HTTP 400, body contains "expired" or similar
    Failure Indicators: HTTP 200 with "allowed"
    Evidence: .sisyphus/evidence/task-1-replay-protection.json
  ```

  **Commit**: YES
  - Message: `feat(license): add Cloudflare Worker with admin page`
  - Files: `worker/`, `wrangler.toml`

---

- [x] 2. Create Python LicenseGuard Class

  **What to do**:
  - Create `src/core/license_check.py` with `LicenseGuard` class
  - Implement `get_machine_id()` using `machineid.id()` — returns the raw opaque string (no extra hashing)
  - Implement `evaluate()` method:
    1. Get machine ID via `get_machine_id()`
    2. Try POST to Worker `/check` with `{machine_id, timestamp}` (5s connect timeout, 10s read timeout)
    3. On success: if response is "allowed", cache result locally (JSON file with timestamp) and return PROCEED
    4. On success: if response is "revoked", return EXIT
    5. On network error: check local cache — if cached "allowed" and <7 days old, return PROCEED
    6. On network error with no cache or expired cache: return PROCEED (fail open — new machines default allowed)
  - Implement `_read_cache()` and `_write_cache()` using a JSON file in user's app data dir
  - Cache schema: `{status: "allowed"|"revoked", cached_at: ISO timestamp}`
  - Ensure no PyQt6 imports (pure Python, CLI-runnable)

  **Must NOT do**:
  - Do NOT show error dialogs or messages to user
  - Do NOT block indefinitely on network (enforce timeouts)
  - Do NOT store plaintext hardware info in logs (only the machineid string)
  - Do NOT import PyQt6 (must be CLI-runnable per AGENTS.md)
  - Do NOT add retry logic (single attempt, use cache on failure)

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Pure Python logic, no UI, straightforward implementation
  - **Skills**: []

  **Parallelization**:
  - **Can Run In Parallel**: YES (with Tasks 1 and 3)
  - **Parallel Group**: Wave 1
  - **Blocks**: Task 4, Task 5
  - **Blocked By**: None

  **References**:

  **Pattern References**:
  - `src/services/killswitch.py:84-136` — `is_startup_allowed()` pattern, shows how to do server check + silent exit
  - `src/services/killswitch_persistence.py` — cache/persistence pattern to follow for local cache file

  **Why Each Reference Matters**:
  - killswitch.py shows the exact pattern: server check → if blocked, sys.exit(0) silently. Follow this pattern.
  - killswitch_persistence.py shows how to store/retrieve cached data locally. Follow its file handling approach.

  **Acceptance Criteria**:

  - [ ] `LicenseGuard` class exists in `src/core/license_check.py`
  - [ ] `get_machine_id()` returns stable ID string
  - [ ] `evaluate()` returns an object with action (PROCEED/EXIT) and status
  - [ ] 7-day cache works for offline scenarios
  - [ ] No PyQt6 imports (pure Python)
  - [ ] Timeouts enforced (5s connect, 10s read)

  **QA Scenarios**:

  ```
  Scenario: Get machine ID returns consistent value
    Tool: Bash (python)
    Steps:
      1. python -c "from src.core.license_check import get_machine_id; a=get_machine_id(); b=get_machine_id(); print(f'{a} {a==b}')"
    Expected Result: Prints ID string, then "True" (consistent across calls)
    Failure Indicators: "False" or ImportError
    Evidence: .sisyphus/evidence/task-2-machine-id.txt

  Scenario: LicenseGuard evaluate returns valid result
    Tool: Bash (python)
    Steps:
      1. python -c "
         from src.core.license_check import LicenseGuard
         guard = LicenseGuard()
         result = guard.evaluate()
         print(f'Action: {result.action}, Status: {result.status}')
         "
    Expected Result: Prints "Action: PROCEED" (since machine is new/default-allowed)
    Failure Indicators: "Action: EXIT" or exception traceback
    Evidence: .sisyphus/evidence/task-2-evaluate.txt

  Scenario: No PyQt6 imports in license_check.py
    Tool: Bash (grep)
    Steps:
      1. grep -r "PyQt6\|pyqt" src/core/license_check.py
    Expected Result: No matches (exit code 1 from grep)
    Failure Indicators: Any PyQt6 import found
    Evidence: .sisyphus/evidence/task-2-no-pyqt.txt
  ```

  **Commit**: YES
  - Message: `feat(license): add LicenseGuard class for keyless validation`
  - Files: `src/core/license_check.py`

---

- [x] 3. Add Dependencies to Requirements

  **What to do**:
  - Add `machineid>=0.5.0` to `requirements.txt`
  - Add `requests>=2.31.0` to `requirements.txt`
  - Verify no version conflicts with existing packages
  - Run `pip install -r requirements.txt` to confirm

  **Must NOT do**:
  - Do NOT add PyQt6 dependencies (already present)
  - Do NOT pin to exact versions (use >= for compatibility)
  - Do NOT remove any existing dependencies

  **Recommended Agent Profile**:
  - **Category**: `quick`
  - **Skills**: []

  **Parallelization**:
  - **Can Run In Parallel**: YES (with any task)
  - **Parallel Group**: Wave 1
  - **Blocks**: None
  - **Blocked By**: None

  **References**:

  **Pattern References**:
  - `requirements.txt` — existing dependency list, check for conflicts

  **Why Each Reference Matters**:
  - Must verify `machineid` and `requests` don't conflict with any existing pinned versions.

  **Acceptance Criteria**:

  - [ ] `machineid>=0.5.0` added to requirements.txt
  - [ ] `requests>=2.31.0` added to requirements.txt
  - [ ] `pip install -r requirements.txt` succeeds without errors

  **QA Scenarios**:

  ```
  Scenario: Dependencies install correctly
    Tool: Bash (pip)
    Steps:
      1. pip install machineid>=0.5.0 requests>=2.31.0
      2. python -c "import machineid; import requests; print('OK')"
    Expected Result: "OK" printed, no import errors
    Failure Indicators: ImportError or pip install failure
    Evidence: .sisyphus/evidence/task-3-deps.txt
  ```

  **Commit**: YES
  - Message: `chore(deps): add machineid and requests for license checking`
  - Files: `requirements.txt`

---

- [x] 4. Integrate into Startup Flow

  **What to do**:
  - Modify `src/main.py` to call LicenseGuard after existing killswitch check
  - Insert call at the point after `is_startup_allowed()` check (line ~22), before QApplication creation (line ~23)
  - Import `LicenseGuard` from `src.core.license_check`
  - Call `guard.evaluate()` — if action is EXIT, call `sys.exit(0)` silently
  - The Worker URL should be configurable but default to `https://license.phantastlab.com`

  **Must NOT do**:
  - Do NOT remove or modify existing killswitch check
  - Do NOT show any UI before license check completes
  - Do NOT change position relative to QApplication creation (must stay before it)
  - Do NOT add error messages or logging that reveals license check to user

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Simple integration — adding a function call in the right place
  - **Skills**: []

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Blocks**: Task 5
  - **Blocked By**: Task 1 (Worker must exist), Task 2 (LicenseGuard must exist)

  **References**:

  **Pattern References**:
  - `src/main.py:15-38` — entire `main()` function, shows current flow
  - `src/services/killswitch.py:84-136` — shows how existing killswitch does silent exit

  **Why Each Reference Matters**:
  - main.py shows exactly where to insert the new check — after existing killswitch, before QApplication
  - killswitch.py shows the silent exit pattern (`sys.exit(0)`) to follow

  **Acceptance Criteria**:

  - [ ] License check runs on every app launch
  - [ ] Check happens after existing killswitch, before QApplication
  - [ ] Revoked machine causes `sys.exit(0)` with no UI shown
  - [ ] Allowed machine proceeds to show MainWindow normally

  **QA Scenarios**:

  ```
  Scenario: App launches with allowed machine
    Tool: Bash (python)
    Preconditions: Machine is not revoked (default state)
    Steps:
      1. timeout 5 python src/main.py 2>&1 | head -20
    Expected Result: App starts (PhantastLab window appears), exits after timeout
    Failure Indicators: Immediate exit with code 0 before window shown
    Evidence: .sisyphus/evidence/task-4-valid-launch.log

  Scenario: App silently exits with revoked machine
    Tool: Bash (python)
    Preconditions: Machine has been revoked via admin page
    Steps:
      1. timeout 2 python src/main.py 2>&1; echo "Exit code: $?"
    Expected Result: Exits immediately (<2s), exit code 0, no window shown
    Failure Indicators: Window appears, exit code != 0, or error message printed
    Evidence: .sisyphus/evidence/task-4-revoked-exit.log
  ```

  **Commit**: YES
  - Message: `feat(license): integrate LicenseGuard into startup flow`
  - Files: `src/main.py`

---

- [x] 5. Test Full Flow End-to-End

  **What to do**:
  - Test complete lifecycle: new machine → allowed → revoke → verify blocked → unrevoke → verify allowed again
  - Test offline mode: simulate network failure → verify fail-open with cache
  - Test cache expiry: manipulate cached timestamp to be >7 days old → verify behavior
  - Test admin page: load page, verify machine list, test revoke/unrevoke/nickname buttons
  - Document all test results

  **Must NOT do**:
  - Do NOT skip negative test cases (revocation, offline)
  - Do NOT require manual UI interaction (all tests via curl/python)
  - Do NOT modify source code (this is testing only)

  **Recommended Agent Profile**:
  - **Category**: `quick`
  - **Skills**: []

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Blocks**: Final verification tasks (F1-F4)
  - **Blocked By**: Tasks 1-4

  **References**:
  - All previous tasks must be complete

  **Acceptance Criteria**:

  - [ ] New machine check → allowed, appears in admin
  - [ ] Revoke via admin → next check returns "revoked"
  - [ ] Unrevoke via admin → next check returns "allowed"
  - [ ] Offline with fresh cache → app proceeds
  - [ ] All tests documented with evidence

  **QA Scenarios**:

  ```
  Scenario: Complete kill and restore flow
    Tool: Bash (curl + python)
    Steps:
      1. E2E_ID="e2e_test_$(date +%s)"
      2. curl -s -X POST https://license.phantastlab.com/check \
           -H "Content-Type: application/json" \
           -d "{\"machine_id\":\"$E2E_ID\",\"timestamp\":$(date +%s%3N)}" | tee /dev/stderr
      3. curl -s -X POST https://license.phantastlab.com/admin/revoke \
           -H "Authorization: Bearer TEST_ADMIN_TOKEN" \
           -H "Content-Type: application/json" \
           -d "{\"machine_id\":\"$E2E_ID\"}"
      4. curl -s -X POST https://license.phantastlab.com/check \
           -H "Content-Type: application/json" \
           -d "{\"machine_id\":\"$E2E_ID\",\"timestamp\":$(date +%s%3N)}" | tee /dev/stderr
      5. curl -s -X POST https://license.phantastlab.com/admin/unrevoke \
           -H "Authorization: Bearer TEST_ADMIN_TOKEN" \
           -H "Content-Type: application/json" \
           -d "{\"machine_id\":\"$E2E_ID\"}"
      6. curl -s -X POST https://license.phantastlab.com/check \
           -H "Content-Type: application/json" \
           -d "{\"machine_id\":\"$E2E_ID\",\"timestamp\":$(date +%s%3N)}" | tee /dev/stderr
    Expected Result: Step 2="allowed", Step 4="revoked", Step 6="allowed"
    Failure Indicators: Any step returns unexpected status
    Evidence: .sisyphus/evidence/task-5-e2e-flow.log

  Scenario: Offline fail-open with cache
    Tool: Bash (python)
    Preconditions: Machine has previously been allowed and cached
    Steps:
      1. Block Worker URL temporarily (or mock DNS failure)
      2. python -c "
         from src.core.license_check import LicenseGuard
         guard = LicenseGuard(worker_url='http://localhost:9999')  # unreachable
         result = guard.evaluate()
         print(f'Offline result: {result.action}')
         "
    Expected Result: "Offline result: PROCEED" (uses cached allowed status)
    Failure Indicators: "EXIT" or exception
    Evidence: .sisyphus/evidence/task-5-offline-failopen.txt

  Scenario: Admin nickname assignment
    Tool: Bash (curl)
    Steps:
      1. curl -s -X POST https://license.phantastlab.com/admin/nickname \
           -H "Authorization: Bearer TEST_ADMIN_TOKEN" \
           -H "Content-Type: application/json" \
           -d '{"machine_id":"test_e2e_machine_001","nickname":"Alice Laptop"}'
      2. curl -s "https://license.phantastlab.com/admin?token=TEST_ADMIN_TOKEN" | grep -i "Alice"
    Expected Result: Step 1 returns 200, Step 2 finds "Alice" in admin page HTML
    Failure Indicators: 401, 404, or "Alice" not found in admin page
    Evidence: .sisyphus/evidence/task-5-nickname.txt
  ```

  **Commit**: NO (this is testing, not code change)

---

## Final Verification Wave (MANDATORY — after ALL implementation tasks)

> 4 review agents run in PARALLEL. ALL must APPROVE. Present consolidated results to user and get explicit "okay" before completing.

- [x] F1. **Plan Compliance Audit** — `oracle`
  Read the plan end-to-end. For each "Must Have": verify implementation exists (read file, curl endpoint, run command). For each "Must NOT Have": search codebase for forbidden patterns — reject with file:line if found. Check evidence files exist in .sisyphus/evidence/. Compare deliverables against plan.
  Output: `Must Have [N/N] | Must NOT Have [N/N] | Tasks [N/N] | VERDICT: APPROVE/REJECT`

- [x] F2. **Code Quality Review** — `unspecified-high`
  Review all changed files: `src/core/license_check.py`, `src/main.py`, `worker/`. Check for: hardcoded secrets, sensitive data in logs, proper timeout handling, no PyQt6 imports in license_check.py, clean error handling.
  Output: `Build [PASS/FAIL] | Lint [PASS/FAIL] | Files [N clean/N issues] | VERDICT`

- [x] F3. **Real Manual QA** — `unspecified-high`
  Execute EVERY QA scenario from tasks 1-5. Verify: Worker responds correctly, admin page loads, revoke/unrevoke works, app silently exits when revoked, app proceeds when allowed, offline mode fails open.
  Save evidence to `.sisyphus/evidence/final-qa/`.
  Output: `Scenarios [N/N pass] | VERDICT`

- [x] F4. **Scope Fidelity Check** — `deep`
  For each task: read "What to do", read actual diff. Verify 1:1 mapping. Check "Must NOT do" compliance. Detect cross-task contamination. Flag unaccounted changes.
  Output: `Tasks [N/N compliant] | Contamination [CLEAN/N issues] | VERDICT`

---

## Commit Strategy

- **Task 1**: `feat(license): add Cloudflare Worker with admin page` - worker/
- **Task 2**: `feat(license): add LicenseGuard class for keyless validation` - src/core/license_check.py
- **Task 3**: `chore(deps): add machineid and requests` - requirements.txt
- **Task 4**: `feat(license): integrate LicenseGuard into startup flow` - src/main.py

---

## Success Criteria

### Verification Commands
```bash
# Verify Worker is responding
curl -X POST https://license.phantastlab.com/check \
  -H "Content-Type: application/json" \
  -d '{"machine_id":"test_machine_123","timestamp":'$(date +%s%3N)'}'

# Verify admin page loads
curl https://license.phantastlab.com/admin?token=YOUR_TOKEN

# Verify dependencies install
pip install -r requirements.txt

# Verify LicenseGuard works
python -c "from src.core.license_check import LicenseGuard; g = LicenseGuard(); print(g.evaluate())"
```

### Final Checklist
- [ ] All "Must Have" present and working
- [ ] All "Must NOT Have" absent (no error dialogs, no hard failures offline)
- [ ] Admin page shows machines and allows revoke/unrevoke
- [ ] Revoked machines cause silent exit
- [ ] Allowed machines proceed normally
- [ ] Offline mode fails open (app works without network)
