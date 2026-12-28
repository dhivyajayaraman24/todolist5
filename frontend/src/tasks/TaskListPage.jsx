import { useEffect, useId, useReducer, useRef } from 'react';

import { commit, load } from './browserTaskStore.js';
import TaskRow from './TaskRow.jsx';

const EMPTY_SNAPSHOT = {
  revision: null,
  tasks: [],
};

const LOAD_BLOCKED_MESSAGE = 'Couldn\u2019t open saved tasks. Allow browser storage and reload to try again.';
const STALE_BLOCKED_MESSAGE = 'This list changed in another tab. Reload this page before making changes.';
const ADD_SAVE_MESSAGE = 'Couldn\u2019t save the new task. Your list is unchanged. Allow browser storage and try again.';
const COMPLETE_SAVE_MESSAGE = 'Couldn\u2019t mark this task complete. Your list is unchanged. Allow browser storage and try again.';

export const initialTaskListState = {
  blockedMessage: '',
  draft: '',
  fieldError: '',
  pending: null,
  retryError: null,
  hasSnapshot: false,
  snapshot: EMPTY_SNAPSHOT,
  status: 'restoring',
  statusMessage: '',
  theme: 'light',
};

export function taskListReducer(state, action) {
  switch (action.type) {
    case 'restore-success':
      return {
        ...state,
        blockedMessage: '',
        hasSnapshot: true,
        pending: null,
        retryError: null,
        snapshot: action.snapshot,
        status: 'ready',
      };
    case 'restore-failure':
      return {
        ...state,
        blockedMessage: LOAD_BLOCKED_MESSAGE,
        hasSnapshot: false,
        pending: null,
        retryError: null,
        status: 'blocked',
      };
    case 'draft-changed':
      return {
        ...state,
        draft: action.value,
        fieldError: '',
      };
    case 'blank-submit':
      return {
        ...state,
        fieldError: 'Enter task text.',
      };
    case 'add-started':
      return {
        ...state,
        fieldError: '',
        pending: { type: 'add' },
        retryError: state.retryError === 'add' ? null : state.retryError,
        statusMessage: '',
      };
    case 'complete-started':
      return {
        ...state,
        pending: { type: 'complete', id: action.id },
        retryError: state.retryError === 'complete' ? null : state.retryError,
        statusMessage: '',
      };
    case 'add-succeeded':
      return {
        ...state,
        draft: '',
        hasSnapshot: true,
        pending: null,
        retryError: null,
        snapshot: action.snapshot,
        statusMessage: 'Task added.',
      };
    case 'complete-succeeded':
      return {
        ...state,
        hasSnapshot: true,
        pending: null,
        retryError: null,
        snapshot: action.snapshot,
        statusMessage: 'Task marked complete.',
      };
    case 'add-failed':
      return {
        ...state,
        pending: null,
        retryError: 'add',
      };
    case 'complete-failed':
      return {
        ...state,
        pending: null,
        retryError: 'complete',
      };
    case 'save-load-failed':
      return {
        ...state,
        blockedMessage: LOAD_BLOCKED_MESSAGE,
        pending: null,
        retryError: null,
        status: 'blocked',
      };
    case 'stale':
      return {
        ...state,
        blockedMessage: STALE_BLOCKED_MESSAGE,
        pending: null,
        retryError: null,
        status: 'blocked',
      };
    case 'theme-toggled':
      return {
        ...state,
        theme: state.theme === 'light' ? 'dark' : 'light',
      };
    default:
      return state;
  }
}

export function getCommitFailureAction(result, intent) {
  if (result.error === 'stale') {
    return { type: 'stale' };
  }

  if (result.error === 'load' && result.requiresReload) {
    return { type: 'save-load-failed' };
  }

  return {
    type: intent === 'add' ? 'add-failed' : 'complete-failed',
  };
}

