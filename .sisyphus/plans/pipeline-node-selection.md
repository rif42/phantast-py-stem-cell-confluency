# Plan: Pipeline Node Selection Styling

## TL;DR

> Fix the border-color bug in `PipelineStackWidget.render_nodes()` and apply a bright green 4px outline + subtle green tint to **all** selected pipeline nodes. Add a `pytest-qt` test verifying the styling.
>
> **Deliverables**:
> - Fixed `src/ui/pipeline_stack_widget.py`
> - New `tests/ui/test_pipeline_stack_widget.py`
>
> **Estimated Effort**: Quick
> **Parallel Execution**: NO (TDD sequence: test → fix → verify)
> **Critical Path**: Write failing test → Fix `render_nodes()` → Run all tests

---

## Context

### Original Request
> "when i have multiple process nodes in the pipeline stack, and im selecting one, the selected process node must have thick bright green outline with green tint on the process node box"

### Interview Summary
**Key Discussions**:
- Green outline thickness: **4px**
- Green tint opacity: **subtle (~12%)**
- Scope of green styling: **ALL selected nodes** turn green, regardless of category. Unselected nodes keep their category color border.
- Also fix existing bug where selected nodes currently get dark gray (`#2D3336`) border instead of any color.

**Research Findings**:
- Bug location: `src/ui/pipeline_stack_widget.py:567-591` (`render_nodes()`)
- Root cause: `border_color` defaults to `#2D3336` before the `is_selected` check, and category colors are assigned in `elif` branches that are skipped when selected.
- Test infrastructure: `pytest` + `pytest-qt` installed; UI tests exist but `tests/ui/` is empty.

### Metis Review
**Identified Gaps** (addressed):
- Scope of green styling clarified with user: ALL selected nodes get green, not just process nodes.
- Test approach: Use stylesheet string assertions (robust enough for this scoped change).
- Guardrails: No drag-drop changes, no external QSS moves, no refactoring beyond the fix.

---

## Work Objectives

### Core Objective
Fix the selected-node border-color bug and apply a consistent bright green 4px outline + subtle green background tint to all selected pipeline nodes in `PipelineStackWidget`.

### Concrete Deliverables
- `src/ui/pipeline_stack_widget.py` — fixed `render_nodes()` stylesheet logic
- `tests/ui/test_pipeline_stack_widget.py` — pytest-qt test covering selected and unselected node styling

### Definition of Done
- [ ] `pytest tests/ui/test_pipeline_stack_widget.py -v` passes
- [ ] `pytest tests/ -v` passes with no regressions

### Must Have
- Category color resolved **before** the `is_selected` branch
- Selected nodes show `border: 4px solid #00B884`
- Selected nodes show `background-color: rgba(0, 184, 132, 0.12)`
- Unselected nodes retain their 1px category-color border
- A `pytest-qt` test verifies both selected and unselected styling

### Must NOT Have (Guardrails)
- No changes to drag-drop reordering logic
- No changes to node badges, labels, or typography
- No migration of styles to external QSS files
- No changes to `pipeline_view.py` (legacy)
- No changes to controllers or models

---

## Verification Strategy

> **ZERO HUMAN INTERVENTION** - ALL verification is agent-executed.

### Test Decision
- **Infrastructure exists**: YES
- **Automated tests**: TDD (RED → GREEN → REFACTOR)
- **Framework**: pytest + pytest-qt

