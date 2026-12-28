import { expect, test } from '@playwright/test';

import {
  completeTask,
  expectActiveTask,
  expectDashboardCounts,
  expectStoredSnapshot,
  installStorageFailureControls,
  openWithSavedSnapshot,
  restoreStorageReadsAndWrites,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac006Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  expectedPersistedAfterRestore: {
    revision: string;
    orderedRecordRefs: string[];
  };
};

test('Complete write failure leaves the task active after reload', { tag: ['@FEAT-001', '@FAC-006'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac006Seed>('FAC-006');

  await test.step('Given My tasks shows Send invoice as an active saved task', async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await expectActiveTask(page, 'Send invoice');
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });

  await test.step('And saving completions is blocked', async () => {
    await installStorageFailureControls(page, { blockWrites: true });
    await page.reload();
    await expectActiveTask(page, 'Send invoice');
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });

  await test.step('When Send invoice is marked complete', async () => {
    await completeTask(page, 'Send invoice');
  });

  await test.step('Then a list save error is shown', async () => {
    await expect(page.getByRole('alert')).toContainText(/Couldn.t mark this task complete/);
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });

  await test.step('And Send invoice remains active', async () => {
    await expectActiveTask(page, 'Send invoice');
  });

  await test.step('When saving is restored and My tasks is reloaded', async () => {
    await restoreStorageReadsAndWrites(page);
    await page.reload();
  });

  await test.step('Then Send invoice is still active', async () => {
    await expectActiveTask(page, 'Send invoice');
    await expectDashboardCounts(page, { active: 1, completed: 0 });
    await expectStoredSnapshot(page, seed.expectedPersistedAfterRestore);
  });
});
