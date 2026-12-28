import { expect, test } from '@playwright/test';

import {
  addTask,
  blockTaskStorageWritesOnCurrentPage,
  completeTask,
  expectActiveTask,
  expectCompletedTask,
  expectDashboardCounts,
  openWithSavedSnapshot,
  submitCurrentDraft,
  taskField,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac014Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  inputText: {
    whitespaceOnly: string;
    failedAdd: string;
  };
  expectedDashboardCountsAfterEachRejectedChange: {
    active: number;
    completed: number;
  };
};

test('Rejected task changes leave both counts unchanged', { tag: ['@FEAT-001', '@FAC-014'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac014Seed>('FAC-014');
  const unchangedCounts = seed.expectedDashboardCountsAfterEachRejectedChange;

  await test.step('Given My tasks shows Send invoice as an active saved task', async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await expectActiveTask(page, 'Send invoice');
  });

  await test.step("And File last month's receipts has been saved as complete", async () => {
    await expectCompletedTask(page, "File last month's receipts");
  });

  await test.step('And the dashboard shows 1 active and 1 completed', async () => {
    await expectDashboardCounts(page, unchangedCounts);
  });

  await test.step('When the add form is submitted with empty text', async () => {
    await taskField(page).fill('');
    await submitCurrentDraft(page);
    await expect(taskField(page)).toHaveAttribute('aria-invalid', 'true');
  });

  await test.step('Then the dashboard still shows 1 active and 1 completed', async () => {
    await expectDashboardCounts(page, unchangedCounts);
  });

  await test.step('When the add form is submitted with only spaces', async () => {
    await taskField(page).fill(seed.inputText.whitespaceOnly);
    await submitCurrentDraft(page);
    await expect(taskField(page)).toHaveAttribute('aria-invalid', 'true');
  });

  await test.step('Then the dashboard still shows 1 active and 1 completed', async () => {
    await expectDashboardCounts(page, unchangedCounts);
  });

  await test.step('When saving new tasks is blocked', async () => {
    await blockTaskStorageWritesOnCurrentPage(page);
  });

  await test.step("And Confirm Friday's delivery is submitted from the add form", async () => {
    await addTask(page, seed.inputText.failedAdd);
  });

  await test.step('Then an add save error is shown', async () => {
    await expect(page.getByRole('alert')).toContainText(/Couldn.t save the new task/);
  });

  await test.step('And the dashboard still shows 1 active and 1 completed', async () => {
    await expectDashboardCounts(page, unchangedCounts);
  });

  await test.step('When saving completions is blocked', async () => {
    await blockTaskStorageWritesOnCurrentPage(page);
  });

  await test.step('And Send invoice is marked complete', async () => {
    await completeTask(page, 'Send invoice');
  });

  await test.step('Then a list save error is shown', async () => {
    await expect(page.getByRole('alert')).toContainText(/Couldn.t mark this task complete/);
  });

  await test.step('And the dashboard still shows 1 active and 1 completed', async () => {
    await expectDashboardCounts(page, unchangedCounts);
  });
});
