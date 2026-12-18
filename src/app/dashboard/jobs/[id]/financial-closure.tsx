
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { closeJobFinancially } from "./financial-actions";

type Props = {
    jobId: string;
    jobStatus: string;
    role: string;
};

export default function FinancialClosure({
    jobId,
    jobStatus,
    role,
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [exception, setException] = useState(false);
    const [reason, setReason] = useState("");
    const [message, setMessage] = useState("");

    const eligibleStatuses = [
        "operationally_completed",
        "awaiting_financial_reconciliation",
    ];

    const canClose =
        eligibleStatuses.includes(jobStatus) &&
        ["admin", "accounts_employee"].includes(role);

    function handleClose() {
        setMessage("");

        startTransition(async () => {
            const result = await closeJobFinancially(
                jobId,
                exception,
                reason
            );

            if (!result.success) {
                setMessage(result.error || "Financial closure failed.");
                return;
            }

            setMessage("Job financially closed successfully.");
            router.refresh();
        });
    }

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
                Financial Closure
            </h2>

            <p className="mt-2 text-sm text-slate-500">
                Financial closure is permitted only after operational
                completion and successful financial reconciliation.
            </p>

            {jobStatus === "financially_closed" ? (
                <div className="mt-5 rounded-lg bg-green-50 p-4 text-sm font-medium text-green-700">
                    This job has been financially closed.
                </div>
            ) : canClose ? (
                <div className="mt-5 space-y-4">
                    {role === "admin" && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                            <label className="flex items-start gap-3 text-sm font-medium text-amber-900">
                                <input
                                    type="checkbox"
                                    checked={exception}
                                    onChange={(event) =>
                                        setException(event.target.checked)
                                    }
                                    className="mt-1"
                                />
                                Confirm no financial activity exception
                            </label>

                            {exception && (
                                <textarea
                                    value={reason}
                                    onChange={(event) =>
                                        setReason(event.target.value)
                                    }
                                    placeholder="Explain why this job has no invoices or expenses..."
                                    rows={3}
                                    className="mt-3 w-full rounded-lg border border-amber-300 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-amber-500"
                                />
                            )}
                        </div>
                    )}

                    <button
                        type="button"
                        disabled={
                            isPending ||
                            (exception && reason.trim().length < 10)
                        }
                        onClick={handleClose}
                        className="rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isPending
                            ? "Checking financial records..."
                            : "Close Job Financially"}
                    </button>
                </div>
            ) : (
                <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                    Financial closure is unavailable for the current job
                    status or your account role.
                </p>
            )}

            {message && (
                <p
                    className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700"
                    role="status"
                >
                    {message}
                </p>
            )}
        </section>
    );
}
