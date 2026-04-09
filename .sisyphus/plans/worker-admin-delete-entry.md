# Worker Admin Delete Entry

## TL;DR

> **Quick Summary**: Add a trash/delete button beside the existing Revoke/Unrevoke action on every machine row in the Cloudflare Worker admin page. Clicking it (with confirmation) permanently removes the machine KV record so the admin can verify that a newly-seen device fingerprint reappears after the next `/check`.
>
> **Deliverables**:
> - New `POST /admin/delete` endpoint in the Worker
> - Trash icon button rendered next to Revoke/Unrevoke on every machine row
> - Inline JS `confirmDelete` / `deleteMachine` handlers with two-click confirmation
> - `node:test` coverage for delete rendering, endpoint auth, and delete→re-register flow
>
> **Estimated Effort**: Quick
> **Parallel Execution**: NO — single-file change, sequential
> **Critical Path**: Task 1 → Task 2 → Task 3

---

## Context

### Original Request
Add a trash button on the Cloudflare Worker admin webpage to delete the entry, positioned right next to the `revoke` button. Purpose: test whether new device fingerprinting can show up on the admin panel after deletion.

### Interview Summary
**Key Discussions**:
- Delete action applies to every machine row regardless of current status (allowed or revoked)
- Button should be row-local: pressing delete on row N deletes only that machine's KV record
- Verification strategy: tests-after using the existing `node:test` worker test file

**Research Findings**:
- All admin code lives in `worker/src/index.ts`: `renderAdminPage()` for the HTML/JS, `handleX()` functions for backend handlers, and the router at the bottom
- Existing admin write handlers share an identical pattern: `verifyAdminAuth(req, env)` → `isRateLimited(env.LICENSE_KV, \`admin:${ip}\`, 20)` → parse body → KV mutation → `jsonResponse({ ok: true })`
- Machine records are stored under KV key `machine:{machine_id}`; `handleCheck` auto-registers a missing machine as "allowed" on the next check
- Worker tests in `worker/src/index.test.mjs` already cover safe token serialization and safe inline action-handler wiring
- Worker test command (verified): `node --test src/index.test.mjs` (run from `worker/` directory)

### Metis Review
**Identified Gaps** (addressed):
- **Delete→re-registration must be tested**: Added a dedicated test proving that after delete, a subsequent `/check` recreates the record and the machine reappears in admin output
- **Auth/rate-limit parity**: Delete endpoint must use the same `verifyAdminAuth` + `isRateLimited` guards as revoke/unrevoke
- **KV key scope**: Confirmed only `machine:{machine_id}` needs deletion; no other derived keys exist
- **UI scope containment**: Trash button uses existing inline-JS confirmation pattern (no modals, no SPA, no separate JS bundle)

---

## Work Objectives

### Core Objective
Add a permanent-delete action to the admin machine table so an admin can remove a machine entry and observe it re-register on the next fingerprint check.

### Concrete Deliverables
- `POST /admin/delete` route + `handleDelete` handler in `worker/src/index.ts`
- Trash icon button in the actions cell of every machine row (beside Revoke/Unrevoke)
- Two-click confirmation JS handler matching the existing `confirmRevoke` pattern
- Test cases in `worker/src/index.test.mjs`

### Definition of Done
- [ ] `node --test src/index.test.mjs` passes from `worker/` directory (0 failures)
- [ ] Admin page renders a trash button on every machine row
- [ ] `POST /admin/delete` with valid auth removes the machine KV record
- [ ] Unauthenticated/rate-limited requests to `/admin/delete` are rejected
- [ ] After deletion, `POST /check` for the same machine_id recreates the record

### Must Have
- Trash/delete button visible on every row regardless of machine status
- Two-click confirmation before deletion (mirror `confirmRevoke` pattern)
- `POST /admin/delete` endpoint with identical auth and rate-limit protection as other admin write endpoints
- `handleDelete` removes only `machine:{machine_id}` from KV — no other keys touched
- Tests covering: rendering, auth rejection, rate-limit rejection, successful deletion, delete→re-register

