
import Link from "next/link";
import DashboardSidebar from "./dashboard-sidebar";

type DashboardMetrics = {
  totalJobs: number | null;
  activeShipments: number | null;
  pendingTasks: number | null;
  delayedShipments: number | null;
};

type RecentJob = {
  id: string;
  jobNumber: string;
  jobTitle: string | null;
  customerName: string;
  mode: string;
  direction: string;
  status: string;
  createdAt: string;
};

type DashboardShellProps = {
  fullName: string;
  email: string;
  role: string;
  metrics: DashboardMetrics;
  recentJobs: RecentJob[];
  dataErrors: string[];
};

const metricDefinitions = [
  {
    key: "totalJobs",
    label: "Total Jobs",
    detail: "All registered jobs",
    icon: "▤",
  },
  {
    key: "activeShipments",
    label: "Active Shipments",
    detail: "Shipments in operational jobs",
    icon: "⇄",
  },
  {
    key: "pendingTasks",
    label: "Pending Tasks",
    detail: "Tasks awaiting action",
    icon: "◷",
  },
  {
    key: "delayedShipments",
    label: "Delayed Shipments",
    detail: "Past ETA without arrival",
    icon: "⚑",
  },
] as const;

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

function statusStyle(status: string) {
  if (["completed", "delivered", "financially_closed"].includes(status)) {
    return "bg-emerald-50 text-emerald-700";
  }

  if (
    [
      "on_hold",
      "pending_approval",
      "awaiting_financial_reconciliation",
    ].includes(status)
  ) {
    return "bg-amber-50 text-amber-700";
  }

  if (["cancelled", "archived"].includes(status)) {
    return "bg-slate-100 text-slate-500";
  }

  return "bg-blue-50 text-blue-700";
}

export default function DashboardShell({
  fullName,
  email,
  role,
  metrics,
  recentJobs,
  dataErrors,
}: DashboardShellProps) {
  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <DashboardSidebar
        fullName={fullName}
        role={role}
      />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
          <div className="pl-12 lg:pl-0">
            <h1 className="text-base font-bold text-[#17243a] sm:text-lg">
              Overview
            </h1>
            <p className="hidden text-xs text-slate-500 sm:block">
              RTC Logistics / Overview
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-700">
                {fullName}
              </p>
              <p className="mt-0.5 text-[10px] capitalize text-slate-400">
                {role.replaceAll("_", " ")}
              </p>
            </div>

            <div
              title={email}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9eef5] text-sm font-bold text-[#263b55]"
            >
              {fullName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] p-4 sm:p-7">
          <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[1.5px] text-[#d43c47]">
                Operations workspace
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#17243a] sm:text-3xl">
                Welcome, {fullName}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Here is an overview of your logistics operations.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 sm:self-auto">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Employee account active
            </div>
          </section>

          {dataErrors.length > 0 && (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Some dashboard information could not be loaded. Please check the
              server logs. Affected sections: {dataErrors.join(", ")}.
            </div>
          )}

          <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metricDefinitions.map((metric) => {
              const value = metrics[metric.key];

              return (
                <div
                  key={metric.key}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-500">
                        {metric.label}
                      </p>
                      <p className="mt-3 text-3xl font-bold text-[#17243a]">
                        {value === null
                          ? "—"
                          : value.toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f0f3f8] text-lg text-[#344b68]">
                      {metric.icon}
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-400">
                    {metric.detail}
                  </p>
                </div>
              );
            })}
          </section>

          <section className="mb-7 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#17243a]">
                    Recent Jobs
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Latest logistics jobs registered in the system
                  </p>
                </div>

                <span className="rounded-md bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700">
                  LIVE SUPABASE DATA
                </span>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left">
                  <thead>
                    <tr className="border-y border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="py-3 font-semibold">Job reference</th>
                      <th className="py-3 font-semibold">Customer</th>
                      <th className="py-3 font-semibold">Mode</th>
                      <th className="py-3 font-semibold">Status</th>
                      <th className="py-3 font-semibold">Created</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentJobs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center">
                          <div className="text-2xl text-slate-300">▤</div>
                          <p className="mt-2 text-sm font-medium text-slate-600">
                            No jobs found
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Newly registered jobs will appear here.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      recentJobs.map((job) => (
                        <tr
                          key={job.id}
                          className="border-b border-slate-100 text-xs text-slate-600"
                        >
                          <td className="py-4 font-semibold text-[#17243a]">
                            {job.jobNumber ||
                              job.jobTitle ||
                              "Untitled job"}
                          </td>

                          <td className="py-4">{job.customerName}</td>

                          <td className="py-4 capitalize">
                            {job.mode} / {job.direction}
                          </td>

                          <td className="py-4">
                            <span
                              className={`rounded-md px-2 py-1 text-[10px] font-semibold capitalize ${statusStyle(job.status)}`}
                            >
                              {formatStatus(job.status)}
                            </span>
                          </td>

                          <td className="py-4 whitespace-nowrap">
                            {formatDate(job.createdAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-[#17243a]">
                Attention Required
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Items that may need your action
              </p>

              <div className="mt-5 rounded-lg border border-dashed border-slate-200 px-4 py-9 text-center">
                <div className="text-2xl text-slate-300">✓</div>

                <p className="mt-2 text-sm font-medium text-slate-600">
                  {metrics.pendingTasks === null
                    ? "Task information unavailable"
                    : metrics.pendingTasks > 0
                      ? `${metrics.pendingTasks} tasks awaiting action`
                      : "No pending tasks"}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Pending workflow tasks are included in this count.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-[#17243a]">
                Operations Modules
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Access the main areas of the RTC Logistics platform.
              </p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["All Jobs", "Central job management", "▤"],
                ["My Work", "Tasks assigned to you", "✓"],
                ["Shipments", "Shipment tracking", "⇄"],
                ["Customers", "Customer information", "♙"],
                ["Quotes & Enquiries", "Commercial enquiries", "◇"],
                ["Documents", "Job-related documents", "▧"],
                ["Finance", "Invoices and expenses", "₹"],
                ["Reports", "Operational analytics", "▥"],
              ].map(([title, description, icon]) => (
                <Link
                  key={title}
                  href={
                    title === "Customers"
                      ? "/dashboard/customers"
                      : "/dashboard"
                  }
                  className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 text-left transition hover:border-[#9aaabe] hover:bg-slate-50"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#f0f3f8] text-lg text-[#344b68]">
                    {icon}
                  </span>

                  <span>
                    <span className="block text-xs font-semibold text-slate-800">
                      {title}
                    </span>

                    <span className="mt-1 block text-[10px] text-slate-500">
                      {description}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <footer className="py-7 text-center text-[11px] text-slate-400">
            RTC Logistics Operations Command Dashboard
          </footer>
        </main>
      </div>
    </div>
  );
}
