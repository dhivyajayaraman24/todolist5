import { expect, test } from '@playwright/test';

import {
  expectActiveTask,
  expectDashboardCounts,
  expectEmptyState,
  openWithNoSavedTasks,
  submitCurrentDraft,
  taskField,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac002Seed = {
  inputText: {
    empty: string;
    whitespaceOnly: string;
    corrected: string;
  };
};

test('Blank task attempts show validation until corrected', { tag: ['@FEAT-001', '@FAC-002'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac002Seed>('FAC-002');

  await test.step('Given My tasks is open with no saved tasks', async () => {
    await openWithNoSavedTasks(page);
    await expectEmptyState(page);
    await expectDashboardCounts(page, { active: 0, completed: 0 });
  });

  await test.step('When the add form is submitted with empty text', async () => {
    await taskField(page).fill(seed.inputText.empty);
    await submitCurrentDraft(page);
  });

  await test.step('Then the task field shows Enter task text.', async () => {
    await expect(taskField(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Enter task text.', { exact: true })).toBeVisible();
  });

  await test.step('And the task list is unchanged', async () => {
    await expectEmptyState(page);
    await expectDashboardCounts(page, { active: 0, completed: 0 });
  });

  await test.step('When the add form is submitted with only spaces', async () => {
    await taskField(page).fill(seed.inputText.whitespaceOnly);
    await submitCurrentDraft(page);
  });

  await test.step('Then the task field still shows Enter task text.', async () => {
    await expect(taskField(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Enter task text.', { exact: true })).toBeVisible();
  });

  await test.step('And the task list is unchanged', async () => {
    await expectEmptyState(page);
    await expectDashboardCounts(page, { active: 0, completed: 0 });
  });

  await test.step("When Confirm Friday's delivery is typed", async () => {
    await taskField(page).fill(seed.inputText.corrected);
  });

  await test.step('Then the validation prompt is cleared', async () => {
    await expect(taskField(page)).toHaveAttribute('aria-invalid', 'false');
    await expect(page.getByText('Enter task text.', { exact: true })).toHaveCount(0);
  });

  await test.step("When Confirm Friday's delivery is submitted", async () => {
    await submitCurrentDraft(page);
  });

  await test.step("Then Confirm Friday's delivery appears as an active task", async () => {
    await expectActiveTask(page, seed.inputText.corrected);
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });
});
