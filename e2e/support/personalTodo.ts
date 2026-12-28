import { expect, type Frame, type Locator, type Page } from '@playwright/test';

import { personalTodoSeed } from './seed';

type SnapshotReference = {
  revision: string;
  orderedRecordRefs: string[];
};

type SavedSnapshot = {
  schemaVersion: number;
  revision: string;
  tasks: {
    id: string;
    text: string;
    complete: boolean;
  }[];
};

const seed = personalTodoSeed();

export const TASK_STORAGE_KEY = seed.storage.key;

export function storedSnapshot(reference: SnapshotReference): SavedSnapshot {
  return {
    schemaVersion: seed.storage.schemaVersion,
    revision: reference.revision,
    tasks: reference.orderedRecordRefs.map((recordId) => {
      const record = seed.records.find((candidate) => candidate.id === recordId);

      if (!record) {
        throw new Error(`No task record found for ${recordId}`);
      }

      return { ...record };
    }),
  };
}

export function serializeSnapshot(reference: SnapshotReference): string {
  return JSON.stringify(storedSnapshot(reference));
}

export async function openWithNoSavedTasks(page: Page) {
  await page.addInitScript((key) => {
    window.localStorage.removeItem(key);
  }, TASK_STORAGE_KEY);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
}

export async function openWithSavedSnapshot(page: Page, reference: SnapshotReference) {
  await page.addInitScript(({ key, value }) => {
    window.localStorage.setItem(key, value);
  }, { key: TASK_STORAGE_KEY, value: serializeSnapshot(reference) });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
}

export async function openWithRawStoredValue(page: Page, value: string) {
  await page.addInitScript(({ key, storedValue }) => {
    const flag = `__simpleTodoRawStoredValueApplied:${key}`;

    if (window.sessionStorage.getItem(flag) !== '1') {
      window.localStorage.setItem(key, storedValue);
      window.sessionStorage.setItem(flag, '1');
    }
  }, { key: TASK_STORAGE_KEY, storedValue: value });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
}

export async function installStorageFailureControls(page: Page, options: {
  blockReads?: boolean;
  blockWrites?: boolean;
} = {}) {
  await page.addInitScript(({ key, blockReads, blockWrites }) => {
    const readFlag = '__simpleTodoBlockTaskReads';
    const writeFlag = '__simpleTodoBlockTaskWrites';
    const originalGetItem = Storage.prototype.getItem;
    const originalSetItem = Storage.prototype.setItem;

    if (blockReads && window.sessionStorage.getItem(readFlag) !== '0') {
      window.sessionStorage.setItem(readFlag, '1');
    }

    if (blockWrites && window.sessionStorage.getItem(writeFlag) !== '0') {
      window.sessionStorage.setItem(writeFlag, '1');
    }
    Object.defineProperty(window, '__simpleTodoRawTaskValue', {
      configurable: true,
      value: () => originalGetItem.call(window.localStorage, key),
    });

    Storage.prototype.getItem = function getItemWithTaskReadFailure(storageKey) {
      if (
        this === window.localStorage
        && storageKey === key
        && window.sessionStorage.getItem(readFlag) === '1'
      ) {
        throw new Error('Task storage read blocked for this test.');
      }

      return originalGetItem.call(this, storageKey);
    };

    Storage.prototype.setItem = function setItemWithTaskWriteFailure(storageKey, value) {
      if (
        this === window.localStorage
        && storageKey === key
        && window.sessionStorage.getItem(writeFlag) === '1'
      ) {
        throw new Error('Task storage write blocked for this test.');
      }

      return originalSetItem.call(this, storageKey, value);
    };
  }, {
    key: TASK_STORAGE_KEY,
    blockReads: options.blockReads === true,
    blockWrites: options.blockWrites === true,
  });
}

export async function restoreStorageReadsAndWrites(page: Page) {
  await page.evaluate(() => {
    window.sessionStorage.setItem('__simpleTodoBlockTaskReads', '0');
    window.sessionStorage.setItem('__simpleTodoBlockTaskWrites', '0');
  });
}

export async function blockTaskStorageWritesOnCurrentPage(page: Page) {
  await page.evaluate((key) => {
    const writeFlag = '__simpleTodoBlockTaskWrites';
    const patchFlag = '__simpleTodoTaskStoragePatchInstalled';
    const windowWithPatch = window as unknown as {
      __simpleTodoRawTaskValue?: () => string | null;
      __simpleTodoTaskStoragePatchInstalled?: boolean;
    };

    window.sessionStorage.setItem(writeFlag, '1');

    if (windowWithPatch[patchFlag]) {
      return;
    }

    const originalGetItem = Storage.prototype.getItem;
    const originalSetItem = Storage.prototype.setItem;

    Object.defineProperty(window, '__simpleTodoRawTaskValue', {
      configurable: true,
      value: () => originalGetItem.call(window.localStorage, key),
    });

    Storage.prototype.setItem = function setItemWithTaskWriteFailure(storageKey, value) {
      if (
        this === window.localStorage
        && storageKey === key
        && window.sessionStorage.getItem(writeFlag) === '1'
      ) {
        throw new Error('Task storage write blocked for this test.');
      }

      return originalSetItem.call(this, storageKey, value);
    };

    windowWithPatch[patchFlag] = true;
  }, TASK_STORAGE_KEY);
}

export async function installLockUnavailable(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'locks', {
      configurable: true,
      get() {
        return undefined;
      },
    });
  });
}

