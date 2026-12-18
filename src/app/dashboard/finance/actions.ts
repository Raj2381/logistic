
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const allowedRoles = ["admin", "accounts_employee"];

function getText(formData: FormData, key: string) {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
}

export async function createInvoice(formData: FormData) {
    const supabase = await createClient();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return {
            success: false,
            message: "Please log in again.",
        };
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();

    if (
        profileError ||
        !profile ||
        !profile.is_active ||
        !allowedRoles.includes(profile.role)
    ) {
        return {
            success: false,
            message: "You are not authorized to create invoices.",
        };
    }

    const invoiceNumber = getText(formData, "invoice_number");
    const jobId = getText(formData, "job_id");
    const customerId = getText(formData, "customer_id");
    const invoiceType = getText(formData, "invoice_type");
    const currency = getText(formData, "currency").toUpperCase();
    const subtotalText = getText(formData, "subtotal");
    const taxText = getText(formData, "tax_amount");
    const invoiceDate = getText(formData, "invoice_date");
    const dueDate = getText(formData, "due_date");
    const notes = getText(formData, "notes");

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
        !invoiceNumber ||
        !jobId ||
        !customerId ||
        !invoiceType ||
        !currency ||
        !subtotalText ||
        !invoiceDate
    ) {
        return {
            success: false,
            message: "Please complete all required fields.",
        };
    }

    if (!uuidPattern.test(jobId) || !uuidPattern.test(customerId)) {
        return {
            success: false,
            message: "Invalid job or customer selection.",
        };
    }

    if (!["sales", "purchase"].includes(invoiceType)) {
        return {
            success: false,
            message: "Invalid invoice type.",
        };
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
        return {
            success: false,
            message: "Enter a valid three-letter currency code.",
        };
    }

    const subtotal = Number(subtotalText);
    const taxAmount = taxText === "" ? 0 : Number(taxText);

    if (
        !Number.isFinite(subtotal) ||
        !Number.isFinite(taxAmount) ||
        subtotal < 0 ||
        taxAmount < 0
    ) {
        return {
            success: false,
            message: "Enter valid non-negative invoice amounts.",
        };
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    function isValidDate(value: string) {
        if (!datePattern.test(value)) return false;

        const date = new Date(`${value}T00:00:00.000Z`);

        return (
            !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value
        );
    }

    if (!isValidDate(invoiceDate)) {
        return {
            success: false,
            message: "Enter a valid invoice date.",
        };
    }

    if (dueDate && !isValidDate(dueDate)) {
        return {
            success: false,
            message: "Enter a valid due date.",
        };
    }

    if (dueDate && dueDate < invoiceDate) {
        return {
            success: false,
            message: "Due date cannot be earlier than invoice date.",
        };
    }

    if (invoiceNumber.length > 100 || notes.length > 2000) {
        return {
            success: false,
            message: "Invoice number or notes exceed the allowed length.",
        };
    }

    const { data, error } = await supabase.rpc("create_job_invoice", {
        p_invoice_number: invoiceNumber,
        p_job_id: jobId,
        p_customer_id: customerId,
        p_invoice_type: invoiceType,
        p_currency: currency,
        p_subtotal: subtotal,
        p_tax_amount: taxAmount,
        p_invoice_date: invoiceDate,
        p_due_date: dueDate || null,
        p_notes: notes || null,
    });

    if (error) {
        console.error("Create invoice error:", error);

        if (error.code === "23505") {
            return {
                success: false,
                message: "This invoice number already exists.",
            };
        }

        return {
            success: false,
            message: error.message.includes("does not belong")
                ? "The selected customer does not belong to this job."
                : "Unable to create invoice. Please check your information.",
        };
    }

    const result = data as {
        success?: boolean;
        invoice_id?: string;
        invoice_number?: string;
        total_amount?: number;
        status?: string;
    };

    if (!result?.success || !result.invoice_id) {
        return {
            success: false,
            message: "Invoice creation could not be confirmed.",
        };
    }

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/jobs");

    return {
        success: true,
        message: `Invoice ${result.invoice_number} created successfully.`,
        invoiceId: result.invoice_id,
    };
}

