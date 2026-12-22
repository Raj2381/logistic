"use client";

import { useState, useTransition } from "react";
import { transitionTask } from "./workflow-actions";

type WorkflowTask = {
  id: string;
  task_code: string;
  title: string;
  description: string | null;
  sequence_number: number;
  status: string;
  priority: string;
  default_assignee_role: string | null;
  department_name: string | null;
  assignee_name: string | null;
  blocked_by: {
    task_code: string;
    title: string;
    status: string;
  }[];
  waiting_reason: string | null;
  blocker_description: string | null;
};

type Props = {
  tasks: WorkflowTask[];
};

const statusStyles: Record<string, string> = {
  not_activated: "bg-slate-100 text-slate-600 ring-slate-200",
  ready: "bg-blue-50 text-blue-700 ring-blue-200",
  in_progress: "bg-amber-50 text-amber-700 ring-amber-200",
  awaiting_customer: "bg-violet-50 text-violet-700 ring-violet-200",
  awaiting_agent: "bg-violet-50 text-violet-700 ring-violet-200",
  awaiting_documents: "bg-violet-50 text-violet-700 ring-violet-200",
  awaiting_approval: "bg-orange-50 text-orange-700 ring-orange-200",
  blocked: "bg-red-50 text-red-700 ring-red-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  waived: "bg-slate-100 text-slate-500 ring-slate-200",
  cancelled: "bg-slate-100 text-slate-500 ring-slate-200",
};

const priorityStyles: Record<string, string> = {
  low: "text-slate-500",
  normal: "text-slate-600",
  high: "text-orange-600",
  urgent: "text-red-600",
};

const statusIcons: Record<string, string> = {
  not_activated: "○",
  ready: "◉",
  in_progress: "◷",
  completed: "✓",
  blocked: "!",
  awaiting_approval: "⌛",
  waived: "—",
  cancelled: "×",
};

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatRole(role: string | null) {
  if (!role) return "Not specified";
  return role.replaceAll("_", " ");
}

