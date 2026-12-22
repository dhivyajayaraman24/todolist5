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
    ['invalid field type', validSerializedSnapshot({ revision: 42 })],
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
});
