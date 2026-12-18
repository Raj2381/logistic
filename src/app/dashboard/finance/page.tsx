
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import InvoiceForm from "./invoice-form";
import PaymentForm from "./payment-form";
import InvoiceApproval from "./invoice-approval";

export const instant = false;

export const metadata = {
    title: "Finance | RTC Logistics",
};

type FinanceSummary = {
    invoice_count: number;
    expense_count: number;
    pending_expense_count: number;
    payment_count: number;
    outstanding_by_currency: {
        currency: string;
        amount: number;
    }[];
};

type InvoiceJob = {
    id: string;
    job_number: string;
    job_title: string | null;
    customer_id: string;
    customers: {
        company_name: string;
    } | null;
};

type PaymentInvoice = {
    id: string;
    invoice_number: string;
    currency: string;
    total_amount: number;
    amount_paid: number;
    status: string;
};

function formatLabel(value: string | null) {
    if (!value) return "—";

    return value
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatMoney(amount: number | string, currency: string) {
    const value = Number(amount);

    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: currency || "INR",
            maximumFractionDigits: 2,
        }).format(value);
    } catch {
        return `${currency} ${value.toFixed(2)}`;
    }
}

function formatDate(value: string | null) {
    if (!value) return "—";
    return value.slice(0, 10).split("-").reverse().join("/");
}

