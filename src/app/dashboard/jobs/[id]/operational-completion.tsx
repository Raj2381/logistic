
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { completeJobOperationally } from "./operational-actions";

type Props = {
    jobId: string;
    jobStatus: string;
    workflowStatus: string | null;
    totalTasks: number;
    incompleteMandatoryTasks: number;
    role: string;
};

const authorizedRoles = [
    "admin",
    "management",
    "operations_manager",
    "department_head",
];

export default function OperationalCompletion({
    jobId,
    jobStatus,
    workflowStatus,
    totalTasks,
    incompleteMandatoryTasks,
    role,
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const eligibleStatuses = [
        "confirmed",
        "in_progress",
        "delivered",
    ];

    const canComplete =
        authorizedRoles.includes(role) &&
        eligibleStatuses.includes(jobStatus) &&
        workflowStatus === "completed" &&
        totalTasks > 0 &&
        incompleteMandatoryTasks === 0;

    function handleCompletion() {
        setError("");
        setMessage("");

        const confirmed = window.confirm(
            "Are you sure you want to mark this job as operationally completed? This action will update the job status and record an audit entry."
        );

        if (!confirmed) return;

        startTransition(async () => {
            const result = await completeJobOperationally(jobId);

            if (!result.success) {
                setError(result.error || "Operational completion failed.");
                return;
            }

            setMessage("Job successfully marked as operationally completed.");
            router.refresh();
        });
    }

    return (
        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                        Operational Completion
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Complete operational work before financial closure.
                    </p>
                </div>

                {canComplete && (
                    <button
                        type="button"
                        onClick={handleCompletion}
                        disabled={isPending}
                        className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isPending
                            ? "Completing..."
                            : "Complete Operations"}
                    </button>
                )}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Workflow Status</p>
                    <p className="mt-1 font-semibold text-slate-900">
                        {workflowStatus || "Not started"}
                    </p>
                </div>

                <div className="rounded-lg bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Total Tasks</p>
                    <p className="mt-1 font-semibold text-slate-900">
                        {totalTasks}
                    </p>
                </div>

                <div className="rounded-lg bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">
                        Incomplete Mandatory Tasks
                    </p>
                    <p className="mt-1 font-semibold text-slate-900">
                        {incompleteMandatoryTasks}
                    </p>
                </div>
            </div>

            {!canComplete && jobStatus !== "operationally_completed" && (
                <p className="mt-4 text-sm text-amber-700">
                    Operational completion is unavailable. Verify the job status,
                    workflow completion, mandatory tasks, and your permissions.
                </p>
            )}

            {jobStatus === "operationally_completed" && (
                <p className="mt-4 text-sm font-medium text-emerald-700">
                    Operations have been completed. The job can proceed to financial reconciliation.
                </p>
            )}

            {message && (
                <p className="mt-4 text-sm text-emerald-700">{message}</p>
            )}

            {error && (
                <p className="mt-4 text-sm text-red-600">{error}</p>
            )}
        </section>
    );
}
