
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInvoice } from "./actions";

type Job = {
    id: string;
    job_number: string;
    job_title: string | null;
    customer_id: string;
    customers: {
        company_name: string;
    } | null;
};

type Props = {
    jobs: Job[];
};

export default function InvoiceForm({ jobs }: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const [message, setMessage] = useState("");
    const [success, setSuccess] = useState(false);
    const [selectedJob, setSelectedJob] = useState("");

    const selectedJobData = jobs.find(
        (job) => job.id === selectedJob
    );

    function handleSubmit(formData: FormData) {
        setMessage("");
        setSuccess(false);

        startTransition(async () => {
            const result = await createInvoice(formData);

            setMessage(result.message);
            setSuccess(result.success);

            if (result.success) {
                const form = document.getElementById(
                    "create-invoice-form"
                ) as HTMLFormElement | null;

                form?.reset();
                setSelectedJob("");
                router.refresh();
            }
        });
    }

    return (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            Create Invoice
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Create a sales or purchase invoice against an existing job.
                        </p>
                    </div>

                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        Draft invoice
                    </span>
                </div>
            </div>

            <form
                id="create-invoice-form"
                action={handleSubmit}
                className="space-y-6 p-6"
            >
                <div className="grid gap-5 md:grid-cols-2">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Invoice Number *
                        </label>
                        <input
                            name="invoice_number"
                            required
                            maxLength={100}
                            placeholder="RTC-INV-2026-001"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Invoice Type *
                        </label>
                        <select
                            name="invoice_type"
                            required
                            defaultValue="sales"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="sales">Sales Invoice</option>
                            <option value="purchase">Purchase Invoice</option>
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Select Job *
                        </label>
                        <select
                            name="job_id"
                            required
                            value={selectedJob}
                            onChange={(event) =>
                                setSelectedJob(event.target.value)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="">Choose a job</option>
                            {jobs.map((job) => (
                                <option key={job.id} value={job.id}>
                                    {job.job_number}
                                    {job.job_title
                                        ? ` — ${job.job_title}`
                                        : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Customer *
                        </label>
                        <input
                            type="hidden"
                            name="customer_id"
                            value={selectedJobData?.customer_id || ""}
                        />
                        <input
                            value={
                                selectedJobData?.customers?.company_name || ""
                            }
                            readOnly
                            placeholder="Automatically selected from job"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600 outline-none"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Currency *
                        </label>
                        <select
                            name="currency"
                            defaultValue="INR"
                            required
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="INR">INR — Indian Rupee</option>
                            <option value="USD">USD — US Dollar</option>
                            <option value="EUR">EUR — Euro</option>
                            <option value="GBP">GBP — British Pound</option>
                            <option value="AED">AED — UAE Dirham</option>
                            <option value="SGD">SGD — Singapore Dollar</option>
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Invoice Date *
                        </label>
                        <input
                            type="date"
                            name="invoice_date"
                            required
                            defaultValue="2026-12-14"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Subtotal *
                        </label>
                        <input
                            type="number"
                            name="subtotal"
                            required
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Tax Amount
                        </label>
                        <input
                            type="number"
                            name="tax_amount"
                            min="0"
                            step="0.01"
                            defaultValue="0"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Due Date
                        </label>
                        <input
                            type="date"
                            name="due_date"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        />
                    </div>
                </div>

                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                        Notes
                    </label>
                    <textarea
                        name="notes"
                        rows={3}
                        maxLength={2000}
                        placeholder="Additional invoice details..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    />
                </div>

                {message && (
                    <div
                        className={`rounded-lg px-4 py-3 text-sm ${
                            success
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                        }`}
                    >
                        {message}
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                    <p className="text-xs text-slate-500">
                        The invoice will be saved with Draft status.
                    </p>

                    <button
                        type="submit"
                        disabled={isPending || jobs.length === 0}
                        className="rounded-lg bg-[#b91c2c] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#991b1b] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isPending ? "Creating..." : "Create Invoice"}
                    </button>
                </div>

                {jobs.length === 0 && (
                    <p className="text-sm text-amber-700">
                        No jobs are available. Create a job before creating an invoice.
                    </p>
                )}
            </form>
        </section>
    );
}
