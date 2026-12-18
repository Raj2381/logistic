
"use client";

import { useMemo, useState, useTransition } from "react";
import { createCustomer, updateCustomer } from "./actions";

type Customer = {
    id: string;
    customer_code: string | null;
    company_name: string;
    contact_name: string | null;
    email: string | null;
    phone: string | null;
    billing_address: string | null;
    tax_identifier: string | null;
    payment_terms: string | null;
    credit_limit: number | string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
};

type Props = {
    customers: Customer[];
    currentUser: string;
    role: string;
    loadError: string | null;
};

const emptyCustomer = {
    customer_code: "",
    company_name: "",
    contact_name: "",
    email: "",
    phone: "",
    billing_address: "",
    tax_identifier: "",
    payment_terms: "",
    credit_limit: "",
    is_active: true,
};

function formatCurrency(value: number | string | null) {
    if (value === null || value === "") return "—";

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(value));
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(new Date(value));
}

export default function CustomerManager({
    customers,
    currentUser,
    role,
    loadError,
}: Props) {
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [message, setMessage] = useState("");
    const [isError, setIsError] = useState(false);
    const [isPending, startTransition] = useTransition();

    const filteredCustomers = useMemo(() => {
        const term = search.trim().toLowerCase();

        return customers.filter((customer) => {
            const matchesSearch =
                !term ||
                customer.company_name.toLowerCase().includes(term) ||
                (customer.customer_code ?? "").toLowerCase().includes(term) ||
                (customer.contact_name ?? "").toLowerCase().includes(term) ||
                (customer.email ?? "").toLowerCase().includes(term);

            const matchesStatus =
                statusFilter === "all" ||
                (statusFilter === "active" && customer.is_active) ||
                (statusFilter === "inactive" && !customer.is_active);

            return matchesSearch && matchesStatus;
        });
    }, [customers, search, statusFilter]);

    const activeCount = customers.filter((customer) => customer.is_active).length;
    const inactiveCount = customers.length - activeCount;

    function openCreateForm() {
        setEditingCustomer(null);
        setMessage("");
        setIsError(false);
        setShowForm(true);
    }

    function openEditForm(customer: Customer) {
        setEditingCustomer(customer);
        setMessage("");
        setIsError(false);
        setShowForm(true);
    }

    function closeForm() {
        if (isPending) return;
        setShowForm(false);
        setEditingCustomer(null);
    }

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const form = event.currentTarget;
        const formData = new FormData(form);

        startTransition(async () => {
            const result = editingCustomer
                ? await updateCustomer(editingCustomer.id, formData)
                : await createCustomer(formData);

            setMessage(result.message);
            setIsError(!result.success);

            if (result.success) {
                setShowForm(false);
                setEditingCustomer(null);
                window.location.reload();
            }
        });
    }

    return (
        <div className="min-h-screen bg-[#f5f7fa] p-4 sm:p-7">
            <div className="mx-auto max-w-[1500px]">
                <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[1.5px] text-[#d43c47]">
                            Operations / Master Data
                        </p>
                        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17243a] sm:text-3xl">
                            Customer Management
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Manage customer profiles and business information.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateForm}
                        className="rounded-lg bg-[#d83d49] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#bd303b]"
                    >
                        + Add Customer
                    </button>
                </div>

                {loadError && (
                    <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {loadError}
                    </div>
                )}

                {message && !showForm && (
                    <div
                        className={`mb-5 rounded-lg border p-4 text-sm ${isError
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                            }`}
                    >
                        {message}
                    </div>
                )}

                <section className="mb-6 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-medium text-slate-500">Total Customers</p>
                        <p className="mt-2 text-3xl font-bold text-[#17243a]">
                            {customers.length}
                        </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-medium text-slate-500">Active Customers</p>
                        <p className="mt-2 text-3xl font-bold text-emerald-600">
                            {activeCount}
                        </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-medium text-slate-500">Inactive Customers</p>
                        <p className="mt-2 text-3xl font-bold text-slate-500">
                            {inactiveCount}
                        </p>
                    </div>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-sm font-bold text-[#17243a]">
                                Customer Directory
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                {filteredCustomers.length} customer records displayed
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <input
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search customers..."
                                className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#344b68] sm:w-64"
                            />

                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#344b68]"
                            >
                                <option value="all">All customers</option>
                                <option value="active">Active only</option>
                                <option value="inactive">Inactive only</option>
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                                    <th className="px-5 py-4 font-semibold">Customer</th>
                                    <th className="px-5 py-4 font-semibold">Customer Code</th>
                                    <th className="px-5 py-4 font-semibold">Contact</th>
                                    <th className="px-5 py-4 font-semibold">Phone</th>
                                    <th className="px-5 py-4 font-semibold">Credit Limit</th>
                                    <th className="px-5 py-4 font-semibold">Status</th>
                                    <th className="px-5 py-4 text-right font-semibold">Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredCustomers.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-5 py-16 text-center">
                                            <div className="text-3xl text-slate-300">♙</div>
                                            <p className="mt-3 text-sm font-semibold text-slate-700">
                                                {search || statusFilter !== "all"
                                                    ? "No matching customers"
                                                    : "No customers registered yet"}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                {search || statusFilter !== "all"
                                                    ? "Try changing your search or filter."
                                                    : "Add your first customer to get started."}
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredCustomers.map((customer) => (
                                        <tr
                                            key={customer.id}
                                            className="border-b border-slate-100 text-xs text-slate-600 transition hover:bg-slate-50"
                                        >
                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-[#17243a]">
                                                    {customer.company_name}
                                                </p>
                                                <p className="mt-1 text-[11px] text-slate-400">
                                                    {customer.email || "No email provided"}
                                                </p>
                                            </td>

                                            <td className="px-5 py-4 font-medium">
                                                {customer.customer_code || "—"}
                                            </td>

                                            <td className="px-5 py-4">
                                                {customer.contact_name || "—"}
                                            </td>

                                            <td className="px-5 py-4">
                                                {customer.phone || "—"}
                                            </td>

                                            <td className="px-5 py-4 font-medium">
                                                {formatCurrency(customer.credit_limit)}
                                            </td>

                                            <td className="px-5 py-4">
                                                <span
                                                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${customer.is_active
                                                            ? "bg-emerald-50 text-emerald-700"
                                                            : "bg-slate-100 text-slate-500"
                                                        }`}
                                                >
                                                    {customer.is_active ? "Active" : "Inactive"}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditForm(customer)}
                                                    className="rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold text-[#344b68] transition hover:bg-slate-100"
                                                >
                                                    Edit
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="border-t border-slate-100 px-5 py-4 text-[11px] text-slate-400">
                        Customer records are stored in the RTC Logistics database.
                    </div>
                </section>

                {showForm && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 sm:p-6">
                        <div className="my-auto w-full max-w-2xl rounded-xl bg-white shadow-2xl">
                            <div className="flex items-center justify-between border-b border-slate-100 p-5">
                                <div>
                                    <h2 className="text-lg font-bold text-[#17243a]">
                                        {editingCustomer ? "Edit Customer" : "Add New Customer"}
                                    </h2>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Enter the customer's business information.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeForm}
                                    disabled={isPending}
                                    aria-label="Close form"
                                    className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100"
                                >
                                    ×
                                </button>
                            </div>

                            <form onSubmit={handleSubmit}>
                                <div className="grid max-h-[65vh] grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
                                    <Field label="Company Name *" name="company_name" required defaultValue={editingCustomer?.company_name ?? ""} />

                                    <Field label="Customer Code" name="customer_code" defaultValue={editingCustomer?.customer_code ?? ""} />

                                    <Field label="Contact Person" name="contact_name" defaultValue={editingCustomer?.contact_name ?? ""} />

                                    <Field label="Email Address" name="email" inputType="email" defaultValue={editingCustomer?.email ?? ""} />

                                    <Field label="Phone Number" name="phone" defaultValue={editingCustomer?.phone ?? ""} />

                                    <Field label="Tax / GST Identifier" name="tax_identifier" defaultValue={editingCustomer?.tax_identifier ?? ""} />

                                    <Field label="Payment Terms" name="payment_terms" placeholder="e.g. Net 30" defaultValue={editingCustomer?.payment_terms ?? ""} />

                                    <Field label="Credit Limit (INR)" name="credit_limit" inputType="number" placeholder="e.g. 50000" defaultValue={editingCustomer?.credit_limit?.toString() ?? ""} />

                                    <div className="sm:col-span-2">
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                            Billing Address
                                        </label>
                                        <textarea
                                            name="billing_address"
                                            rows={3}
                                            defaultValue={editingCustomer?.billing_address ?? ""}
                                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#344b68]"
                                            placeholder="Enter billing address"
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <input type="hidden" name="is_active" value="false" />

                                        <label className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                                            <input
                                                type="checkbox"
                                                name="is_active"
                                                value="true"
                                                defaultChecked={editingCustomer?.is_active ?? true}
                                                className="h-4 w-4 accent-[#d83d49]"
                                            />
                                            <span>
                                                <span className="block font-semibold text-slate-700">
                                                    Active customer
                                                </span>
                                                <span className="mt-1 block text-xs text-slate-400">
                                                    Uncheck to deactivate this customer without deleting its history.
                                                </span>
                                            </span>
                                        </label>
                                    </div>
                                </div>

                                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 p-5 sm:flex-row">
                                    <button
                                        type="button"
                                        onClick={closeForm}
                                        disabled={isPending}
                                        className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={isPending}
                                        className="rounded-lg bg-[#d83d49] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#bd303b] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {isPending
                                            ? "Saving..."
                                            : editingCustomer
                                                ? "Save Changes"
                                                : "Create Customer"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                <footer className="py-7 text-center text-[11px] text-slate-400">
                    RTC Logistics | Customer Management | Signed in as {currentUser} ({role.replaceAll("_", " ")})
                </footer>
            </div>
        </div>
    );
}

function Field({
    label,
    name,
    required = false,
    inputType = "text",
    placeholder,
    defaultValue,
}: {
    label: string;
    name: string;
    required?: boolean;
    inputType?: string;
    placeholder?: string;
    defaultValue: string;
}) {
    return (
        <div>
            <label
                htmlFor={name}
                className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
                {label}
            </label>
            <input
                id={name}
                name={name}
                type={inputType}
                required={required}
                min={inputType === "number" ? "0" : undefined}
                step={inputType === "number" ? "0.01" : undefined}
                placeholder={placeholder}
                defaultValue={defaultValue}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#344b68]"
            />
        </div>
    );
}
