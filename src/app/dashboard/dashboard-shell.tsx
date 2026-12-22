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
  isReturningUser: boolean;
  email: string;
  role: string;
  metrics: DashboardMetrics;
  recentJobs: RecentJob[];
  dataErrors: string[];
};

const metricDefinitions = [
  {
    key: "totalJobs",
    label: "Total jobs",
    description: "All registered jobs",
    icon: "▤",
    color: "text-blue-700",
    background: "bg-blue-50",
    href: "/dashboard/jobs",
  },
  {
    key: "activeShipments",
    label: "Active shipments",
    description: "Currently operational",
    icon: "⇄",
    color: "text-indigo-700",
    background: "bg-indigo-50",
    href: "/dashboard/jobs",
  },
  {
    key: "pendingTasks",
    label: "Pending tasks",
    description: "Awaiting team action",
    icon: "◷",
    color: "text-amber-700",
    background: "bg-amber-50",
    href: "/dashboard/my-work",
  },
  {
    key: "delayedShipments",
    label: "Delayed shipments",
    description: "Delayed milestones",
    icon: "⚑",
    color: "text-rose-700",
    background: "bg-rose-50",
    href: "/dashboard/jobs",
  },
] as const;

const modules = [
  {
    title: "All Jobs",
    description: "Manage every logistics job",
    icon: "▤",
    href: "/dashboard/jobs",
    color: "bg-blue-50 text-blue-700",
  },
  {
    title: "My Work",
    description: "Your assigned tasks",
    icon: "✓",
    href: "/dashboard/my-work",
    color: "bg-emerald-50 text-emerald-700",
  },
  {
    title: "Operations Board",
    description: "Monitor workflow progress",
    icon: "▥",
    href: "/dashboard/kanban",
    color: "bg-violet-50 text-violet-700",
  },
  {
    title: "Customers",
    description: "Customer records and details",
    icon: "♙",
    href: "/dashboard/customers",
    color: "bg-cyan-50 text-cyan-700",
  },
  {
    title: "Quotes & Enquiries",
    description: "Commercial enquiries and quotes",
    icon: "◇",
    href: "/dashboard/quotations",
    color: "bg-orange-50 text-orange-700",
  },
  {
    title: "Documents",
    description: "Manage shipment documents",
    icon: "▧",
    href: "/dashboard/documents",
    color: "bg-sky-50 text-sky-700",
  },
  {
    title: "Finance",
    description: "Invoices and financial records",
    icon: "₹",
    href: "/dashboard/finance",
    color: "bg-emerald-50 text-emerald-700",
  },
  {
    title: "Communications",
    description: "Operational communication records",
    icon: "✉",
    href: "/dashboard/communications",
    color: "bg-pink-50 text-pink-700",
  },
  {
    title: "Workflow Templates",
    description: "Configure operational workflows",
    icon: "⟳",
    href: "/dashboard/workflows",
    color: "bg-indigo-50 text-indigo-700",
  },
  {
    title: "Reports & Analytics",
    description: "Operational performance insights",
    icon: "▦",
    href: "/dashboard/reports",
    color: "bg-amber-50 text-amber-700",
  },
  {
    title: "Administration",
    description: "System and employee management",
    icon: "⚙",
    href: "/dashboard/admin",
    color: "bg-slate-100 text-slate-700",
  },
];

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusStyle(status: string) {
  if (
    ["completed", "delivered", "financially_closed", "operationally_completed"].includes(status)
  ) {
    return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100";
  }

  if (
    ["on_hold", "pending_approval", "awaiting_financial_reconciliation"].includes(status)
  ) {
    return "bg-amber-50 text-amber-700 ring-1 ring-amber-100";
  }

  if (["cancelled", "archived"].includes(status)) {
    return "bg-slate-100 text-slate-500 ring-1 ring-slate-200";
  }

  return "bg-blue-50 text-blue-700 ring-1 ring-blue-100";
}

