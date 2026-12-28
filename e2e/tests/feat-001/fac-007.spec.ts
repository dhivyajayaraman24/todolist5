import { expect, test } from '@playwright/test';

import {
  expectActiveTask,
  expectCompletedTask,
  expectDashboardCounts,
  expectNoDashboardCounts,
  expectNoEmptyState,
  expectStoredSnapshot,
  installStorageFailureControls,
  openWithRawStoredValue,
  openWithSavedSnapshot,
  restoreStorageReadsAndWrites,
  serializeSnapshot,
  TASK_STORAGE_KEY,
  taskField,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac007Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  corruptPayloads: {
    malformedJson: string;
  };
};

test.describe('browser storage cannot be read', () => {
  test('Unreadable saved data blocks task changes without overwriting storage', { tag: ['@FEAT-001', '@FAC-007'] }, async ({ page }) => {
    const seed = personalTodoScenarioSeed<Fac007Seed>('FAC-007');

    await test.step('Given My tasks is opened while browser storage cannot be read', async () => {
      await openWithSavedSnapshot(page, seed.initialSnapshot);
      await installStorageFailureControls(page, { blockReads: true });
      await page.reload();
    });

    await test.step('When the page finishes trying to load saved tasks', async () => {
      await expect(page.getByRole('alert')).toContainText(/Couldn.t open saved tasks/);
    });

    await test.step('Then a load error is shown instead of the empty success state', async () => {
      await expect(page.getByRole('alert')).toContainText(/Couldn.t open saved tasks/);
      await expectNoEmptyState(page);
    });

    await test.step('And the active and completed counts are absent', async () => {
      await expectNoDashboardCounts(page);
    });

    await test.step('And adding tasks is blocked', async () => {
      await expect(taskField(page)).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Add task' })).toBeDisabled();
    });

    await test.step('And completing tasks is blocked', async () => {
      await expect(page.getByRole('button', { name: /Mark complete:/ })).toHaveCount(0);
    });

    await test.step('And the saved task data is left unchanged', async () => {
      await expectStoredSnapshot(page, seed.initialSnapshot);
    });

    await test.step('When the saved data problem is fixed and My tasks is reloaded', async () => {
      await restoreStorageReadsAndWrites(page);
      await page.reload();
    });

    await test.step('Then the previously saved tasks are restored', async () => {
      await expectActiveTask(page, 'Send invoice');
      await expectCompletedTask(page, "File last month's receipts");
    });

    await test.step('And the dashboard shows 1 active and 1 completed', async () => {
      await expectDashboardCounts(page, { active: 1, completed: 1 });
    });
  });
});

test.describe('the saved task data is corrupt', () => {
  test('Unreadable saved data blocks task changes without overwriting storage', { tag: ['@FEAT-001', '@FAC-007'] }, async ({ page }) => {
    const seed = personalTodoScenarioSeed<Fac007Seed>('FAC-007');

    await test.step('Given My tasks is opened while the saved task data is corrupt', async () => {
      await openWithRawStoredValue(page, seed.corruptPayloads.malformedJson);
    });

    await test.step('When the page finishes trying to load saved tasks', async () => {
      await expect(page.getByRole('alert')).toContainText(/Couldn.t open saved tasks/);
    });

    await test.step('Then a load error is shown instead of the empty success state', async () => {
      await expect(page.getByRole('alert')).toContainText(/Couldn.t open saved tasks/);
      await expectNoEmptyState(page);
    });

    await test.step('And the active and completed counts are absent', async () => {
      await expectNoDashboardCounts(page);
    });

    await test.step('And adding tasks is blocked', async () => {
      await expect(taskField(page)).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Add task' })).toBeDisabled();
    });

    await test.step('And completing tasks is blocked', async () => {
      await expect(page.getByRole('button', { name: /Mark complete:/ })).toHaveCount(0);
    });

    await test.step('And the saved task data is left unchanged', async () => {
      const rawValue = await page.evaluate((key) => window.localStorage.getItem(key), TASK_STORAGE_KEY);
      expect(rawValue).toBe(seed.corruptPayloads.malformedJson);
    });

    await test.step('When the saved data problem is fixed and My tasks is reloaded', async () => {
      await page.evaluate(({ key, value }) => {
        window.localStorage.setItem(key, value);
      }, {
        key: TASK_STORAGE_KEY,
        value: serializeSnapshot(seed.initialSnapshot),
      });
      await page.reload();
    });

    await test.step('Then the previously saved tasks are restored', async () => {
      await expectActiveTask(page, 'Send invoice');
      await expectCompletedTask(page, "File last month's receipts");
    });

    await test.step('And the dashboard shows 1 active and 1 completed', async () => {
      await expectDashboardCounts(page, { active: 1, completed: 1 });
    });
  });
});
