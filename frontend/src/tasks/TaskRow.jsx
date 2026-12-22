export default function TaskRow({
  disabled,
  isPending,
  onComplete,
  rowRef,
  task,
}) {
  const statusClass = task.complete ? 'task-row__status is-complete' : 'task-row__status';

  return (
    <li
      className="task-row"
      data-task-id={task.id}
      ref={rowRef}
      tabIndex="-1"
    >
      <span className={statusClass} aria-hidden="true" />
      <span className="task-row__text">{task.text}</span>
      {task.complete ? (
        <span className="task-row__badge">Complete</span>
      ) : (
        <button
          aria-label={`Mark complete: ${task.text}`}
          className="task-row__action"
          disabled={disabled || isPending}
          onClick={() => onComplete(task)}
          type="button"
        >
          {isPending ? 'Saving' : 'Mark complete'}
        </button>
      )}
    </li>
  );
}
