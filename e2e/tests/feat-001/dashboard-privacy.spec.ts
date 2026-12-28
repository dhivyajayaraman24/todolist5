import { expect, test, type Request } from '@playwright/test';

import {
  addTask,
  completeTask,
  expectActiveTask,
  expectCompletedTask,
  expectDashboardCounts,
  openWithRawStoredValue,
  TASK_STORAGE_KEY,
} from '../../support/personalTodo';

type CapturedRequest = {
  method: string;
  postData: string | null;
  resourceType: string;
  url: string;
};

const SYNTHETIC_INITIAL_TASK = 'Synthetic private errand alpha';
const SYNTHETIC_COMPLETED_TASK = 'Synthetic archived errand beta';
const SYNTHETIC_ADDED_TASK = 'Synthetic new errand gamma';

test(
  'Dashboard counts stay in-browser during restore, add, and complete',
  { tag: ['@FEAT-001', '@TASK-003'] },
  async ({ page, baseURL }) => {
    const capturedRequests: CapturedRequest[] = [];

    page.on('request', (request) => {
      capturedRequests.push(captureRequest(request));
    });

    await test.step('Given My tasks restores synthetic browser-only tasks', async () => {
      await openWithRawStoredValue(page, syntheticSnapshot());
      await expectActiveTask(page, SYNTHETIC_INITIAL_TASK);
      await expectCompletedTask(page, SYNTHETIC_COMPLETED_TASK);
      await expectDashboardCounts(page, { active: 1, completed: 1 });
    });

    await test.step('Then normal entry and asset requests carry no task data', async () => {
      expectRequestsToStayOnAppOrigin(capturedRequests, baseURL);
      expectNoTaskDataInRequests(capturedRequests);
    });

    const operationRequests: CapturedRequest[] = [];
    page.on('request', (request) => {
      operationRequests.push(captureRequest(request));
    });

    await test.step('When a task is added and another task is completed', async () => {
      await addTask(page, SYNTHETIC_ADDED_TASK);
      await completeTask(page, SYNTHETIC_INITIAL_TASK);
      await expectDashboardCounts(page, { active: 1, completed: 2 });
    });

    await test.step('Then task operations send no task text, completion state, or totals', async () => {
      expectNoTaskDataInRequests(operationRequests);
    });
  },
);

function syntheticSnapshot() {
  return JSON.stringify({
    schemaVersion: 1,
    revision: 'rev-task-003-synthetic-privacy',
    tasks: [
      {
        complete: false,
        id: 'synthetic-private-errand-alpha',
        text: SYNTHETIC_INITIAL_TASK,
      },
      {
        complete: true,
        id: 'synthetic-archived-errand-beta',
        text: SYNTHETIC_COMPLETED_TASK,
      },
    ],
  });
}

function captureRequest(request: Request): CapturedRequest {
  return {
    method: request.method(),
    postData: request.postData(),
    resourceType: request.resourceType(),
    url: request.url(),
  };
}

function expectRequestsToStayOnAppOrigin(requests: CapturedRequest[], baseURL?: string) {
  expect(baseURL).toBeTruthy();

  const appOrigin = new URL(baseURL as string).origin;
  const unexpectedOutboundRequests = requests.filter((request) => {
    const requestUrl = new URL(request.url);

    return requestUrl.origin !== appOrigin;
  });

  expect(unexpectedOutboundRequests).toEqual([]);
}

function expectNoTaskDataInRequests(requests: CapturedRequest[]) {
  const forbiddenFragments = [
    SYNTHETIC_INITIAL_TASK,
    SYNTHETIC_COMPLETED_TASK,
    SYNTHETIC_ADDED_TASK,
    TASK_STORAGE_KEY,
    '"complete":true',
    '"complete":false',
    'complete=true',
    'complete=false',
    'active=',
    'completed=',
    'count=',
    'counts=',
  ];

  const leakedRequests = requests.filter((request) => {
    const inspectedText = `${request.method} ${request.resourceType} ${request.url} ${request.postData ?? ''}`;

    return forbiddenFragments.some((fragment) => inspectedText.includes(fragment));
  });

  expect(leakedRequests).toEqual([]);
}