export async function installLockRequestFailure(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'locks', {
      configurable: true,
      get() {
        return {
          request: async () => {
            throw new Error('Lock request failed for this test.');
          },
        };
      },
    });
  });
}

export function taskField(page: Page): Locator {
  return page.getByLabel('Task description');
}

export function taskList(page: Page): Locator {
  return page.getByRole('list', { name: 'Tasks' });
}

export function taskRow(page: Page, taskText: string): Locator {
  return page.getByRole('listitem').filter({ hasText: taskText });
}

export async function expectEmptyState(page: Page) {
  await expect(page.getByText('No tasks yet. Add one above to get started.')).toBeVisible();
  await expect(taskList(page)).toHaveCount(0);
}

export async function expectNoEmptyState(page: Page) {
  await expect(page.getByText('No tasks yet. Add one above to get started.')).toHaveCount(0);
}

export async function expectDashboardCounts(page: Page, counts: {
  active: number;
  completed: number;
}) {
  const dashboard = page.getByRole('region', { name: 'Task totals' });

  await expect(dashboard).toBeVisible();
  await expectDashboardValue(dashboard, 'Active', counts.active);
  await expectDashboardValue(dashboard, 'Completed', counts.completed);
}

export async function expectNoDashboardCounts(page: Page) {
  await expect(page.getByRole('region', { name: 'Task totals' })).toHaveCount(0);
}

export async function expectNoMainFrameNavigation(page: Page, action: () => Promise<void>) {
  const navigatedUrls: string[] = [];
  const collectMainFrameNavigation = (frame: Frame) => {
    if (frame === page.mainFrame()) {
      navigatedUrls.push(frame.url());
    }
  };

  page.on('framenavigated', collectMainFrameNavigation);

  try {
    await action();
    await page.waitForTimeout(0);
  } finally {
    page.off('framenavigated', collectMainFrameNavigation);
  }

  expect(navigatedUrls).toEqual([]);
}

export async function expectActiveTask(page: Page, taskText: string) {
  const row = taskRow(page, taskText);
  await expect(row).toBeVisible();
  await expect(row.getByRole('button', { name: `Mark complete: ${taskText}` })).toBeVisible();
  await expect(row.getByText('Complete', { exact: true })).toHaveCount(0);
}

export async function expectCompletedTask(page: Page, taskText: string) {
  const row = taskRow(page, taskText);
  await expect(row).toBeVisible();
  await expect(row.getByText('Complete', { exact: true })).toBeVisible();
  await expect(row.getByRole('button', { name: `Mark complete: ${taskText}` })).toHaveCount(0);
}

export async function expectOnlyVisibleTasks(page: Page, taskTexts: string[]) {
  await expect(page.getByRole('listitem')).toHaveCount(taskTexts.length);

  for (const taskText of taskTexts) {
    await expect(taskRow(page, taskText)).toBeVisible();
  }
}

export async function addTask(page: Page, taskText: string) {
  await taskField(page).fill(taskText);
  await page.getByRole('button', { name: 'Add task' }).click();
}

export async function submitCurrentDraft(page: Page) {
  await page.getByRole('button', { name: 'Add task' }).click();
}

export async function completeTask(page: Page, taskText: string) {
  await taskRow(page, taskText).getByRole('button', { name: `Mark complete: ${taskText}` }).click();
}

export async function expectStoredSnapshot(page: Page, expected: SnapshotReference) {
  const expectedSnapshot = storedSnapshot(expected);
  const rawValue = await page.evaluate((key) => {
    const rawReader = (window as unknown as { __simpleTodoRawTaskValue?: () => string | null }).__simpleTodoRawTaskValue;

    return rawReader ? rawReader() : window.localStorage.getItem(key);
  }, TASK_STORAGE_KEY);

  expect(rawValue).not.toBeNull();
  expect(JSON.parse(rawValue as string)).toEqual(expectedSnapshot);
}

export async function expectStoredTasks(page: Page, expectedTasks: { text: string; complete: boolean }[]) {
  const rawValue = await page.evaluate((key) => window.localStorage.getItem(key), TASK_STORAGE_KEY);

  expect(rawValue).not.toBeNull();
  expect(JSON.parse(rawValue as string).tasks).toEqual(
    expect.arrayContaining(expectedTasks.map((task) => expect.objectContaining(task))),
  );
  expect(JSON.parse(rawValue as string).tasks).toHaveLength(expectedTasks.length);
}

export async function rowTexts(page: Page): Promise<string[]> {
  return taskRowTextLocators(page).allTextContents();
}

export async function installPageLoadCounter(page: Page) {
  await page.addInitScript(() => {
    const key = '__simpleTodoPageLoadCount';
    const currentValue = Number(window.sessionStorage.getItem(key) ?? '0');

    window.sessionStorage.setItem(key, String(currentValue + 1));
  });
}

export async function expectPageLoadCount(page: Page, expectedCount: number) {
  await expect.poll(async () => page.evaluate(() => (
    Number(window.sessionStorage.getItem('__simpleTodoPageLoadCount') ?? '0')
  ))).toBe(expectedCount);
}

function taskRowTextLocators(page: Page): Locator {
  return page.locator('.task-row__text');
}

async function expectDashboardValue(dashboard: Locator, label: string, value: number) {
  const item = dashboard.locator('.task-dashboard__item').filter({ hasText: label });

  await expect(item.locator('.task-dashboard__label')).toHaveText(label);
  await expect(item.locator('.task-dashboard__value')).toHaveText(String(value));
}
