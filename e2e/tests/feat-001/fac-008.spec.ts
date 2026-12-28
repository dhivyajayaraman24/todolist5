import { expect, test } from '@playwright/test';

import {
  addTask,
  completeTask,
  expectActiveTask,
  expectCompletedTask,
  expectDashboardCounts,
  expectOnlyVisibleTasks,
  openWithSavedSnapshot,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac008Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  tabA: {
    inputText: string;
  };
};

test('Competing tabs warn the stale tab and recover after reload', { tag: ['@FEAT-001', '@FAC-008'] }, async ({ page, context }) => {
  const seed = personalTodoScenarioSeed<Fac008Seed>('FAC-008');
  const secondPage = await context.newPage();

  await test.step('Given two tabs show Send invoice from the same saved revision', async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await secondPage.goto('/');
    await expectOnlyVisibleTasks(page, ['Send invoice']);
    await expectOnlyVisibleTasks(secondPage, ['Send invoice']);
    await expectActiveTask(page, 'Send invoice');
    await expectActiveTask(secondPage, 'Send invoice');
    await expectDashboardCounts(page, { active: 1, completed: 0 });
    await expectDashboardCounts(secondPage, { active: 1, completed: 0 });
  });

  await test.step("When the first tab adds Confirm Friday's delivery", async () => {
    await addTask(page, seed.tabA.inputText);
    await expectActiveTask(page, "Confirm Friday's delivery");
    await expectDashboardCounts(page, { active: 2, completed: 0 });
    await expectDashboardCounts(secondPage, { active: 1, completed: 0 });
  });

  await test.step('And the second tab tries to complete Send invoice from its older view', async () => {
    await completeTask(secondPage, 'Send invoice');
  });

  await test.step('Then the second tab keeps its older visible list', async () => {
    await expectOnlyVisibleTasks(secondPage, ['Send invoice']);
    await expectActiveTask(secondPage, 'Send invoice');
  });

  await test.step('And the second tab still shows 1 active and 0 completed', async () => {
    await expectDashboardCounts(secondPage, { active: 1, completed: 0 });
  });

  await test.step('And the second tab warns that My tasks changed in another tab', async () => {
    await secondPage.getByRole('alert').filter({ hasText: /changed in another tab/i }).waitFor();
  });

  await test.step('And further task changes are blocked in the second tab', async () => {
    await expect(secondPage.getByRole('button', { name: 'Add task' })).toBeDisabled();
    await expect(secondPage.getByRole('button', { name: 'Mark complete: Send invoice' })).toBeDisabled();
  });

  await test.step('When the second tab reloads My tasks', async () => {
    await secondPage.reload();
  });

  await test.step("Then it shows Send invoice and Confirm Friday's delivery from the winning save", async () => {
    await expectOnlyVisibleTasks(secondPage, ['Send invoice', "Confirm Friday's delivery"]);
    await expectActiveTask(secondPage, 'Send invoice');
    await expectActiveTask(secondPage, "Confirm Friday's delivery");
  });

  await test.step('And the second tab shows 2 active and 0 completed', async () => {
    await expectDashboardCounts(secondPage, { active: 2, completed: 0 });
  });

  await test.step('When the second tab completes Send invoice', async () => {
    await completeTask(secondPage, 'Send invoice');
  });

  await test.step('Then Send invoice is saved as complete', async () => {
    await expectCompletedTask(secondPage, 'Send invoice');
    await expectActiveTask(secondPage, "Confirm Friday's delivery");
    await expectDashboardCounts(secondPage, { active: 1, completed: 1 });
  });
});
