
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import DashboardShell from "./dashboard-shell";

export const instant = false;

export const metadata = {
  title: "Dashboard | RTC Logistics",
};

const CLOSED_JOB_STATUSES = [
  "delivered",
  "operationally_completed",
  "financially_closed",
  "archived",
  "cancelled",
];

const NON_PENDING_TASK_STATUSES = [
  "completed",
  "waived",
  "cancelled",
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const isReturningUser = cookieStore.get("rtc_welcome")?.value !== "first";

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, email, role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    console.error("DASHBOARD PROFILE CHECK FAILED:", {
      userId: user.id,
      errorMessage: profileError?.message,
      errorCode: profileError?.code,
    });

    redirect("/login?error=Your%20employee%20account%20is%20not%20active");
  }



  const [
    jobsResult,
    shipmentsResult,
    tasksResult,
    delayedResult,
    recentJobsResult,
  ] = await Promise.all([
    // Total registered jobs
    supabase
      .from("jobs")
      .select("id", { count: "exact", head: true }),

    // Shipments whose parent jobs are still operational
    supabase
      .from("shipments")
      .select("id, jobs!inner(status)", {
        count: "exact",
        head: true,
      })
      .not(
        "jobs.status",
        "in",
        `(${CLOSED_JOB_STATUSES.join(",")})`
      ),

    // Tasks that are not completed, waived, or cancelled
    supabase
      .from("workflow_tasks")
      .select("id", { count: "exact", head: true })
      .not(
        "status",
        "in",
        `(${NON_PENDING_TASK_STATUSES.join(",")})`
      ),

    // Shipments past ETA without an actual arrival
    // Delayed milestones
    supabase
      .from("milestones")
      .select("shipment_id")
      .eq("status", "delayed"),

    // Latest jobs with their customer names
    supabase
      .from("jobs")
      .select(`
        id,
        job_number,
        job_title,
        mode,
        direction,
        status,
        created_at,
        customers (
          company_name
        )
      `)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const queryErrors = [
    jobsResult.error && "Jobs",
    shipmentsResult.error && "Shipments",
    tasksResult.error && "Workflow tasks",
    delayedResult.error && "Delayed shipments",
    recentJobsResult.error && "Recent jobs",
  ].filter(Boolean) as string[];

  if (queryErrors.length > 0) {
    console.error("DASHBOARD DATA QUERY ERRORS:", {
      jobs: jobsResult.error?.message,
      shipments: shipmentsResult.error?.message,
      tasks: tasksResult.error?.message,
      delayed: delayedResult.error?.message,
      recentJobs: recentJobsResult.error?.message,
    });
  }

  const recentJobs = (recentJobsResult.data ?? []).map((job) => {
    const customer = job.customers as unknown as
      | { company_name: string }
      | null;

    return {
      id: job.id,
      jobNumber: job.job_number,
      jobTitle: job.job_title,
      customerName: customer?.company_name ?? "Unknown customer",
      mode: job.mode,
      direction: job.direction,
      status: job.status,
      createdAt: job.created_at,
    };
  });

  return (
    <DashboardShell
      fullName={profile.full_name || "Employee"}
      isReturningUser={isReturningUser}
      email={profile.email || user.email || ""}
      role={profile.role}
      metrics={{
        totalJobs: jobsResult.error ? null : jobsResult.count ?? 0,
        activeShipments: shipmentsResult.error
          ? null
          : shipmentsResult.count ?? 0,
        pendingTasks: tasksResult.error ? null : tasksResult.count ?? 0,
        delayedShipments: delayedResult.error
          ? null
          : new Set(
            (delayedResult.data ?? []).map((item) => item.shipment_id)
          ).size,
      }}
      recentJobs={recentJobs}
      dataErrors={queryErrors}
    />
  );
}
