let taskModel;

beforeAll(() => {
  taskModel = require('./taskModel.js');
});

function validSerializedSnapshot(overrides = {}) {
  return JSON.stringify({
    schemaVersion: 1,
    revision: 'rev-001',
    tasks: [
      { id: 'task-1', text: 'Pay invoice', complete: false },
      { id: 'task-2', text: 'Pay invoice', complete: true },
      { id: 'task-3', text: 'Archive receipt', complete: false },
    ],
    ...overrides,
  });
}

describe('task snapshot contract', () => {
  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-001:
  // verifies valid snapshots preserve order and completion status.
  test('TASK-001 AC-001: decodes valid snapshots with task order and status preserved', () => {
    const decodedSnapshot = taskModel.decodeTaskSnapshot(validSerializedSnapshot());

    expect(decodedSnapshot).toEqual({
      revision: 'rev-001',
      tasks: [
        { id: 'task-1', text: 'Pay invoice', complete: false },
        { id: 'task-2', text: 'Pay invoice', complete: true },
        { id: 'task-3', text: 'Archive receipt', complete: false },
      ],
    });
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-001:
  // verifies absent storage is distinct from any stored revision.
  test('TASK-001 AC-001: represents absent storage separately from every stored revision', () => {
    const decodedSnapshot = taskModel.decodeTaskSnapshot(null);

    expect(decodedSnapshot).toEqual({
      revision: null,
      tasks: [],
    });
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-001:
  // verifies malformed and unsupported stored snapshots are rejected.
  test.each([
    ['malformed JSON', '{bad json'],
    ['non-string storage value', { schemaVersion: 1, revision: 'rev-001', tasks: [] }],
    ['invalid field type', validSerializedSnapshot({ revision: 42 })],
    [
      'unexpected snapshot key',
      JSON.stringify({
        schemaVersion: 1,
        revision: 'rev-001',
        tasks: [],
        owner: 'personal',
      }),
    ],
    [
      'missing task key',
      validSerializedSnapshot({
        tasks: [
          { id: 'task-1', text: 'Pay invoice' },
        ],
      }),
    ],
    [
      'invalid task object',
      validSerializedSnapshot({
        tasks: ['task-1'],
      }),
    ],
    [
      'non-array task list',
      validSerializedSnapshot({
        tasks: { id: 'task-1', text: 'Pay invoice', complete: false },
      }),
    ],
    [
      'non-boolean completion',
      validSerializedSnapshot({
        tasks: [
          { id: 'task-1', text: 'Pay invoice', complete: 'false' },
        ],
      }),
    ],
    [
      'duplicate IDs',
      validSerializedSnapshot({
        tasks: [
          { id: 'task-1', text: 'Pay invoice', complete: false },
          { id: 'task-1', text: 'Archive receipt', complete: false },
        ],
      }),
    ],
    ['unsupported version', validSerializedSnapshot({ schemaVersion: 2 })],
  ])('TASK-001 AC-001: rejects %s', (description, serializedSnapshot) => {
    expect(() => taskModel.decodeTaskSnapshot(serializedSnapshot)).toThrow(
      taskModel.TaskModelError,
    );
    expect(description).toEqual(expect.any(String));
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-001:
  // verifies encoding keeps the same versioned snapshot contract used when
  // decoding browser storage.
  test('TASK-001 AC-001: encodes valid snapshots with the storage schema version', () => {
    expect(taskModel.encodeTaskSnapshot({
      revision: 'rev-002',
      tasks: [
        { id: 'task-1', text: 'Pay invoice', complete: false },
      ],
    })).toBe(JSON.stringify({
      schemaVersion: 1,
      revision: 'rev-002',
      tasks: [
        { id: 'task-1', text: 'Pay invoice', complete: false },
      ],
    }));
  });
});

describe('task operations', () => {
  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-002:
  // verifies nonblank input is trimmed and appended as one active task.
  test('TASK-001 AC-002: appends trimmed nonblank text as one active record with a fresh ID', () => {
    const taskState = taskModel.createEmptyTaskState();
    const updatedState = taskModel.addTask(taskState, '  Renew license  ', () => 'task-9');

    expect(updatedState).toEqual({
      revision: null,
      tasks: [
        { id: 'task-9', text: 'Renew license', complete: false },
      ],
    });
    expect(taskState).toEqual(taskModel.createEmptyTaskState());
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-002:
  // verifies completion targets the selected active ID even with repeated text.
  test('TASK-001 AC-002: completion changes only the selected active ID with repeated text', () => {
    const firstTask = { id: 'task-1', text: 'Pay invoice', complete: false };
    const secondTask = { id: 'task-2', text: 'Pay invoice', complete: false };
    const thirdTask = { id: 'task-3', text: 'Archive receipt', complete: false };
    const taskState = {
      revision: 'rev-001',
      tasks: [firstTask, secondTask, thirdTask],
    };

    const updatedState = taskModel.completeTask(taskState, 'task-2');

    expect(updatedState).toEqual({
      revision: 'rev-001',
      tasks: [
        firstTask,
        { id: 'task-2', text: 'Pay invoice', complete: true },
        thirdTask,
      ],
    });
    expect(updatedState.tasks[0]).toBe(firstTask);
    expect(updatedState.tasks[2]).toBe(thirdTask);
    expect(taskState.tasks[1]).toBe(secondTask);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-002:
  // verifies blank input, unknown IDs, and completed IDs are refused.
  test('TASK-001 AC-002: refuses blank text, unknown IDs, and completed IDs', () => {
    const taskState = {
      revision: 'rev-001',
      tasks: [
        { id: 'task-1', text: 'Pay invoice', complete: false },
        { id: 'task-2', text: 'Archive receipt', complete: true },
      ],
    };

    expect(() => taskModel.addTask(taskState, '   ', () => 'task-3')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.completeTask(taskState, 'task-9')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.completeTask(taskState, 'task-2')).toThrow(
      taskModel.TaskModelError,
    );
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-001; AC-002:
  // verifies task commands reject invalid state, ID suppliers, duplicate IDs,
  // and malformed completion targets before returning a transformed snapshot.
  test('TASK-001 AC-002: refuses malformed add and complete command inputs', () => {
    const taskState = {
      revision: 'rev-001',
      tasks: [
        { id: 'task-1', text: 'Pay invoice', complete: false },
      ],
    };

    expect(() => taskModel.addTask(null, 'Renew license', () => 'task-2')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.addTask(taskState, 42, () => 'task-2')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.addTask(taskState, 'Renew license', 'task-2')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.addTask(taskState, 'Renew license', () => '')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.addTask(taskState, 'Renew license', () => 'task-1')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.completeTask(taskState, '')).toThrow(
      taskModel.TaskModelError,
    );
  });
});
