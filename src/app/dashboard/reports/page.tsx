
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";

export const instant = false;

export const metadata = {
  title: "Reports & Analytics | RTC Logistics",
};

type FinanceSummary = {
  invoice_count: number;
  expense_count: number;
  pending_expense_count: number;
  payment_count: number;
  outstanding_by_currency: {
    currency: string;
    amount: number;
  }[];
};

function label(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function Metric({
  title,
  value,
  description,
}: {
  title: string;
  value: number | string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </div>
  );
}

function Breakdown({
  title,
  data,
}: {
  title: string;
  data: [string, number][];
}) {
  const max = Math.max(...data.map((item) => item[1]), 1);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>

      {data.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No records available.</p>
      ) : (
        <div className="mt-5 space-y-4">
          {data.map(([name, count]) => (
            <div key={name}>
              <div className="mb-1.5 flex justify-between gap-4 text-sm">
                <span className="text-slate-600">{label(name)}</span>
                <span className="font-semibold text-slate-900">{count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function countBy(values: string[]): [string, number][] {
  const counts: Record<string, number> = {};

  for (const value of values) {
    const key = value || "unknown";
    counts[key] = (counts[key] || 0) + 1;
  }

  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export default async function ReportsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    redirect("/login?error=unauthorized");
  }

  const financeRoles = [
    "admin",
    "management",
    "operations_manager",
    "department_head",
    "accounts_employee",
  ];

  const canViewFinance = financeRoles.includes(profile.role);

  const [
    jobsResult,
    tasksResult,
    documentsResult,
    communicationsResult,
    financeResult,
  ] = await Promise.all([
    supabase.from("jobs").select("id, status, mode, direction"),
    supabase.from("workflow_tasks").select("id, status, assigned_to"),
    supabase.from("documents").select("id, verification_status"),
    supabase.from("communications").select("id, channel, direction"),
    canViewFinance
      ? supabase.rpc("get_finance_dashboard_summary")
      : Promise.resolve({ data: null, error: null }),
  ]);

  const errors = [
    jobsResult.error && "Jobs",
    tasksResult.error && "Workflow tasks",
    documentsResult.error && "Documents",
    communicationsResult.error && "Communications",
    financeResult.error && "Financial summary",
  ].filter(Boolean);

  if (errors.length > 0) {
    console.error("REPORTS QUERY ERRORS:", {
      jobs: jobsResult.error?.message,
      tasks: tasksResult.error?.message,
      documents: documentsResult.error?.message,
      communications: communicationsResult.error?.message,
      finance: financeResult.error?.message,
    });

    throw new Error(`Reports data could not be loaded: ${errors.join(", ")}`);
  }

  const jobs = jobsResult.data ?? [];
  const tasks = tasksResult.data ?? [];
  const documents = documentsResult.data ?? [];
  const communications = communicationsResult.data ?? [];

  const completedJobs = jobs.filter((job) =>
    ["operationally_completed", "financially_closed", "archived"].includes(
      job.status
    )
  ).length;

  const activeJobs = jobs.filter(
    (job) =>
      ![
        "operationally_completed",
        "financially_closed",
        "archived",
        "cancelled",
      ].includes(job.status)
  ).length;

  const completedTasks = tasks.filter((task) =>
    ["completed", "waived"].includes(task.status)
  ).length;

  const blockedTasks = tasks.filter((task) => task.status === "blocked").length;

  const assignedTasks = tasks.filter((task) => task.assigned_to !== null).length;

  const financeSummary =
    financeResult.data as unknown as FinanceSummary | null;

  return (
    <div className="min-h-screen bg-slate-50">
      <DashboardSidebar
        fullName={profile.full_name || "Employee"}
        role={profile.role}
      />

      <main className="min-h-screen p-6 lg:pl-[284px] lg:p-8">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Management / Reports
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Operational performance and business activity across RTC Logistics.
          </p>
        </header>

        <section className="mb-8">
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Job Overview
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric title="Total Jobs" value={jobs.length} description="All recorded jobs" />
            <Metric title="Active Jobs" value={activeJobs} description="Jobs not yet operationally closed" />
            <Metric title="Completed Jobs" value={completedJobs} description="Operationally completed or beyond" />
            <Metric title="Cancelled Jobs" value={jobs.filter((job) => job.status === "cancelled").length} description="Cancelled records" />
          </div>
        </section>

        <section className="mb-8 grid gap-6 xl:grid-cols-3">
          <Breakdown title="Jobs by Status" data={countBy(jobs.map((job) => job.status))} />
          <Breakdown title="Jobs by Transport Mode" data={countBy(jobs.map((job) => job.mode))} />
          <Breakdown title="Jobs by Direction" data={countBy(jobs.map((job) => job.direction))} />
        </section>

        <section className="mb-8">
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Workflow Performance
          </h2>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric title="Total Tasks" value={tasks.length} description="All workflow task records" />
            <Metric title="Completed Tasks" value={completedTasks} description="Completed or waived tasks" />
            <Metric title="Blocked Tasks" value={blockedTasks} description="Tasks currently blocked" />
            <Metric title="Assigned Tasks" value={assignedTasks} description="Tasks with an assigned employee" />
          </div>
          <Breakdown title="Workflow Tasks by Status" data={countBy(tasks.map((task) => task.status))} />
        </section>

        <section className="mb-8 grid gap-6 xl:grid-cols-2">
          <Breakdown
            title="Document Verification"
            data={countBy(documents.map((document) => document.verification_status))}
          />
          <Breakdown
            title="Communications by Channel"
            data={countBy(communications.map((communication) => communication.channel))}
          />
        </section>

        <section className="mb-8">
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Communication Activity
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Metric
              title="Total Communications"
              value={communications.length}
              description="All recorded communication entries"
            />
            <Metric
              title="Outbound Communications"
              value={communications.filter((item) => item.direction === "outbound").length}
              description="Recorded outbound entries, not verified external deliveries"
            />
          </div>
        </section>

        {canViewFinance && financeSummary && (
          <section className="mb-8">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Financial Overview
            </h2>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Metric title="Total Invoices" value={financeSummary.invoice_count} description="All recorded invoices" />
              <Metric title="Total Expenses" value={financeSummary.expense_count} description="All recorded expenses" />
              <Metric title="Pending Expenses" value={financeSummary.pending_expense_count} description="Awaiting review" />
              <Metric title="Total Payments" value={financeSummary.payment_count} description="All recorded payments" />
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="font-bold text-slate-900">
                Outstanding Invoice Balances
              </h3>

              {financeSummary.outstanding_by_currency?.length ? (
                <div className="mt-4 flex flex-wrap gap-8">
                  {financeSummary.outstanding_by_currency.map((balance) => (
                    <div key={balance.currency}>
                      <p className="text-xs text-slate-500">{balance.currency}</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        {formatMoney(Number(balance.amount), balance.currency)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No outstanding invoice balances.
                </p>
              )}
            </div>
          </section>
        )}

        <p className="border-t border-slate-200 pt-5 text-xs text-slate-400">
          Reports are calculated from currently accessible database records.
          Financial reporting is restricted by employee role.
        </p>
      </main>
    </div>
  );
}
