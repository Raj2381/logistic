
"use server";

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

const allowedModes = ["sea", "air", "road", "multimodal"];

const allowedDirections = [
  "import",
  "export",
  "cross_trade",
  "domestic",
];

const allowedStatuses = [
  "enquiry",
  "quoted",
  "pending_approval",
  "confirmed",
  "in_progress",
  "on_hold",
  "delivered",
  "archived",
  "cancelled",
];

function getText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function verifyEmployee() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { supabase, user: null, error: "Please log in again." };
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
      error: "You are not authorized to perform this action.",
    };
  }

  return { supabase, user, error: null };
}

export async function createJob(formData: FormData) {
  const { supabase, user, error } = await verifyEmployee();

  if (!user) {
    return { success: false, message: error ?? "Unauthorized." };
  }

  const jobNumber = getText(formData, "job_number");
  const customerId = getText(formData, "customer_id");
  const jobTitle = getText(formData, "job_title");
  const mode = getText(formData, "mode");
  const direction = getText(formData, "direction");
  const status = getText(formData, "status") || "enquiry";
  const incoterm = getText(formData, "incoterm");
  const origin = getText(formData, "origin");
  const destination = getText(formData, "destination");
  const branch = getText(formData, "branch");
  const serviceDescription = getText(formData, "service_description");
  const assignedTo = getText(formData, "assigned_to");

  if (!jobNumber || !customerId || !mode || !direction) {
    return {
      success: false,
      message: "Please complete all required fields.",
    };
  }

  if (!allowedModes.includes(mode)) {
    return { success: false, message: "Invalid transport mode." };
  }

  if (!allowedDirections.includes(direction)) {
    return { success: false, message: "Invalid job direction." };
  }

  if (!allowedStatuses.includes(status)) {
    return { success: false, message: "Invalid job status." };
  }

  if (assignedTo) {
    const { data: assignee, error: assigneeError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", assignedTo)
      .eq("is_active", true)
      .single();

    if (assigneeError || !assignee) {
      return { success: false, message: "Invalid assigned employee." };
    }
  }

  const { data, error: insertError } = await supabase
    .from("jobs")
    .insert({
      job_number: jobNumber,
      customer_id: customerId,
      job_title: jobTitle || null,
      mode,
      direction,
      status,
      incoterm: incoterm || null,
      origin: origin || null,
      destination: destination || null,
      branch: branch || null,
      service_description: serviceDescription || null,
      assigned_to: assignedTo || null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("Create job error:", insertError);

    if (insertError.code === "23505") {
      return {
        success: false,
        message: "This job number already exists.",
      };
    }

    return {
      success: false,
      message: "Unable to create job. Please check your information.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/jobs");

  return {
    success: true,
    message: "Job created successfully.",
    jobId: data.id,
  };
}

export async function updateJob(jobId: string, formData: FormData) {
  const { supabase, user, error } = await verifyEmployee();

  if (!user) {
    return { success: false, message: error ?? "Unauthorized." };
  }

  if (!jobId || !/^[0-9a-f-]{36}$/i.test(jobId)) {
    return { success: false, message: "Invalid job ID." };
  }

  const jobNumber = getText(formData, "job_number");
  const customerId = getText(formData, "customer_id");
  const jobTitle = getText(formData, "job_title");
  const mode = getText(formData, "mode");
  const direction = getText(formData, "direction");
  const status = getText(formData, "status");
  const incoterm = getText(formData, "incoterm");
  const origin = getText(formData, "origin");
  const destination = getText(formData, "destination");
  const branch = getText(formData, "branch");
  const serviceDescription = getText(formData, "service_description");
  const assignedTo = getText(formData, "assigned_to");

  if (!jobNumber || !customerId || !mode || !direction || !status) {
    return { success: false, message: "Please complete all required fields." };
  }

  if (
    !allowedModes.includes(mode) ||
    !allowedDirections.includes(direction) ||
    !allowedStatuses.includes(status)
  ) {
    return { success: false, message: "Invalid job information." };
  }

  if (assignedTo) {
    const { data: assignee, error: assigneeError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", assignedTo)
      .eq("is_active", true)
      .single();

    if (assigneeError || !assignee) {
      return { success: false, message: "Invalid assigned employee." };
    }
  }

  const { error: updateError } = await supabase
    .from("jobs")
    .update({
      job_number: jobNumber,
      customer_id: customerId,
      job_title: jobTitle || null,
      mode,
      direction,
      status,
      incoterm: incoterm || null,
      origin: origin || null,
      destination: destination || null,
      branch: branch || null,
      service_description: serviceDescription || null,
      assigned_to: assignedTo || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId);

  if (updateError) {
    console.error("Update job error:", updateError);

    if (updateError.code === "23505") {
      return { success: false, message: "This job number already exists." };
    }

    return { success: false, message: "Unable to update job." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/jobs");
  revalidatePath(`/dashboard/jobs/${jobId}`);

  return { success: true, message: "Job updated successfully." };
}
