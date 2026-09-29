"use client";
import type { Task } from "@/lib/demo";
export function StaffTask({
  task,
  accountId,
  members = [],
  busy,
  act,
}: {
  task: Task;
  accountId?: string;
  members?: { id: string; name: string }[];
  busy: boolean;
  act: (action: string, values?: Record<string, unknown>) => Promise<boolean>;
}) {
  const mine = task.assignedTo === accountId;
  return (
    <article className="task-card">
      <span
        className={
          "status-pill " + (task.status === "complete" ? "green" : "amber")
        }
      >
        {task.status.replace("-", " ")}
      </span>
      <h3>
        {task.kind === "help" ? "Shopper assistance" : "Trolley redistribution"}
      </h3>
      <p>{task.message}</p>
      <small>{new Date(task.createdAt).toLocaleString()}</small>
      {task.assignedTo && (
        <p>
          Assigned to{" "}
          {mine
            ? "you"
            : (members.find((m) => m.id === task.assignedTo)?.name ??
              "another staff member")}
        </p>
      )}
      {task.status !== "complete" && (
        <button
          className="button secondary"
          disabled={busy || (task.status === "in-progress" && !mine)}
          onClick={() =>
            act(task.status === "open" ? "task-progress" : "task-complete", {
              id: task.id,
            })
          }
        >
          {task.status === "open"
            ? "Accept task"
            : mine
              ? task.kind === "collection"
                ? "Confirm simulated arrival"
                : "Mark complete"
              : "Another staff member is helping"}
        </button>
      )}
    </article>
  );
}
