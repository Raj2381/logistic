import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import CommunicationsManager from "./communications-manager";

export const instant = false;

export const metadata = {
  title: "Communications | RTC Logistics",
};

export default async function CommunicationsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile?.is_active) redirect("/login");

  const [
    { data: communications, error: communicationError },
    { data: jobs, error: jobError },
    { data: customers },
    { data: employees },
  ] = await Promise.all([
    supabase
      .from("communications")
      .select(
        "id, job_id, customer_id, partner_id, channel, direction, subject, message_summary, external_reference, sent_by, sent_at, created_at"
      )
      .order("sent_at", { ascending: false }),

    supabase
      .from("jobs")
      .select("id, job_number, customer_id")
      .order("created_at", { ascending: false }),

    supabase
      .from("customers")
      .select("id, company_name")
      .eq("is_active", true),

    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("is_active", true),
  ]);

  const customerMap = new Map(
    (customers ?? []).map((customer) => [
      customer.id,
      customer.company_name,
    ])
  );

  const employeeMap = new Map(
    (employees ?? []).map((employee) => [
      employee.id,
      employee.full_name,
    ])
  );

  const jobMap = new Map(
    (jobs ?? []).map((job) => [job.id, job.job_number])
  );

  const communicationRows = (communications ?? []).map((item) => ({
    ...item,
    job_number: item.job_id
      ? jobMap.get(item.job_id) ?? "Unknown job"
      : "Not linked",
    customer_name: item.customer_id
      ? customerMap.get(item.customer_id) ?? "Unknown customer"
      : "—",
    employee_name: item.sent_by
      ? employeeMap.get(item.sent_by) ?? "Employee"
      : "Unknown employee",
  }));

  const loadError =
    communicationError?.message ?? jobError?.message ?? null;

  return (
    <div className="min-h-screen bg-slate-50">
      <DashboardSidebar
        fullName={profile.full_name}
        role={profile.role}
      />

      <main className="min-h-screen lg:pl-[260px]">
        <CommunicationsManager
          communications={communicationRows}
          jobs={jobs ?? []}
          currentUserId={user.id}
          loadError={loadError}
        />
      </main>
    </div>
  );
}