### QA Policy
Every task includes agent-executed QA scenarios. Evidence saved to `.sisyphus/evidence/`.

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (TDD sequence - strictly sequential):
├── Task 1: Write failing pytest-qt test for selected node styling [quick]
├── Task 2: Fix render_nodes() border-color bug + add green outline/tint [quick]
└── Task 3: Run full test suite, capture evidence [quick]
```

### Dependency Matrix
- **Task 1**: None → Blocks Task 2
- **Task 2**: Task 1 → Blocks Task 3
- **Task 3**: Task 2

### Agent Dispatch Summary
- **Task 1**: `quick` (+ `test-driven-development` skill)
- **Task 2**: `quick` (+ `pyqt6-ui-development-rules` skill)
- **Task 3**: `quick`

---

## TODOs

- [x] 1. Write failing pytest-qt test for selected pipeline node styling

  **What to do**:
  - Create `tests/ui/test_pipeline_stack_widget.py`
  - Write a test that:
    1. Creates a `PipelineStackWidget` with at least one node (e.g., `{"id": "n1", "type": "clahe", "name": "CLAHE", "category": "image_processing", "enabled": True}`)
    2. Programmatically selects the node by setting `widget.active_node_id = "n1"` and calling `widget.render_nodes()`
    3. Finds the `PipelineNodeWidget` for "n1"
    4. Asserts its stylesheet contains `border: 4px solid #00B884` and `background-color: rgba(0, 184, 132, 0.12)`
  - Write a second test/assertion that an **unselected** node does NOT contain those green styling substrings
  - Use `qtbot.addWidget(widget)` for cleanup
  - Ensure `sys.path` is set up if needed (see `tests/conftest.py`)

  **Must NOT do**:
  - Do not assert exact stylesheet string equality (formatting may vary)
  - Do not import PyQt in a way that conflicts with the existing `qapp` pattern in other tests

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Straightforward test file creation with existing patterns
  - **Skills**: `test-driven-development`
    - Needed for RED-GREEN discipline and pytest-qt best practices

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Blocks**: Task 2

  **References**:
  - `src/ui/pipeline_stack_widget.py:533-609` — `render_nodes()` where styling is applied
  - `tests/conftest.py` — path setup and fixtures
  - `tests/test_main_window_ruler.py` — example of `qtbot` usage and `qapp` fixture pattern

  **Acceptance Criteria**:
  - [ ] `pytest tests/ui/test_pipeline_stack_widget.py -v` shows the new test(s) running and **failing** (RED phase)
  - [ ] Test file committed with message: `test(ui): add failing test for selected pipeline node green outline`

  **QA Scenarios**:
  ```
  Scenario: Test compiles and fails as expected (RED)
    Tool: Bash
    Steps:
      1. Run: pytest tests/ui/test_pipeline_stack_widget.py -v
    Expected Result: Test discovery succeeds; at least one test FAILS because green styling is not yet implemented
    Evidence: .sisyphus/evidence/task-1-red-test.txt
  ```

  **Commit**: YES
  - Message: `test(ui): add failing test for selected pipeline node green outline`
  - Files: `tests/ui/test_pipeline_stack_widget.py`

- [x] 2. Fix `render_nodes()` border-color bug and add green outline/tint for selected nodes

  **What to do**:
  - Open `src/ui/pipeline_stack_widget.py`
  - In `render_nodes()` (around lines 560-591), **reorder logic** so that `border_color` is resolved from the node's category/type BEFORE the `is_selected` check
  - Update the `is_selected` branch to apply:
    - `border: 4px solid #00B884`
    - `background-color: rgba(0, 184, 132, 0.12)`
    - Keep `border-radius: 8px`
  - Ensure the unselected branch keeps the 1px `border_color` border (no tint)
  - Remove or consolidate duplicate `setStyleSheet()` calls so the selected stylesheet isn't overwritten later in the loop
  - Verify the node still gets `#nodeCardSelected` object name when selected

  **Must NOT do**:
  - Do not change drag-drop logic (`_on_drag_drop`, `eventFilter`)
  - Do not modify node badge colors, labels, or fonts
  - Do not touch `pipeline_view.py`

  **Recommended Agent Profile**:
  - **Category**: `quick`
    - Reason: Small, targeted stylesheet fix in one method
  - **Skills**: `pyqt6-ui-development-rules`
    - Needed to ensure stylesheet syntax and parent/widget rules are correct

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Blocked By**: Task 1
  - **Blocks**: Task 3

  **References**:
  - `src/ui/pipeline_stack_widget.py:560-591` — buggy stylesheet logic
  - `src/ui/pipeline_stack_widget.py:115` — object name assignment (`nodeCardSelected`)
  - `src/ui/pipeline_view.py:476-502` — legacy reference showing category colors for selected nodes
  - `AGENTS.md` — theme colors: `ACCENT = "#00B884"`

  **Acceptance Criteria**:
  - [ ] The test from Task 1 now **passes** (GREEN phase)
  - [ ] Unselected nodes still show their category-colored 1px border
  - [ ] Selected nodes show 4px `#00B884` border + `rgba(0, 184, 132, 0.12)` tint

  **QA Scenarios**:
  ```
  Scenario: Test passes after fix (GREEN)
    Tool: Bash
    Steps:
      1. Run: pytest tests/ui/test_pipeline_stack_widget.py -v
    Expected Result: All tests PASS
    Evidence: .sisyphus/evidence/task-2-green-test.txt

  Scenario: Full test suite has no regressions
    Tool: Bash
    Steps:
      1. Run: pytest tests/ -v
    Expected Result: All existing tests still pass
    Evidence: .sisyphus/evidence/task-2-full-test.txt
  ```

  **Commit**: YES
  - Message: `fix(ui): resolve category color before selection check; add green outline/tint for selected nodes`
  - Files: `src/ui/pipeline_stack_widget.py`
  - Pre-commit: `pytest tests/ui/test_pipeline_stack_widget.py -v`

