import {
  TaskModelError,
  addTask,
  completeTask,
  decodeTaskSnapshot,
  encodeTaskSnapshot,
} from './taskModel.js';

export const TASK_STORAGE_KEY = 'simple-todo-list.tasks.v1';
export const TASK_STORAGE_LOCK = 'simple-todo-list.tasks.v1.write';

export function load() {
  const storage = getReadableStorage();

  if (!storage.ok) {
    return loadError();
  }

  const serializedSnapshot = readSnapshot(storage.value);

  if (!serializedSnapshot.ok) {
    return loadError();
  }

  return decodeLoadedSnapshot(serializedSnapshot.value);
}

export async function commit(command, expectedRevision) {
  if (!isExpectedRevision(expectedRevision)) {
    return invalidCommandError();
  }

  const lockManager = getLockManager();

  if (!lockManager.ok) {
    return saveError();
  }

  try {
    return await lockManager.value.request(
      TASK_STORAGE_LOCK,
      { mode: 'exclusive' },
      () => commitWhileLocked(command, expectedRevision),
    );
  } catch {
    return saveError();
  }
}

function commitWhileLocked(command, expectedRevision) {
  const storage = getReadableStorage();

  if (!storage.ok) {
    return loadError();
  }

  const serializedSnapshot = readSnapshot(storage.value);

  if (!serializedSnapshot.ok) {
    return loadError();
  }

  const loadedSnapshot = decodeLoadedSnapshot(serializedSnapshot.value);

  if (!loadedSnapshot.ok) {
    return loadedSnapshot;
  }

  if (loadedSnapshot.snapshot.revision !== expectedRevision) {
    return staleError();
  }

  if (!isValidCommandShape(command)) {
    return invalidCommandError();
  }

  let transformedSnapshot;

  try {
    transformedSnapshot = applyCommand(loadedSnapshot.snapshot, command);
  } catch (error) {
    if (error instanceof TaskModelError) {
      return invalidCommandError();
    }

    return saveError();
  }

  let serializedNextSnapshot;

  try {
    serializedNextSnapshot = encodeTaskSnapshot({
      ...transformedSnapshot,
      revision: createOpaqueId(),
    });
  } catch {
    return saveError();
  }

  try {
    storage.value.setItem(TASK_STORAGE_KEY, serializedNextSnapshot);
  } catch {
    return saveError({ retryable: true });
  }

  return {
    ok: true,
    snapshot: decodeTaskSnapshot(serializedNextSnapshot),
  };
}

function applyCommand(snapshot, command) {
  if (command.type === 'add') {
    return addTask(snapshot, command.text, createOpaqueId);
  }

  if (command.type === 'complete') {
    return completeTask(snapshot, command.id);
  }

  throw new Error('Invalid task command.');
}

function isValidCommandShape(command) {
  if (!isPlainObject(command)) {
    return false;
  }

  if (command.type === 'add') {
    return typeof command.text === 'string';
  }

  if (command.type === 'complete') {
    return typeof command.id === 'string';
  }

  return false;
}

function decodeLoadedSnapshot(serializedSnapshot) {
  try {
    return {
      ok: true,
      snapshot: decodeTaskSnapshot(serializedSnapshot),
    };
  } catch {
    return loadError();
  }
}

function getReadableStorage() {
  try {
    const storage = globalThis.localStorage;

    if (!storage) {
      return { ok: false };
    }

    if (typeof storage.getItem !== 'function') {
      return { ok: false };
    }

    return {
      ok: true,
      value: storage,
    };
  } catch {
    return { ok: false };
  }
}

function readSnapshot(storage) {
  try {
    const serializedSnapshot = storage.getItem(TASK_STORAGE_KEY);

    if (serializedSnapshot === null || typeof serializedSnapshot === 'string') {
      return {
        ok: true,
        value: serializedSnapshot,
      };
    }

    return { ok: false };
  } catch {
    return { ok: false };
  }
}

function getLockManager() {
  try {
    if (
      !globalThis.navigator
      || !globalThis.navigator.locks
      || typeof globalThis.navigator.locks.request !== 'function'
    ) {
      return { ok: false };
    }

    return {
      ok: true,
      value: globalThis.navigator.locks,
    };
  } catch {
    return { ok: false };
  }
}

function createOpaqueId() {
  if (!globalThis.crypto || typeof globalThis.crypto.randomUUID !== 'function') {
    throw new Error('UUID generation is unavailable.');
  }

  return globalThis.crypto.randomUUID();
}

function loadError() {
  return {
    ok: false,
    error: 'load',
    requiresReload: true,
  };
}

function staleError() {
  return {
    ok: false,
    error: 'stale',
  };
}

function saveError(options = {}) {
  return {
    ok: false,
    error: 'save',
    retryable: options.retryable === true,
  };
}

function invalidCommandError() {
  return {
    ok: false,
    error: 'invalid-command',
  };
}

function isExpectedRevision(value) {
  return value === null || (typeof value === 'string' && value.trim() !== '');
}

function isPlainObject(value) {
  return (
    value !== null
    && typeof value === 'object'
    && !Array.isArray(value)
  );
}
