# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** Simple To-Do List
- **Version:** 1.1

---

## 1. Architecture Summary

The first release delivers one feature: **FEAT-001 — Personal To-Do List**. One person at a small business can add, view, and complete tasks in current stable desktop Chrome. The React app shows separate active and completed task counts above the list, derived from the same browser-local snapshot as the list. FastAPI serves the React app from a single managed HTTPS origin. Task text and completion status stay in the browser; there is no task API or server database. Browser writes are serialized, and a tab with an outdated list must reload before it can save. A failed write never appears as a successful change.

## 2. Architecture Drivers

- PRD-FR-001 — Add nonblank tasks and show saved tasks in one list; explain why blank submissions are rejected.
- PRD-FR-002 — Mark a task complete without removing it from the list or changing other tasks.
- PRD-FR-003 — Restore tasks and their status on return visits; a failed write must leave the displayed and saved lists unchanged.
- PRD-FR-004 — Show separate active and completed task counts above the list, derived from restored or successfully saved tasks.
- PRD-NFR-001 — Keep task text and completion status in the browser without sending them to a remote service.
- CON-001 — Limit the release to one feature, one user, and one browser.
- CON-002 — No fixed deadline, budget cap, or special compliance requirement applies.

## 3. Architecture Principles

1. Keep task data and task operations in the browser. Hosting delivers the application, not the user's data.
2. Persist a change before displaying it as successful. If saved data cannot be read, block changes instead of treating the list as empty.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **Individual task owner (PERSONA-001)** — Opens the app in a private browser profile to add, view, and complete personal work reminders.
- **Business operator** — Deploys the app to the managed host, owns the availability check, and receives alerts.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Managed app host | Runs FastAPI and manages public HTTPS certificates | HTTPS to the browser; provider deployment interface | Managed provider operates the platform; business owns app configuration |
| EXT-002 | Synthetic availability monitor | Checks that the production page renders and alerts the business | HTTPS browser check; notification to the business | Business owns the check and alert response |

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React | Use the repository-supported React stack | Standard frontend technology stack for generated applications. |
| Backend | FastAPI | Use the repository-supported FastAPI stack | Standard backend API technology stack for generated applications; serves the React build without task endpoints. |
| Data | Web Storage (`localStorage`) and Web Locks API | Current stable desktop Chrome; storage scoped to the app's HTTPS origin and browser profile | Persists data between visits and serializes mutations across tabs without a remote store. |
| Hosting | Managed app host | One public production HTTPS origin; provider manages certificates; provider selection TBD under ARC-OQ-001 | Serves the app from a consistent address and avoids business-managed TLS infrastructure. |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React Task List

- **Responsibility:** Render the list and completion labels. For PRD-FR-004, derive separately labeled active and completed counts from the same snapshot as the list and render them above it on the same page. Handle add and complete actions, validate nonblank text, and show load, save, and stale-tab messages.
- **Inputs:** User actions, loaded task snapshots, and persistence outcomes.
- **Outputs:** Validated task commands and visible list, dashboard, or error states.
- **Dependencies:** React and COMP-002.
- **Repository Area:** `TBD` (ARC-OQ-003).

#### COMP-002 — Browser Task Store

- **Responsibility:** Read and validate the saved snapshot, serialize writes across tabs, detect stale snapshots, and report whether a change was saved.
- **Inputs:** Load requests and validated add or complete commands with the snapshot version the UI is displaying.
- **Outputs:** A loaded or committed snapshot, or a load, save, or stale-tab error.
- **Dependencies:** Chrome's `localStorage` and Web Locks API.
- **Repository Area:** `TBD` (ARC-OQ-003).

#### COMP-003 — FastAPI Web Host

- **Responsibility:** Serve the React entry page and packaged assets. Do not process task data.
- **Inputs:** Public HTTPS page and asset requests forwarded by EXT-001.
- **Outputs:** HTML, static assets, and standard HTTP errors.
- **Dependencies:** React build output and EXT-001.
- **Repository Area:** `TBD` (ARC-OQ-003).

### 6.2 Data Flow

1. Chrome loads the entry page and assets from COMP-003 over HTTPS. These requests carry no task text or completion status.
2. COMP-001 asks COMP-002 to load the saved snapshot. A missing storage key means an empty list. COMP-001 renders the list and derives both counts from the loaded snapshot; an empty list yields zero for both counts. Unreadable or invalid saved data produces a load error, blocks changes, and prompts the user to reload rather than replacing the data or displaying zero counts.
3. On add, COMP-001 rejects empty or whitespace-only input with a short message and leaves both counts unchanged. On complete, it submits the selected task's stable ID. Valid actions go only to COMP-002.
4. COMP-002 acquires an exclusive, origin-scoped Web Lock, then rereads and validates the stored snapshot while holding the lock. If the stored version differs from the displayed version, it refuses the write. Otherwise it applies the action and writes the complete new snapshot, including a new unique revision, in one `localStorage.setItem` operation.
5. COMP-001 updates the list and dashboard together from the committed snapshot after a successful write, without reloading. On failure it keeps the prior list and counts and shows an error. On a version conflict it asks the user to reload and blocks further writes from that stale view. A completed item stays in the same list labeled `Complete`.

