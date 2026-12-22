# Task List Verification

This procedure records the verification evidence required for TASK-004 and keeps
it separate from Gherkin coverage. Do not inject faults into production code;
use browser devtools, controlled profile state, storage permissions, quota/denial
simulation from the browser, and test-only harness scripts.

## Automated Model And Persistence Tests

- Run the supported frontend Jest command from the frontend application root:
  `npx jest --coverage --coverageReporters=json-summary --json --outputFile=jest.json`.
- The TASK-004 coverage is in:
  - `frontend/src/tasks/__tests__/taskModel.test.js`
  - `frontend/src/tasks/__tests__/browserTaskStore.test.js`
- The tests cover input normalization and rejection, immutable stable-ID
  transforms, versioned snapshot validation, missing key versus unreadable data,
  read failures, validation failures, write failures for add and complete, lock
  refusal, stale conflicts, no fallback write, no revision change on failure, and
  exactly one `setItem` while locked on success.

## Persistent Profile Browser Checks

Record the reference hardware decision before measuring or capturing browser
evidence.

- ARC-OQ-004 reference machine:
  - Owner:
  - Device model:
  - CPU:
  - Memory:
  - Storage:
  - OS and version:
  - Chrome version:
  - Date:

Use current stable desktop Chrome with a production build on the managed HTTPS
origin. Preview may use localhost. Use one private browser profile dedicated to
this evidence run.

1. Open the app with an empty profile and verify first visit shows no tasks.
2. Add at least two tasks with repeated visible text, complete only one by its
   stable row action, close Chrome, reopen the same profile, and verify the same
   IDs' visible states are preserved.
3. Force a read denial or unreadable storage response, reload, and verify the app
   refuses to treat the snapshot as valid and does not overwrite storage.
4. Force a validation failure by placing malformed JSON or an invalid versioned
   snapshot under `simple-todo-list.tasks.v1`, reload, and verify recovery
   requires restoring valid storage rather than fallback writes.
5. Restore valid storage, then force quota or write denial separately for add and
   complete. Verify each mutation reports failure, does not advance revision, and
   leaves the previously committed storage unchanged.
6. Disable or deny Web Locks for the profile, attempt a mutation, and verify the
   mutation is refused without writing.
7. Restore browser access and reload. Verify committed storage matches the last
   successful snapshot.

## Real Two-Tab Race Checks

Use two tabs from the same profile and origin. Capture storage before and after
each case.

1. With the storage key absent, load both tabs at revision `null`.
2. Trigger an add in both tabs from that same initial view.
3. Verify exactly one tab commits, the other refuses the stale overwrite, and a
   reload recovers to the single committed snapshot.
4. Seed one valid snapshot, load both tabs at the same stored revision, and
   trigger conflicting mutations.
5. Verify exactly one commit, a stale refusal in the other tab, no unlocked
   fallback write, and recovery to the committed snapshot after reload.

## Privacy And Literal Text Evidence

Inspect network requests in Chrome devtools during initial load, add, and
complete.

- Confirm task IDs, task text, completion status, revisions, and storage payloads
  are absent from request URLs, headers, and bodies after page load.
- Confirm there are no task HTTP operations; actions use same-page browser
  storage only.
- Add HTML-looking text such as `<img src=x onerror=alert(1)>` and
  `<strong>Renew permit</strong>`. Verify it displays literally as text and does
  not execute or alter markup.

## Release Gate Evidence

Apply the BuildIQ gates without inventing extra thresholds or SBOM requirements.

- Frontend lint: `npx eslint . -f json -o eslint-report.json`
- Frontend build: `npm run build`
- Frontend unit coverage:
  `npx jest --coverage --coverageReporters=json-summary --json --outputFile=jest.json`
- Backend lint: `ruff check . --output-format=json --output-file=ruff-report.json`
- Backend unit coverage:
  `pytest --json-report --json-report-file=pytest.json --cov=.`
  `--cov-report=json:pytest-coverage.json`
- Dependency and CVE checks: run the BuildIQ-selected dependency/CVE tools for
  the frontend and backend package sets and attach their reports.

## Latency Evidence

Use the ARC-OQ-004 reference machine, current stable desktop Chrome, and a
production build. Do not add production latency tracking.

1. Save 100 synthetic tasks with realistic user-visible text.
2. Start an add case from the 100-task state.
3. Measure from action dispatch to the next paint that shows the committed
   added task. Do not stop timing at save completion or React state completion.
4. Restore the 100-task state, start a complete case, and measure from action
   dispatch to the next paint showing the committed completion.
5. Record hardware, Chrome version, storage size, add result, complete result,
   and whether each result is within the 250 ms target.
6. If the target is missed, record remediation and rerun evidence. Do not add
   non-functional FACs or Gherkin coverage for this measurement.
