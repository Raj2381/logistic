"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function value(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

async function authorizedClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) throw new Error("Please sign in again.");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (error || !profile?.is_active) {
    throw new Error("An active employee account is required.");
  }

  const allowed = [
    "admin", "management", "operations_manager",
    "department_head", "operations_employee",
  ];

  if (!allowed.includes(profile.role)) {
    throw new Error("You do not have permission to manage shipment tracking.");
  }

  return supabase;
}

export async function createSeaShipment(formData: FormData): Promise<void> {
  try {
    const supabase = await authorizedClient();
    const jobId = value(formData, "job_id");
    const shipmentNumber = value(formData, "shipment_number");

    if (!jobId || !shipmentNumber) {
      throw new Error("Select a job and enter a shipment reference.");
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, mode, direction")
      .eq("id", jobId)
      .single();

    if (jobError || !job || job.mode !== "sea") {
      throw new Error("Select a valid sea-freight job.");
    }

    const { error } = await supabase.from("shipments").insert({
      job_id: job.id,
      shipment_number: shipmentNumber,
      mode: "sea",
      direction: job.direction,
      carrier_name: value(formData, "carrier_name") || null,
      container_number: value(formData, "container_number") || null,
      booking_number: value(formData, "booking_number") || null,
      master_document_number: value(formData, "master_document_number") || null,
      house_document_number: value(formData, "house_document_number") || null,
      pol: value(formData, "pol") || null,
      pod: value(formData, "pod") || null,
      vessel_or_flight: value(formData, "vessel_or_flight") || null,
      voyage_or_flight_number: value(formData, "voyage_or_flight_number") || null,
      etd: value(formData, "etd") || null,
      eta: value(formData, "eta") || null,
      status: "planned",
      tracking_status: "pending",
    });

    if (error) throw new Error(error.message);

    revalidatePath("/dashboard/tracking");
    revalidatePath("/dashboard/jobs");
    return;
  } catch (error) {
    console.error("Sea shipment registration failed:", error);
    throw error instanceof Error ? error : new Error("Could not register shipment.");
  }
}

export async function addTrackingMilestone(formData: FormData): Promise<void> {
  try {
    const supabase = await authorizedClient();
    const shipmentId = value(formData, "shipment_id");
    const title = value(formData, "title");
    const code = value(formData, "milestone_code").toUpperCase().replace(/\s+/g, "_");
    const status = value(formData, "status");
    const eventDate = value(formData, "actual_at");

    if (!shipmentId || !title || !code) {
      throw new Error("Enter a milestone title and event code.");
    }

    if (!/^[A-Z0-9_]+$/.test(code)) {
      throw new Error("Use only letters, numbers and underscores in the event code.");
    }

    if (!["pending", "completed", "delayed"].includes(status)) {
      throw new Error("Choose a valid milestone status.");
    }

    const { data: shipment, error: shipmentError } = await supabase
      .from("shipments")
      .select("id, mode")
      .eq("id", shipmentId)
      .single();

    if (shipmentError || !shipment || !["sea", "air"].includes(shipment.mode)) {
      throw new Error("Shipment not found or not available for tracking.");
    }

    const { error } = await supabase.from("milestones").insert({
      shipment_id: shipmentId,
      milestone_code: code,
      title,
      description: value(formData, "description") || null,
      actual_at: eventDate || null,
      status,
      source: "manual",
    });

    if (error) throw new Error(error.message);

    revalidatePath("/dashboard/tracking");
    revalidatePath("/dashboard/tracking/air");
    return;
  } catch (error) {
    console.error("Tracking milestone creation failed:", error);
    throw error instanceof Error ? error : new Error("Could not add milestone.");
  }
}


export async function createAirShipment(formData: FormData): Promise<void> {
  try {
    const supabase = await authorizedClient();
    const jobId = value(formData, "job_id");
    const shipmentNumber = value(formData, "shipment_number");

    if (!jobId || !shipmentNumber) {
      throw new Error("Select an air job and enter a shipment reference.");
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, mode, direction")
      .eq("id", jobId)
      .single();

    if (jobError || !job || job.mode !== "air") {
      throw new Error("Select a valid air-freight job.");
    }

    const masterAwb = value(formData, "master_document_number");
    const houseAwb = value(formData, "house_document_number");

    const { error } = await supabase.from("shipments").insert({
      job_id: job.id,
      shipment_number: shipmentNumber,
      mode: "air",
      direction: job.direction,
      carrier_name: value(formData, "carrier_name") || null,
      master_document_number: masterAwb || null,
      house_document_number: houseAwb || null,
      tracking_reference: masterAwb || houseAwb || null,
      pol: value(formData, "pol") || null,
      pod: value(formData, "pod") || null,
      vessel_or_flight: value(formData, "vessel_or_flight") || null,
      voyage_or_flight_number: value(formData, "voyage_or_flight_number") || null,
      etd: value(formData, "etd") || null,
      eta: value(formData, "eta") || null,
      status: "planned",
      tracking_status: "pending",
    });

    if (error) throw new Error(error.message);

    revalidatePath("/dashboard/tracking");
    revalidatePath("/dashboard/tracking/air");
    revalidatePath("/dashboard/jobs");
  } catch (error) {
    console.error("Air shipment registration failed:", error);
    throw error instanceof Error ? error : new Error("Could not register air shipment.");
  }
}
