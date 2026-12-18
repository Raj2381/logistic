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
  department_name: string | null;
  assignee_name: string | null;
  waiting_reason: string | null;
  blocker_description: string | null;
};

type Props = {
  tasks: WorkflowTask[];
};

const statusStyles: Record<string, string> = {
  not_activated: "bg-gray-100 text-gray-600",
  ready: "bg-blue-100 text-blue-700",
  in_progress: "bg-amber-100 text-amber-700",
  awaiting_customer: "bg-purple-100 text-purple-700",
  awaiting_agent: "bg-purple-100 text-purple-700",
  awaiting_documents: "bg-purple-100 text-purple-700",
  awaiting_approval: "bg-orange-100 text-orange-700",
  blocked: "bg-red-100 text-red-700",
  completed: "bg-green-100 text-green-700",
  waived: "bg-gray-100 text-gray-500",
  cancelled: "bg-gray-100 text-gray-500",
};

const priorityStyles: Record<string, string> = {
  low: "text-gray-500",
  normal: "text-gray-600",
  high: "text-orange-600",
  urgent: "text-red-600",
};

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

export default function WorkflowTasks({ tasks }: Props) {
  const [isPending, startTransition] = useTransition();
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState(false);

  const completedCount = tasks.filter(
    (task) => task.status === "completed"
  ).length;

  const progress =
    tasks.length > 0
      ? Math.round((completedCount / tasks.length) * 100)
      : 0;

  function handleTransition(taskId: string, status: "in_progress" | "completed") {
    setFeedback(null);
    setPendingTaskId(taskId);

    startTransition(async () => {
      const result = await transitionTask(taskId, status);

      setFeedback(result.message);
      setFeedbackError(!result.success);
      setPendingTaskId(null);
    });
  }

  return (
    <section className="mt-8 rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Workflow Execution
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Track operational tasks and their dependencies.
            </p>
          </div>

          <div className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">
              {completedCount}/{tasks.length}
            </span>{" "}
            tasks completed
          </div>
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-2 text-xs text-gray-500">
          {progress}% workflow progress
        </p>

        {feedback && (
          <div
            className={`mt-4 rounded-lg p-3 text-sm ${
              feedbackError
                ? "bg-red-50 text-red-700"
                : "bg-green-50 text-green-700"
            }`}
            role="status"
          >
            {feedback}
          </div>
        )}
      </div>

      <div className="divide-y divide-gray-100">
        {tasks.map((task) => {
          const canStart = task.status === "ready";
          const canComplete = task.status === "in_progress";
          const isCurrentPending =
            isPending && pendingTaskId === task.id;

          return (
            <div key={task.id} className="p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-gray-400">
                      {task.task_code}
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                        statusStyles[task.status] ??
                        "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {formatStatus(task.status)}
                    </span>

                    <span
                      className={`text-xs font-semibold uppercase ${
                        priorityStyles[task.priority] ?? "text-gray-500"
                      }`}
                    >
                      {task.priority}
                    </span>
                  </div>

                  <h3 className="mt-2 font-semibold text-gray-900">
                    {task.title}
                  </h3>

                  {task.description && (
                    <p className="mt-1 text-sm text-gray-500">
                      {task.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
                    <span>
                      Department: {task.department_name ?? "Unassigned"}
                    </span>
                    <span>
                      Assignee: {task.assignee_name ?? "Unassigned"}
                    </span>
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

                <div className="flex shrink-0 items-center">
                  {canStart && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleTransition(task.id, "in_progress")
                      }
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isCurrentPending ? "Starting..." : "Start Task"}
                    </button>
                  )}

                  {canComplete && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleTransition(task.id, "completed")
                      }
                      className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isCurrentPending ? "Completing..." : "Complete Task"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
