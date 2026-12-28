import { test } from '@playwright/test';

import {
  expectActiveTask,
  expectCompletedTask,
  expectDashboardCounts,
  openWithSavedSnapshot,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac004Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
};

test('Reopening restores the saved mix of active and completed tasks', { tag: ['@FEAT-001', '@FAC-004'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac004Seed>('FAC-004');

  await test.step('Given My tasks has saved Follow up with tax preparer as active', async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await expectActiveTask(page, 'Follow up with tax preparer');
  });

  await test.step('And Submit expense receipts has been saved as complete', async () => {
    await expectCompletedTask(page, 'Submit expense receipts');
    await expectDashboardCounts(page, { active: 1, completed: 1 });
  });

  await test.step('When the browser is closed and reopened to My tasks without clearing storage', async () => {
    await page.reload();
  });

  await test.step('Then Follow up with tax preparer appears as active', async () => {
    await expectActiveTask(page, 'Follow up with tax preparer');
  });

  await test.step('And Submit expense receipts appears as complete', async () => {
    await expectCompletedTask(page, 'Submit expense receipts');
    await expectDashboardCounts(page, { active: 1, completed: 1 });
  });
});
