
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
    submitInvoiceForApproval,
    approveAndIssueInvoice,
} from "./actions";

type Invoice = {
    id: string;
    invoice_number: string;
    currency: string;
    total_amount: number;
    status: string;
    created_by: string | null;
};

type Props = {
    invoices: Invoice[];
    currentUserId: string;
    role: string;
};

function formatMoney(amount: number, currency: string) {
    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency,
            maximumFractionDigits: 2,
        }).format(amount);
    } catch {
        return `${currency} ${amount.toFixed(2)}`;
    }
}

export default function InvoiceApproval({
    invoices,
    currentUserId,
    role,
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [message, setMessage] = useState("");
    const [success, setSuccess] = useState(false);

    const canSubmit = ["admin", "accounts_employee"].includes(role);

    const canApprove = [
        "admin",
        "management",
        "accounts_employee",
    ].includes(role);

    function handleAction(
        invoiceId: string,
        action: "submit" | "approve"
    ) {
        setMessage("");
        setSuccess(false);

        startTransition(async () => {
            const result =
                action === "submit"
                    ? await submitInvoiceForApproval(invoiceId)
                    : await approveAndIssueInvoice(invoiceId);

            setMessage(result.message);
            setSuccess(result.success);

            if (result.success) {
                router.refresh();
            }
        });
    }

    const pendingInvoices = invoices.filter(
        (invoice) => invoice.status === "pending_approval"
    );

    const draftInvoices = invoices.filter(
        (invoice) => invoice.status === "draft"
    );

    return (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900">
                    Invoice Approval
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                    Submit draft invoices and review invoices awaiting approval.
                </p>
            </div>

            {message && (
                <div
                    className={`mx-6 mt-5 rounded-lg px-4 py-3 text-sm ${
                        success
                            ? "bg-green-50 text-green-700"
                            : "bg-red-50 text-red-700"
                    }`}
                >
                    {message}
                </div>
            )}

            <div className="space-y-6 p-6">
                <div>
                    <h3 className="mb-3 text-sm font-semibold text-slate-800">
                        Draft Invoices
                    </h3>

                    {draftInvoices.length === 0 ? (
                        <p className="text-sm text-slate-500">
                            No draft invoices available.
                        </p>
                    ) : (
                        <div className="space-y-3">
                            {draftInvoices.map((invoice) => (
                                <div
                                    key={invoice.id}
                                    className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 p-4"
                                >
                                    <div>
                                        <p className="font-semibold text-slate-900">
                                            {invoice.invoice_number}
                                        </p>
                                        <p className="mt-1 text-sm text-slate-500">
                                            {formatMoney(
                                                invoice.total_amount,
                                                invoice.currency
                                            )}
                                        </p>
                                    </div>

                                    {canSubmit &&
                                        invoice.created_by === currentUserId && (
                                            <button
                                                type="button"
                                                disabled={isPending}
                                                onClick={() =>
                                                    handleAction(
                                                        invoice.id,
                                                        "submit"
                                                    )
                                                }
                                                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                                            >
                                                Submit for Approval
                                            </button>
                                        )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="border-t border-slate-100 pt-6">
                    <h3 className="mb-3 text-sm font-semibold text-slate-800">
                        Awaiting Approval
                    </h3>

                    {pendingInvoices.length === 0 ? (
                        <p className="text-sm text-slate-500">
                            No invoices are awaiting approval.
                        </p>
                    ) : (
                        <div className="space-y-3">
                            {pendingInvoices.map((invoice) => {
                                const isCreator =
                                    invoice.created_by === currentUserId;

                                const canApproveThis =
                                    canApprove && !isCreator;

                                return (
                                    <div
                                        key={invoice.id}
                                        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50/40 p-4"
                                    >
                                        <div>
                                            <p className="font-semibold text-slate-900">
                                                {invoice.invoice_number}
                                            </p>
                                            <p className="mt-1 text-sm text-slate-600">
                                                {formatMoney(
                                                    invoice.total_amount,
                                                    invoice.currency
                                                )}
                                            </p>
                                            {isCreator && (
                                                <p className="mt-1 text-xs text-amber-700">
                                                    You created this invoice and cannot approve it.
                                                </p>
                                            )}
                                        </div>

                                        {canApproveThis && (
                                            <button
                                                type="button"
                                                disabled={isPending}
                                                onClick={() =>
                                                    handleAction(
                                                        invoice.id,
                                                        "approve"
                                                    )
                                                }
                                                className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                                            >
                                                {isPending
                                                    ? "Processing..."
                                                    : "Approve & Issue"}
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
