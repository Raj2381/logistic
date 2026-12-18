
"use client";

import { Fragment, FormEvent, useMemo, useState, useTransition } from "react";
import {
    createQuotation,
    submitQuotation,
    approveQuotation,
    markQuotationSent,
    acceptQuotation,
} from "./actions";

type Customer = {
    id: string;
    company_name: string;
};

type Job = {
    id: string;
    job_number: string;
    customer_id: string;
};

type Quotation = {
    id: string;
    quotation_number: string;
    customer_id: string;
    job_id: string | null;
    status: string;
    currency: string;
    subtotal: number | string;
    tax_amount: number | string;
    total_amount: number | string;
    valid_until: string | null;
    terms: string | null;
    created_by: string | null;
    approved_by: string | null;
    approved_at: string | null;
    sent_at: string | null;
    accepted_at: string | null;
    created_at: string;
};

type QuotationItem = {
    id: string;
    quotation_id: string;
    description: string;
    quantity: number | string;
    unit_price: number | string;
    tax_rate: number | string;
    line_total: number | string;
};

type Props = {
    quotations: Quotation[];
    customers: Customer[];
    jobs: Job[];
    items: QuotationItem[];
    role: string;
};

type LineItem = {
    description: string;
    quantity: string;
    unitPrice: string;
    taxRate: string;
};

const initialItem: LineItem = {
    description: "",
    quantity: "1",
    unitPrice: "0",
    taxRate: "18",
};

const quotationRoles = [
    "admin",
    "management",
    "operations_manager",
    "department_head",
    "operations_employee",
];

const approvalRoles = ["admin", "management"];

function formatLabel(value: string) {
    return value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatMoney(value: number | string, currency: string) {
    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency,
            maximumFractionDigits: 2,
        }).format(Number(value));
    } catch {
        return `${currency} ${Number(value).toFixed(2)}`;
    }
}

function formatDate(value: string | null) {
    if (!value) return "—";
    return value.slice(0, 10).split("-").reverse().join("/");
}

function statusClass(status: string) {
    const styles: Record<string, string> = {
        draft: "bg-slate-100 text-slate-700",
        pending_approval: "bg-amber-100 text-amber-800",
        approved: "bg-blue-100 text-blue-800",
        sent: "bg-violet-100 text-violet-800",
        accepted: "bg-emerald-100 text-emerald-800",
        rejected: "bg-red-100 text-red-800",
        expired: "bg-slate-200 text-slate-600",
    };

    return styles[status] || "bg-slate-100 text-slate-700";
}

