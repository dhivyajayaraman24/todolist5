import { expect, test } from '@playwright/test';

import {
  expectActiveTask,
  openWithSavedSnapshot,
  taskField,
} from '../../support/personalTodo';
import { personalTodoScenarioSeed } from '../../support/seed';

type Fac010Seed = {
  initialSnapshot: {
    revision: string;
    orderedRecordRefs: string[];
  };
  inputText: string;
};

test('Theme changes preserve visible tasks and a draft', { tag: ['@FEAT-001', '@FAC-010'] }, async ({ page }) => {
  const seed = personalTodoScenarioSeed<Fac010Seed>('FAC-010');
  let lightBackground: string;
  let darkBackground: string;

  await test.step('Given My tasks is using the light theme', async () => {
    await openWithSavedSnapshot(page, seed.initialSnapshot);
    await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'false');
    lightBackground = await page.locator('.task-app').evaluate((element) => getComputedStyle(element).backgroundColor);
  });

  await test.step('And Send invoice is visible as an active task', async () => {
    await expectActiveTask(page, 'Send invoice');
  });

  await test.step('And Renew parking permit is typed but not submitted', async () => {
    await taskField(page).fill(seed.inputText);
    await expect(taskField(page)).toHaveValue(seed.inputText);
  });

  await test.step('When Dark theme is selected', async () => {
    await page.getByRole('button', { name: 'Dark theme' }).click();
  });

  await test.step('Then My tasks uses the dark palette', async () => {
    darkBackground = await page.locator('.task-app').evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(darkBackground).not.toBe(lightBackground);
    await expect(page.getByRole('button', { name: 'Light theme' })).toHaveAttribute('aria-pressed', 'true');
  });

  await test.step('And Light theme is offered', async () => {
    await expect(page.getByRole('button', { name: 'Light theme' })).toBeVisible();
  });

  await test.step('And Send invoice remains visible as active', async () => {
    await expectActiveTask(page, 'Send invoice');
  });

  await test.step('And Renew parking permit remains typed in the add form', async () => {
    await expect(taskField(page)).toHaveValue(seed.inputText);
  });

  await test.step('When Light theme is selected', async () => {
    await page.getByRole('button', { name: 'Light theme' }).click();
  });

  await test.step('Then My tasks uses the light palette', async () => {
    const restoredLightBackground = await page.locator('.task-app').evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(restoredLightBackground).toBe(lightBackground);
    expect(restoredLightBackground).not.toBe(darkBackground);
    await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'false');
  });

  await test.step('And Dark theme is offered', async () => {
    await expect(page.getByRole('button', { name: 'Dark theme' })).toBeVisible();
  });

  await test.step('And Send invoice remains visible as active', async () => {
    await expectActiveTask(page, 'Send invoice');
  });

  await test.step('And Renew parking permit remains typed in the add form', async () => {
    await expect(taskField(page)).toHaveValue(seed.inputText);
  });
});
