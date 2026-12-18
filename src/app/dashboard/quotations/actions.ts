
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const quotationRoles = [
    "admin",
    "management",
    "operations_manager",
    "department_head",
    "operations_employee",
];

const approvalRoles = [
    "admin",
    "management",
];

const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getText(formData: FormData, key: string) {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
}

function getEntryText(value: FormDataEntryValue | undefined) {
    return typeof value === "string" ? value.trim() : "";
}

async function verifyEmployee(allowedRoles: string[]) {
    const supabase = await createClient();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return {
            supabase,
            user: null,
            role: null,
            error: "Please log in again.",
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
            supabase,
            user: null,
            role: null,
            error: "You are not authorized to perform this action.",
        };
    }

    return {
        supabase,
        user,
        role: profile.role,
        error: null,
    };
}

function isValidDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

export async function createQuotation(formData: FormData) {
    const auth = await verifyEmployee(quotationRoles);

    if (auth.error || !auth.user) {
        return {
            success: false,
            message: auth.error || "Authentication required.",
        };
    }

    const quotationNumber = getText(formData, "quotation_number");
    const customerId = getText(formData, "customer_id");
    const jobId = getText(formData, "job_id");
    const currency = getText(formData, "currency").toUpperCase();
    const validUntil = getText(formData, "valid_until");
    const terms = getText(formData, "terms");

    if (
        !quotationNumber ||
        !customerId ||
        !currency
    ) {
        return {
            success: false,
            message: "Please complete all required fields.",
        };
    }

    if (
        quotationNumber.length > 100 ||
        !uuidPattern.test(customerId) ||
        (jobId && !uuidPattern.test(jobId))
    ) {
        return {
            success: false,
            message: "Invalid quotation number, customer or job.",
        };
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
        return {
            success: false,
            message: "Enter a valid three-letter currency code.",
        };
    }

    if (validUntil && !isValidDate(validUntil)) {
        return {
            success: false,
            message: "Enter a valid quotation expiry date.",
        };
    }

    if (terms.length > 4000) {
        return {
            success: false,
            message: "Quotation terms cannot exceed 4000 characters.",
        };
    }

    const descriptions = formData.getAll("item_description");
    const quantities = formData.getAll("item_quantity");
    const prices = formData.getAll("item_unit_price");
    const taxRates = formData.getAll("item_tax_rate");

    if (
        descriptions.length === 0 ||
        descriptions.length !== quantities.length ||
        descriptions.length !== prices.length ||
        descriptions.length !== taxRates.length ||
        descriptions.length > 50
    ) {
        return {
            success: false,
            message: "Invalid quotation line items.",
        };
    }

    const items = [];

    for (let i = 0; i < descriptions.length; i++) {
        const description = getEntryText(descriptions[i]);
const quantityText = getEntryText(quantities[i]);
const priceText = getEntryText(prices[i]);
const taxText = getEntryText(taxRates[i]);

        const quantity = Number(quantityText);
        const unitPrice = Number(priceText);
        const taxRate = taxText === "" ? 0 : Number(taxText);

        if (
            !description ||
            description.length > 500 ||
            !Number.isFinite(quantity) ||
            !Number.isFinite(unitPrice) ||
            !Number.isFinite(taxRate) ||
            quantity <= 0 ||
            unitPrice < 0 ||
            taxRate < 0 ||
            taxRate > 100
        ) {
            return {
                success: false,
                message: `Please check quotation item ${i + 1}.`,
            };
        }

        items.push({
            description,
            quantity,
            unit_price: unitPrice,
            tax_rate: taxRate,
        });
    }

    const { data, error } = await auth.supabase.rpc(
        "create_quotation",
        {
            p_quotation_number: quotationNumber,
            p_customer_id: customerId,
            p_items: items,
            p_currency: currency,
            p_valid_until: validUntil || null,
            p_terms: terms || null,
            p_job_id: jobId || null,
        }
    );

    if (error) {
        console.error("Create quotation error:", error);

        if (error.code === "23505") {
            return {
                success: false,
                message: "This quotation number already exists.",
            };
        }

        return {
            success: false,
            message: "Unable to create quotation. Please check your information.",
        };
    }

    const result = data as {
        success?: boolean;
        quotation_id?: string;
        quotation_number?: string;
    };

    if (!result?.success || !result.quotation_id) {
        return {
            success: false,
            message: "Quotation creation could not be confirmed.",
        };
    }

    revalidatePath("/dashboard/quotations");

    return {
        success: true,
        message: `Quotation ${result.quotation_number} created successfully.`,
    };
}

async function runQuotationTransition(
    formData: FormData,
    functionName: string,
    allowedRoles: string[],
    successMessage: string
) {
    const auth = await verifyEmployee(allowedRoles);

    if (auth.error || !auth.user) {
        return {
            success: false,
            message: auth.error || "Authentication required.",
        };
    }

    const quotationId = getText(formData, "quotation_id");

    if (!uuidPattern.test(quotationId)) {
        return {
            success: false,
            message: "Invalid quotation selection.",
        };
    }

    const { error } = await auth.supabase.rpc(functionName, {
        p_quotation_id: quotationId,
    });

    if (error) {
        console.error(`${functionName} error:`, error);

        return {
            success: false,
            message: error.message.includes("own quotation")
                ? "You cannot approve a quotation you created."
                : error.message.includes("Only")
                    ? error.message
                    : "The quotation status could not be updated.",
        };
    }

    revalidatePath("/dashboard/quotations");

    return {
        success: true,
        message: successMessage,
    };
}

export async function submitQuotation(formData: FormData) {
    return runQuotationTransition(
        formData,
        "submit_quotation_for_approval",
        quotationRoles,
        "Quotation submitted for approval."
    );
}

export async function approveQuotation(formData: FormData) {
    return runQuotationTransition(
        formData,
        "approve_quotation",
        approvalRoles,
        "Quotation approved successfully."
    );
}

export async function markQuotationSent(formData: FormData) {
    return runQuotationTransition(
        formData,
        "mark_quotation_sent",
        quotationRoles,
        "Quotation marked as sent."
    );
}

export async function acceptQuotation(formData: FormData) {
    return runQuotationTransition(
        formData,
        "accept_quotation",
        quotationRoles,
        "Customer acceptance recorded successfully."
    );
}