export default function DashboardShell({
  fullName,
  isReturningUser,
  email,
  role,
  metrics,
  recentJobs,
  dataErrors,
}: DashboardShellProps) {
  const firstName = fullName.trim().split(/\s+/)[0] || "there";

  const attentionCount =
    (metrics.pendingTasks ?? 0) + (metrics.delayedShipments ?? 0);

  return (
    <div className="min-h-screen bg-[#f4f6fa] text-[#17243a]">
      <DashboardSidebar fullName={fullName} role={role} />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-7">
          <div className="flex items-center gap-3 pl-12 lg:pl-0">
            <div>
              <p className="text-sm font-bold tracking-tight text-[#17243a]">
                Operations overview
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                RTC Logistics <span className="px-1">/</span> Dashboard
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-800">
                {fullName}
              </p>
              <p className="mt-1 text-[10px] capitalize text-slate-400">
                {formatLabel(role)}
              </p>
            </div>

            <div
              title={email}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-[#edf1f7] text-sm font-bold text-[#263b55]"
            >
              {firstName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1700px] space-y-6 p-4 sm:p-6 xl:p-8">
          {/* Welcome */}
          <section className="relative overflow-hidden rounded-2xl bg-[#172c49] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9">
            <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border-[38px] border-white/[0.045]" />
            <div className="pointer-events-none absolute -bottom-36 right-44 h-72 w-72 rounded-full border-[38px] border-white/[0.035]" />

            <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[1.7px] text-blue-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Operations command centre
                </div>

                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {isReturningUser ? "Welcome back" : "Welcome"}, {firstName}
                </h1>

                <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/75">
                  Your logistics operations at a glance. Monitor jobs, track
                  workflow progress and keep every department moving.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard/jobs"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-[#172c49] shadow-sm transition hover:bg-blue-50"
                >
                  View all jobs <span>→</span>
                </Link>

                <Link
                  href="/dashboard/my-work"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15"
                >
                  My tasks <span>↗</span>
                </Link>
              </div>
            </div>
          </section>

          {dataErrors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
              <strong>Some information could not be loaded.</strong>{" "}
              Affected sections: {dataErrors.join(", ")}. Check the server logs
              for details.
            </div>
          )}

          {/* KPI cards */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#17243a]">
                  Operational snapshot
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  Key indicators from your live operations data
                </p>
              </div>
              <span className="hidden items-center gap-1.5 text-[10px] font-medium text-emerald-700 sm:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live data
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {metricDefinitions.map((metric) => {
                const value = metrics[metric.key];

                return (
                  <Link
                    key={metric.key}
                    href={metric.href}
                    className="group rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,0.025)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          {metric.label}
                        </p>
                        <p className="mt-3 text-3xl font-bold tracking-tight text-[#17243a]">
                          {value === null ? "—" : value.toLocaleString("en-IN")}
                        </p>
                      </div>

                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${metric.background} ${metric.color}`}
                      >
                        {metric.icon}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <p className="text-[11px] text-slate-400">
                        {metric.description}
                      </p>
                      <span className="text-sm text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-600">
                        →
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Main content */}
          <section className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
            {/* Recent jobs */}
            <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.025)]">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-sm font-bold text-[#17243a]">
                    Recent jobs
                  </h2>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Latest jobs registered across operations
                  </p>
                </div>

                <Link
                  href="/dashboard/jobs"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  View all <span className="ml-1">→</span>
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[9px] font-semibold uppercase tracking-[1.1px] text-slate-400">
                      <th className="px-5 py-3 sm:px-6">Job reference</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Transport</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Created</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentJobs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-14 text-center">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 text-xl text-slate-300">
                            ▤
                          </div>
                          <p className="mt-3 text-xs font-semibold text-slate-700">
                            No jobs found
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Jobs created in the system will appear here.
                          </p>
                          <Link
                            href="/dashboard/jobs"
                            className="mt-4 inline-flex text-xs font-semibold text-blue-700 hover:text-blue-800"
                          >
                            Open job management →
                          </Link>
                        </td>
                      </tr>
                    ) : (
                      recentJobs.map((job) => (
                        <tr
                          key={job.id}
                          className="border-b border-slate-50 text-[11px] text-slate-600 transition last:border-0 hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-4 sm:px-6">
                            <Link
                              href={`/dashboard/jobs/${job.id}`}
                              className="font-bold text-[#203b5d] hover:text-blue-700"
                            >
                              {job.jobNumber || job.jobTitle || "Untitled job"}
                            </Link>
                            {job.jobTitle && job.jobNumber && (
                              <p className="mt-1 max-w-[170px] truncate text-[10px] text-slate-400">
                                {job.jobTitle}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-4 font-medium text-slate-600">
                            {job.customerName}
                          </td>

                          <td className="px-4 py-4">
                            <span className="font-semibold capitalize text-slate-700">
                              {formatLabel(job.mode)}
                            </span>
                            <p className="mt-1 text-[10px] capitalize text-slate-400">
                              {formatLabel(job.direction)}
                            </p>
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-md px-2 py-1 text-[9px] font-semibold capitalize ${statusStyle(job.status)}`}
                            >
                              {formatLabel(job.status)}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-slate-400">
                            {formatDate(job.createdAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3 sm:px-6">
                <span className="text-[10px] text-slate-400">
                  Showing {recentJobs.length} latest{" "}
                  {recentJobs.length === 1 ? "job" : "jobs"}
                </span>
                <span className="text-[10px] font-medium text-emerald-700">
                  ● Connected to Supabase
                </span>
              </div>
            </div>

            {/* Attention panel */}
            <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,0.025)] sm:p-6">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#17243a]">
                    Attention required
                  </h2>
                  {attentionCount > 0 && (
                    <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700">
                      {attentionCount} items
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Operational items that may need follow-up
                </p>
              </div>

              <div className="mt-5 space-y-3">
                <Link
                  href="/dashboard/my-work"
                  className="flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-4 transition hover:bg-amber-50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-lg text-amber-700">
                    ◷
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-800">
                      Pending workflow tasks
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Tasks not yet completed
                    </p>
                  </div>
                  <span className="text-lg font-bold text-amber-700">
                    {metrics.pendingTasks === null ? "—" : metrics.pendingTasks}
                  </span>
                </Link>

                <Link
                  href="/dashboard/jobs"
                  className="flex items-center gap-3 rounded-xl border border-rose-100 bg-rose-50/60 p-4 transition hover:bg-rose-50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-lg text-rose-700">
                    ⚑
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-800">
                      Delayed shipments
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Delayed operational milestones
                    </p>
                  </div>
                  <span className="text-lg font-bold text-rose-700">
                    {metrics.delayedShipments === null
                      ? "—"
                      : metrics.delayedShipments}
                  </span>
                </Link>
              </div>

              <div className="mt-5 rounded-lg border border-slate-100 bg-slate-50 p-4">
                <p className="text-[11px] font-semibold text-slate-700">
                  Operations status
                </p>
                <p className="mt-1.5 text-[10px] leading-5 text-slate-500">
                  {attentionCount > 0
                    ? "Review pending tasks and delayed milestones to keep shipments moving."
                    : metrics.pendingTasks === null ||
                        metrics.delayedShipments === null
                      ? "Some operational indicators are currently unavailable."
                      : "No pending tasks or delayed milestones are currently reported."}
                </p>
              </div>

              <Link
                href="/dashboard/reports"
                className="mt-4 flex items-center justify-between text-[11px] font-semibold text-blue-700 hover:text-blue-800"
              >
                View operational reports <span>→</span>
              </Link>
            </div>
          </section>

          {/* Modules */}
          <section>
            <div className="mb-4 flex items-end justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#17243a]">
                  Operations modules
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  Access the tools and departments across your logistics
                  workspace
                </p>
              </div>
              <span className="hidden text-[10px] text-slate-400 sm:block">
                {modules.length} modules
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {modules.map((module) => (
                <Link
                  key={module.title}
                  href={module.href}
                  className="group flex min-h-[94px] items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.02)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${module.color}`}
                  >
                    {module.icon}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-slate-800 transition group-hover:text-blue-800">
                      {module.title}
                    </span>
                    <span className="mt-1 block text-[10px] leading-4 text-slate-400">
                      {module.description}
                    </span>
                  </span>

                  <span className="text-sm text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-600">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <footer className="flex flex-col items-center justify-between gap-2 border-t border-slate-200/80 py-5 text-[10px] text-slate-400 sm:flex-row">
            <span>RTC Logistics · Operations Command Dashboard</span>
            <span>Authorized workspace · {formatLabel(role)}</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
