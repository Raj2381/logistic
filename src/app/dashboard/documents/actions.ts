
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function getActiveEmployee() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, error: "Authentication required." };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .single();

  if (error || !profile || !profile.is_active) {
    return {
      supabase,
      user: null,
      error: "Active employee account required.",
    };
  }

  return { supabase, user, error: null };
}

export async function registerDocument(input: {
  jobId: string;
  shipmentId: string | null;
  documentType: string;
  documentName: string;
  storagePath: string;
  mimeType: string;
  fileSize: number;
  notes: string;
}) {
  const { supabase, user, error } = await getActiveEmployee();

  if (!user) {
    return { success: false, message: error ?? "Authentication required." };
  }

  if (
    !input.storagePath.startsWith(`${user.id}/${input.jobId}/`) ||
    input.storagePath.includes("..")
  ) {
    return { success: false, message: "Invalid document storage path." };
  }

  const { data, error: rpcError } = await supabase.rpc(
    "register_job_document",
    {
      p_job_id: input.jobId,
      p_shipment_id: input.shipmentId,
      p_document_type: input.documentType,
      p_document_name: input.documentName,
      p_storage_path: input.storagePath,
      p_mime_type: input.mimeType,
      p_file_size: input.fileSize,
      p_notes: input.notes || null,
    }
  );

  if (rpcError) {
    console.error("Document registration error:", rpcError);
    return { success: false, message: rpcError.message };
  }

  revalidatePath("/dashboard/documents");
  revalidatePath(`/dashboard/jobs/${input.jobId}`);

  return {
    success: true,
    message: "Document uploaded and registered successfully.",
    data,
  };
}

export async function reviewDocument(
  documentId: string,
  decision: "verified" | "rejected",
  reason: string
) {
  const { supabase, user, error } = await getActiveEmployee();

  if (!user) {
    return { success: false, message: error ?? "Authentication required." };
  }

  const { error: rpcError } = await supabase.rpc("review_job_document", {
    p_document_id: documentId,
    p_decision: decision,
    p_reason: reason || null,
  });

  if (rpcError) {
    console.error("Document review error:", rpcError);
    return { success: false, message: rpcError.message };
  }

  revalidatePath("/dashboard/documents");

  return {
    success: true,
    message:
      decision === "verified"
        ? "Document verified successfully."
        : "Document rejected successfully.",
  };
}

export async function getDocumentDownloadUrl(documentId: string) {
  const { supabase, user, error } = await getActiveEmployee();

  if (!user) {
    return { success: false, message: error ?? "Authentication required." };
  }

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select("storage_path, document_name")
    .eq("id", documentId)
    .single();

  if (documentError || !document) {
    return { success: false, message: "Document not found or access denied." };
  }

  const { data, error: storageError } = await supabase.storage
    .from("job-documents")
    .createSignedUrl(document.storage_path, 60);

  if (storageError || !data?.signedUrl) {
    return {
      success: false,
      message: storageError?.message ?? "Unable to generate download link.",
    };
  }

  return {
    success: true,
    url: data.signedUrl,
    fileName: document.document_name,
  };
}
