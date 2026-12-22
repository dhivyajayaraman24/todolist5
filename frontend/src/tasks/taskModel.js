export const TASK_SCHEMA_VERSION = 1;

const SNAPSHOT_KEYS = ['revision', 'schemaVersion', 'tasks'];
const TASK_KEYS = ['complete', 'id', 'text'];

export class TaskModelError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TaskModelError';
  }
}

export function createEmptyTaskState() {
  return {
    revision: null,
    tasks: [],
  };
}

export function decodeTaskSnapshot(serializedSnapshot) {
  if (serializedSnapshot === null) {
    return createEmptyTaskState();
  }

  if (typeof serializedSnapshot !== 'string') {
    throw new TaskModelError('Stored task snapshot must be a JSON string.');
  }

  let snapshot;

  try {
    snapshot = JSON.parse(serializedSnapshot);
  } catch {
    throw new TaskModelError('Stored task snapshot is malformed JSON.');
  }

  assertValidSnapshot(snapshot);

  return {
    revision: snapshot.revision,
    tasks: snapshot.tasks.map((task) => ({ ...task })),
  };
}

export function encodeTaskSnapshot(taskState) {
  assertValidSnapshot({
    schemaVersion: TASK_SCHEMA_VERSION,
    revision: taskState.revision,
    tasks: taskState.tasks,
  });

  return JSON.stringify({
    schemaVersion: TASK_SCHEMA_VERSION,
    revision: taskState.revision,
    tasks: taskState.tasks,
  });
}

export function addTask(taskState, rawText, createTaskId) {
  assertValidTaskState(taskState);

  if (typeof rawText !== 'string') {
    throw new TaskModelError('Task text must be a string.');
  }

  if (typeof createTaskId !== 'function') {
    throw new TaskModelError('Task ID supplier must be a function.');
  }

  const text = rawText.trim();

  if (text === '') {
    throw new TaskModelError('Task text must not be blank.');
  }

  const id = createTaskId();

  assertNonblankString(id, 'Task ID');

  if (taskState.tasks.some((task) => task.id === id)) {
    throw new TaskModelError('Task ID must be unique.');
  }

  return {
    revision: taskState.revision,
    tasks: [
      ...taskState.tasks,
      {
        id,
        text,
        complete: false,
      },
    ],
  };
}

export function completeTask(taskState, taskId) {
  assertValidTaskState(taskState);
  assertNonblankString(taskId, 'Task ID');

  const taskIndex = taskState.tasks.findIndex((task) => task.id === taskId);

  if (taskIndex === -1) {
    throw new TaskModelError('Cannot complete an unknown task.');
  }

  if (taskState.tasks[taskIndex].complete) {
    throw new TaskModelError('Cannot complete an already completed task.');
  }

  return {
    revision: taskState.revision,
    tasks: taskState.tasks.map((task, index) => {
      if (index !== taskIndex) {
        return task;
      }

      return {
        ...task,
        complete: true,
      };
    }),
  };
}

function assertValidTaskState(taskState) {
  if (!isPlainObject(taskState)) {
    throw new TaskModelError('Task state must be an object.');
  }

  if (taskState.revision !== null) {
    assertNonblankString(taskState.revision, 'Revision');
  }

  assertValidTasks(taskState.tasks);
}

function assertValidSnapshot(snapshot) {
  if (!isPlainObject(snapshot)) {
    throw new TaskModelError('Stored task snapshot must be an object.');
  }

  assertAllowedKeys(snapshot, SNAPSHOT_KEYS, 'Stored task snapshot');

  if (snapshot.schemaVersion !== TASK_SCHEMA_VERSION) {
    throw new TaskModelError('Stored task snapshot version is unsupported.');
  }

  assertNonblankString(snapshot.revision, 'Revision');
  assertValidTasks(snapshot.tasks);
}

function assertValidTasks(tasks) {
  if (!Array.isArray(tasks)) {
    throw new TaskModelError('Tasks must be an ordered array.');
  }

  const taskIds = new Set();

  tasks.forEach((task) => {
    if (!isPlainObject(task)) {
      throw new TaskModelError('Each task must be an object.');
    }

    assertAllowedKeys(task, TASK_KEYS, 'Task');
    assertNonblankString(task.id, 'Task ID');
    assertNonblankString(task.text, 'Task text');

    if (typeof task.complete !== 'boolean') {
      throw new TaskModelError('Task completion flag must be a boolean.');
    }

    if (taskIds.has(task.id)) {
      throw new TaskModelError('Task IDs must be unique.');
    }

    taskIds.add(task.id);
  });
}

function assertAllowedKeys(value, allowedKeys, label) {
  const allowedKeySet = new Set(allowedKeys);
  const hasOnlyAllowedKeys = Object.keys(value).every((key) => allowedKeySet.has(key));
  const hasEveryAllowedKey = allowedKeys.every((key) => Object.hasOwn(value, key));

  if (!hasOnlyAllowedKeys || !hasEveryAllowedKey) {
    throw new TaskModelError(`${label} must match the task data contract.`);
  }
}

function assertNonblankString(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TaskModelError(`${label} must be a nonblank string.`);
  }
}

function isPlainObject(value) {
  return (
    value !== null
    && typeof value === 'object'
    && !Array.isArray(value)
  );
}
