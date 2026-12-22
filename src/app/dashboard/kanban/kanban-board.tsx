"use client";

import { useMemo, useState, useTransition } from "react";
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
    subtitle: "Waiting to be activated",
    statuses: ["not_activated"],
    accent: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700",
  },
  {
    title: "Ready",
    subtitle: "Ready for execution",
    statuses: ["ready"],
    accent: "bg-blue-500",
    badge: "bg-blue-50 text-blue-700",
  },
  {
    title: "In Progress",
    subtitle: "Currently being handled",
    statuses: ["in_progress"],
    accent: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700",
  },
  {
    title: "Blocked",
    subtitle: "Needs attention",
    statuses: ["blocked"],
    accent: "bg-red-500",
    badge: "bg-red-50 text-red-700",
  },
  {
    title: "Awaiting",
    subtitle: "Pending external action",
    statuses: [
      "awaiting_customer",
      "awaiting_agent",
      "awaiting_documents",
      "awaiting_approval",
    ],
    accent: "bg-violet-500",
    badge: "bg-violet-50 text-violet-700",
  },
  {
    title: "Completed",
    subtitle: "Closed workflow tasks",
    statuses: ["completed", "waived", "cancelled"],
    accent: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700",
  },
];

const priorityStyles: Record<string, string> = {
  low: "bg-slate-100 text-slate-600",
  normal: "bg-blue-50 text-blue-700",
  high: "bg-orange-50 text-orange-700",
  urgent: "bg-red-50 text-red-700",
};

const priorityDots: Record<string, string> = {
  low: "bg-slate-400",
  normal: "bg-blue-500",
  high: "bg-orange-500",
  urgent: "bg-red-500",
};

function formatLabel(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (c) =>
    c.toUpperCase()
  );
}

