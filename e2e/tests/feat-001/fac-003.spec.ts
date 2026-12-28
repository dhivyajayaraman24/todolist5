import { expect, test } from '@playwright/test';

import {
  completeTask,
  expectActiveTask,
  expectCompletedTask,
  expectDashboardCounts,
  expectNoMainFrameNavigation,
  openWithSavedSnapshot,
  rowTexts,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac003Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
};

test('Completing one task keeps it in place and leaves other statuses alone', { tag: ['@FEAT-001', '@FAC-003'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac003Seed>('FAC-003');
  let originalRows: string[];

  await test.step("Given My tasks shows Send invoice and Confirm Friday's delivery as active tasks", async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await expectActiveTask(page, 'Send invoice');
    await expectActiveTask(page, "Confirm Friday's delivery");
    await expectDashboardCounts(page, { active: 2, completed: 1 });
    originalRows = await rowTexts(page);
  });

  await test.step("And File last month's receipts is already complete", async () => {
    await expectCompletedTask(page, "File last month's receipts");
  });

  await test.step('When Send invoice is marked complete', async () => {
    await expectNoMainFrameNavigation(page, async () => {
      await completeTask(page, 'Send invoice');
    });
  });

  await test.step('Then Send invoice remains in the same position', async () => {
    const currentRows = await rowTexts(page);
    expect(currentRows.indexOf('Send invoice')).toBe(originalRows.indexOf('Send invoice'));
  });

  await test.step('And Send invoice shows Complete instead of a completion action', async () => {
    await expectCompletedTask(page, 'Send invoice');
    await expectDashboardCounts(page, { active: 1, completed: 2 });
  });

  await test.step("And Confirm Friday's delivery remains active", async () => {
    await expectActiveTask(page, "Confirm Friday's delivery");
  });

  await test.step("And File last month's receipts remains complete", async () => {
    await expectCompletedTask(page, "File last month's receipts");
  });
});
