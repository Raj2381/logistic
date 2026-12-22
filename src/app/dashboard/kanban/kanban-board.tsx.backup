
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { transitionTask } from "../jobs/[id]/workflow-actions";

type Task = {
  id: string;
  task_code: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  due_at: string | null;
  assigned_to: string | null;
  department_name: string | null;
  job_number: string;
};

type Props = {
  tasks: Task[];
  loadError: string | null;
};

const columns = [
  {
    title: "Queued",
    statuses: ["not_activated"],
    color: "border-slate-400",
  },
  {
    title: "Ready",
    statuses: ["ready"],
    color: "border-blue-500",
  },
  {
    title: "In Progress",
    statuses: ["in_progress"],
    color: "border-amber-500",
  },
  {
    title: "Blocked",
    statuses: ["blocked"],
    color: "border-red-500",
  },
  {
    title: "Awaiting",
    statuses: [
      "awaiting_customer",
      "awaiting_agent",
      "awaiting_documents",
      "awaiting_approval",
    ],
    color: "border-purple-500",
  },
  {
    title: "Completed",
    statuses: ["completed", "waived", "cancelled"],
    color: "border-green-500",
  },
];

const priorityStyles: Record<string, string> = {
  low: "bg-slate-100 text-slate-600",
  normal: "bg-blue-50 text-blue-700",
  high: "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
};

function formatLabel(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (c) =>
    c.toUpperCase()
  );
}

export default function KanbanBoard({ tasks, loadError }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState(false);

  const filteredTasks = tasks.filter((task) => {
    const searchText = [
      task.title,
      task.task_code,
      task.job_number,
      task.department_name ?? "",
    ]
      .join(" ")
      .toLowerCase();

    return searchText.includes(search.toLowerCase());
  });

  function handleTransition(
    taskId: string,
    status: "in_progress" | "completed"
  ) {
    setFeedback("");
    setPendingTaskId(taskId);

    startTransition(async () => {
      const result = await transitionTask(taskId, status);

      setFeedback(result.message);
      setFeedbackError(!result.success);
      setPendingTaskId(null);

      if (result.success) {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Active Workflow Tasks</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {tasks.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">In Progress</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {tasks.filter((task) => task.status === "in_progress").length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Blocked</p>
          <p className="mt-2 text-2xl font-bold text-red-600">
            {tasks.filter((task) => task.status === "blocked").length}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Operational Workflow
            </h2>
            <p className="text-sm text-slate-500">
              Tasks grouped by their current workflow status.
            </p>
          </div>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks or jobs..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 rounded-lg p-3 text-sm ${
              feedbackError
                ? "bg-red-50 text-red-700"
                : "bg-green-50 text-green-700"
            }`}
          >
            {feedback}
          </div>
        )}

        {loadError ? (
          <p className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            Unable to load workflow tasks: {loadError}
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 overflow-x-auto md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            {columns.map((column) => {
              const columnTasks = filteredTasks.filter((task) =>
                column.statuses.includes(task.status)
              );

              return (
                <section
                  key={column.title}
                  className="min-w-0 rounded-xl bg-slate-50 p-3"
                >
                  <div
                    className={`flex items-center justify-between border-t-4 ${column.color} pt-3`}
                  >
                    <h3 className="text-sm font-bold text-slate-800">
                      {column.title}
                    </h3>

                    <span className="rounded-full bg-white px-2 py-1 text-xs font-semibold text-slate-600">
                      {columnTasks.length}
                    </span>
                  </div>

                  <div className="mt-3 space-y-3">
                    {columnTasks.map((task) => {
                      const taskPending =
                        isPending && pendingTaskId === task.id;

                      return (
                        <article
                          key={task.id}
                          className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-400">
                              {task.task_code}
                            </span>

                            <span
                              className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                                priorityStyles[task.priority] ??
                                "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {task.priority}
                            </span>
                          </div>

                          <h4 className="mt-2 text-sm font-semibold text-slate-900">
                            {task.title}
                          </h4>

                          <p className="mt-2 text-xs text-slate-500">
                            Job: {task.job_number}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            Department: {task.department_name ?? "Unassigned"}
                          </p>

                          <p className="mt-2 text-xs text-slate-400">
                            Assignee: {task.assigned_to ? "Assigned" : "Unassigned"}
                          </p>

                          {task.description && (
                            <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                              {task.description}
                            </p>
                          )}

                          {task.status === "ready" && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleTransition(task.id, "in_progress")
                              }
                              className="mt-3 w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {taskPending ? "Starting..." : "Start Task"}
                            </button>
                          )}

                          {task.status === "in_progress" && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleTransition(task.id, "completed")
                              }
                              className="mt-3 w-full rounded-lg bg-green-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {taskPending ? "Completing..." : "Complete Task"}
                            </button>
                          )}

                          {task.due_at && (
                            <p className="mt-2 text-xs text-slate-400">
                              Due: {new Date(task.due_at).toLocaleDateString("en-IN")}
                            </p>
                          )}
                        </article>
                      );
                    })}

                    {columnTasks.length === 0 && (
                      <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                        No tasks
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
