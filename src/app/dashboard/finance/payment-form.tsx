
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recordInvoicePayment } from "./actions";

type PaymentInvoice = {
    id: string;
    invoice_number: string;
    currency: string;
    total_amount: number;
    amount_paid: number;
    status: string;
};

type Props = {
    invoices: PaymentInvoice[];
};

export default function PaymentForm({ invoices }: Props) {
    const router = useRouter();

    const [invoiceId, setInvoiceId] = useState("");
    const [amount, setAmount] = useState("");
    const [paymentDate, setPaymentDate] = useState(
        () => new Date().toISOString().slice(0, 10)
    );
    const [paymentReference, setPaymentReference] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("");
    const [notes, setNotes] = useState("");
    const [message, setMessage] = useState("");
    const [isPending, setIsPending] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const selectedInvoice = invoices.find(
        (invoice) => invoice.id === invoiceId
    );

    const outstanding = selectedInvoice
        ? Number(selectedInvoice.total_amount) -
          Number(selectedInvoice.amount_paid)
        : 0;

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setMessage("");
        setIsSuccess(false);

        if (!selectedInvoice) {
            setMessage("Please select an eligible invoice.");
            return;
        }

        const paymentAmount = Number(amount);

        if (
            !Number.isFinite(paymentAmount) ||
            paymentAmount <= 0 ||
            paymentAmount > outstanding
        ) {
            setMessage(
                "Payment amount must be greater than zero and cannot exceed the outstanding balance."
            );
            return;
        }

        const formData = new FormData(event.currentTarget);

        setIsPending(true);

        try {
            const result = await recordInvoicePayment(formData);

            setMessage(result.message);
            setIsSuccess(result.success);

            if (result.success) {
                setInvoiceId("");
                setAmount("");
                setPaymentReference("");
                setPaymentMethod("");
                setNotes("");

                router.refresh();
            }
        } catch {
            setMessage("An unexpected error occurred while recording payment.");
        } finally {
            setIsPending(false);
        }
    }

    return (
        <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-5">
                <h2 className="text-lg font-semibold text-gray-900">
                    Record Customer Payment
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                    Record payments against issued invoices with an outstanding balance.
                </p>
            </div>

            {invoices.length === 0 ? (
                <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-5 text-sm text-gray-600">
                    No eligible invoices are currently available for payment.
                    An invoice must be issued and have an outstanding balance
                    before a payment can be recorded.
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700">
                            Select Invoice
                        </label>

                        <select
                            name="invoice_id"
                            value={invoiceId}
                            onChange={(event) => {
                                setInvoiceId(event.target.value);
                                setAmount("");
                            }}
                            required
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        >
                            <option value="">Choose an invoice</option>

                            {invoices.map((invoice) => (
                                <option key={invoice.id} value={invoice.id}>
                                    {invoice.invoice_number} — Outstanding:{" "}
                                    {invoice.currency}{" "}
                                    {(
                                        Number(invoice.total_amount) -
                                        Number(invoice.amount_paid)
                                    ).toFixed(2)}
                                </option>
                            ))}
                        </select>
                    </div>

                    {selectedInvoice && (
                        <div className="rounded-lg bg-blue-50 p-4 text-sm">
                            <p className="text-gray-600">
                                Invoice:{" "}
                                <strong>{selectedInvoice.invoice_number}</strong>
                            </p>
                            <p className="mt-1 text-gray-600">
                                Outstanding balance:{" "}
                                <strong>
                                    {selectedInvoice.currency}{" "}
                                    {outstanding.toFixed(2)}
                                </strong>
                            </p>
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                Payment Amount
                            </label>
                            <input
                                name="amount"
                                type="number"
                                min="0.01"
                                max={outstanding || undefined}
                                step="0.01"
                                value={amount}
                                onChange={(event) => setAmount(event.target.value)}
                                required
                                disabled={!selectedInvoice}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                placeholder="Enter amount"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                Currency
                            </label>
                            <input
                                name="currency"
                                value={selectedInvoice?.currency || ""}
                                readOnly
                                required
                                className="w-full rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-sm"
                                placeholder="Selected invoice currency"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                Payment Date
                            </label>
                            <input
                                name="payment_date"
                                type="date"
                                value={paymentDate}
                                onChange={(event) => setPaymentDate(event.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                Payment Method
                            </label>
                            <select
                                name="payment_method"
                                value={paymentMethod}
                                onChange={(event) => setPaymentMethod(event.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            >
                                <option value="">Select method</option>
                                <option value="bank_transfer">Bank Transfer</option>
                                <option value="cash">Cash</option>
                                <option value="cheque">Cheque</option>
                                <option value="upi">UPI</option>
                                <option value="other">Other</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                Payment Reference
                            </label>
                            <input
                                name="payment_reference"
                                value={paymentReference}
                                onChange={(event) =>
                                    setPaymentReference(event.target.value)
                                }
                                maxLength={150}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                placeholder="Transaction ID or receipt number"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                Notes
                            </label>
                            <textarea
                                name="payment_notes"
                                value={notes}
                                onChange={(event) => setNotes(event.target.value)}
                                maxLength={2000}
                                rows={3}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                placeholder="Optional payment notes"
                            />
                        </div>
                    </div>

                    {message && (
                        <p
                            className={`rounded-lg p-3 text-sm ${
                                isSuccess
                                    ? "bg-green-50 text-green-700"
                                    : "bg-red-50 text-red-700"
                            }`}
                        >
                            {message}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={isPending || !selectedInvoice}
                        className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isPending ? "Recording Payment..." : "Record Payment"}
                    </button>
                </form>
            )}
        </section>
    );
}