export async function recordInvoicePayment(formData: FormData) {
    const supabase = await createClient();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return {
            success: false,
            message: "Please log in again.",
        };
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();

    if (
        profileError ||
        !profile ||
        !profile.is_active ||
        !allowedRoles.includes(profile.role)
    ) {
        return {
            success: false,
            message: "You are not authorized to record payments.",
        };
    }

    const invoiceId = getText(formData, "invoice_id");
    const amountText = getText(formData, "amount");
    const currency = getText(formData, "currency").toUpperCase();
    const paymentDate = getText(formData, "payment_date");
    const paymentReference = getText(formData, "payment_reference");
    const paymentMethod = getText(formData, "payment_method");
    const notes = getText(formData, "payment_notes");

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(invoiceId)) {
        return {
            success: false,
            message: "Please select a valid invoice.",
        };
    }

    const amount = Number(amountText);

    if (!amountText || !Number.isFinite(amount) || amount <= 0) {
        return {
            success: false,
            message: "Enter a valid payment amount greater than zero.",
        };
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
        return {
            success: false,
            message: "Invalid payment currency.",
        };
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const parsedDate = new Date(`${paymentDate}T00:00:00.000Z`);

    if (
        !datePattern.test(paymentDate) ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== paymentDate
    ) {
        return {
            success: false,
            message: "Enter a valid payment date.",
        };
    }

    if (
        paymentReference.length > 150 ||
        paymentMethod.length > 100 ||
        notes.length > 2000
    ) {
        return {
            success: false,
            message: "Payment details exceed the allowed length.",
        };
    }

    const { data, error } = await supabase.rpc(
        "record_invoice_payment",
        {
            p_invoice_id: invoiceId,
            p_amount: amount,
            p_currency: currency,
            p_payment_date: paymentDate,
            p_payment_reference: paymentReference || null,
            p_payment_method: paymentMethod || null,
            p_notes: notes || null,
        }
    );

    if (error) {
        console.error("Record payment error:", error);

        return {
            success: false,
            message: "Unable to record payment. Check the invoice and payment details.",
        };
    }

    const result = data as {
        success?: boolean;
        payment_id?: string;
        invoice_id?: string;
        amount_paid?: number;
        invoice_status?: string;
    };

    if (!result?.success || !result.payment_id) {
        return {
            success: false,
            message: "Payment recording could not be confirmed.",
        };
    }

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/jobs");

    return {
        success: true,
        message: "Payment recorded successfully.",
    };
}

export async function submitInvoiceForApproval(invoiceId: string) {
    const supabase = await createClient();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return {
            success: false,
            message: "Please log in again.",
        };
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();

    if (
        profileError ||
        !profile ||
        !profile.is_active ||
        !["admin", "accounts_employee"].includes(profile.role)
    ) {
        return {
            success: false,
            message: "You are not authorized to submit invoices.",
        };
    }

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(invoiceId)) {
        return {
            success: false,
            message: "Invalid invoice selection.",
        };
    }

    const { data, error } = await supabase.rpc(
        "submit_invoice_for_approval",
        {
            p_invoice_id: invoiceId,
        }
    );

    if (error) {
        console.error("Submit invoice error:", error);

        return {
            success: false,
            message: error.message.includes("Only draft")
                ? "Only draft invoices can be submitted."
                : "Unable to submit this invoice for approval.",
        };
    }

    const result = data as {
        success?: boolean;
        invoice_id?: string;
        status?: string;
    };

    if (!result?.success || result.status !== "pending_approval") {
        return {
            success: false,
            message: "Invoice submission could not be confirmed.",
        };
    }

    revalidatePath("/dashboard/finance");

    return {
        success: true,
        message: "Invoice submitted for approval successfully.",
    };
}

export async function approveAndIssueInvoice(invoiceId: string) {
    const supabase = await createClient();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return {
            success: false,
            message: "Please log in again.",
        };
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();

    if (
        profileError ||
        !profile ||
        !profile.is_active ||
        !["admin", "management", "accounts_employee"].includes(profile.role)
    ) {
        return {
            success: false,
            message: "You are not authorized to approve invoices.",
        };
    }

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(invoiceId)) {
        return {
            success: false,
            message: "Invalid invoice selection.",
        };
    }

    const { data, error } = await supabase.rpc(
        "approve_and_issue_invoice",
        {
            p_invoice_id: invoiceId,
        }
    );

    if (error) {
        console.error("Approve invoice error:", error);

        return {
            success: false,
            message: error.message.includes("cannot approve")
                ? "You cannot approve an invoice you created."
                : "Unable to approve this invoice.",
        };
    }

    const result = data as {
        success?: boolean;
        invoice_id?: string;
        status?: string;
    };

    if (!result?.success || result.status !== "issued") {
        return {
            success: false,
            message: "Invoice approval could not be confirmed.",
        };
    }

    revalidatePath("/dashboard/finance");

    return {
        success: true,
        message: "Invoice approved and issued successfully.",
    };
}
