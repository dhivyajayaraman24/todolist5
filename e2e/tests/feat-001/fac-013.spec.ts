import { test } from '@playwright/test';

import {
  completeTask,
  expectCompletedTask,
  expectDashboardCounts,
  expectPageLoadCount,
  installPageLoadCounter,
  openWithSavedSnapshot,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac013Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  expectedBeforeComplete: {
    dashboardCounts: {
      active: number;
      completed: number;
    };
  };
  expectedAfterComplete: {
    dashboardCounts: {
      active: number;
      completed: number;
    };
  };
};

test('Completing an active task moves one count from active to completed without reloading', { tag: ['@FEAT-001', '@FAC-013'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac013Seed>('FAC-013');

  await test.step('Given My tasks shows Send invoice as an active saved task', async () => {
    await installPageLoadCounter(page);
    await openWithSavedSnapshot(page, seed.initialSnapshot);
  });

  await test.step("And File last month's receipts has been saved as complete", async () => {
    await expectCompletedTask(page, "File last month's receipts");
  });

  await test.step('And the dashboard shows 1 active and 1 completed', async () => {
    await expectDashboardCounts(page, seed.expectedBeforeComplete.dashboardCounts);
    await expectPageLoadCount(page, 1);
  });

  await test.step('When Send invoice is marked complete', async () => {
    await completeTask(page, 'Send invoice');
  });

  await test.step('Then Send invoice shows Complete instead of a completion action', async () => {
    await expectCompletedTask(page, 'Send invoice');
  });

  await test.step('And the dashboard shows 0 active and 2 completed', async () => {
    await expectDashboardCounts(page, seed.expectedAfterComplete.dashboardCounts);
  });

  await test.step('And My tasks has not reloaded', async () => {
    await expectPageLoadCount(page, 1);
  });
});
