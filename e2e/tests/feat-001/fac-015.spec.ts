import { test } from '@playwright/test';

import {
  expectActiveTask,
  expectCompletedTask,
  expectDashboardCounts,
  openWithSavedSnapshot,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac015Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  expectedAfterReopen: {
    dashboardCounts: {
      active: number;
      completed: number;
    };
  };
};

test('Reopening restores one active and one completed count', { tag: ['@FEAT-001', '@FAC-015'] }, async ({ page, context }) => {
  const seed = personalTodoScenarioSeed<Fac015Seed>('FAC-015');
  let reopenedPage = page;

  await test.step('Given My tasks has saved Follow up with tax preparer as active', async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await expectActiveTask(page, 'Follow up with tax preparer');
  });

  await test.step('And Submit expense receipts has been saved as complete', async () => {
    await expectCompletedTask(page, 'Submit expense receipts');
  });

  await test.step('When the browser is closed and reopened to My tasks without clearing storage', async () => {
    await page.close();
    reopenedPage = await context.newPage();
    await reopenedPage.goto('/');
  });

  await test.step('Then Follow up with tax preparer appears as active', async () => {
    await expectActiveTask(reopenedPage, 'Follow up with tax preparer');
  });

  await test.step('And Submit expense receipts appears as complete', async () => {
    await expectCompletedTask(reopenedPage, 'Submit expense receipts');
  });

  await test.step('And the dashboard shows 1 active and 1 completed', async () => {
    await expectDashboardCounts(reopenedPage, seed.expectedAfterReopen.dashboardCounts);
  });
});