export default function TaskListPage() {
  const [state, dispatch] = useReducer(taskListReducer, initialTaskListState);
  const inputRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const rowRefs = useRef(new Map());

  useEffect(() => {
    const result = load();

    if (result.ok) {
      dispatch({ type: 'restore-success', snapshot: result.snapshot });
    } else {
      dispatch({ type: 'restore-failure' });
    }
  }, []);

  const isBlocked = state.status === 'blocked';
  const isRestoring = state.status === 'restoring';
  const isPending = state.pending !== null;
  const controlsDisabled = isBlocked || isRestoring || isPending;

  function setRowRef(taskId, element) {
    if (element) {
      rowRefs.current.set(taskId, element);
    } else {
      rowRefs.current.delete(taskId);
    }
  }

  function focusInput() {
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  function focusTaskRow(taskId) {
    requestAnimationFrame(() => {
      rowRefs.current.get(taskId)?.focus();
    });
  }

  async function handleAddSubmit(event) {
    event.preventDefault();

    if (controlsDisabled || isSubmittingRef.current) {
      return;
    }

    const text = state.draft.trim();

    if (text === '') {
      dispatch({ type: 'blank-submit' });
      focusInput();
      return;
    }

    isSubmittingRef.current = true;
    dispatch({ type: 'add-started' });

    const result = await commit(
      { type: 'add', text },
      state.snapshot.revision,
    );

    isSubmittingRef.current = false;

    if (result.ok) {
      dispatch({ type: 'add-succeeded', snapshot: result.snapshot });
      focusInput();
    } else {
      dispatch(getCommitFailureAction(result, 'add'));
    }
  }

  async function handleComplete(task) {
    if (controlsDisabled || isSubmittingRef.current || task.complete) {
      return;
    }

    isSubmittingRef.current = true;
    dispatch({ type: 'complete-started', id: task.id });

    const result = await commit(
      { type: 'complete', id: task.id },
      state.snapshot.revision,
    );

    isSubmittingRef.current = false;

    if (result.ok) {
      dispatch({ type: 'complete-succeeded', snapshot: result.snapshot });
      focusTaskRow(task.id);
    } else {
      dispatch(getCommitFailureAction(result, 'complete'));
    }
  }

  return (
    <TaskListPageView
      dispatch={dispatch}
      handleAddSubmit={handleAddSubmit}
      handleComplete={handleComplete}
      inputRef={inputRef}
      setRowRef={setRowRef}
      state={state}
    />
  );
}

export function TaskListPageView({
  dispatch,
  handleAddSubmit,
  handleComplete,
  inputRef,
  setRowRef,
  state,
}) {
  const descriptionId = useId();
  const errorId = useId();
  const isBlocked = state.status === 'blocked';
  const isRestoring = state.status === 'restoring';
  const isPending = state.pending !== null;
  const controlsDisabled = isBlocked || isRestoring || isPending;
  const themeToggleLabel = state.theme === 'light' ? 'Dark theme' : 'Light theme';
  const describedBy = state.fieldError ? `${descriptionId} ${errorId}` : descriptionId;
  const taskCounts = state.hasSnapshot
    ? state.snapshot.tasks.reduce(
      (counts, task) => {
        if (task.complete) {
          counts.completed += 1;
        } else {
          counts.active += 1;
        }

        return counts;
      },
      { active: 0, completed: 0 },
    )
    : null;

  return (
    <div className={`task-app task-app--${state.theme}`}>
      <a className="skip-link" href="#task-list-main">Skip to task list</a>
      <header className="task-topbar">
        <div className="task-topbar__inner">
          <span className="task-brand">
            <span className="task-brand__mark" aria-hidden="true" />
            <span>Simple To-Do List</span>
          </span>
          <button
            aria-pressed={state.theme === 'dark'}
            className="theme-toggle"
            onClick={() => dispatch({ type: 'theme-toggled' })}
            type="button"
          >
            <span className="theme-toggle__icon" aria-hidden="true">
              {state.theme === 'light' ? '\u263e' : '\u2600'}
            </span>
            <span>{themeToggleLabel}</span>
          </button>
        </div>
      </header>

      <main className="task-main" id="task-list-main" tabIndex="-1">
        <section className="task-hero" aria-labelledby="task-page-title">
          <p className="task-eyebrow">Personal task list</p>
          <h1 id="task-page-title">My tasks</h1>
          <p>Keep track of what needs doing and what you\u2019ve finished.</p>
        </section>

        <section className="task-card" aria-labelledby="add-task-title">
          <h2 id="add-task-title">Add a task</h2>
          <form className="task-form" onSubmit={handleAddSubmit} noValidate>
            <div className="task-field">
              <label htmlFor="task-description">Task description</label>
              <input
                aria-describedby={describedBy}
                aria-invalid={state.fieldError ? 'true' : 'false'}
                disabled={controlsDisabled}
                id="task-description"
                onChange={(event) => dispatch({
                  type: 'draft-changed',
                  value: event.target.value,
                })}
                placeholder="e.g. Send invoice"
                ref={inputRef}
                type="text"
                value={state.draft}
              />
              <p className="task-help" id={descriptionId}>
                Use a short, plain description.
              </p>
              {state.fieldError ? (
                <p className="task-field-error" id={errorId}>
                  {state.fieldError}
                </p>
              ) : null}
            </div>
            <button className="task-primary" disabled={controlsDisabled} type="submit">
              <span aria-hidden="true">+</span>
              <span>{state.pending?.type === 'add' ? 'Saving' : 'Add task'}</span>
            </button>
          </form>
          {state.retryError === 'add' ? (
            <p className="task-alert" role="alert">
              {ADD_SAVE_MESSAGE}
            </p>
          ) : null}
        </section>

        <section className="task-list-section" aria-labelledby="task-list-title">
          <div className="task-list-heading">
            <div>
              <h2 id="task-list-title">Task list</h2>
              <p>Completed tasks stay visible here.</p>
            </div>
          </div>

          {taskCounts ? (
            <div className="task-dashboard" aria-label="Task totals" role="region">
              <div className="task-dashboard__item">
                <span className="task-dashboard__label">Active</span>
                <span className="task-dashboard__value">{taskCounts.active}</span>
              </div>
              <div className="task-dashboard__item">
                <span className="task-dashboard__label">Completed</span>
                <span className="task-dashboard__value">{taskCounts.completed}</span>
              </div>
            </div>
          ) : null}

          {state.blockedMessage ? (
            <p className="task-alert" role="alert">
              {state.blockedMessage}
            </p>
          ) : null}

          {state.retryError === 'complete' ? (
            <p className="task-alert" role="alert">
              {COMPLETE_SAVE_MESSAGE}
            </p>
          ) : null}

          {isRestoring ? (
            <p className="task-muted" aria-live="polite">Loading tasks...</p>
          ) : null}

          {!isRestoring && state.snapshot.tasks.length > 0 ? (
            <ul className="task-list" aria-label="Tasks">
              {state.snapshot.tasks.map((task) => (
                <TaskRow
                  disabled={controlsDisabled}
                  isPending={state.pending?.type === 'complete' && state.pending.id === task.id}
                  key={task.id}
                  onComplete={handleComplete}
                  rowRef={(element) => setRowRef(task.id, element)}
                  task={task}
                />
              ))}
            </ul>
          ) : null}

          {!isRestoring && !isBlocked && state.snapshot.tasks.length === 0 ? (
            <p className="task-empty">No tasks yet. Add one above to get started.</p>
          ) : null}
        </section>

        <aside className="task-privacy" aria-label="Task storage note">
          <span className="task-privacy__icon" aria-hidden="true" />
          <p>
            Tasks are stored only in this browser. They aren\u2019t synced or backed up,
            and clearing browser data may remove them. Use a private browser profile
            when the list is for personal planning, and avoid entering confidential
            details.
          </p>
        </aside>

        <p className="task-status" aria-live="polite" role="status">
          {state.statusMessage}
        </p>
      </main>
    </div>
  );
}
