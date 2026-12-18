
"use client";

import { useMemo, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  getDocumentDownloadUrl,
  registerDocument,
  reviewDocument,
} from "./actions";

type Job = {
  id: string;
  job_number: string;
  customer_id: string;
};

type Shipment = {
  id: string;
  job_id: string;
  shipment_number: string;
};

type Document = {
  id: string;
  job_id: string;
  shipment_id: string | null;
  document_type: string;
  document_name: string;
  mime_type: string | null;
  file_size: number | null;
  version: number;
  verification_status: string;
  uploaded_by: string | null;
  verified_by: string | null;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
  job_number: string;
  shipment_number: string | null;
  uploaded_by_name: string;
  verified_by_name: string | null;
};

type Props = {
  documents: Document[];
  jobs: Job[];
  shipments: Shipment[];
  employeeId: string;
  role: string;
  loadError: string | null;
};

const documentTypes = [
  "Bill of Lading",
  "Air Waybill",
  "Commercial Invoice",
  "Packing List",
  "Certificate of Origin",
  "Customs Declaration",
  "Delivery Order",
  "Proof of Delivery",
  "Insurance Certificate",
  "Other",
];

const reviewRoles = [
  "admin",
  "management",
  "operations_manager",
  "department_head",
];

const statusStyles: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  verified: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