function getDueDate(dueAt: string | null) {
  if (!dueAt) return null;

  const date = new Date(dueAt);
  if (Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(date);
  dueDate.setHours(0, 0, 0, 0);

  return {
    label: date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    overdue: dueDate < today,
  };
}

export default function KanbanBoard({ tasks, loadError }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState(false);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return tasks;

    return tasks.filter((task) => {
      const searchText = [
        task.title,
        task.task_code,
        task.job_number,
        task.department_name ?? "",
        task.assigned_to ?? "",
        task.priority,
      ]
        .join(" ")
        .toLowerCase();

      return searchText.includes(query);
    });
  }, [tasks, search]);

  const inProgressCount = tasks.filter(
    (task) => task.status === "in_progress"
  ).length;

  const blockedCount = tasks.filter(
    (task) => task.status === "blocked"
  ).length;

  const completedCount = tasks.filter((task) =>
    ["completed", "waived", "cancelled"].includes(task.status)
  ).length;

  const urgentCount = tasks.filter(
    (task) => task.priority === "urgent"
  ).length;

  function handleTransition(
    taskId: string,
    status: "in_progress" | "completed"
  ) {
    setFeedback("");
    setPendingTaskId(taskId);

    startTransition(async () => {
      try {
        const result = await transitionTask(taskId, status);

        setFeedback(result.message);
        setFeedbackError(!result.success);
        setPendingTaskId(null);

        if (result.success) {
          router.refresh();
        }
      } catch {
        setFeedback("Unable to update task. Please try again.");
        setFeedbackError(true);
        setPendingTaskId(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Operational summary */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          {
            label: "Total Tasks",
            value: tasks.length,
            detail: "Workflow workload",
            icon: "▤",
            color: "text-slate-700",
            iconBg: "bg-slate-100",
          },
          {
            label: "In Progress",
            value: inProgressCount,
            detail: "Currently executing",
            icon: "↗",
            color: "text-amber-700",
            iconBg: "bg-amber-50",
          },
          {
            label: "Blocked",
            value: blockedCount,
            detail: "Require attention",
            icon: "!",
            color: "text-red-700",
            iconBg: "bg-red-50",
          },
          {
            label: "Completed",
            value: completedCount,
            detail: "Closed workflow tasks",
            icon: "✓",
            color: "text-emerald-700",
            iconBg: "bg-emerald-50",
          },
        ].map((stat) => (
          <article
            key={stat.label}
            className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {stat.label}
                </p>
                <p className={`mt-3 text-3xl font-bold tracking-tight ${stat.color}`}>
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {stat.detail}
                </p>
              </div>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold ${stat.iconBg} ${stat.color}`}
              >
                {stat.icon}
              </span>
            </div>
          </article>
        ))}
      </section>

      {/* Board container */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Operational Workflow
                </h2>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Live Board
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Monitor and manage tasks across every operational stage.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative min-w-0 sm:w-80">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-4-4" />
                </svg>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search tasks, jobs, departments..."
                  aria-label="Search workflow tasks"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-slate-600">
                  {filteredTasks.length} of {tasks.length} tasks
                </span>
              </div>
            </div>
          </div>

          {urgentCount > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-100 font-bold">
                !
              </span>
              <span>
                <strong>{urgentCount} urgent</strong> task
                {urgentCount === 1 ? "" : "s"} require priority attention.
              </span>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                feedbackError
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {feedback}
            </div>
          )}
        </div>

        {loadError ? (
          <div className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Unable to load workflow tasks: {loadError}
          </div>
        ) : (
          <div className="overflow-x-auto bg-slate-50/70 p-4 sm:p-5">
            <div className="grid min-w-[1120px] grid-cols-6 items-start gap-3">
              {columns.map((column) => {
                const columnTasks = filteredTasks.filter((task) =>
                  column.statuses.includes(task.status)
                );

                return (
                  <section
                    key={column.title}
                    className="flex min-h-[420px] min-w-0 flex-col rounded-xl border border-slate-200 bg-slate-100/80 p-2.5"
                  >
                    <header className="mb-3 rounded-lg border border-slate-200/80 bg-white p-3 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${column.accent}`} />
                          <h3 className="truncate text-xs font-bold text-slate-800">
                            {column.title}
                          </h3>
                        </div>
                        <span className={`rounded-md px-2 py-1 text-[10px] font-bold ${column.badge}`}>
                          {columnTasks.length}
                        </span>
                      </div>
                      <p className="mt-1.5 pl-[18px] text-[10px] text-slate-400">
                        {column.subtitle}
                      </p>
                    </header>

                    <div className="flex flex-1 flex-col gap-2.5">
                      {columnTasks.map((task) => {
                        const taskPending =
                          isPending && pendingTaskId === task.id;
                        const dueDate = getDueDate(task.due_at);
                        const isCompleted = [
                          "completed",
                          "waived",
                          "cancelled",
                        ].includes(task.status);

                        return (
                          <article
                            key={task.id}
                            className="group rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[10px] font-bold tracking-wide text-slate-400">
                                {task.task_code}
                              </span>
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${
                                  priorityStyles[task.priority] ??
                                  "bg-slate-100 text-slate-600"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    priorityDots[task.priority] ?? "bg-slate-400"
                                  }`}
                                />
                                {task.priority}
                              </span>
                            </div>

                            <h4 className="mt-3 text-xs font-bold leading-5 text-slate-800">
                              {task.title}
                            </h4>

                            {task.description && (
                              <p className="mt-1.5 line-clamp-2 text-[10px] leading-4 text-slate-500">
                                {task.description}
                              </p>
                            )}

                            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="text-slate-400">Job reference</span>
                                <span className="truncate font-semibold text-slate-700">
                                  {task.job_number}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="text-slate-400">Department</span>
                                <span className="truncate font-medium text-slate-600">
                                  {task.department_name ?? "Unassigned"}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="text-slate-400">Assignee</span>
                                <span className="font-medium text-slate-600">
                                  {task.assigned_to ? "Assigned" : "Unassigned"}
                                </span>
                              </div>
                            </div>

                            {dueDate && (
                              <div
                                className={`mt-3 flex items-center justify-between rounded-lg px-2.5 py-2 text-[10px] ${
                                  dueDate.overdue && !isCompleted
                                    ? "bg-red-50 text-red-700"
                                    : "bg-slate-50 text-slate-500"
                                }`}
                              >
                                <span className="font-medium">
                                  {dueDate.overdue && !isCompleted
                                    ? "Overdue"
                                    : "Due date"}
                                </span>
                                <span className="font-bold">
                                  {dueDate.label}
                                </span>
                              </div>
                            )}

                            {task.status === "ready" && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleTransition(task.id, "in_progress")
                                }
                                className="mt-3 flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {taskPending ? "Starting..." : "Start Task"}
                                {!taskPending && <span aria-hidden="true">→</span>}
                              </button>
                            )}

                            {task.status === "in_progress" && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleTransition(task.id, "completed")
                                }
                                className="mt-3 flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-[10px] font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {taskPending ? "Completing..." : "Complete Task"}
                                {!taskPending && <span aria-hidden="true">✓</span>}
                              </button>
                            )}

                            {isCompleted && (
                              <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-2 text-[10px] font-semibold text-emerald-700">
                                <span>✓</span>
                                {formatLabel(task.status)}
                              </div>
                            )}
                          </article>
                        );
                      })}

                      {columnTasks.length === 0 && (
                        <div className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/70 px-3 py-5 text-center">
                          <span className="text-xl text-slate-300">—</span>
                          <p className="mt-1 text-[10px] font-semibold text-slate-400">
                            {search ? "No matching tasks" : "No tasks here"}
                          </p>
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
