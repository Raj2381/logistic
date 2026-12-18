
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const allowedRoles = [
  "admin",
  "management",
  "operations_manager",
  "department_head",
  "operations_employee",
  "accounts_employee",
];

const customerSchema = z.object({
  customer_code: z.string().trim().max(50).transform((v) => v || null),

  company_name: z.string().trim().min(2, "Company name must contain at least 2 characters").max(200),

  contact_name: z.string().trim().max(150).transform((v) => v || null),

  email: z.union([z.email(), z.literal("")]).transform((v) => v || null),

  phone: z.string().trim().max(30).transform((v) => v || null),

  billing_address: z.string().trim().max(1000).transform((v) => v || null),

  tax_identifier: z.string().trim().max(50).transform((v) => v || null),

  payment_terms: z.string().trim().max(100).transform((v) => v || null),

  credit_limit: z.string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number.isFinite(Number(v))),
      "Enter a valid non-negative credit limit with up to 2 decimal places"
    )
    .transform((v) => v === "" ? null : Number(v)),

  is_active: z.enum(["true", "false"]).transform((v) => v === "true"),
});

async function validateEmployee() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Your session has expired. Please sign in again.", supabase: null };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    return { error: "Your employee account is not active.", supabase: null };
  }

  if (!allowedRoles.includes(profile.role)) {
    return { error: "You do not have permission to manage customers.", supabase: null };
  }

  return { error: null, supabase };
}

function parseCustomerForm(formData: FormData) {
  const rawData = Object.fromEntries(formData.entries());
  return customerSchema.safeParse(rawData);
}

export async function createCustomer(formData: FormData) {
  const employee = await validateEmployee();

  if (employee.error || !employee.supabase) {
    return { success: false, message: employee.error };
  }

  const parsed = parseCustomerForm(formData);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Please check the customer information.",
    };
  }

  const { error } = await employee.supabase
    .from("customers")
    .insert(parsed.data);

  if (error) {
    console.error("CUSTOMER CREATE ERROR:", error);

    if (error.code === "23505") {
      return {
        success: false,
        message: "This customer code already exists. Please use a different code.",
      };
    }

    return {
      success: false,
      message: "Unable to create customer. Please check the information and try again.",
    };
  }

  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");

  return { success: true, message: "Customer created successfully." };
}

export async function updateCustomer(
  customerId: string,
  formData: FormData
) {
  const employee = await validateEmployee();

  if (employee.error || !employee.supabase) {
    return { success: false, message: employee.error };
  }

  const idSchema = z.uuid();
  const validId = idSchema.safeParse(customerId);

  if (!validId.success) {
    return { success: false, message: "Invalid customer reference." };
  }

  const parsed = parseCustomerForm(formData);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Please check the customer information.",
    };
  }

  const { data, error } = await employee.supabase
    .from("customers")
    .update({
      ...parsed.data,
      updated_at: new Date().toISOString(),
    })
    .eq("id", customerId)
    .select("id")
    .single();

  if (error || !data) {
    console.error("CUSTOMER UPDATE ERROR:", error);

    if (error?.code === "23505") {
      return {
        success: false,
        message: "This customer code already exists.",
      };
    }

    return {
      success: false,
      message: "Unable to update customer. Please try again.",
    };
  }

  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");

  return { success: true, message: "Customer updated successfully." };
}
