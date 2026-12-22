let browserTaskStore;

beforeAll(() => {
  browserTaskStore = require('./browserTaskStore.js');
});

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

function installBrowserStore({ storage, uuids = [], lockRequest } = {}) {
  const lockManager = {
    request: lockRequest || jest.fn(async (name, options, callback) => callback()),
  };
  const uuidValues = [...uuids];

  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      randomUUID: jest.fn(() => uuidValues.shift() || `uuid-${uuidValues.length}`),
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

function createStorage(initialEntries = {}) {
  const values = new Map(Object.entries(initialEntries));

  return {
    values,
    getItem: jest.fn((key) => {
      if (!values.has(key)) {
        return null;
      }

      return values.get(key);
    }),
    setItem: jest.fn((key, value) => {
      values.set(key, value);
    }),
  };
}

function serializeSnapshot(snapshot) {
  return JSON.stringify({
    schemaVersion: 1,
    ...snapshot,
  });
}

describe('browser task store', () => {
  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-002; AC-003:
  // verifies absent storage loads empty without writing, and committed add/complete
  // mutations reload with fresh revisions and preserved task statuses.
  test('TASK-002 AC-003: loads absent storage without writes and reloads committed tasks', async () => {
    const { lockManager, storage } = installBrowserStore({
      uuids: ['task-001', 'rev-001', 'rev-002'],
    });

    expect(browserTaskStore.load()).toEqual({
      ok: true,
      snapshot: {
        revision: null,
        tasks: [],
      },
    });
    expect(storage.setItem).not.toHaveBeenCalled();

    const addResult = await browserTaskStore.commit(
      { type: 'add', text: '  File taxes  ' },
      null,
    );

    expect(addResult).toEqual({
      ok: true,
      snapshot: {
        revision: 'rev-001',
        tasks: [
          { id: 'task-001', text: 'File taxes', complete: false },
        ],
      },
    });
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(lockManager.request).toHaveBeenCalledWith(
      browserTaskStore.TASK_STORAGE_LOCK,
      { mode: 'exclusive' },
      expect.any(Function),
    );
    expect(browserTaskStore.load()).toEqual(addResult);

    const completeResult = await browserTaskStore.commit(
      { type: 'complete', id: 'task-001' },
      'rev-001',
    );

    expect(completeResult).toEqual({
      ok: true,
      snapshot: {
        revision: 'rev-002',
        tasks: [
          { id: 'task-001', text: 'File taxes', complete: true },
        ],
      },
    });
    expect(browserTaskStore.load()).toEqual(completeResult);
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-002; AC-004:
  // verifies stale and invalid commands return errors before any storage write.
  test('TASK-002 AC-004: refuses stale and invalid mutations without replacing data', async () => {
    const committedSnapshot = serializeSnapshot({
      revision: 'rev-001',
      tasks: [
        { id: 'task-001', text: 'File taxes', complete: false },
      ],
    });
    const { storage } = installBrowserStore({
      storage: createStorage({
        [browserTaskStore.TASK_STORAGE_KEY]: committedSnapshot,
      }),
      uuids: ['task-002', 'rev-002'],
    });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, null),
    ).resolves.toEqual({
      ok: false,
      error: 'stale',
    });
    await expect(
      browserTaskStore.commit({ type: 'archive', id: 'task-001' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'invalid-command',
    });

    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.values.get(browserTaskStore.TASK_STORAGE_KEY)).toBe(
      committedSnapshot,
    );
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-002; AC-004:
  // verifies invalid revision tokens and unavailable locking fail before any
  // storage write can occur.
  test('TASK-002 AC-004: refuses invalid revisions and missing browser locks', async () => {
    const { storage } = installBrowserStore();

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, ''),
    ).resolves.toEqual({
      ok: false,
      error: 'invalid-command',
    });
    expect(storage.setItem).not.toHaveBeenCalled();

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {},
    });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, null),
    ).resolves.toEqual({
      ok: false,
      error: 'save',
      retryable: false,
    });
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-002; AC-004:
  // verifies invalid or unreadable stored snapshots require reload and never write.
  test('TASK-002 AC-004: refuses invalid or unreadable prior snapshots without writes', async () => {
    const invalidStorage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: '{bad-json',
    });
    installBrowserStore({ storage: invalidStorage });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'load',
      requiresReload: true,
    });
    expect(invalidStorage.setItem).not.toHaveBeenCalled();

    const unreadableStorage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: serializeSnapshot({
        revision: 'rev-001',
        tasks: [],
      }),
    });
    unreadableStorage.getItem.mockImplementation(() => {
      throw new Error('read denied');
    });
    installBrowserStore({ storage: unreadableStorage });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'load',
      requiresReload: true,
    });
    expect(unreadableStorage.setItem).not.toHaveBeenCalled();
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-002; AC-004:
  // verifies load failures cover inaccessible storage and non-string stored
  // values without mutating the browser store.
  test('TASK-002 AC-004: fails closed when storage cannot provide a serialized snapshot', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('storage denied');
      },
    });

    expect(browserTaskStore.load()).toEqual({
      ok: false,
      error: 'load',
      requiresReload: true,
    });

    const nonStringStorage = createStorage();
    nonStringStorage.getItem.mockReturnValue({ revision: 'rev-001' });
    installBrowserStore({ storage: nonStringStorage });

    expect(browserTaskStore.load()).toEqual({
      ok: false,
      error: 'load',
      requiresReload: true,
    });
    expect(nonStringStorage.setItem).not.toHaveBeenCalled();
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-002; AC-004:
  // verifies lock rejection and setItem failure return save errors without changing
  // the last committed serialized snapshot.
  test('TASK-002 AC-004: handles lock and write failures without replacing data', async () => {
    const committedSnapshot = serializeSnapshot({
      revision: 'rev-001',
      tasks: [
        { id: 'task-001', text: 'File taxes', complete: false },
      ],
    });
    const lockFailureStorage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: committedSnapshot,
    });
    installBrowserStore({
      storage: lockFailureStorage,
      lockRequest: jest.fn(async () => {
        throw new Error('lock unavailable');
      }),
    });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'save',
      retryable: false,
    });
    expect(lockFailureStorage.setItem).not.toHaveBeenCalled();
    expect(lockFailureStorage.values.get(browserTaskStore.TASK_STORAGE_KEY)).toBe(
      committedSnapshot,
    );

    const writeFailureStorage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: committedSnapshot,
    });
    writeFailureStorage.setItem.mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    installBrowserStore({
      storage: writeFailureStorage,
      uuids: ['task-002', 'rev-002'],
    });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'save',
      retryable: true,
    });
    expect(writeFailureStorage.setItem).toHaveBeenCalledTimes(1);
    expect(writeFailureStorage.values.get(browserTaskStore.TASK_STORAGE_KEY)).toBe(
      committedSnapshot,
    );
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-002; AC-004:
  // verifies ID generation errors and invalid command objects fail without
  // changing the last committed serialized snapshot.
  test('TASK-002 AC-004: handles ID generation and command-shape failures safely', async () => {
    const committedSnapshot = serializeSnapshot({
      revision: 'rev-001',
      tasks: [],
    });
    const storage = createStorage({
      [browserTaskStore.TASK_STORAGE_KEY]: committedSnapshot,
    });
    installBrowserStore({ storage });
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {},
    });

    await expect(
      browserTaskStore.commit({ type: 'add', text: 'Renew license' }, 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'save',
      retryable: false,
    });

    installBrowserStore({ storage });

    await expect(
      browserTaskStore.commit(['add', 'Renew license'], 'rev-001'),
    ).resolves.toEqual({
      ok: false,
      error: 'invalid-command',
    });
    expect(storage.values.get(browserTaskStore.TASK_STORAGE_KEY)).toBe(
      committedSnapshot,
    );
  });
});
