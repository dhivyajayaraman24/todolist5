import { expect, test } from '@playwright/test';

import {
  addTask,
  expectActiveTask,
  expectDashboardCounts,
  expectOnlyVisibleTasks,
  expectStoredSnapshot,
  installStorageFailureControls,
  openWithSavedSnapshot,
  restoreStorageReadsAndWrites,
  taskField,
  taskRow,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac005Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  expectedPersistedAfterRestore: {
    revision: string;
    orderedRecordRefs: string[];
  };
  inputText: string;
};

test('Add write failure preserves the draft and previous saved list', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac005Seed>('FAC-005');

  await test.step("Given My tasks shows Confirm Friday's delivery as an active saved task", async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await expectActiveTask(page, "Confirm Friday's delivery");
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });

  await test.step('And saving new tasks is blocked', async () => {
    await installStorageFailureControls(page, { blockWrites: true });
    await page.reload();
    await expectActiveTask(page, "Confirm Friday's delivery");
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });

  await test.step('When Send invoice is submitted from the add form', async () => {
    await addTask(page, seed.inputText);
  });

  await test.step('Then an add save error is shown', async () => {
    await expect(page.getByRole('alert')).toContainText(/Couldn.t save the new task/);
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });

  await test.step('And Send invoice remains in the add form', async () => {
    await expect(taskField(page)).toHaveValue(seed.inputText);
  });

  await test.step('And Send invoice is not added to the task list', async () => {
    await expect(taskRow(page, seed.inputText)).toHaveCount(0);
  });

  await test.step('When saving is restored and My tasks is reloaded', async () => {
    await restoreStorageReadsAndWrites(page);
    await page.reload();
  });

  await test.step("Then Confirm Friday's delivery is still the only visible saved task", async () => {
    await expectOnlyVisibleTasks(page, ["Confirm Friday's delivery"]);
    await expectActiveTask(page, "Confirm Friday's delivery");
    await expectDashboardCounts(page, { active: 1, completed: 0 });
    await expectStoredSnapshot(page, seed.expectedPersistedAfterRestore);
  });
});