## 7. Architecture Decisions

### ARD-DEC-001 — Serve React From FastAPI on One HTTPS Origin

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-NFR-001

**Decision**

Build React using the repository-supported stack and serve the packaged page and assets through FastAPI on one managed HTTPS origin. FastAPI exposes no task operations.

**Rationale**

One deployment is enough to deliver the feature. A stable origin also keeps the browser's saved list accessible across releases.

**Consequences**

- The public address serves the same application to any visitor, but it does not serve the intended user's saved tasks.
- Changing the origin does not carry the browser's existing list to the new address.

**Alternatives Considered**

- Separate frontend and backend hosting adds a second deployment without a task API to justify it.
- Running both services locally would require the user to maintain a local installation.

### ARD-DEC-002 — Use One Browser-Local Snapshot as the System of Record

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-NFR-001

**Decision**

Keep the task records in one versioned `localStorage` snapshot. Restore the snapshot before enabling changes. Do not add retention expiry, cloud backup, or sync. If the snapshot cannot be read or validated, block changes until a reload succeeds; do not offer an in-app reset.

**Rationale**

A single snapshot is sufficient for the personal list and allows tasks and their completion status to be committed together without a remote database.

**Consequences**

- A failed write leaves the last committed snapshot intact and does not change the visible list.
- Clearing site data can remove the entire list. The app cannot restore it.

**Alternatives Considered**

- Session-only storage would lose tasks between visits.
- A remote database would send task data off the browser and add scope the release does not need.

### ARD-DEC-003 — Serialize Writes and Refuse Stale Tabs

- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003

**Decision**

Allow one mutation at a time across tabs. Hold a Web Lock across the reread, revision comparison, and write. A stale tab must warn the user and require a reload; it does not merge or automatically synchronize lists. If the lock cannot be acquired for the operation because the API is unavailable or errors, fail the save rather than writing without the lock.

**Rationale**

Checking the revision under a lock prevents two tabs from both reading the same revision and then overwriting each other's changes.

**Consequences**

- Two tabs may display the list, but after one commits a change the other must reload before it can save from that older view.
- Current stable desktop Chrome is the supported browser for the first release.

**Alternatives Considered**

- Automatic multi-tab sync adds update and conflict-handling behavior outside the first-release design.
- A revision check without a lock leaves a race between the check and the write.

### ARD-DEC-004 — Monitor Page Availability Without Tracking Task Use

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001

**Decision**

Use an automated HTTPS browser check that verifies the production page renders and alerts the business on failure. Use a dedicated probe context that does not add or complete tasks. Do not collect task-action telemetry.

**Rationale**

A rendered-page check catches broken asset loading as well as an unreachable entry page, without inspecting a user's browser or task list.

**Consequences**

- The monitor covers app delivery, not an individual browser profile's storage health. The app reports storage errors locally.

**Alternatives Considered**

- Relying on the hosting dashboard and user reports would make availability detection reactive.

### ARD-DEC-005 — Derive Dashboard Counts From the Displayed Task Snapshot

- **Status:** Accepted
- **Related Requirements:** PRD-FR-003, PRD-FR-004, PRD-NFR-001

**Decision**

In COMP-001, count tasks whose completion flag is false as active and tasks whose flag is true as completed. Use the same loaded or committed snapshot that renders the list. Do not store the counts separately or send them off the browser.

**Rationale**

Deriving both counts from the list's snapshot keeps the dashboard and list consistent on return visits and after successful saves, without introducing another state that can fall out of sync.

**Consequences**

- Blank submissions, failed saves, and stale-tab rejections leave both counts unchanged. A stale tab's counts continue to summarize its displayed list until reload.
- The dashboard requires no snapshot schema change, migration, or API.

**Alternatives Considered**

- Persisted counters duplicate information already present in the task records and would have to be kept consistent with those records on each write.

## 8. API and Integration Architecture

### ARD-API-001 — App Page and Static Assets

- **Type:** File
- **Operation/Topic:** `GET /` and `GET` requests to bundled asset URLs referenced by the entry page
- **Provider:** COMP-003 through EXT-001
- **Consumers:** Desktop Chrome and EXT-002
- **Authentication:** None; public HTTPS content.
- **Versioning:** Keep the entry URL stable and publish the entry page and asset references from the same build. There is no public task API to version.

**Request/Input Contract**

Read-only HTTPS requests for the entry page and build assets. No task text, task ID, or completion status is passed in the URL, request body, or headers.