function formatSize(size: number | null) {
  if (size === null) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function DocumentsManager({
  documents,
  jobs,
  shipments,
  employeeId,
  role,
  loadError,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [jobId, setJobId] = useState("");
  const [shipmentId, setShipmentId] = useState("");
  const [documentType, setDocumentType] = useState(documentTypes[0]);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);

  const availableShipments = shipments.filter(
    (shipment) => shipment.job_id === jobId
  );

  const filteredDocuments = documents.filter((document) => {
    const matchesStatus =
      filter === "all" || document.verification_status === filter;

    const searchText = [
      document.document_name,
      document.document_type,
      document.job_number,
      document.shipment_number ?? "",
    ]
      .join(" ")
      .toLowerCase();

    return matchesStatus && searchText.includes(search.toLowerCase());
  });

  const pendingCount = documents.filter(
    (document) => document.verification_status === "pending"
  ).length;

  const verifiedCount = documents.filter(
    (document) => document.verification_status === "verified"
  ).length;

  const rejectedCount = documents.filter(
    (document) => document.verification_status === "rejected"
  ).length;

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");

    if (!jobId || !file) {
      setFeedback("Select a job and choose a file.");
      setFeedbackError(true);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];

    if (!allowedTypes.includes(file.type)) {
      setFeedback("Unsupported file type. Upload PDF, image, Word or Excel files.");
      setFeedbackError(true);
      return;
    }

    if (file.size === 0 || file.size > 20 * 1024 * 1024) {
      setFeedback("File must be greater than 0 bytes and no larger than 20 MB.");
      setFeedbackError(true);
      return;
    }

    setUploading(true);

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath =
      `${employeeId}/${jobId}/${crypto.randomUUID()}-${safeName}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from("job-documents")
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) {
        setFeedback(uploadError.message);
        setFeedbackError(true);
        return;
      }

      const result = await registerDocument({
        jobId,
        shipmentId: shipmentId || null,
        documentType,
        documentName: file.name,
        storagePath,
        mimeType: file.type,
        fileSize: file.size,
        notes,
      });

      if (!result.success) {
        setFeedback(
          `File uploaded, but metadata registration failed: ${result.message}. The stored file may need administrator cleanup.`
        );
        setFeedbackError(true);
        return;
      }

      setFeedback(result.message);
      setFeedbackError(false);
      setFile(null);
      setJobId("");
      setShipmentId("");
      setNotes("");
      setDocumentType(documentTypes[0]);

      const input = document.getElementById(
        "document-file-input"
      ) as HTMLInputElement | null;

      if (input) input.value = "";

      window.location.reload();
    } catch {
      setFeedback("An unexpected error occurred during upload.");
      setFeedbackError(true);
    } finally {
      setUploading(false);
    }
  }

  function handleReview(
    documentId: string,
    decision: "verified" | "rejected"
  ) {
    const reason =
      decision === "rejected"
        ? window.prompt("Enter the reason for rejecting this document:")
        : "";

    if (decision === "rejected" && !reason?.trim()) {
      setFeedback("A rejection reason is required.");
      setFeedbackError(true);
      return;
    }

    setFeedback("");

    startTransition(async () => {
      const result = await reviewDocument(
        documentId,
        decision,
        reason ?? ""
      );

      setFeedback(result.message);
      setFeedbackError(!result.success);

      if (result.success) window.location.reload();
    });
  }

  async function handleDownload(documentId: string) {
    setFeedback("");

    const result = await getDocumentDownloadUrl(documentId);

    if (!result.success || !result.url) {
      setFeedback(result.message ?? "Unable to generate download link.");
      setFeedbackError(true);
      return;
    }

    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Documents", value: documents.length },
          { label: "Pending Verification", value: pendingCount },
          { label: "Verified", value: verifiedCount },
          { label: "Rejected", value: rejectedCount },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">
          Upload Job Document
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Files are stored privately and registered against the selected job.
        </p>

        <form onSubmit={handleUpload} className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Job *
              </label>
              <select
                required
                value={jobId}
                onChange={(event) => {
                  setJobId(event.target.value);
                  setShipmentId("");
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select job</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.job_number}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Shipment (optional)
              </label>
              <select
                value={shipmentId}
                onChange={(event) => setShipmentId(event.target.value)}
                disabled={!jobId}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              >
                <option value="">No shipment selected</option>
                {availableShipments.map((shipment) => (
                  <option key={shipment.id} value={shipment.id}>
                    {shipment.shipment_number}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Document Type *
              </label>
              <select
                value={documentType}
                onChange={(event) => setDocumentType(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {documentTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Select File *
              </label>
              <input
                id="document-file-input"
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                onChange={(event) =>
                  setFile(event.target.files?.[0] ?? null)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-400">
                Maximum 20 MB. PDF, images, Word and Excel.
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Optional document notes..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={uploading || !jobId || !file}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
        </form>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg p-3 text-sm ${
            feedbackError
              ? "bg-red-50 text-red-700"
              : "bg-green-50 text-green-700"
          }`}
        >
          {feedback}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Document Register
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Search and review job documents.
            </p>
          </div>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search document or job..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {["all", "pending", "verified", "rejected"].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                filter === status
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {status === "all"
                ? "All Documents"
                : status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        {loadError ? (
          <p className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            Unable to load documents: {loadError}
          </p>
        ) : filteredDocuments.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center">
            <h3 className="font-semibold text-slate-800">
              No documents found
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Uploaded documents will appear here.
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 pr-4">Document</th>
                  <th className="py-3 pr-4">Job</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Size</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Uploaded</th>
                  <th className="py-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredDocuments.map((document) => (
                  <tr
                    key={document.id}
                    className="border-b border-slate-100"
                  >
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-800">
                        {document.document_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        v{document.version} · {document.uploaded_by_name}
                      </p>
                    </td>

                    <td className="py-3 pr-4 text-slate-600">
                      {document.job_number}
                      {document.shipment_number && (
                        <p className="mt-1 text-xs text-slate-400">
                          {document.shipment_number}
                        </p>
                      )}
                    </td>

                    <td className="py-3 pr-4 text-slate-600">
                      {document.document_type}
                    </td>

                    <td className="py-3 pr-4 text-slate-500">
                      {formatSize(document.file_size)}
                    </td>

                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          statusStyles[document.verification_status] ??
                          "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {document.verification_status}
                      </span>
                    </td>

                    <td className="py-3 pr-4 text-xs text-slate-500">
                      {formatDate(document.created_at)}
                    </td>

                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownload(document.id)}
                          className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Download
                        </button>

                        {document.verification_status === "pending" &&
                          reviewRoles.includes(role) &&
                          document.uploaded_by !== employeeId && (
                            <>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleReview(document.id, "verified")
                                }
                                className="rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                Verify
                              </button>

                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleReview(document.id, "rejected")
                                }
                                className="rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