export default function WorkflowTasks({ tasks }: Props) {
  const [isPending, startTransition] = useTransition();
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState(false);

  const completedCount = tasks.filter(
    (task) => task.status === "completed"
  ).length;

  const readyCount = tasks.filter(
    (task) => task.status === "ready"
  ).length;

  const activeCount = tasks.filter(
    (task) => task.status === "in_progress"
  ).length;

  const blockedCount = tasks.filter(
    (task) =>
      task.status === "blocked" ||
      task.status === "not_activated"
  ).length;

  const progress =
    tasks.length > 0
      ? Math.round((completedCount / tasks.length) * 100)
      : 0;

  function handleTransition(
    taskId: string,
    status: "in_progress" | "completed"
  ) {
    setFeedback(null);
    setPendingTaskId(taskId);

    startTransition(async () => {
      try {
        const result = await transitionTask(taskId, status);
        setFeedback(result.message);
        setFeedbackError(!result.success);
      } catch {
        setFeedback("Unable to update this task. Please try again.");
        setFeedbackError(true);
      } finally {
        setPendingTaskId(null);
      }
    });
  }

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-lg text-blue-700">
                ≋
              </span>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Workflow Execution
                </h2>
                <p className="text-xs text-slate-500">
                  Operational task management and dependency tracking
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-2xl font-bold tracking-tight text-slate-900">
                {progress}%
              </p>
              <p className="text-xs text-slate-500">Overall progress</p>
            </div>
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full border-[5px] border-slate-100">
              <div
                className="absolute inset-[-5px] rounded-full"
                style={{
                  background: `conic-gradient(#2563eb ${progress * 3.6}deg, transparent 0deg)`,
                  mask: "radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))",
                  WebkitMask:
                    "radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))",
                }}
              />
              <span className="text-xs font-bold text-slate-700">
                {completedCount}/{tasks.length}
              </span>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">
              Task completion
            </span>
            <span className="text-slate-500">
              {completedCount} of {tasks.length} completed
            </span>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workflow completion"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Summary metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
            <p className="text-xs font-medium text-emerald-700">Completed</p>
            <p className="mt-1 text-xl font-bold text-emerald-800">
              {completedCount}
            </p>
          </div>
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3">
            <p className="text-xs font-medium text-blue-700">Ready</p>
            <p className="mt-1 text-xl font-bold text-blue-800">
              {readyCount}
            </p>
          </div>
          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3">
            <p className="text-xs font-medium text-amber-700">In progress</p>
            <p className="mt-1 text-xl font-bold text-amber-800">
              {activeCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Waiting</p>
            <p className="mt-1 text-xl font-bold text-slate-800">
              {blockedCount}
            </p>
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-sm ${
              feedbackError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
            role="status"
          >
            <span className="font-bold">
              {feedbackError ? "!" : "✓"}
            </span>
            <span>{feedback}</span>
          </div>
        )}
      </div>

      {/* Task list */}
      <div className="p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Operational task sequence
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Tasks activate automatically when their prerequisites are completed.
            </p>
          </div>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {tasks.length} tasks
          </span>
        </div>

        {tasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
            <p className="font-semibold text-slate-700">
              No workflow tasks available
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Tasks will appear here when a workflow is generated.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((task, index) => {
              const canStart = task.status === "ready";
              const canComplete = task.status === "in_progress";
              const isCurrentPending =
                isPending && pendingTaskId === task.id;

              return (
                <article
                  key={task.id}
                  className={`relative rounded-xl border p-4 transition-all duration-200 sm:p-5 ${
                    canStart
                      ? "border-blue-200 bg-blue-50/30 shadow-sm"
                      : task.status === "in_progress"
                        ? "border-amber-200 bg-amber-50/30"
                        : task.status === "completed"
                          ? "border-emerald-100 bg-white"
                          : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 flex-1 gap-3">
                      {/* Sequence marker */}
                      <div className="flex shrink-0 flex-col items-center">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold ${
                            task.status === "completed"
                              ? "bg-emerald-100 text-emerald-700"
                              : canStart
                                ? "bg-blue-100 text-blue-700"
                                : task.status === "in_progress"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {task.status === "completed"
                            ? "✓"
                            : String(index + 1).padStart(2, "0")}
                        </div>
                        {index !== tasks.length - 1 && (
                          <div className="mt-2 h-full min-h-5 w-px bg-slate-200" />
                        )}
                      </div>

                      {/* Task information */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            {task.task_code}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ring-1 ring-inset ${
                              statusStyles[task.status] ??
                              "bg-slate-100 text-slate-600 ring-slate-200"
                            }`}
                          >
                            <span>
                              {statusIcons[task.status] ?? "•"}
                            </span>
                            {formatStatus(task.status)}
                          </span>

                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              priorityStyles[task.priority] ??
                              "text-slate-500"
                            }`}
                          >
                            {task.priority} priority
                          </span>
                        </div>

                        <h4 className="mt-2 text-sm font-bold leading-5 text-slate-900 sm:text-base">
                          {task.title}
                        </h4>

                        {task.description && (
                          <p className="mt-1.5 max-w-3xl text-xs leading-5 text-slate-500 sm:text-sm">
                            {task.description}
                          </p>
                        )}

                        {/* Assignment details */}
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span className="text-slate-400">▦</span>
                            <span>
                              {task.department_name ?? "Unassigned department"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span className="text-slate-400">◉</span>
                            <span className="capitalize">
                              {formatRole(task.default_assignee_role)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span className="text-slate-400">♙</span>
                            <span>
                              {task.assignee_name ?? "Awaiting assignment"}
                            </span>
                          </div>
                        </div>

                        {/* Dependencies */}
                        {task.blocked_by.length > 0 && (
                          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                            <p className="flex items-center gap-2 text-xs font-bold text-amber-800">
                              <span>⏳</span>
                              Waiting for prerequisite tasks
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {task.blocked_by.map((dependency) => (
                                <div
                                  key={dependency.task_code}
                                  className="rounded-lg border border-amber-200 bg-white px-2.5 py-2"
                                >
                                  <p className="text-xs font-semibold text-slate-800">
                                    {dependency.task_code}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-slate-500">
                                    {dependency.title}
                                  </p>
                                  <p className="mt-1 text-[10px] font-semibold capitalize text-amber-700">
                                    {formatStatus(dependency.status)}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {task.waiting_reason && (
                          <div className="mt-3 rounded-lg border border-violet-100 bg-violet-50 p-3 text-xs text-violet-700">
                            <span className="font-bold">Waiting reason: </span>
                            {task.waiting_reason}
                          </div>
                        )}

                        {task.blocker_description && (
                          <div className="mt-3 rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-700">
                            <span className="font-bold">Blocker: </span>
                            {task.blocker_description}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex shrink-0 items-center lg:pt-1">
                      {canStart && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleTransition(task.id, "in_progress")
                          }
                          className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                        >
                          {isCurrentPending ? "Starting..." : "Start Task →"}
                        </button>
                      )}

                      {canComplete && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleTransition(task.id, "completed")
                          }
                          className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                        >
                          {isCurrentPending
                            ? "Completing..."
                            : "✓ Complete Task"}
                        </button>
                      )}

                      {task.status === "completed" && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                          ✓ Completed
                        </span>
                      )}

                      {task.status === "not_activated" && (
                        <span className="text-xs font-medium text-slate-400">
                          Awaiting dependencies
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