**Response/Output Contract**

`GET /` returns the React entry HTML on success. Referenced assets return their appropriate content types and contain only application code and static content, never user tasks.

**Error Handling**

Missing assets return `404`; host or application failures use standard HTTP errors. Page and asset requests are idempotent and may be retried by reloading. An HTTP failure does not change browser task storage. EXT-002 checks the rendered page, not HTTP status alone.

## 9. Data Architecture

### DATA-001 — Personal Task List Snapshot

- **Purpose:** Restore the full list and each task's completion status on later visits. The snapshot contains a schema version, a unique revision for stale-write detection, and task records with a stable local ID, text, and completion flag. The dashboard counts in PRD-FR-004 are derived from these records and are not stored in the snapshot.
- **System of Record:** The snapshot in `localStorage` for the production origin and the user's browser profile, managed by COMP-002.
- **Classification:** Internal — internal reminders only; no confidential details.
- **Retention:** No automatic expiry for active or completed tasks. Clearing site data removes the list. There is no app-managed backup or remote copy.
- **Key Relationships:** One snapshot contains the list's task records. Each task ID identifies one record within the list. There are no server-side user or workspace records.

### Data Migration

- **Required:** No.
- **Approach:** No import from notes or messages. The user can manually enter active reminders. No existing application task data needs migration for the first release.

## 10. Security Architecture

### ARD-SEC-001 — Public App, Browser-Local Internal Reminders

- **Related Requirements:** PRD-NFR-001

The implementation must:

- Serve the public app over HTTPS and keep task data scoped to the app origin and browser profile.
- Render task text as plain text, never as executable markup. Serve application assets from the same origin and avoid third-party scripts that could access storage.
- Explain that the intended user should use a private browser profile and enter internal reminders only, without confidential details.

The implementation must not:

- Send task text or completion status to FastAPI, the host, analytics, error-reporting services, or the availability monitor.
- Put task data in URLs, logs, metrics, traces, or alerts.
- Present browser storage as an authentication boundary for people with access to the same browser profile or device.

### Security Controls

- **Authentication:** No app accounts or sign-in. Hosting administration uses the provider's administrative access controls, separate from public app access.
- **Authorization:** No app roles or task API permissions. The browser's origin and profile boundaries control which browser context can reach saved tasks.
- **Secrets Management:** No runtime application secrets are needed for task operations. Keep any host or monitor administrative credentials in the respective provider's management controls, never in the React bundle or repository.
- **Encryption:** HTTPS protects app delivery in transit. Task data does not travel over the network. No application-level encryption at rest; local protection depends on the browser profile and device.
- **Audit Logging:** No task-action audit log. Operational logs cover web delivery only and are not a record of who used the task list.
- **Dependency/CVE Scanning:** Enforced by BuildIQ's build checks
- **SBOM:** Not in scope for now

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Task Update Latency

- **Target:** With 100 saved tasks, a successful add or complete action updates the visible list within 250 milliseconds of the action in current stable desktop Chrome.
- **Validation Method:** Use a production build and synthetic tasks. Start each measured add or complete case with 100 saved tasks. Record elapsed time from action dispatch to the browser paint showing the saved change; report the browser version and test hardware. Reference hardware selection is TBD under ARC-OQ-004.

### ARD-OPS-002 — Persistence and Safe Failure

- **Target:** Closing and reopening the list in the same profile and origin, without clearing site data, restores saved tasks and status. Failed add or complete writes leave both the displayed and committed snapshots unchanged. Unreadable saved data blocks changes. A stale tab cannot overwrite committed data. For PRD-FR-004, restored tasks yield the saved list's counts, and a failed or rejected write leaves both displayed counts unchanged.
- **Validation Method:** Reopen Chrome after saving an active and a completed task. Force storage-write failure separately for add and complete, then restore storage and reload to verify the prior snapshot. Force read failure and load invalid stored data; verify an error and no replacement write. Submit conflicting actions from two tabs loaded from the same revision; verify that only the first commit succeeds and that the stale tab warns before any overwrite. Verify both counts on reopen and that neither changes on write failure or stale-tab rejection. Verify that a load error does not appear as a zero-count dashboard.

### ARD-OPS-003 — Detect Hosted Page Failures

- **Target:** The synthetic check passes only if the production page renders the app. A failed check triggers a business alert under the configured alert policy. Check cadence and notification configuration are TBD under ARC-OQ-002; no uptime percentage was agreed.
- **Validation Method:** Exercise the probe against a healthy build and against an unreachable page or broken asset. Verify that the unhealthy case triggers the configured alert without including task data.

The supported workload is one user's personal list. The 100-task performance fixture is a benchmark, not a task limit or a capacity claim for larger lists.

## 12. Observability

