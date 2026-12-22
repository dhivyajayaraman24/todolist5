import { expect, test } from '@playwright/test';

import {
  addTask,
  expectActiveTask,
  expectOnlyVisibleTasks,
  expectStoredSnapshot,
  installLockRequestFailure,
  installLockUnavailable,
  openWithSavedSnapshot,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac009Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  expectedPersistedAfterFailure: {
    revision: string;
    orderedRecordRefs: string[];
  };
  inputText: string;
};

test.describe('the browser write lock is unavailable', () => {
  test('Write lock failures refuse a valid task change without changing the list', { tag: ['@FEAT-001', '@FAC-009'] }, async ({ page }) => {
    const seed = personalTodoScenarioSeed<Fac009Seed>('FAC-009');

    await test.step('Given My tasks shows Send invoice as an active saved task', async () => {
      await installLockUnavailable(page);
      await openWithSavedSnapshot(page, seed.initialSnapshot);
      await expectActiveTask(page, 'Send invoice');
    });

    await test.step('And the browser write lock is unavailable prevents exclusive saving', async () => {
      await expectActiveTask(page, 'Send invoice');
    });

    await test.step("When Confirm Friday's delivery is submitted from the add form", async () => {
      await addTask(page, seed.inputText);
    });

    await test.step('Then a save error is shown', async () => {
      await expect(page.getByRole('alert')).toContainText(/Couldn.t save the new task/);
    });

    await test.step('And the displayed list still only shows Send invoice as active', async () => {
      await expectOnlyVisibleTasks(page, ['Send invoice']);
      await expectActiveTask(page, 'Send invoice');
    });

    await test.step('And the saved list still only contains Send invoice as active', async () => {
      await expectStoredSnapshot(page, seed.expectedPersistedAfterFailure);
    });
  });
});

test.describe('the browser write lock request fails', () => {
  test('Write lock failures refuse a valid task change without changing the list', { tag: ['@FEAT-001', '@FAC-009'] }, async ({ page }) => {
    const seed = personalTodoScenarioSeed<Fac009Seed>('FAC-009');

    await test.step('Given My tasks shows Send invoice as an active saved task', async () => {
      await installLockRequestFailure(page);
      await openWithSavedSnapshot(page, seed.initialSnapshot);
      await expectActiveTask(page, 'Send invoice');
    });

    await test.step('And the browser write lock request fails prevents exclusive saving', async () => {
      await expectActiveTask(page, 'Send invoice');
    });

    await test.step("When Confirm Friday's delivery is submitted from the add form", async () => {
      await addTask(page, seed.inputText);
    });

    await test.step('Then a save error is shown', async () => {
      await expect(page.getByRole('alert')).toContainText(/Couldn.t save the new task/);
    });

    await test.step('And the displayed list still only shows Send invoice as active', async () => {
      await expectOnlyVisibleTasks(page, ['Send invoice']);
      await expectActiveTask(page, 'Send invoice');
    });

    await test.step('And the saved list still only contains Send invoice as active', async () => {
      await expectStoredSnapshot(page, seed.expectedPersistedAfterFailure);
    });
  });
});
