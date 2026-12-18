
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import DocumentsManager from "./documents-manager";

export const instant = false;

export const metadata = {
  title: "Documents | RTC Logistics",
};

export default async function DocumentsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) redirect("/login");

  const [
    { data: documents, error: documentError },
    { data: jobs, error: jobError },
    { data: shipments },
  ] = await Promise.all([
    supabase
      .from("documents")
      .select(
        "id, job_id, shipment_id, document_type, document_name, mime_type, file_size, version, verification_status, uploaded_by, verified_by, verified_at, notes, created_at"
      )
      .order("created_at", { ascending: false }),

    supabase
      .from("jobs")
      .select("id, job_number, customer_id")
      .order("created_at", { ascending: false }),

    supabase
      .from("shipments")
      .select("id, job_id, shipment_number")
      .order("created_at", { ascending: false }),
  ]);

  const jobMap = new Map(
    (jobs ?? []).map((job) => [job.id, job])
  );

  const shipmentMap = new Map(
    (shipments ?? []).map((shipment) => [shipment.id, shipment])
  );

  const employeeIds = [
    ...new Set(
      (documents ?? [])
        .flatMap((document) => [
          document.uploaded_by,
          document.verified_by,
        ])
        .filter((id): id is string => Boolean(id))
    ),
  ];

  const { data: employees } = employeeIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", employeeIds)
    : { data: [] };

  const employeeMap = new Map(
    (employees ?? []).map((employee) => [
      employee.id,
      employee.full_name,
    ])
  );

  const documentRows = (documents ?? []).map((document) => ({
    ...document,
    job_number: jobMap.get(document.job_id)?.job_number ?? "Unknown job",
    shipment_number: document.shipment_id
      ? shipmentMap.get(document.shipment_id)?.shipment_number ?? null
      : null,
    uploaded_by_name: document.uploaded_by
      ? employeeMap.get(document.uploaded_by) ?? "Employee"
      : "Unknown",
    verified_by_name: document.verified_by
      ? employeeMap.get(document.verified_by) ?? "Employee"
      : null,
  }));

  const loadError =
    documentError?.message ?? jobError?.message ?? null;

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <DashboardSidebar
        fullName={profile.full_name || "Employee"}
        role={profile.role || "Employee"}
      />

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center border-b border-slate-200 bg-white px-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Documents Management
            </h1>
            <p className="text-xs text-slate-500">
              Secure job and shipment document register
            </p>
          </div>
        </header>

        <main className="p-6">
          <DocumentsManager
            documents={documentRows}
            jobs={jobs ?? []}
            shipments={shipments ?? []}
            employeeId={user.id}
            role={profile.role || "operations_employee"}
            loadError={loadError}
          />
        </main>
      </div>
    </div>
  );
}