export default async function FinancePage() {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role, is_active")
        .eq("id", user.id)
        .single();

    if (profileError || !profile || !profile.is_active) {
        redirect("/login");
    }

    const financeRoles = [
        "admin",
        "management",
        "operations_manager",
        "department_head",
        "accounts_employee",
    ];

    if (!financeRoles.includes(profile.role)) {
        return (
            <div className="min-h-screen bg-slate-50">
                <DashboardSidebar
                    fullName={profile.full_name || "Employee"}
                    role={profile.role}
                />

                <main className="min-h-screen p-8 lg:pl-[284px]">
                    <h1 className="text-2xl font-bold text-slate-900">
                        Finance
                    </h1>

                    <p className="mt-4 text-sm text-red-600">
                        You do not have permission to access financial records.
                    </p>
                </main>
            </div>
        );
    }

    const canCreateInvoices = [
        "admin",
        "accounts_employee",
    ].includes(profile.role);

    const canRecordPayments = [
        "admin",
        "accounts_employee",
    ].includes(profile.role);

    const [
        invoicesResult,
        expensesResult,
        paymentsResult,
        summaryResult,
    ] = await Promise.all([
        supabase
            .from("invoices")
            .select(`
                id,
                invoice_number,
                job_id,
                invoice_type,
                status,
                currency,
                total_amount,
                amount_paid,
                invoice_date,
                due_date,
                created_at
            `)
            .order("created_at", { ascending: false })
            .limit(10),

        supabase
            .from("expenses")
            .select(`
                id,
                job_id,
                expense_category,
                description,
                amount,
                currency,
                expense_date,
                status,
                created_at
            `)
            .order("created_at", { ascending: false })
            .limit(10),

        supabase
            .from("payments")
            .select(`
                id,
                invoice_id,
                payment_reference,
                amount,
                currency,
                payment_date,
                payment_method,
                created_at
            `)
            .order("created_at", { ascending: false })
            .limit(10),

        supabase.rpc("get_finance_dashboard_summary"),
    ]);

    const queryErrors = [
        invoicesResult.error && "Invoices",
        expensesResult.error && "Expenses",
        paymentsResult.error && "Payments",
        summaryResult.error && "Financial summary",
    ].filter(Boolean);

    if (queryErrors.length > 0) {
        console.error("FINANCE QUERY ERRORS:", {
            invoices: invoicesResult.error?.message,
            expenses: expensesResult.error?.message,
            payments: paymentsResult.error?.message,
            summary: summaryResult.error?.message,
        });

        throw new Error(
            `Finance data could not be loaded: ${queryErrors.join(", ")}`
        );
    }

    // Load jobs only for users permitted to create invoices.
    let availableJobs: InvoiceJob[] = [];

    if (canCreateInvoices) {
        const { data: jobs, error: jobsError } = await supabase
            .from("jobs")
            .select(`
                id,
                job_number,
                job_title,
                customer_id,
                customers (
                    company_name
                )
            `)
            .order("created_at", { ascending: false });

        if (jobsError) {
            console.error("Invoice job query error:", jobsError.message);
            throw new Error("Jobs could not be loaded for invoice creation.");
        }

        availableJobs = (jobs ?? []) as unknown as InvoiceJob[];
    }

    // Load all issued invoices with outstanding balances.
    let eligibleInvoices: PaymentInvoice[] = [];

    if (canRecordPayments) {
        const {
            data: paymentInvoices,
            error: paymentInvoicesError,
        } = await supabase
            .from("invoices")
            .select(`
                id,
                invoice_number,
                currency,
                total_amount,
                amount_paid,
                status,
                created_at
            `)
            .in("status", ["issued", "partially_paid", "overdue"])
            .order("created_at", { ascending: false });

        if (paymentInvoicesError) {
            console.error(
                "Eligible payment invoices query error:",
                paymentInvoicesError.message
            );

            throw new Error(
                "Eligible invoices could not be loaded for payment recording."
            );
        }

        eligibleInvoices = (paymentInvoices ?? [])
            .filter(
                (invoice) =>
                    Number(invoice.total_amount) >
                    Number(invoice.amount_paid)
            )
            .map((invoice) => ({
                id: invoice.id,
                invoice_number: invoice.invoice_number,
                currency: invoice.currency,
                total_amount: Number(invoice.total_amount),
                amount_paid: Number(invoice.amount_paid),
                status: invoice.status,
            }));
    }

    const invoices = invoicesResult.data ?? [];
    // Load invoices for submission and approval.
    const { data: approvalInvoices, error: approvalInvoicesError } =
        await supabase
            .from("invoices")
            .select(`
            id,
            invoice_number,
            currency,
            total_amount,
            status,
            created_by
        `)
            .in("status", ["draft", "pending_approval"])
            .order("created_at", { ascending: false });

    if (approvalInvoicesError) {
        console.error(
            "Invoice approval query error:",
            approvalInvoicesError.message
        );

        throw new Error("Invoice approval records could not be loaded.");
    }
    const expenses = expensesResult.data ?? [];
    const payments = paymentsResult.data ?? [];

    const financeSummary =
        summaryResult.data as unknown as FinanceSummary | null;

    if (!financeSummary) {
        throw new Error("Financial summary returned no data.");
    }

    const summaryCards = [
        {
            label: "Total Invoices",
            value: financeSummary.invoice_count,
            description: "All recorded invoices",
        },
        {
            label: "Total Expenses",
            value: financeSummary.expense_count,
            description: "All recorded expenses",
        },
        {
            label: "Pending Expenses",
            value: financeSummary.pending_expense_count,
            description: "Awaiting review",
        },
        {
            label: "Total Payments",
            value: financeSummary.payment_count,
            description: "All recorded payments",
        },
    ];

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardSidebar
                fullName={profile.full_name || "Employee"}
                role={profile.role}
            />

            <main className="min-h-screen lg:pl-[260px]">
                <header className="border-b border-slate-200 bg-white px-6 py-6 lg:px-8">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Management / Finance
                    </p>

                    <h1 className="mt-2 text-2xl font-bold text-slate-900">
                        Finance Overview
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Invoices, expenses, payments and reconciliation.
                    </p>
                </header>

                <div className="space-y-8 p-6 lg:p-8">

                    {/* Invoice creation */}
                    {canCreateInvoices && (
                        <InvoiceForm jobs={availableJobs} />
                    )}

                    {/* Payment recording */}
                    {canRecordPayments && (
                        <PaymentForm invoices={eligibleInvoices} />
                    )}

                    {/* Invoice submission and approval */}
                    <InvoiceApproval
                        invoices={(approvalInvoices ?? []).map((invoice) => ({
                            ...invoice,
                            total_amount: Number(invoice.total_amount),
                        }))}
                        currentUserId={user.id}
                        role={profile.role}
                    />

                    {/* Summary cards */}
                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {summaryCards.map((card) => (
                            <div
                                key={card.label}
                                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                            >
                                <p className="text-sm text-slate-500">
                                    {card.label}
                                </p>

                                <p className="mt-3 text-3xl font-bold text-slate-900">
                                    {card.value}
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                    {card.description}
                                </p>
                            </div>
                        ))}
                    </section>

                    {/* Outstanding balance */}
                    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-lg font-bold text-slate-900">
                            Outstanding Invoice Balance
                        </h2>

                        {financeSummary.outstanding_by_currency.length > 0 ? (
                            <div className="mt-4 flex flex-wrap gap-8">
                                {financeSummary.outstanding_by_currency.map(
                                    (balance) => (
                                        <div key={balance.currency}>
                                            <p className="text-xs text-slate-500">
                                                {balance.currency}
                                            </p>

                                            <p className="mt-1 text-2xl font-bold text-slate-900">
                                                {formatMoney(
                                                    balance.amount,
                                                    balance.currency
                                                )}
                                            </p>
                                        </div>
                                    )
                                )}
                            </div>
                        ) : (
                            <p className="mt-3 text-sm text-slate-500">
                                No outstanding invoice balances.
                            </p>
                        )}
                    </section>

                    {/* Recent invoices */}
                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-200 p-6">
                            <h2 className="text-lg font-bold text-slate-900">
                                Recent Invoices
                            </h2>
                        </div>

                        {invoices.length === 0 ? (
                            <p className="p-6 text-sm text-slate-500">
                                No invoices have been recorded yet.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-6 py-4">Invoice</th>
                                            <th className="px-6 py-4">Type</th>
                                            <th className="px-6 py-4">Total</th>
                                            <th className="px-6 py-4">Paid</th>
                                            <th className="px-6 py-4">Status</th>
                                            <th className="px-6 py-4">Date</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {invoices.map((invoice) => (
                                            <tr key={invoice.id}>
                                                <td className="px-6 py-4 font-semibold text-slate-900">
                                                    {invoice.invoice_number}
                                                </td>

                                                <td className="px-6 py-4 text-slate-600">
                                                    {formatLabel(invoice.invoice_type)}
                                                </td>

                                                <td className="px-6 py-4">
                                                    {formatMoney(invoice.total_amount, invoice.currency)}
                                                </td>

                                                <td className="px-6 py-4">
                                                    {formatMoney(invoice.amount_paid, invoice.currency)}
                                                </td>

                                                <td className="px-6 py-4">
                                                    {formatLabel(invoice.status)}
                                                </td>

                                                <td className="px-6 py-4 text-slate-500">
                                                    {formatDate(invoice.invoice_date)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {/* Recent expenses */}
                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-200 p-6">
                            <h2 className="text-lg font-bold text-slate-900">
                                Recent Expenses
                            </h2>
                        </div>

                        {expenses.length === 0 ? (
                            <p className="p-6 text-sm text-slate-500">
                                No expenses have been recorded yet.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-6 py-4">Description</th>
                                            <th className="px-6 py-4">Category</th>
                                            <th className="px-6 py-4">Amount</th>
                                            <th className="px-6 py-4">Status</th>
                                            <th className="px-6 py-4">Date</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {expenses.map((expense) => (
                                            <tr key={expense.id}>
                                                <td className="px-6 py-4 font-medium text-slate-900">
                                                    {expense.description}
                                                </td>

                                                <td className="px-6 py-4 text-slate-600">
                                                    {formatLabel(expense.expense_category)}
                                                </td>

                                                <td className="px-6 py-4">
                                                    {formatMoney(expense.amount, expense.currency)}
                                                </td>

                                                <td className="px-6 py-4">
                                                    {formatLabel(expense.status)}
                                                </td>

                                                <td className="px-6 py-4 text-slate-500">
                                                    {formatDate(expense.expense_date)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {/* Recent payments */}
                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-200 p-6">
                            <h2 className="text-lg font-bold text-slate-900">
                                Recent Payments
                            </h2>
                        </div>

                        {payments.length === 0 ? (
                            <p className="p-6 text-sm text-slate-500">
                                No payments have been recorded yet.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-6 py-4">Reference</th>
                                            <th className="px-6 py-4">Amount</th>
                                            <th className="px-6 py-4">Method</th>
                                            <th className="px-6 py-4">Date</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {payments.map((payment) => (
                                            <tr key={payment.id}>
                                                <td className="px-6 py-4 font-medium text-slate-900">
                                                    {payment.payment_reference || "—"}
                                                </td>

                                                <td className="px-6 py-4">
                                                    {formatMoney(payment.amount, payment.currency)}
                                                </td>

                                                <td className="px-6 py-4 text-slate-600">
                                                    {formatLabel(payment.payment_method)}
                                                </td>

                                                <td className="px-6 py-4 text-slate-500">
                                                    {formatDate(payment.payment_date)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            </main>
        </div>
    );
}
