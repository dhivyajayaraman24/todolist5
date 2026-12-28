let taskListPage;
let React;
let ReactDOMServer;

beforeAll(() => {
  React = require('react');
  ReactDOMServer = require('react-dom/server');
  taskListPage = require('./TaskListPage.jsx');
});

function loadedState() {
  return taskListPage.taskListReducer(
    taskListPage.initialTaskListState,
    {
      type: 'restore-success',
      snapshot: {
        revision: 'rev-001',
        tasks: [
          { id: 'task-1', text: 'Send invoice', complete: false },
          { id: 'task-2', text: 'File receipt', complete: true },
        ],
      },
    },
  );
}

function stateFromSnapshot(snapshot) {
  return taskListPage.taskListReducer(
    taskListPage.initialTaskListState,
    {
      type: 'restore-success',
      snapshot,
    },
  );
}

function renderTaskListView(state) {
  return ReactDOMServer.renderToStaticMarkup(
    React.createElement(taskListPage.TaskListPageView, {
      dispatch: jest.fn(),
      handleAddSubmit: jest.fn(),
      handleComplete: jest.fn(),
      inputRef: { current: null },
      setRowRef: jest.fn(),
      state,
    }),
  );
}

function expectDashboardCounts(html, active, completed) {
  expect(html).toMatch(
    new RegExp(`Active</span><span class="task-dashboard__value">${active}</span>`),
  );
  expect(html).toMatch(
    new RegExp(`Completed</span><span class="task-dashboard__value">${completed}</span>`),
  );
}