- [x] 3. Consolidate/clean up stylesheet logic and capture final evidence

  **What to do**:
  - Review `render_nodes()` for any remaining duplication or dead code in stylesheet construction
  - Ensure `border_color` variable is used consistently (no leftover hardcoded `#2D3336` in selected path)
  - Run `ruff check src/ui/pipeline_stack_widget.py tests/ui/test_pipeline_stack_widget.py` and fix any lint issues
  - Run `pytest tests/ -v` one final time
  - Capture terminal output as evidence

  **Must NOT do**:
  - Do not refactor unrelated methods
  - Do not extract styles to constants/files unless it clearly reduces duplication

  **Recommended Agent Profile**:
  - **Category**: `quick`
  - **Skills**: [] (no special skills needed)

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Blocked By**: Task 2

  **Acceptance Criteria**:
  - [ ] `ruff check` passes on touched files
  - [ ] `pytest tests/ -v` passes
  - [ ] Evidence files captured in `.sisyphus/evidence/`

  **QA Scenarios**:
  ```
  Scenario: Lint and tests clean
    Tool: Bash
    Steps:
      1. Run: ruff check src/ui/pipeline_stack_widget.py tests/ui/test_pipeline_stack_widget.py
      2. Run: pytest tests/ -v
    Expected Result: Both commands exit cleanly (no errors)
    Evidence: .sisyphus/evidence/task-3-final-check.txt
  ```

  **Commit**: YES (optional — only if changes were made)
  - Message: `refactor(ui): consolidate stylesheet logic in render_nodes()`
  - Files: `src/ui/pipeline_stack_widget.py`

---

## Final Verification Wave

- [x] F1. **Plan Compliance Audit** — `oracle`
  Verify that `render_nodes()` resolves category color before `is_selected`, applies 4px `#00B884` border and `rgba(0, 184, 132, 0.12)` tint to selected nodes, and that `tests/ui/test_pipeline_stack_widget.py` exists and passes.
  Output: `Must Have [N/N] | Must NOT Have [N/N] | VERDICT: APPROVE/REJECT`

- [x] F2. **Code Quality Review** — `unspecified-high`
  Run `pytest tests/ -v` and `ruff check src/ui/pipeline_stack_widget.py tests/ui/test_pipeline_stack_widget.py`. Check for `print`, `time.sleep`, or `@ts-ignore` equivalents in Python. Ensure no unused imports.
  Output: `Tests [PASS/FAIL] | Lint [PASS/FAIL] | VERDICT`

- [x] F3. **Real Manual QA** — `unspecified-high`
  Run `python src/main.py`, verify the app launches without errors (screenshot or log evidence). No deep UI interaction required — just confirm no startup crash from stylesheet changes.
  Output: `Launch [PASS/FAIL] | VERDICT`

- [x] F4. **Scope Fidelity Check** — `deep`
  Read the diff for `src/ui/pipeline_stack_widget.py` and `tests/ui/test_pipeline_stack_widget.py`. Confirm only `render_nodes()` and test files were touched. Verify no drag-drop, badge, or controller changes.
  Output: `Scope [COMPLIANT/NON-COMPLIANT] | VERDICT`

---

## Commit Strategy

- **Commit 1**: `test(ui): add failing test for selected pipeline node green outline`
- **Commit 2**: `fix(ui): resolve category color before selection check; add green outline/tint for selected nodes`
- **Commit 3**: `refactor(ui): consolidate stylesheet logic in render_nodes()` (if needed)

---

## Success Criteria

### Verification Commands
```bash
pytest tests/ui/test_pipeline_stack_widget.py -v
pytest tests/ -v
```

### Final Checklist
- [ ] All "Must Have" present
- [ ] All "Must NOT Have" absent
- [ ] All tests pass