### Must NOT Have (Guardrails)
- ❌ No modal, dialog, toast, or separate window for confirmation — use inline text-swap like `confirmRevoke`
- ❌ No changes to `handleCheck` auto-registration logic
- ❌ No bulk delete, undo, soft-delete, or audit logging
- ❌ No admin table redesign or UX restyling beyond the new button
- ❌ No external JS/CSS dependencies or icon libraries
- ❌ No changes to the desktop PyQt application

---

## Verification Strategy

> **ZERO HUMAN INTERVENTION** — ALL verification is agent-executed. No exceptions.

### Test Decision
- **Infrastructure exists**: YES — `node:test` in `worker/src/index.test.mjs`
- **Automated tests**: YES (tests-after)
- **Framework**: `node:test` (native Node.js test runner)
- **Test command**: `node --test src/index.test.mjs` (from `worker/` directory)

### QA Policy
Every task includes agent-executed QA scenarios.
Evidence saved to `.sisyphus/evidence/task-{N}-{scenario-slug}.{ext}`.

- **Backend/API**: Use Bash (`curl` or direct worker fetch via test harness) — send requests, assert status + response fields
- **Admin UI rendering**: Use existing test pattern — fetch admin page HTML, assert presence/absence of markup

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Start Immediately — single-file backend + route):
└── Task 1: Add POST /admin/delete handler + route [quick]

Wave 2 (After Wave 1 — inline JS + button rendering):
└── Task 2: Add trash button + confirmDelete/deleteMachine JS [quick]

Wave 3 (After Wave 2 — test coverage):
└── Task 3: Add node:test coverage [quick]

