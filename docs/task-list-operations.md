# Task List Operations Checklist

This checklist prepares the first hosted release of Simple To-Do List. The
release serves the packaged React app from FastAPI on one managed HTTPS origin,
keeps task data in the user's Chrome profile, and does not collect task text,
completion status, or task-action telemetry.

## Delivery Package

- Build the React app under `frontend/` and serve the resulting package through
  the FastAPI host in `backend/api/main.py`.
- Keep production traffic on one stable managed HTTPS origin. The business
  operator must choose the managed host and final public address before deploy
  under ARC-OQ-001.
- Keep host administration, monitor credentials, notification settings, and
  provider configuration outside the app code and repository.
- Preserve the BuildIQ Preview Contract v1 shape: FastAPI exposes
  `/api/health`, serves `/`, and serves packaged assets from `/assets/...`.
- Do not add task HTTP operations. After the page loads, adding and completing
  tasks must use browser storage only.

## Hosted Verification

Run hosted verification after deploying the packaged build to the selected
managed HTTPS origin.

1. Open the production origin in current stable desktop Chrome using a clean
   browser context dedicated to verification.
2. Confirm the page renders the task list UI, including the empty-state view for
   a first visit with no stored tasks.
3. Confirm the "My tasks" heading or equivalent primary task-list surface is
   visible.
4. Confirm referenced static assets load from the same origin and no broken
   asset prevents the app from rendering.
5. Confirm `GET /api/health` returns a successful health payload.
6. Treat a successful health response as necessary but not sufficient. The
   release is healthy only when the rendered page and assets are also working.
7. Do not read `localStorage`, enter tasks, complete tasks, export storage, or
   log task actions during hosted verification.

To verify failure handling, exercise the monitor or equivalent manual check
against these cases:

- A healthy hosted build where the page renders and assets load.
- An unreachable page, such as a disabled route, stopped service, or blocked
  host.
- A broken asset case where the entry page is reachable but the packaged app
  cannot render.

The unhealthy cases must trigger the configured business notification policy
without including task text, completion status, storage contents, or browser
profile data.

## Availability Monitor

Configure EXT-002 only after ARC-OQ-001 and ARC-OQ-002 are resolved.

- ARC-OQ-001: the business operator chooses the managed host and stable
  production address.
- ARC-OQ-002: the business operator chooses the monitoring provider, check
  cadence, failure policy, and alert destination.

The monitor must use a dedicated clean browser context and verify rendered page
availability, not only HTTP reachability. Its check should prove that the task
list shell and restored empty-state UI render on the production origin.

The monitor must not:

- Read or write browser task storage.
- Add, complete, edit, delete, or otherwise create task actions.
- Capture screenshots or logs containing a user's tasks.
- Send task text or completion status to analytics, alert messages, traces, or
  external logs.

The configured failure policy should notify the business when the rendered page
check fails. Do not hardcode the alert destination or cadence in application
code, and do not claim an uptime target. This monitor covers app delivery only;
it does not prove browser storage health and does not create offline
availability.

## First-User Rollout

Use the intended user's current stable desktop Chrome and the selected private
browser profile.

Before the trial:

1. Tell the user the app is tied to the stable production origin and their
   private Chrome profile.
2. Explain that tasks are internal reminders only and should not include
   confidential details.
3. Explain that there is no app account, backup, sync, import, or cross-device
   recovery in this release.
4. Explain that clearing site data, switching Chrome profiles, or moving to a
   different origin can make the saved list disappear or become unavailable.
5. Ask KPI-001 baseline: "Where do you primarily keep active tasks today?"
6. Record only the qualitative answer, not task content.

During the trial:

- Ask the user to manually capture active reminders from notes or messages into
  the app when they choose to use it.
- Keep support focused on opening the stable origin, using the intended Chrome
  profile, and understanding visible storage or save errors.
- Do not inspect the user's stored tasks or collect task-action analytics.

After the trial:

1. Ask KPI-001 follow-up: "Where do you primarily keep active tasks now?"
2. Compare the qualitative answer with the baseline. The target is that the app
   is now the user's main list for active tasks.
3. Record the outcome as a qualitative rollout note without task names, task
   descriptions, completion status, screenshots, analytics events, or exported
   browser storage.

## Operator Boundaries

- App availability is separate from storage health. A hosted page can be
  healthy while a local browser profile has blocked, full, cleared, or invalid
  storage.
- Browser-local storage is not a security boundary against someone with access
  to the same device and profile.
- Provider administration belongs in the managed host and monitoring provider,
  not in frontend code, backend code, browser storage, or repository files.
- Operational logs may cover page and asset delivery, but they must not become
  a record of task usage.
