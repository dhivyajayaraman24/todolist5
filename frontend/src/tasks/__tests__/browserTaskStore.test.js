import * as browserTaskStore from '../browserTaskStore.js';

const originalDescriptors = new Map();

beforeEach(() => {
  rememberDescriptor('crypto');
  rememberDescriptor('localStorage');
  rememberDescriptor('navigator');
});

afterEach(() => {
  restoreDescriptor('crypto');
  restoreDescriptor('localStorage');
  restoreDescriptor('navigator');
  jest.restoreAllMocks();
});

function rememberDescriptor(propertyName) {
  originalDescriptors.set(
    propertyName,
    Object.getOwnPropertyDescriptor(globalThis, propertyName),
  );
}

function restoreDescriptor(propertyName) {
  const descriptor = originalDescriptors.get(propertyName);

  if (descriptor) {
    Object.defineProperty(globalThis, propertyName, descriptor);
  } else {
    delete globalThis[propertyName];
  }
}

function createStorage(initialEntries = {}) {
  const values = new Map(Object.entries(initialEntries));

  return {
    values,
    getItem: jest.fn((key) => (values.has(key) ? values.get(key) : null)),
    setItem: jest.fn((key, value) => {
      values.set(key, value);
    }),
  };
}

function installBrowserApis({ storage, uuids = [], lockRequest } = {}) {
  const lockManager = {
    request: lockRequest || jest.fn(async (name, options, callback) => callback()),
  };
  const uuidValues = [...uuids];

  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      randomUUID: jest.fn(() => uuidValues.shift() || 'uuid-fallback'),
    },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage || createStorage(),
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      locks: lockManager,
    },
  });

  return {
    lockManager,
    storage: globalThis.localStorage,
  };
}

function serializeSnapshot(snapshot) {
  return JSON.stringify({
    schemaVersion: 1,
    ...snapshot,
  });
}

describe('TASK-004 browser persistence verification', () => {
  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies a missing storage key loads empty while unreadable storage fails closed.
  test('AC-009: distinguishes missing storage key from unreadable storage', () => {
    const missingKey = installBrowserApis();

    expect(browserTaskStore.load()).toEqual({
      ok: true,
      snapshot: {
        revision: null,
        tasks: [],
      },
    });
    expect(missingKey.storage.setItem).not.toHaveBeenCalled();

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('read denied');
      },
    });

    expect(browserTaskStore.load()).toEqual({
      ok: false,
      error: 'load',
      requiresReload: true,
    });
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies malformed stored data is refused without a fallback write.
  test('AC-009: refuses validation failures without writing fallback data', async () => {
    const storage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: serializeSnapshot({
        revision: 'rev-001',
        tasks: [
          { id: 'task-1', text: 'Pay filing fee', complete: 'false' },
        ],
      }),
    });
    installBrowserApis({ storage });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Request certificate' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'load',
      requiresReload: true,
    });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.values.get(browserTaskStore.TASK_STORAGE_KEY)).toContain(
      '"complete":"false"',
    );
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies one successful locked commit writes once and advances revision.
  test('AC-009: writes once inside the browser lock on success', async () => {
    const { lockManager, storage } = installBrowserApis({
      uuids: ['task-001', 'rev-001'],
    });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Request certificate' }, null),
    ).resolves.toEqual({
      ok: true,
      snapshot: {
        revision: 'rev-001',
        tasks: [
          { id: 'task-001', text: 'Request certificate', complete: false },
        ],
      },
    });

    expect(lockManager.request).toHaveBeenCalledWith(
      browserTaskStore.TASK_STORAGE_LOCK,
      { mode: 'exclusive' },
      expect.any(Function),
    );
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies write denial for add and complete preserves the committed revision.
  test('AC-009: reports mutation write failures without revision changes', async () => {
    const storedSnapshot = serializeSnapshot({
      revision: 'rev-001',
      tasks: [
        { id: 'task-1', text: 'Pay filing fee', complete: false },
      ],
    });
    const storage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: storedSnapshot,
    });
    storage.setItem.mockImplementation(() => {
      throw new Error('quota denied');
    });
    installBrowserApis({ storage, uuids: ['task-2', 'rev-002', 'rev-003'] });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Request certificate' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'save',
      retryable: true,
    });
    await expect(
      browserTaskStore.commit({ type: 'complete', id: 'task-1' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'save',
      retryable: true,
    });

    expect(storage.values.get(browserTaskStore.TASK_STORAGE_KEY)).toBe(storedSnapshot);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies read, lock and revision failures refuse writes.
  test('AC-009: refuses read, lock, and stale revision failures without writes', async () => {
    const storedSnapshot = serializeSnapshot({
      revision: 'rev-001',
      tasks: [
        { id: 'task-1', text: 'Pay filing fee', complete: false },
      ],
    });
    const storage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: storedSnapshot,
    });
    installBrowserApis({ storage });

    storage.getItem.mockImplementation(() => {
      throw new Error('read denied');
    });
    await expect(
      browserTaskStore.commit({ type: 'complete', id: 'task-1' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'load',
      requiresReload: true,
    });
    expect(storage.setItem).not.toHaveBeenCalled();

    storage.getItem.mockImplementation((key) => storage.values.get(key));
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {},
    });
    await expect(
      browserTaskStore.commit({ type: 'complete', id: 'task-1' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'save',
      retryable: false,
    });
    expect(storage.setItem).not.toHaveBeenCalled();

    installBrowserApis({ storage });
    await expect(
      browserTaskStore.commit({ type: 'complete', id: 'task-1' }, 'rev-000'),
    ).resolves.toEqual({
      ok: false,
      error: 'stale',
    });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.values.get(browserTaskStore.TASK_STORAGE_KEY)).toBe(storedSnapshot);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies same-revision races allow one commit and reject stale overwrite.
  test('AC-009: allows one commit in same-revision races including absent key', async () => {
    const storage = createStorage();
    installBrowserApis({
      storage,
      uuids: ['task-1', 'rev-001', 'task-2', 'rev-002'],
    });

    const firstAbsentCommit = await browserTaskStore.commit(
      { type: 'add', text: 'Request certificate' },
      null,
    );
    const staleAbsentCommit = await browserTaskStore.commit(
      { type: 'add', text: 'Confirm appointment' },
      null,
    );

    expect(firstAbsentCommit.ok).toBe(true);
    expect(staleAbsentCommit).toEqual({
      ok: false,
      error: 'stale',
    });
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(browserTaskStore.load()).toEqual(firstAbsentCommit);

    const storedSnapshot = serializeSnapshot({
      revision: 'rev-010',
      tasks: [
        { id: 'task-10', text: 'Confirm appointment', complete: false },
      ],
    });
    const racedStorage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: storedSnapshot,
    });
    installBrowserApis({
      storage: racedStorage,
      uuids: ['rev-011'],
    });

    const firstRevisionCommit = await browserTaskStore.commit(
      { type: 'complete', id: 'task-10' },
      'rev-010',
    );
    const staleRevisionCommit = await browserTaskStore.commit(
      { type: 'complete', id: 'task-10' },
      'rev-010',
    );

    expect(firstRevisionCommit).toEqual({
      ok: true,
      snapshot: {
        revision: 'rev-011',
        tasks: [
          { id: 'task-10', text: 'Confirm appointment', complete: true },
        ],
      },
    });
    expect(staleRevisionCommit).toEqual({
      ok: false,
      error: 'stale',
    });
    expect(racedStorage.setItem).toHaveBeenCalledTimes(1);
    expect(browserTaskStore.load()).toEqual(firstRevisionCommit);
  });
});
