
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { transitionTask } from "../jobs/[id]/workflow-actions";

type Task = {
  id: string;
  workflow_instance_id: string;
  task_code: string;
  title: string;
  description: string | null;
  sequence_number: number;
  status: string;
  priority: string;
  due_at: string | null;
  waiting_reason: string | null;
  blocker_description: string | null;
  job_number: string;
  department_name: string | null;
};

type Props = {
  tasks: Task[];
  employeeName: string;
  loadError: string | null;
};

const statusStyles: Record<string, string> = {
  not_activated: "bg-slate-100 text-slate-600",
  ready: "bg-blue-100 text-blue-700",
  in_progress: "bg-amber-100 text-amber-700",
  awaiting_customer: "bg-purple-100 text-purple-700",
  awaiting_agent: "bg-purple-100 text-purple-700",
  awaiting_documents: "bg-purple-100 text-purple-700",
  awaiting_approval: "bg-orange-100 text-orange-700",
  blocked: "bg-red-100 text-red-700",
  completed: "bg-green-100 text-green-700",
  waived: "bg-slate-100 text-slate-500",
  cancelled: "bg-slate-100 text-slate-500",
};

const priorityStyles: Record<string, string> = {
  low: "text-slate-500",
  normal: "text-slate-600",
  high: "text-orange-600",
  urgent: "text-red-600",
};

function formatLabel(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function MyWorkManager({
  tasks,
  employeeName,
  loadError,
}: Props) {
  const router = useRouter();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState(false);

  const filteredTasks = tasks.filter((task) => {
    const matchesFilter = filter === "all" || task.status === filter;

    const searchText = [
      task.title,
      task.task_code,
      task.job_number,
      task.department_name ?? "",
    ].join(" ").toLowerCase();

    return matchesFilter && searchText.includes(search.toLowerCase());
  });

  const openCount = tasks.filter(
    (task) => !["completed", "waived", "cancelled"].includes(task.status)
  ).length;

  const readyCount = tasks.filter((task) => task.status === "ready").length;

  const progress = tasks.length
    ? Math.round(
        (tasks.filter((task) => task.status === "completed").length /
          tasks.length) *
          100
      )
    : 0;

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
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">Welcome back</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900">
          {employeeName}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Your assigned operational tasks and current workload.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Assigned Tasks", value: tasks.length },
          { label: "Open Tasks", value: openCount },
          { label: "Ready to Start", value: readyCount },
          { label: "Completed", value: `${progress}%` },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              My Assigned Tasks
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Tasks assigned specifically to your employee account.
            </p>
          </div>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks or jobs..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {[
            "all",
            "ready",
            "in_progress",
            "blocked",
            "completed",
          ].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                filter === status
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {formatLabel(status)}
            </button>
          ))}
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
          <p className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {loadError}
          </p>
        ) : filteredTasks.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center">
            <div className="text-3xl">✓</div>
            <h3 className="mt-3 font-semibold text-slate-800">
              {tasks.length === 0
                ? "No tasks assigned yet"
                : "No matching tasks"}
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              {tasks.length === 0
                ? "When a manager assigns workflow tasks to you, they will appear here."
                : "Try another status filter or search term."}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {filteredTasks.map((task) => {
              const isCurrentPending =
                isPending && pendingTaskId === task.id;

              return (
                <article
                  key={task.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">
                          {task.task_code}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            statusStyles[task.status] ??
                            "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {formatLabel(task.status)}
                        </span>
                        <span
                          className={`text-xs font-bold uppercase ${
                            priorityStyles[task.priority] ?? "text-slate-500"
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>

                      <h3 className="mt-2 font-semibold text-slate-900">
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="mt-1 text-sm text-slate-500">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                        <span>Job: {task.job_number}</span>
                        <span>
                          Department: {task.department_name ?? "Unassigned"}
                        </span>
                        <span>Due: {formatDate(task.due_at)}</span>
                      </div>

                      {task.waiting_reason && (
                        <p className="mt-3 rounded-md bg-purple-50 p-2 text-sm text-purple-700">
                          Waiting: {task.waiting_reason}
                        </p>
                      )}

                      {task.blocker_description && (
                        <p className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-700">
                          Blocker: {task.blocker_description}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-start">
                      {task.status === "ready" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleTransition(task.id, "in_progress")
                          }
                          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {isCurrentPending ? "Starting..." : "Start Task"}
                        </button>
                      )}

                      {task.status === "in_progress" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleTransition(task.id, "completed")
                          }
                          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {isCurrentPending ? "Completing..." : "Complete Task"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
