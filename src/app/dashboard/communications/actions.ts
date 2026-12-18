"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type CommunicationInput = {
  jobId: string;
  customerId?: string;
  partnerId?: string;
  channel: "email" | "whatsapp" | "phone" | "internal";
  direction: "inbound" | "outbound" | "internal";
  subject?: string;
  messageSummary: string;
  externalReference?: string;
  sentAt?: string;
};

async function getActiveEmployee() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false as const, message: "Please sign in again." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile?.is_active) {
    return {
      success: false as const,
      message: "An active employee account is required.",
    };
  }

  return { success: true as const, supabase, user };
}

export async function recordCommunication(input: CommunicationInput) {
  const employee = await getActiveEmployee();

  if (!employee.success) {
    return { success: false, message: employee.message };
  }

  if (!input.jobId?.trim()) {
    return { success: false, message: "Please select a job." };
  }

  if (
    !["email", "whatsapp", "phone", "internal"].includes(input.channel)
  ) {
    return { success: false, message: "Invalid communication channel." };
  }

  if (
    !["inbound", "outbound", "internal"].includes(input.direction)
  ) {
    return { success: false, message: "Invalid communication direction." };
  }

  if (
    !input.messageSummary?.trim() ||
    input.messageSummary.trim().length > 5000
  ) {
    return {
      success: false,
      message: "Message summary is required and must not exceed 5000 characters.",
    };
  }

  if (input.subject && input.subject.length > 500) {
    return { success: false, message: "Subject cannot exceed 500 characters." };
  }

  if (input.externalReference && input.externalReference.length > 255) {
    return {
      success: false,
      message: "External reference cannot exceed 255 characters.",
    };
  }

  const { data, error } = await employee.supabase.rpc(
    "record_job_communication",
    {
      p_job_id: input.jobId,
      p_customer_id: input.customerId || null,
      p_partner_id: input.partnerId || null,
      p_channel: input.channel,
      p_direction: input.direction,
      p_subject: input.subject?.trim() || null,
      p_message_summary: input.messageSummary.trim(),
      p_external_reference: input.externalReference?.trim() || null,
      p_sent_at: input.sentAt || null,
    }
  );

  if (error) {
    console.error("Communication recording failed:", error.message);

    return {
      success: false,
      message: error.message || "Unable to record communication.",
    };
  }

  const result = data as {
    success?: boolean;
    message?: string;
    communication_id?: string;
  };

  if (!result?.success) {
    return {
      success: false,
      message: result?.message || "Unable to record communication.",
    };
  }

  revalidatePath("/dashboard/communications");
  revalidatePath(`/dashboard/jobs/${input.jobId}`);

  return {
    success: true,
    message: result.message || "Communication recorded successfully.",
    communicationId: result.communication_id,
  };
}