export default function QuotationManager({
    quotations,
    customers,
    jobs,
    items,
    role,
}: Props) {
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [showForm, setShowForm] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState("");
    const [lineItems, setLineItems] = useState<LineItem[]>([
        { ...initialItem },
    ]);
    const [message, setMessage] = useState("");
    const [messageError, setMessageError] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const canCreate = quotationRoles.includes(role);
    const canApprove = approvalRoles.includes(role);

    const filteredJobs = jobs.filter(
        (job) => job.customer_id === selectedCustomer
    );

    const filteredQuotations = useMemo(() => {
        return quotations.filter((quotation) => {
            const customerName =
                customers.find(
                    (customer) => customer.id === quotation.customer_id
                )?.company_name || "";

            const matchesSearch =
                quotation.quotation_number
                    .toLowerCase()
                    .includes(search.toLowerCase()) ||
                customerName.toLowerCase().includes(search.toLowerCase());

            const matchesStatus =
                statusFilter === "all" ||
                quotation.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [quotations, customers, search, statusFilter]);

    const counts = {
        total: quotations.length,
        drafts: quotations.filter((q) => q.status === "draft").length,
        pending: quotations.filter(
            (q) => q.status === "pending_approval"
        ).length,
        accepted: quotations.filter((q) => q.status === "accepted").length,
    };

    const estimatedTotal = lineItems.reduce((sum, item) => {
        const quantity = Number(item.quantity) || 0;
        const price = Number(item.unitPrice) || 0;
        const tax = Number(item.taxRate) || 0;
        const subtotal = quantity * price;

        return sum + subtotal + subtotal * tax / 100;
    }, 0);

    function updateItem(
        index: number,
        field: keyof LineItem,
        value: string
    ) {
        setLineItems((current) =>
            current.map((item, i) =>
                i === index ? { ...item, [field]: value } : item
            )
        );
    }

    function showResult(
        result: { success: boolean; message: string }
    ) {
        setMessage(result.message);
        setMessageError(!result.success);

        if (result.success) {
            setShowForm(false);
            setLineItems([{ ...initialItem }]);
            setSelectedCustomer("");
        }
    }

    async function handleCreate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setMessage("");

        const formData = new FormData(event.currentTarget);

        startTransition(async () => {
            const result = await createQuotation(formData);
            showResult(result);
        });
    }

    function handleTransition(
        quotationId: string,
        action: (formData: FormData) => Promise<{
            success: boolean;
            message: string;
        }>
    ) {
        const formData = new FormData();
        formData.set("quotation_id", quotationId);

        setMessage("");

        startTransition(async () => {
            const result = await action(formData);
            setMessage(result.message);
            setMessageError(!result.success);
        });
    }

    return (
        <div className="space-y-6">
            <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h2 className="text-xl font-bold text-slate-900">
                        Commercial Pipeline
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage quotations, approvals and customer responses.
                    </p>
                </div>

                {canCreate && (
                    <button
                        type="button"
                        onClick={() => {
                            setShowForm(!showForm);
                            setMessage("");
                        }}
                        className="rounded-lg bg-[#172b46] px-5 py-3 text-sm font-semibold text-white hover:bg-[#243e60]"
                    >
                        {showForm ? "Close Form" : "+ Create Quotation"}
                    </button>
                )}
            </section>

            {message && (
                <div
                    className={`rounded-lg border p-4 text-sm ${
                        messageError
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                    }`}
                >
                    {message}
                </div>
            )}

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                    {
                        label: "Total Quotations",
                        value: counts.total,
                        color: "text-slate-900",
                    },
                    {
                        label: "Drafts",
                        value: counts.drafts,
                        color: "text-slate-600",
                    },
                    {
                        label: "Pending Approval",
                        value: counts.pending,
                        color: "text-amber-700",
                    },
                    {
                        label: "Accepted",
                        value: counts.accepted,
                        color: "text-emerald-700",
                    },
                ].map((card) => (
                    <div
                        key={card.label}
                        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                        <p className="text-sm text-slate-500">
                            {card.label}
                        </p>
                        <p className={`mt-3 text-3xl font-bold ${card.color}`}>
                            {card.value}
                        </p>
                    </div>
                ))}
            </section>

            {showForm && canCreate && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <h3 className="text-lg font-bold text-slate-900">
                        Create New Quotation
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                        Create a draft quotation with one or more service items.
                    </p>

                    <form
                        onSubmit={handleCreate}
                        className="mt-6 space-y-6"
                    >
                        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                            <label className="block">
                                <span className="text-sm font-medium text-slate-700">
                                    Quotation Number *
                                </span>
                                <input
                                    name="quotation_number"
                                    required
                                    maxLength={100}
                                    placeholder="RTC-QUO-2026-001"
                                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                />
                            </label>

                            <label className="block">
                                <span className="text-sm font-medium text-slate-700">
                                    Customer *
                                </span>
                                <select
                                    name="customer_id"
                                    required
                                    value={selectedCustomer}
                                    onChange={(event) =>
                                        setSelectedCustomer(event.target.value)
                                    }
                                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                                >
                                    <option value="">Select customer</option>
                                    {customers.map((customer) => (
                                        <option
                                            key={customer.id}
                                            value={customer.id}
                                        >
                                            {customer.company_name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="block">
                                <span className="text-sm font-medium text-slate-700">
                                    Related Job (Optional)
                                </span>
                                <select
                                    name="job_id"
                                    disabled={!selectedCustomer}
                                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-100"
                                >
                                    <option value="">No linked job</option>
                                    {filteredJobs.map((job) => (
                                        <option key={job.id} value={job.id}>
                                            {job.job_number}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="block">
                                <span className="text-sm font-medium text-slate-700">
                                    Currency
                                </span>
                                <select
                                    name="currency"
                                    defaultValue="INR"
                                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                                >
                                    <option value="INR">INR - Indian Rupee</option>
                                    <option value="USD">USD - US Dollar</option>
                                    <option value="EUR">EUR - Euro</option>
                                    <option value="GBP">GBP - British Pound</option>
                                </select>
                            </label>

                            <label className="block">
                                <span className="text-sm font-medium text-slate-700">
                                    Valid Until
                                </span>
                                <input
                                    type="date"
                                    name="valid_until"
                                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                                />
                            </label>
                        </div>

                        <div>
                            <div className="mb-4 flex items-center justify-between">
                                <h4 className="font-semibold text-slate-800">
                                    Quotation Line Items
                                </h4>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setLineItems((current) => [
                                            ...current,
                                            { ...initialItem },
                                        ])
                                    }
                                    disabled={lineItems.length >= 50}
                                    className="text-sm font-semibold text-blue-700 disabled:opacity-50"
                                >
                                    + Add Item
                                </button>
                            </div>

                            <div className="space-y-4">
                                {lineItems.map((item, index) => (
                                    <div
                                        key={index}
                                        className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-2 xl:grid-cols-5"
                                    >
                                        <label className="block xl:col-span-2">
                                            <span className="text-xs font-medium text-slate-600">
                                                Description *
                                            </span>
                                            <input
                                                name="item_description"
                                                required
                                                maxLength={500}
                                                value={item.description}
                                                onChange={(e) =>
                                                    updateItem(
                                                        index,
                                                        "description",
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Sea freight charges"
                                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                            />
                                        </label>

                                        <label className="block">
                                            <span className="text-xs font-medium text-slate-600">
                                                Quantity *
                                            </span>
                                            <input
                                                name="item_quantity"
                                                type="number"
                                                min="0.000001"
                                                step="any"
                                                required
                                                value={item.quantity}
                                                onChange={(e) =>
                                                    updateItem(
                                                        index,
                                                        "quantity",
                                                        e.target.value
                                                    )
                                                }
                                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                            />
                                        </label>

                                        <label className="block">
                                            <span className="text-xs font-medium text-slate-600">
                                                Unit Price *
                                            </span>
                                            <input
                                                name="item_unit_price"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                required
                                                value={item.unitPrice}
                                                onChange={(e) =>
                                                    updateItem(
                                                        index,
                                                        "unitPrice",
                                                        e.target.value
                                                    )
                                                }
                                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                            />
                                        </label>

                                        <div className="flex items-end gap-2">
                                            <label className="block flex-1">
                                                <span className="text-xs font-medium text-slate-600">
                                                    Tax %
                                                </span>
                                                <input
                                                    name="item_tax_rate"
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    step="0.01"
                                                    value={item.taxRate}
                                                    onChange={(e) =>
                                                        updateItem(
                                                            index,
                                                            "taxRate",
                                                            e.target.value
                                                        )
                                                    }
                                                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                                />
                                            </label>

                                            {lineItems.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setLineItems((current) =>
                                                            current.filter(
                                                                (_, i) => i !== index
                                                            )
                                                        )
                                                    }
                                                    className="mb-1 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600"
                                                    aria-label={`Remove item ${index + 1}`}
                                                >
                                                    ×
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            <label className="block">
                                <span className="text-sm font-medium text-slate-700">
                                    Terms & Conditions
                                </span>
                                <textarea
                                    name="terms"
                                    rows={3}
                                    maxLength={4000}
                                    placeholder="Payment terms, service conditions..."
                                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                                />
                            </label>

                            <div className="rounded-xl bg-slate-50 p-5">
                                <p className="text-sm text-slate-500">
                                    Estimated Quotation Total
                                </p>
                                <p className="mt-2 text-2xl font-bold text-slate-900">
                                    {formatMoney(estimatedTotal, "INR")}
                                </p>
                                <p className="mt-2 text-xs text-slate-500">
                                    Includes the tax rates entered above.
                                    The saved total uses the selected currency.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={isPending}
                                className="rounded-lg bg-[#172b46] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                            >
                                {isPending ? "Creating..." : "Create Draft Quotation"}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="font-bold text-slate-900">
                            Quotation Register
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                            {filteredQuotations.length} records found
                        </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search quotation or customer..."
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        >
                            <option value="all">All statuses</option>
                            {[
                                "draft",
                                "pending_approval",
                                "approved",
                                "sent",
                                "accepted",
                                "rejected",
                                "expired",
                            ].map((status) => (
                                <option key={status} value={status}>
                                    {formatLabel(status)}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {filteredQuotations.length === 0 ? (
                    <div className="p-12 text-center">
                        <p className="font-semibold text-slate-700">
                            No quotations found
                        </p>
                        <p className="mt-2 text-sm text-slate-500">
                            Create a quotation to start your commercial pipeline.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-5 py-4">Quotation</th>
                                    <th className="px-5 py-4">Customer</th>
                                    <th className="px-5 py-4">Total</th>
                                    <th className="px-5 py-4">Valid Until</th>
                                    <th className="px-5 py-4">Status</th>
                                    <th className="px-5 py-4">Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredQuotations.map((quotation) => {
                                    const customer = customers.find(
                                        (c) => c.id === quotation.customer_id
                                    );

                                    const quotationItems = items.filter(
                                        (item) =>
                                            item.quotation_id === quotation.id
                                    );

                                    const isExpanded =
                                        expandedId === quotation.id;

                                    return (
                                        <Fragment key={quotation.id}>
                                            <tr className="align-top">
                                                <td className="px-5 py-4">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedId(
                                                                isExpanded
                                                                    ? null
                                                                    : quotation.id
                                                            )
                                                        }
                                                        className="font-semibold text-blue-700 hover:underline"
                                                    >
                                                        {quotation.quotation_number}
                                                    </button>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        {formatDate(quotation.created_at)}
                                                    </p>
                                                </td>

                                                <td className="px-5 py-4 text-slate-700">
                                                    {customer?.company_name || "Unknown customer"}
                                                </td>

                                                <td className="px-5 py-4 font-semibold text-slate-800">
                                                    {formatMoney(
                                                        quotation.total_amount,
                                                        quotation.currency
                                                    )}
                                                </td>

                                                <td className="px-5 py-4 text-slate-600">
                                                    {formatDate(quotation.valid_until)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(quotation.status)}`}>
                                                        {formatLabel(quotation.status)}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex flex-wrap gap-2">
                                                        {quotation.status === "draft" && (
                                                            <button
                                                                type="button"
                                                                disabled={isPending}
                                                                onClick={() =>
                                                                    handleTransition(
                                                                        quotation.id,
                                                                        submitQuotation
                                                                    )
                                                                }
                                                                className="rounded-md bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                                                            >
                                                                Submit
                                                            </button>
                                                        )}

                                                        {quotation.status === "pending_approval" &&
                                                            canApprove && (
                                                                <button
                                                                    type="button"
                                                                    disabled={isPending}
                                                                    onClick={() =>
                                                                        handleTransition(
                                                                            quotation.id,
                                                                            approveQuotation
                                                                        )
                                                                    }
                                                                    className="rounded-md bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800"
                                                                >
                                                                    Approve
                                                                </button>
                                                            )}

                                                        {quotation.status === "approved" && (
                                                            <button
                                                                type="button"
                                                                disabled={isPending}
                                                                onClick={() =>
                                                                    handleTransition(
                                                                        quotation.id,
                                                                        markQuotationSent
                                                                    )
                                                                }
                                                                className="rounded-md bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800"
                                                            >
                                                                Mark Sent
                                                            </button>
                                                        )}

                                                        {quotation.status === "sent" && (
                                                            <button
                                                                type="button"
                                                                disabled={isPending}
                                                                onClick={() =>
                                                                    handleTransition(
                                                                        quotation.id,
                                                                        acceptQuotation
                                                                    )
                                                                }
                                                                className="rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                                                            >
                                                                Record Acceptance
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>

                                            {isExpanded && (
                                                <tr>
                                                    <td
                                                        colSpan={6}
                                                        className="bg-slate-50 px-5 py-5"
                                                    >
                                                        <div className="space-y-3">
                                                            <h4 className="font-semibold text-slate-800">
                                                                Quotation Details
                                                            </h4>

                                                            <div className="overflow-x-auto">
                                                                <table className="w-full text-sm">
                                                                    <thead>
                                                                        <tr className="text-left text-xs text-slate-500">
                                                                            <th className="py-2">Description</th>
                                                                            <th className="py-2">Quantity</th>
                                                                            <th className="py-2">Unit Price</th>
                                                                            <th className="py-2">Tax</th>
                                                                            <th className="py-2">Line Total</th>
                                                                        </tr>
                                                                    </thead>

                                                                    <tbody>
                                                                        {quotationItems.map((item) => (
                                                                            <tr
                                                                                key={item.id}
                                                                                className="border-t border-slate-200"
                                                                            >
                                                                                <td className="py-3">{item.description}</td>
                                                                                <td className="py-3">{item.quantity}</td>
                                                                                <td className="py-3">{formatMoney(item.unit_price, quotation.currency)}</td>
                                                                                <td className="py-3">{item.tax_rate}%</td>
                                                                                <td className="py-3 font-medium">{formatMoney(item.line_total, quotation.currency)}</td>
                                                                            </tr>
                                                                        ))}
                                                                    </tbody>
                                                                </table>
                                                            </div>

                                                            <div className="flex flex-wrap gap-5 text-xs text-slate-600">
                                                                <span>Subtotal: {formatMoney(quotation.subtotal, quotation.currency)}</span>
                                                                <span>Tax: {formatMoney(quotation.tax_amount, quotation.currency)}</span>
                                                                <span>Accepted: {formatDate(quotation.accepted_at)}</span>
                                                            </div>

                                                            {quotation.terms && (
                                                                <p className="text-sm text-slate-600">
                                                                    Terms: {quotation.terms}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <p className="text-xs text-slate-400">
                Quotation records are stored in Supabase. Recording acceptance here
                represents an employee recording the customer's response; it does
                not send an email or independently verify customer acceptance.
            </p>
        </div>
    );
}