describe('task list page state', () => {
  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-005:
  // verifies absent storage becomes an empty, ready view while saved rows restore
  // with their stable IDs and completion state.
  test('TASK-003 AC-005: restores empty and saved snapshots into the page state', () => {
    const emptyState = taskListPage.taskListReducer(
      taskListPage.initialTaskListState,
      {
        type: 'restore-success',
        snapshot: { revision: null, tasks: [] },
      },
    );

    expect(emptyState.status).toBe('ready');
    expect(emptyState.snapshot).toEqual({ revision: null, tasks: [] });

    const savedState = loadedState();

    expect(savedState.status).toBe('ready');
    expect(savedState.snapshot.tasks).toEqual([
      { id: 'task-1', text: 'Send invoice', complete: false },
      { id: 'task-2', text: 'File receipt', complete: true },
    ]);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-006:
  // verifies blank submission is linked to field validation, while successful add
  // and completion render the committed snapshot and status announcement.
  test('TASK-003 AC-006: handles blank validation and successful commands', () => {
    const readyState = loadedState();
    const invalidState = taskListPage.taskListReducer(readyState, {
      type: 'blank-submit',
    });

    expect(invalidState.fieldError).toBe('Enter task text.');

    const addPendingState = taskListPage.taskListReducer(invalidState, {
      type: 'add-started',
    });
    const addSuccessState = taskListPage.taskListReducer(addPendingState, {
      type: 'add-succeeded',
      snapshot: {
        revision: 'rev-002',
        tasks: [
          ...readyState.snapshot.tasks,
          { id: 'task-3', text: 'Renew license', complete: false },
        ],
      },
    });

    expect(addSuccessState.draft).toBe('');
    expect(addSuccessState.statusMessage).toBe('Task added.');

    const completeSuccessState = taskListPage.taskListReducer(addSuccessState, {
      type: 'complete-succeeded',
      snapshot: {
        revision: 'rev-003',
        tasks: [
          { id: 'task-1', text: 'Send invoice', complete: true },
          { id: 'task-2', text: 'File receipt', complete: true },
          { id: 'task-3', text: 'Renew license', complete: false },
        ],
      },
    });

    expect(completeSuccessState.snapshot.tasks[0]).toEqual({
      id: 'task-1',
      text: 'Send invoice',
      complete: true,
    });
    expect(completeSuccessState.statusMessage).toBe('Task marked complete.');
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-007:
  // verifies retryable save failures preserve the last snapshot and draft, while
  // load and stale failures enter a reload-required blocked state.
  test('TASK-003 AC-007: preserves state on retryable errors and blocks load or stale errors', () => {
    const readyState = {
      ...loadedState(),
      draft: 'Renew license',
    };
    const addFailedState = taskListPage.taskListReducer(
      taskListPage.taskListReducer(readyState, { type: 'add-started' }),
      { type: 'add-failed' },
    );

    expect(addFailedState.draft).toBe('Renew license');
    expect(addFailedState.snapshot).toBe(readyState.snapshot);
    expect(addFailedState.retryError).toBe('add');
    expect(addFailedState.status).toBe('ready');

    const staleState = taskListPage.taskListReducer(readyState, {
      type: 'stale',
    });

    expect(staleState.status).toBe('blocked');
    expect(staleState.snapshot).toBe(readyState.snapshot);
    expect(staleState.draft).toBe('Renew license');
    expect(staleState.blockedMessage).toMatch(/Reload this page/);

    const loadFailedState = taskListPage.taskListReducer(readyState, {
      type: 'save-load-failed',
    });

    expect(loadFailedState.status).toBe('blocked');
    expect(loadFailedState.blockedMessage).toMatch(/Couldn.t open saved tasks/);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-008:
  // verifies theme toggles only the local palette mode and leaves draft text,
  // revision and task completion untouched.
  test('TASK-003 AC-008: toggles theme without changing draft or task status', () => {
    const readyState = {
      ...loadedState(),
      draft: 'Renew license',
    };
    const darkState = taskListPage.taskListReducer(readyState, {
      type: 'theme-toggled',
    });
    const lightState = taskListPage.taskListReducer(darkState, {
      type: 'theme-toggled',
    });

    expect(darkState.theme).toBe('dark');
    expect(darkState.draft).toBe('Renew license');
    expect(darkState.snapshot).toBe(readyState.snapshot);
    expect(lightState.theme).toBe('light');
    expect(lightState.snapshot.tasks[1].complete).toBe(true);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-007:
  // verifies blocked restore and completion retry transitions keep mutations
  // unavailable or retryable without replacing the displayed snapshot.
  test('TASK-003 AC-007: handles restore failure, completion retry and unknown actions', () => {
    const readyState = loadedState();
    const changedDraftState = taskListPage.taskListReducer(readyState, {
      type: 'draft-changed',
      value: 'Renew license',
    });
    const restoreFailedState = taskListPage.taskListReducer(readyState, {
      type: 'restore-failure',
    });
    const completePendingState = taskListPage.taskListReducer(readyState, {
      type: 'complete-started',
      id: 'task-1',
    });
    const completeFailedState = taskListPage.taskListReducer(completePendingState, {
      type: 'complete-failed',
    });

    expect(changedDraftState).toMatchObject({
      draft: 'Renew license',
      fieldError: '',
    });
    expect(restoreFailedState).toMatchObject({
      status: 'blocked',
      pending: null,
      retryError: null,
    });
    expect(completePendingState.pending).toEqual({
      type: 'complete',
      id: 'task-1',
    });
    expect(completeFailedState).toMatchObject({
      pending: null,
      retryError: 'complete',
    });
    expect(taskListPage.taskListReducer(readyState, { type: 'unknown' })).toBe(readyState);
  });
});

describe('task list commit error mapping', () => {
  test('TASK-003 AC-007: maps commit failures to retryable or blocked page actions', () => {
    expect(taskListPage.getCommitFailureAction({ error: 'stale' }, 'add')).toEqual({
      type: 'stale',
    });
    expect(taskListPage.getCommitFailureAction(
      { error: 'load', requiresReload: true },
      'complete',
    )).toEqual({
      type: 'save-load-failed',
    });
    expect(taskListPage.getCommitFailureAction({ error: 'save' }, 'complete')).toEqual({
      type: 'complete-failed',
    });
  });
});

describe('task list page markup', () => {
  // run_id 05421264655c4464b39d951fc8a967ab; TASK-002; AC-003:
  // verifies valid empty and unequal mixed snapshots render separately labeled
  // active and completed totals from the same task snapshot shown in the list.
  test('TASK-002 AC-003: renders snapshot-derived dashboard counts for empty and mixed snapshots', () => {
    const mixedHtml = renderTaskListView(stateFromSnapshot({
      revision: 'rev-mixed',
      tasks: [
        { id: 'task-1', text: 'Send invoice', complete: false },
        { id: 'task-2', text: 'File receipt', complete: true },
        { id: 'task-3', text: 'Renew license', complete: false },
      ],
    }));
    const emptyHtml = renderTaskListView(stateFromSnapshot({
      revision: null,
      tasks: [],
    }));

    expect(mixedHtml).toContain('aria-label="Task totals"');
    expectDashboardCounts(mixedHtml, 2, 1);
    expect(mixedHtml).toContain('Send invoice');
    expect(mixedHtml).toContain('File receipt');
    expect(mixedHtml).toContain('Renew license');
    expect(mixedHtml.indexOf('class="task-dashboard"')).toBeLessThan(
      mixedHtml.indexOf('class="task-list"'),
    );
    expectDashboardCounts(emptyHtml, 0, 0);
    expect(emptyHtml).toContain('No tasks yet. Add one above to get started.');
  });

  // run_id 05421264655c4464b39d951fc8a967ab; TASK-002; AC-003:
  // verifies a failed initial restore renders the load-blocked view without
  // synthesizing numeric dashboard totals from the fallback empty snapshot.
  test('TASK-002 AC-003: hides numeric dashboard counts when the initial snapshot is unavailable', () => {
    const blockedState = taskListPage.taskListReducer(
      taskListPage.initialTaskListState,
      { type: 'restore-failure' },
    );
    const html = renderTaskListView(blockedState);

    expect(html).toContain('Couldn\u2019t open saved tasks. Allow browser storage and reload to try again.');
    expect(html).not.toContain('aria-label="Task totals"');
    expect(html).not.toMatch(/class="task-dashboard__value">\d+<\/span>/);
    expect(html).not.toContain('No tasks yet. Add one above to get started.');
  });

  // run_id 05421264655c4464b39d951fc8a967ab; TASK-002; AC-003:
  // verifies successful commits render counts from the committed snapshot, while
  // validation errors and rejected saves keep totals for the visible prior list.
  test('TASK-002 AC-003: keeps dashboard totals matched to committed or retained snapshots', () => {
    const readyState = stateFromSnapshot({
      revision: 'rev-001',
      tasks: [
        { id: 'task-1', text: 'Send invoice', complete: false },
        { id: 'task-2', text: 'File receipt', complete: true },
        { id: 'task-3', text: 'Renew license', complete: false },
      ],
    });
    const invalidState = taskListPage.taskListReducer(readyState, {
      type: 'blank-submit',
    });
    const addSuccessState = taskListPage.taskListReducer(
      taskListPage.taskListReducer(readyState, { type: 'add-started' }),
      {
        type: 'add-succeeded',
        snapshot: {
          revision: 'rev-002',
          tasks: [
            ...readyState.snapshot.tasks,
            { id: 'task-4', text: 'Pay quarterly tax', complete: false },
          ],
        },
      },
    );
    const failedCompleteState = taskListPage.taskListReducer(
      taskListPage.taskListReducer(addSuccessState, {
        type: 'complete-started',
        id: 'task-4',
      }),
      { type: 'complete-failed' },
    );

    const invalidHtml = renderTaskListView(invalidState);
    const successHtml = renderTaskListView(addSuccessState);
    const failedHtml = renderTaskListView(failedCompleteState);

    expectDashboardCounts(invalidHtml, 2, 1);
    expect(invalidHtml).toContain('Enter task text.');
    expect(invalidHtml).toContain('Send invoice');
    expectDashboardCounts(successHtml, 3, 1);
    expect(successHtml).toContain('Renew license');
    expect(failedHtml).toContain('Pay quarterly tax');
    expectDashboardCounts(failedHtml, 3, 1);
    expect(failedHtml).toContain('Couldn\u2019t mark this task complete.');
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-005:
  // verifies the first render exposes the page shell without empty/example rows
  // while storage restoration is still pending.
  test('TASK-003 AC-005: renders the restoring page without an empty success state', () => {
    const html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(taskListPage.default),
    );

    expect(html).toContain('Simple To-Do List');
    expect(html).toContain('Loading tasks...');
    expect(html).not.toContain('No tasks yet');
    expect(html).toContain('disabled=""');
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-006:
  // verifies a validation prompt is linked through aria-describedby while rows
  // keep stable IDs and task-specific completion names.
  test('TASK-003 AC-006: renders validation and accessible row actions', () => {
    const invalidState = {
      ...loadedState(),
      draft: '   ',
      fieldError: 'Enter task text.',
    };
    const html = renderTaskListView(invalidState);

    expect(html).toContain('aria-invalid="true"');
    expect(html).toMatch(/aria-describedby="[^"]+ [^"]+"/);
    expect(html).toContain('Enter task text.');
    expect(html).toContain('data-task-id="task-1"');
    expect(html).toContain('aria-label="Mark complete: Send invoice"');
    expect(html).toContain('Complete</span>');
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-006:
  // verifies pending saves disable every mutation control, including other row
  // completion buttons, while preserving the pending row label.
  test('TASK-003 AC-006: disables all row completion actions while a save is pending', () => {
    const pendingState = {
      ...loadedState(),
      pending: { type: 'complete', id: 'task-1' },
      snapshot: {
        revision: 'rev-001',
        tasks: [
          { id: 'task-1', text: 'Send invoice', complete: false },
          { id: 'task-2', text: 'Renew license', complete: false },
        ],
      },
    };
    const html = renderTaskListView(pendingState);

    expect(html).toContain('>Saving</button>');
    expect(html).toContain('aria-label="Mark complete: Renew license"');
    expect(html.match(/class="task-row__action" disabled=""/g)).toHaveLength(2);
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-007:
  // verifies retryable and blocked failures render their alerts without replacing
  // the last displayed task list.
  test('TASK-003 AC-007: renders retryable and blocked error states with prior rows', () => {
    const retryHtml = renderTaskListView({
      ...loadedState(),
      retryError: 'complete',
    });
    const blockedHtml = renderTaskListView({
      ...loadedState(),
      blockedMessage: 'This list changed in another tab. Reload this page before making changes.',
      status: 'blocked',
    });

    expect(retryHtml).toContain('Couldn\u2019t mark this task complete.');
    expect(retryHtml).toContain('Send invoice');
    expect(blockedHtml).toContain('Reload this page before making changes.');
    expect(blockedHtml).toContain('Send invoice');
    expect(blockedHtml).toContain('disabled=""');
  });

  // run_id 576d64b8eeb94234bcb17dc37af7be5f; TASK-003; AC-008:
  // verifies dark mode changes the visible and accessible toggle state while the
  // draft and task text remain in the rendered view.
  test('TASK-003 AC-008: renders dark theme without changing draft or tasks', () => {
    const darkState = {
      ...loadedState(),
      draft: 'Renew license',
      theme: 'dark',
    };
    const html = renderTaskListView(darkState);

    expect(html).toContain('task-app task-app--dark');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Light theme');
    expect(html).toContain('value="Renew license"');
    expect(html).toContain('Send invoice');
  });
});
