import * as taskModel from '../taskModel.js';

function serializedSnapshot(overrides = {}) {
  return JSON.stringify({
    schemaVersion: 1,
    revision: 'rev-001',
    tasks: [
      { id: 'task-1', text: 'Renew permit', complete: false },
      { id: 'task-2', text: 'Renew permit', complete: true },
    ],
    ...overrides,
  });
}

describe('TASK-004 model verification', () => {
  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies task input is normalized and invalid input is rejected.
  test('AC-009: accepts trimmed text and refuses invalid add input', () => {
    const state = taskModel.createEmptyTaskState();

    expect(taskModel.addTask(state, '  File annual report  ', () => 'task-9')).toEqual({
      revision: null,
      tasks: [
        { id: 'task-9', text: 'File annual report', complete: false },
      ],
    });
    expect(() => taskModel.addTask(state, '   ', () => 'task-10')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.addTask(state, 42, () => 'task-10')).toThrow(
      taskModel.TaskModelError,
    );
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies stable-ID transforms are immutable and do not use text or indexes.
  test('AC-009: transforms by stable ID without mutating the prior state', () => {
    const firstTask = { id: 'task-1', text: 'Renew permit', complete: false };
    const secondTask = { id: 'task-2', text: 'Renew permit', complete: false };
    const state = {
      revision: 'rev-001',
      tasks: [firstTask, secondTask],
    };

    const addedState = taskModel.addTask(state, 'Schedule inspection', () => 'task-3');
    const completedState = taskModel.completeTask(state, 'task-2');

    expect(addedState).toEqual({
      revision: 'rev-001',
      tasks: [
        firstTask,
        secondTask,
        { id: 'task-3', text: 'Schedule inspection', complete: false },
      ],
    });
    expect(completedState).toEqual({
      revision: 'rev-001',
      tasks: [
        firstTask,
        { id: 'task-2', text: 'Renew permit', complete: true },
      ],
    });
    expect(completedState.tasks[0]).toBe(firstTask);
    expect(completedState.tasks[1]).not.toBe(secondTask);
    expect(state).toEqual({
      revision: 'rev-001',
      tasks: [firstTask, secondTask],
    });
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-004; AC-009:
  // verifies absent storage and invalid snapshots are distinct model outcomes.
  test('AC-009: decodes missing storage but rejects malformed snapshots', () => {
    expect(taskModel.decodeTaskSnapshot(null)).toEqual({
      revision: null,
      tasks: [],
    });

    expect(() => taskModel.decodeTaskSnapshot('{bad-json')).toThrow(
      taskModel.TaskModelError,
    );
    expect(() => taskModel.decodeTaskSnapshot(serializedSnapshot({
      tasks: [
        { id: 'task-1', text: 'Renew permit' },
      ],
    }))).toThrow(taskModel.TaskModelError);
    expect(() => taskModel.decodeTaskSnapshot(serializedSnapshot({
      owner: 'operations',
    }))).toThrow(taskModel.TaskModelError);
  });
});
