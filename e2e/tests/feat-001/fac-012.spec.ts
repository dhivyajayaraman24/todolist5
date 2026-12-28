import { test } from '@playwright/test';

import {
  addTask,
  expectActiveTask,
  expectDashboardCounts,
  expectPageLoadCount,
  installPageLoadCounter,
  openWithNoSavedTasks,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac012Seed = {
  inputText: string;
  expectedBeforeAdd: {
    dashboardCounts: {
      active: number;
      completed: number;
    };
  };
  expectedAfterAdd: {
    dashboardCounts: {
      active: number;
      completed: number;
    };
  };
};

test('Adding a task increases only the active count without reloading', { tag: ['@FEAT-001', '@FAC-012'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac012Seed>('FAC-012');

  await test.step('Given My tasks is open with no saved tasks', async () => {
    await installPageLoadCounter(page);
    await openWithNoSavedTasks(page);
  });

  await test.step('And the dashboard shows 0 active and 0 completed', async () => {
    await expectDashboardCounts(page, seed.expectedBeforeAdd.dashboardCounts);
    await expectPageLoadCount(page, 1);
  });

  await test.step('When Send invoice is submitted from the add form', async () => {
    await addTask(page, seed.inputText);
  });

  await test.step('Then Send invoice appears as an active task', async () => {
    await expectActiveTask(page, seed.inputText);
  });

  await test.step('And the dashboard shows 1 active and 0 completed', async () => {
    await expectDashboardCounts(page, seed.expectedAfterAdd.dashboardCounts);
  });

  await test.step('And My tasks has not reloaded', async () => {
    await expectPageLoadCount(page, 1);
  });
});
