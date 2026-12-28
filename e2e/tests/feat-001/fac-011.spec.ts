import { expect, test } from '@playwright/test';

import {
  expectDashboardCounts,
  openWithNoSavedTasks,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac011Seed = {
  expectedDashboardCounts: {
    active: number;
    completed: number;
  };
};

test('Empty list shows zero active and completed counts above the list', { tag: ['@FEAT-001', '@FAC-011'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac011Seed>('FAC-011');

  await test.step('Given My tasks is opened with no saved tasks', async () => {
    await openWithNoSavedTasks(page);
  });

  await test.step('When the page finishes loading the list', async () => {
    await expect(page.getByRole('heading', { name: 'Task list' })).toBeVisible();
    await expect(page.getByText('No tasks yet. Add one above to get started.')).toBeVisible();
  });

  await test.step('Then the dashboard appears above the task list', async () => {
    const dashboard = page.getByRole('region', { name: 'Task totals' });
    const emptyState = page.getByText('No tasks yet. Add one above to get started.');

    await expect(dashboard).toBeVisible();
    await expect(emptyState).toBeVisible();
    expect((await dashboard.boundingBox())?.y).toBeLessThan((await emptyState.boundingBox())?.y ?? 0);
  });

  await test.step('And the dashboard shows 0 active and 0 completed', async () => {
    await expectDashboardCounts(page, seed.expectedDashboardCounts);
  });

  await test.step('And the task list is empty', async () => {
    await expect(page.getByRole('list', { name: 'Tasks' })).toHaveCount(0);
    await expect(page.getByRole('listitem')).toHaveCount(0);
  });
});
