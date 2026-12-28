# Product Requirements Document (PRD)

## Document Metadata

- **Product/Application:** Simple To-Do List
- **Version:** 1.1

---

## 1. Executive Summary

Simple To-Do List gives one person at a small business a single place to add, view, and complete their own tasks. The first release contains one feature: a personal task list saved in the same browser between visits, with a dashboard above the list showing separate counts of the owner's active and completed tasks.

## 2. Problem Statement

The user currently keeps tasks across notes or messages rather than in one list. The first release addresses that fragmentation by giving the user one place to capture and check active tasks.

## 3. Product Vision

The user opens the list to see what still needs doing and what they have already completed.

## 4. Goals and Success Measures

### 4.1 Goals

- Give the user one primary place to keep active tasks.
- Preserve the list and each task’s completion status between visits in the same browser.

### 4.2 Success Measures

| ID | Measure | Baseline | Target | Measurement Method |
|---|---|---|---|---|
| KPI-001 | Where the user primarily keeps active tasks | Tasks are scattered across notes or messages | The to-do list is the user’s main place for active tasks | Ask the user where they keep active tasks before and after trying the list, and compare the answers. |

## 5. Scope

### 5.1 In Scope

- One personal list for adding, viewing, and completing tasks.
- Completed tasks remain visible in the same list and are labeled complete.
- Same-browser persistence, blank-input validation, and visible feedback when a change cannot be saved.
- A dashboard above the personal task list on the same page, showing separate counts of the owner's active and completed tasks.

### 5.2 Out of Scope

- Shared lists, separate lists for multiple employees, and cross-device sync.
- Editing, deleting, or reopening tasks.

## 6. Personas and Users

### PERSONA-001 — Individual Task Owner

- **Description:** One person at a small business managing their own tasks.
- **Primary Need:** A single place to capture tasks and see their status.
- **Key Pain Point:** Tasks are scattered across notes or messages.

## 7. Assumptions and Dependencies

### Assumptions

- ASM-001 — The first release is tried by the intended user before the success check (assumption).

### Dependencies

- DEP-001 — Saving changes between visits depends on the browser allowing and retaining local storage.

## 8. Functional Requirements

### PRD-FR-001 — Add and View Tasks

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall let the user add a nonblank task and view saved tasks in a single list.

**Business Rationale**

The user needs one place to capture and find tasks instead of checking notes or messages.

**Acceptance Criteria**

1. When the user submits `Send invoice` and the save succeeds, a new active task with that text appears in the list.
2. When the user submits an empty or whitespace-only entry, no task is added and a short message asks them to enter task text.

---

### PRD-FR-002 — Mark Tasks Complete

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall let the user mark an active task complete and keep it visible in the same list with a completion label.

**Acceptance Criteria**

1. When the user completes `Send invoice` and the save succeeds, the same task remains visible and is labeled `Complete`. Other tasks retain their previous status.

### PRD-FR-003 — Restore Saved Tasks and Handle Save Failures

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall restore saved tasks and their completion status on return visits in the same browser. If adding or completing a task fails to save, it shall show an error and leave both the displayed and saved list unchanged.

**Acceptance Criteria**

1. After saving one active task and one completed task, close and reopen the list in the same browser without clearing site data. Both tasks reappear with their saved status.
2. With storage writes blocked, attempt to add a task. An error appears, the new task does not appear, and after storage access is restored and the page reloaded, the previous saved list is intact.
3. With storage writes blocked, attempt to complete an active task. An error appears, the task remains active, and after storage access is restored and the page reloaded, it is still active.

### PRD-FR-004 — Show Personal Task Dashboard

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall show a dashboard above the task list on the same page, with separately labeled counts of active and completed tasks from the owner's saved list in that browser.

**Business Rationale**

The owner can see how many tasks remain and how many are complete without counting list entries.

**Acceptance Criteria**

1. When the owner opens an empty list, the dashboard appears above the list and shows 0 active and 0 completed tasks.
2. After the owner successfully adds a task, the active count increases by one and the completed count stays the same, without reloading the page.
3. After the owner successfully marks an active task complete, the active count decreases by one and the completed count increases by one, without reloading the page.
4. Submitting a blank or whitespace-only entry leaves both counts unchanged. An add or completion attempt that fails to save also leaves both counts unchanged.
5. After saving one active task and one completed task, close and reopen the list in the same browser without clearing site data. The dashboard shows 1 active and 1 completed task.

## 9. Non-Functional Requirements

### PRD-NFR-001 — Browser-Local Task Data

- **Category:** Privacy
- **Priority:** Must

**Requirement**

The system shall store task text and completion status in the browser without sending either to a remote service.

**Acceptance Criteria**

1. When adding, viewing, and completing a task, network inspection shows no outbound request containing task text or completion status.

## 10. User Journeys

### JOURNEY-001 — Capture and Complete a Task

1. The user opens the list and adds a task. The active count increases on the dashboard above the list.
2. On a later visit in the same browser, the user finds the saved task and marks it complete.
3. The task stays visible with a completion label, which is still present on the next visit. The dashboard counts reflect the completion on both visits.

**Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-NFR-001

## 11. Feature Breakdown

### FEAT-001 — Personal To-Do List

- **Summary:** Add, view, and complete personal tasks in one browser, with changes saved between visits and active and completed task counts shown above the list.
- **Priority:** Must
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-NFR-001

## 12. Constraints

- CON-001 — The first release is limited to one feature, one user, and one browser.
- CON-002 — No fixed deadline, budget cap, or special compliance requirement applies.

## 13. Risks

| ID | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| RISK-001 | Clearing browser data may remove saved tasks. | The user may lose their task list. | Not assessed | Explain during rollout that tasks are stored in that browser and are not synced or backed up by the app. |

## 14. Open Questions

No open questions block the first release.

## 15. Release and Rollout Considerations

- **Target Release:** First release; no fixed launch date.
- **Rollout Approach:** Trial with the intended user (assumption), then assess KPI-001.
- **Migration Considerations:** No import is in scope. The user can manually add active tasks from existing notes or messages.
- **Training/Support Considerations:** Explain where tasks are stored and what happens if browser data is cleared.

## 16. Definition of Product Success

The product is successful when:

- The user reports that the to-do list is their main place for active tasks after trying it.
- All Must-priority requirements are accepted.
- Required quality, security, and compliance outcomes are evidenced, including browser-local storage and safe handling of failed saves.