- **Logging:** Use host access and server error logs for page and asset delivery. Keep browser validation and storage errors visible to the user rather than forwarding them to a remote service.
- **Metrics:** Use synthetic page-check results for availability. Measure task latency in browser tests, not through production task telemetry.
- **Tracing:** No distributed tracing or client task-event tracing for this release.
- **Alerting:** EXT-002 alerts the business when the production check fails under the configured policy (ARC-OQ-002).
- **Sensitive Data Restrictions:** Do not capture task text, completion status, browser storage contents, task actions, or dashboard counts in observability systems.

## 13. Deployment Architecture

- **Environments:** Local development and browser testing, plus one hosted production environment. No hosted staging environment.
- **Deployment Model:** Package the React production build with FastAPI. The managed host exposes one stable public HTTPS origin and manages certificates. The browser communicates with that origin to load the application; task operations have no network dependency after the page loads.
- **Configuration Management:** Use repository-supported build and runtime configuration for the static asset location and host settings. Configure the production origin and probe at the hosting and monitoring layers. No task storage credentials or task service URL are needed.
- **Rollback:** Not in scope for now
- **Infrastructure as Code:** Not in scope for now

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Verify blank-input rejection, task creation, completion of only the selected task, and snapshot validation. Verify count derivation for empty and mixed-status snapshots (PRD-FR-004).
- **Integration tests:** Verify browser-store reads and writes, failure handling, and cross-tab write serialization in desktop Chrome.
- **Contract tests:** Verify that `GET /` and referenced assets meet ARD-API-001, with correct content types and no task endpoints.
- **End-to-end tests:** Verify adding, viewing, completing, reopening, and retaining status; exercise blank input, read failure, both mutation failures, and a stale tab. For PRD-FR-004, verify the separately labeled zero counts above an empty list, the active count increasing by one on add, both counts changing by one in opposite directions on completion, and the completed count staying unchanged on add. Verify these successful updates without a reload. Verify unchanged counts on blank input, both failed saves, and stale-tab rejection; no zero-count dashboard on read failure; and one active and one completed task counted after reopening a list saved with those two tasks.
- **Security tests:** Inspect browser network traffic during task operations and confirm no task text, completion status, or dashboard counts leave the browser. Verify that text resembling HTML is displayed literally and does not execute.
- **Performance tests:** Apply the 100-task benchmark and validate the 250-millisecond target in ARD-OPS-001.

Minimum quality expectations:

- **Coverage Threshold:** Enforced by BuildIQ's build checks
- **Blocking Security Severity:** Enforced by BuildIQ's build checks
- **Required Build/Lint Checks:** Enforced by BuildIQ's build checks

## 15. Architecture Constraints

- ARC-CON-001 — The implementation must follow the mandated technology stack in Section 5: React for the frontend and FastAPI for the backend.
- ARC-CON-002 — The release is limited to FEAT-001, one intended user, and current stable desktop Chrome. Shared or multi-user lists, cross-device sync, editing, deleting, and reopening completed tasks are out of scope.
- ARC-CON-003 — Task data is limited to internal reminders without confidential details. Keep task text and status in the browser; do not send them to a remote service.
- ARC-CON-004 — Use one managed public HTTPS production origin, with provider-managed certificates. The browser profile, not an app account, scopes the list.
- ARC-CON-005 — No fixed deadline, budget cap, or special compliance requirement applies, per CON-002.

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | Site data is cleared, or the user switches profile or origin. | The saved list is lost or unavailable at the new location. | Keep the production origin stable and explain browser-local storage and the absence of backup during rollout. |
| ARC-RISK-002 | Another person can use the same device and browser profile. | They may see the saved internal reminders. | Use a private profile and avoid confidential details. The public URL by itself does not expose the saved list. |
| ARC-RISK-003 | Storage is denied, full, or contains unreadable data. | A change cannot be saved, or the list cannot be opened. | Report failures visibly, leave the saved state untouched, and block changes when the prior state cannot be read. |
| ARC-RISK-004 | The hosted app is unavailable during a later visit. | The user cannot open the app even if their saved tasks remain on the device. | Monitor the hosted page and alert the business; make no offline availability promise. |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Which managed host and stable production address will the business use? | Business operator | Open | TBD before production deployment |
| ARC-OQ-002 | Which monitoring service, check cadence, failure policy, and alert destination will the business configure? | Business operator | Open | TBD before production monitoring is enabled |
| ARC-OQ-003 | Which repository paths will contain the React UI, browser store, and FastAPI host under the supported repository layout? | Implementation owner | Open | TBD at implementation start |
| ARC-OQ-004 | Which desktop test machine will serve as the reference for measuring the latency target? | Implementation owner | Open | TBD before performance verification |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 — Personal To-Do List | COMP-001, COMP-002, COMP-003 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-004, ARD-DEC-005 | ARD-API-001 | ARD-SEC-001 |