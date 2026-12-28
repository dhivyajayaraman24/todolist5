import { expect, test } from '@playwright/test';

import {
  addTask,
  expectActiveTask,
  expectDashboardCounts,
  expectEmptyState,
  expectNoMainFrameNavigation,
  expectNoEmptyState,
  openWithNoSavedTasks,
  taskField,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac001Seed = {
  inputText: string;
};

test('First visit starts empty and adding a task creates the first active row', { tag: ['@FEAT-001', '@FAC-001'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac001Seed>('FAC-001');

  await test.step('Given My tasks is opened for the first time with no saved tasks', async () => {
    await openWithNoSavedTasks(page);
    await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
    await expectEmptyState(page);
    await expectDashboardCounts(page, { active: 0, completed: 0 });
    await expect(taskField(page)).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Add task' })).toBeEnabled();
    await expect(page.getByRole('listitem')).toHaveCount(0);
  });

  await test.step('When Send invoice is submitted from the add form', async () => {
    await expectNoMainFrameNavigation(page, async () => {
      await addTask(page, seed.inputText);
    });
  });

  await test.step('Then the empty state is hidden', async () => {
    await expectNoEmptyState(page);
    await expectDashboardCounts(page, { active: 1, completed: 0 });
  });

  await test.step('And Send invoice appears as an active task', async () => {
    await expectActiveTask(page, seed.inputText);
  });

  await test.step('And the add form is ready for another task with a clear input', async () => {
    await expect(taskField(page)).toBeEnabled();
    await expect(taskField(page)).toHaveValue('');
    await expect(taskField(page)).toBeFocused();
  });
});