Wave FINAL (After ALL tasks — 3 parallel reviews):
├── F1: Plan compliance audit (oracle)
├── F2: Code quality review (unspecified-high)
└── F3: Scope fidelity check (quick)
→ Present results → Get explicit user okay
```

### Dependency Matrix

| Task | Depends On | Blocks | Wave |
|------|-----------|--------|------|
| 1    | —         | 2, 3   | 1    |
| 2    | 1         | 3      | 2    |
| 3    | 1, 2      | F1-F3  | 3    |

### Agent Dispatch Summary

- **Wave 1**: 1 task — T1 → `quick`
- **Wave 2**: 1 task — T2 → `quick`
- **Wave 3**: 1 task — T3 → `quick`
- **FINAL**: 3 tasks — F1 → `oracle`, F2 → `unspecified-high`, F3 → `quick`

---

## TODOs

- [x] 1. Add `POST /admin/delete` endpoint + `handleDelete` handler

  **What to do**:
  - In `worker/src/index.ts`, add a `handleDelete` function after `handleNickname` (line ~643)
  - Follow the exact same structure as `handleRevoke`: rate-limit → auth check → parse body → KV lookup → KV delete → return `{ ok: true }`
  - The key difference from revoke: use `env.LICENSE_KV.delete()` instead of `env.LICENSE_KV.put()`
  - Register the route in the router section (line ~692): `if (url.pathname === "/admin/delete" && method === "POST") { return await handleDelete(request, env); }`

  **Must NOT do**:
  - Do not change `handleCheck`, `handleRevoke`, `handleUnrevoke`, `handleNickname`, or `handleAdminMachines`
  - Do not add any KV keys beyond the `machine:{machine_id}` being deleted
  - Do not change the router structure or CORS handling

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Single-function addition mirroring an existing 25-line pattern
  - **Skills**: `[]`

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Wave 1
  - **Blocks**: Task 2, Task 3
  - **Blocked By**: None

  **References**:

  **Pattern References** (existing code to follow):
  - `worker/src/index.ts:560-586` — `handleRevoke` function: exact pattern to mirror for `handleDelete`. Copy this structure but replace the `put` call with `delete`
  - `worker/src/index.ts:644-700` — Router section: where to add the new `/admin/delete` route registration. Insert before the 404 fallback at line 694

  **API/Type References**:
  - `worker/src/index.ts:571` — Request body type: `{ machine_id: string }` — same shape as revoke
  - `worker/src/index.ts:1-30` — `Env` interface and `MachineRecord` type — no changes needed
  - `worker/src/index.ts:516-519` — `verifyAdminAuth(req, env)` — reuse as-is
  - `worker/src/index.ts:50-70` — `isRateLimited()` and `jsonResponse()` helpers — reuse as-is

  **WHY Each Reference Matters**:
  - `handleRevoke` is the closest sibling: same auth, same rate-limit, same body parsing, same KV key format. The only difference is `delete` vs `put`
  - The router section shows the insertion point pattern: each route is a simple `if` block before the 404 fallback

  **Acceptance Criteria**:

  - [ ] `handleDelete` function exists in `worker/src/index.ts` after `handleNickname`
  - [ ] Route `POST /admin/delete` is registered in the router
  - [ ] `node --test src/index.test.mjs` still passes (existing tests unaffected)
  - [ ] Manual curl test: `POST /admin/delete` with valid auth + existing machine_id returns `{ ok: true }` and KV key is removed

  **QA Scenarios (MANDATORY):**

  ```
  Scenario: Successful deletion of an existing machine
    Tool: Bash (curl against wrangler dev, or direct worker fetch in test)
    Preconditions: Machine record exists in KV under `machine:test-id-123`
    Steps:
      1. Send `POST /admin/delete` with header `Authorization: Bearer <valid-token>` and body `{"machine_id": "test-id-123"}`
      2. Assert response status === 200
      3. Assert response JSON contains `{ ok: true }`
      4. Send `GET /admin/machines` with valid auth
      5. Assert response machines list does not contain `test-id-123`
    Expected Result: HTTP 200, `{ ok: true }`, machine absent from subsequent machines list
    Failure Indicators: Status !== 200, machine still present in machines list
    Evidence: .sisyphus/evidence/task-1-delete-success.txt

  Scenario: Delete non-existent machine returns 404
    Tool: Bash (curl or worker fetch)
    Preconditions: No machine record for `nonexistent-id` in KV
    Steps:
      1. Send `POST /admin/delete` with valid auth and body `{"machine_id": "nonexistent-id"}`
      2. Assert response status === 404
      3. Assert response JSON contains `{ error: "not_found" }`
    Expected Result: HTTP 404 with `{ error: "not_found" }`
    Failure Indicators: Status !== 404, response contains `{ ok: true }`
    Evidence: .sisyphus/evidence/task-1-delete-notfound.txt

  Scenario: Unauthenticated delete rejected with 401
    Tool: Bash (curl or worker fetch)
    Preconditions: None
    Steps:
      1. Send `POST /admin/delete` with NO Authorization header and body `{"machine_id": "any-id"}`
      2. Assert response status === 401
      3. Assert response JSON contains `{ error: "unauthorized" }`
    Expected Result: HTTP 401
    Failure Indicators: Status !== 401, delete succeeds without auth
    Evidence: .sisyphus/evidence/task-1-delete-unauth.txt

  Scenario: Missing machine_id returns 400
    Tool: Bash (curl or worker fetch)
    Preconditions: Valid admin auth token
    Steps:
      1. Send `POST /admin/delete` with valid auth and body `{}`
      2. Assert response status === 400
      3. Assert response JSON contains `{ error: "invalid" }`
    Expected Result: HTTP 400
    Failure Indicators: Status !== 400
    Evidence: .sisyphus/evidence/task-1-delete-invalid.txt
  ```

  **Commit**: YES
  - Message: `feat(admin): add POST /admin/delete endpoint`
  - Files: `worker/src/index.ts`
  - Pre-commit: `node --test src/index.test.mjs`

---

- [x] 2. Add trash button + `confirmDelete` / `deleteMachine` JS in `renderAdminPage()`

  **What to do**:
  - In `renderAdminPage()` inside `worker/src/index.ts`, modify the `actionBtn` construction in the `loadMachines()` function (around lines 393-406)
  - Currently `actionBtn` is either a "Revoke" or "Unrevoke" button. Add a trash/delete button AFTER it in the same `<td class="actions-cell">`
  - The trash button should use the existing `.btn` class with a `.btn-danger` hover style, containing a trash-can icon
  - Use the inline SVG approach: a small 14x14 trash-can SVG (path: `M6.5 1v1H1v1h1v11h8V3h1V2H7.5V1h-1zM4 5h1v7H4V5zm3 0h1v7H7V5z` or similar simple path) — keep it under 200 chars
  - Add `confirmDelete(btn)` JS function: mirrors `confirmRevoke` — first click changes icon/text to "✕" with `.btn-confirm` class, 3-second timeout reverts. Second click calls `deleteMachine(machineId)`
  - Add `deleteMachine(machineId)` JS function: mirrors `revoke(machineId)` — `POST /admin/delete` with `{ machine_id: machineId }` then calls `loadMachines()`
  - The trash button must always be rendered regardless of machine status (allowed or revoked)
  - Use `data-machine-id` attribute for machine ID (same pattern as revoke/unrevoke buttons)

  **Must NOT do**:
  - Do not remove or alter the existing Revoke/Unrevoke button
  - Do not add a modal, dialog, toast, or popup for confirmation
  - Do not import external icon libraries or CSS frameworks
  - Do not change the `.btn`, `.btn-danger`, `.btn-confirm` CSS classes (add new class only if needed)

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Small inline-JS + HTML addition within a known function
  - **Skills**: `[]`

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Wave 2 (after Task 1)
  - **Blocks**: Task 3
  - **Blocked By**: Task 1

  **References**:

  **Pattern References**:
  - `worker/src/index.ts:393-406` — `actionBtn` construction and row HTML rendering: this is where the trash button HTML is appended to the actions cell
  - `worker/src/index.ts:412-428` — `confirmRevoke(btn)` function: exact confirmation pattern to mirror for `confirmDelete`
  - `worker/src/index.ts:430-433` — `revoke(machineId)` function: exact API call pattern to mirror for `deleteMachine`

  **Styling References**:
  - `worker/src/index.ts:207-225` — `.btn`, `.btn-danger:hover`, `.btn-confirm` CSS: reuse these existing classes for the trash button
  - `worker/src/index.ts:252` — `.actions-cell { white-space: nowrap; }`: ensures buttons sit side by side

  **Test References**:
  - `worker/src/index.test.mjs:44-61` — Existing test checks for `onclick="confirmRevoke(this)"` and `onclick="unrevoke(this)"` in rendered HTML: new test in Task 3 will check for `onclick="confirmDelete(this)"`

  **WHY Each Reference Matters**:
  - The `actionBtn` variable and the `actions-cell` `<td>` define exactly where the new trash button goes — append it after `actionBtn` in the same cell
  - `confirmRevoke` is the two-click confirmation pattern the trash button must replicate identically
  - The existing CSS classes already handle the visual states (normal, danger hover, confirm) — just reuse them

  **Acceptance Criteria**:

  - [ ] Trash button appears in admin page HTML for every machine row (both allowed and revoked)
  - [ ] `confirmDelete(btn)` JS function exists in the inline script
  - [ ] `deleteMachine(machineId)` JS function exists in the inline script
  - [ ] Trash button uses `data-machine-id` attribute (no inline machine ID interpolation)
  - [ ] First click changes button to confirm state; second click triggers deletion
  - [ ] 3-second timeout reverts confirm state back to trash icon
  - [ ] `node --test src/index.test.mjs` still passes

  **QA Scenarios (MANDATORY):**

  ```
  Scenario: Trash button rendered on every machine row
    Tool: Bash (worker fetch — GET /admin?token=<token>)
    Preconditions: At least one machine registered in KV
    Steps:
      1. Fetch admin page HTML via GET /admin?token=<valid-token>
      2. Assert HTML contains `onclick="confirmDelete(this)"`
      3. Assert HTML contains a trash-related class or identifier (e.g., `btn-delete` or `delete-btn`)
      4. Assert the delete button markup uses `data-machine-id=` with runtime interpolation (not inline machine IDs)
    Expected Result: `confirmDelete` handler found in rendered HTML, data attributes use safe interpolation
    Failure Indicators: `confirmDelete` not found, inline machine IDs in onclick handlers
    Evidence: .sisyphus/evidence/task-2-trash-rendered.txt

  Scenario: Safe inline action handler (no machine ID interpolation)
    Tool: Bash (worker fetch)
    Preconditions: Admin page accessible
    Steps:
      1. Fetch admin page HTML
      2. Assert NO pattern like `confirmDelete(this, '<machine-id>')` exists
      3. Assert `data-machine-id` uses the `machineIdAttr` variable pattern (safe interpolation)
    Expected Result: All delete-related handlers use data attributes, not inline string interpolation
    Failure Indicators: Raw machine ID visible in onclick attribute
    Evidence: .sisyphus/evidence/task-2-safe-handlers.txt
  ```

  **Commit**: YES
  - Message: `feat(admin): add trash/delete button to machine rows`
  - Files: `worker/src/index.ts`
  - Pre-commit: `node --test src/index.test.mjs`

---

- [x] 3. Add `node:test` coverage for delete endpoint and rendering

  **What to do**:
  - In `worker/src/index.test.mjs`, add new test cases after the existing two tests
  - **Test 1 — Rendering**: Verify admin page HTML contains `onclick="confirmDelete(this)"` and safe `data-machine-id` pattern for delete buttons (mirror the existing "avoids inline machine id interpolation" test)
  - **Test 2 — Endpoint auth**: `POST /admin/delete` without auth returns 401
  - **Test 3 — Successful deletion**: Create a mock KV with a machine record, call `POST /admin/delete` with valid auth + machine_id, assert 200 + `{ ok: true }` + KV.delete was called with correct key
  - **Test 4 — Delete then re-register**: After deletion, call `POST /check` with same machine_id, assert response `{ status: "allowed" }` and KV.put was called to recreate the record
  - **Test 5 — Not found**: `POST /admin/delete` with valid auth but unknown machine_id returns 404
  - Use the existing `createEnv(token)` mock helper — enhance it to track `delete` calls if needed (add a `deleteCalls` array to the mock KV)

  **Must NOT do**:
  - Do not modify existing tests
  - Do not change the `createEnv` helper's default behavior for existing tests

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Adding 5 test cases following an established pattern in a 61-line file
  - **Skills**: `[]`

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Wave 3 (after Tasks 1 & 2)
  - **Blocks**: F1-F3
  - **Blocked By**: Task 1, Task 2

  **References**:

  **Test Pattern References**:
  - `worker/src/index.test.mjs:1-18` — `createEnv(token)` mock factory: extend to track delete calls
  - `worker/src/index.test.mjs:44-61` — "avoids inline machine id interpolation" test: exact pattern for the rendering assertion test
  - `worker/src/index.test.mjs:24-42` — "serializes token safely" test: shows how to fetch admin page and assert HTML content

  **Implementation References**:
  - `worker/src/index.ts:560-586` — `handleRevoke`: the pattern `handleDelete` follows, useful for understanding the expected request/response shape
  - `worker/src/index.ts:460-500` — `handleCheck`: the auto-registration logic that makes delete→re-register work

  **WHY Each Reference Matters**:
  - `createEnv` is the shared test harness — all tests depend on it. Need to understand its mock shape to add delete-tracking
  - The existing "avoids inline machine id interpolation" test is the template for the new rendering test — same assertion style
  - `handleCheck` auto-registration is the reason delete→re-register works — the test must prove this cycle

  **Acceptance Criteria**:

  - [ ] 5 new test cases added to `worker/src/index.test.mjs`
  - [ ] `node --test src/index.test.mjs` passes with 7 total tests (2 existing + 5 new), 0 failures
  - [ ] Tests cover: rendering, auth rejection, successful deletion, not-found, delete→re-register

  **QA Scenarios (MANDATORY):**

  ```
  Scenario: All tests pass including new delete coverage
    Tool: Bash
    Preconditions: Tasks 1 and 2 completed, worker code compiles
    Steps:
      1. cd to worker/ directory
      2. Run `node --test src/index.test.mjs`
      3. Assert output contains "✔" for all 7 tests
      4. Assert output contains "fail 0"
    Expected Result: 7 tests pass, 0 fail
    Failure Indicators: Any test shows "✗" or "fail" count > 0
    Evidence: .sisyphus/evidence/task-3-test-results.txt

  Scenario: Delete-then-re-register test proves reappearance
    Tool: Bash (via test runner)
    Preconditions: Worker tests configured with mock KV
    Steps:
      1. Run only the re-register test: `node --test src/index.test.mjs --test-name-pattern "re-register"`
      2. Assert the test passes
      3. Verify the test asserts: delete returns 200, subsequent check returns `{ status: "allowed" }`, KV.put was called
    Expected Result: Test passes confirming delete→check→re-register cycle works
    Failure Indicators: Test fails or does not exist
    Evidence: .sisyphus/evidence/task-3-reregister-test.txt
  ```

  **Commit**: YES
  - Message: `test(admin): add delete endpoint and rendering tests`
  - Files: `worker/src/index.test.mjs`
  - Pre-commit: `node --test src/index.test.mjs`

---

## Final Verification Wave (MANDATORY — after ALL implementation tasks)

> 3 review agents run in PARALLEL. ALL must APPROVE. Present consolidated results to user and get explicit "okay" before completing.

- [ ] F1. **Plan Compliance Audit** — `oracle`
  Read the plan end-to-end. For each "Must Have": verify implementation exists (read file, run command). For each "Must NOT Have": search codebase for forbidden patterns — reject with file:line if found. Check evidence files exist in `.sisyphus/evidence/`. Compare deliverables against plan.
  Output: `Must Have [N/N] | Must NOT Have [N/N] | Tasks [N/N] | VERDICT: APPROVE/REJECT`

- [ ] F2. **Code Quality Review** — `unspecified-high`
  Run `node --test src/index.test.mjs` from `worker/`. Review all changed files for: `as any`, empty catches, console.log in prod, commented-out code, unused imports. Check AI slop: excessive comments, over-abstraction, generic names. Verify CSS consistency with existing theme.
  Output: `Tests [N pass/N fail] | Files [N clean/N issues] | VERDICT`

- [ ] F3. **Scope Fidelity Check** — `quick`
  For each task: read "What to do", read actual diff. Verify 1:1 — everything in spec was built, nothing beyond spec was built. Check "Must NOT do" compliance. Verify no changes outside `worker/src/index.ts` and `worker/src/index.test.mjs`.
  Output: `Tasks [N/N compliant] | Out-of-scope files [CLEAN/N files] | VERDICT`

---

## Commit Strategy

| Commit | Message | Files | Pre-commit |
|--------|---------|-------|------------|
| 1 | `feat(admin): add POST /admin/delete endpoint` | `worker/src/index.ts` | `node --test src/index.test.mjs` |
| 2 | `feat(admin): add trash/delete button to machine rows` | `worker/src/index.ts` | `node --test src/index.test.mjs` |
| 3 | `test(admin): add delete endpoint and rendering tests` | `worker/src/index.test.mjs` | `node --test src/index.test.mjs` |

---

## Success Criteria

### Verification Commands
```bash
# From worker/ directory
node --test src/index.test.mjs   # Expected: 7 pass, 0 fail
```

### Final Checklist
- [ ] All "Must Have" present
- [ ] All "Must NOT Have" absent
- [ ] All tests pass (7/7)
- [ ] Trash button visible on every row in admin page
- [ ] Delete removes machine from KV
- [ ] Re-check recreates deleted machine
