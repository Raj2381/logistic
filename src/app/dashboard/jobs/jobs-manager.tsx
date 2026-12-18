
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createJob, updateJob } from "./actions";

type Job = {
  id: string;
  job_number: string;
  customer_id: string;
  job_title: string | null;
  mode: string;
  direction: string;
  status: string;
  incoterm: string | null;
  branch: string | null;
  origin: string | null;
  destination: string | null;
  assigned_to: string | null;
  service_description: string | null;
  created_at: string;
  customers: { company_name: string }[] | null;
};

type Customer = {
  id: string;
  company_name: string;
};

type Employee = {
  id: string;
  full_name: string;
};

type Props = {
  jobs: Job[];
  customers: Customer[];
  employees: Employee[];
};

const statuses = [
  "enquiry",
  "quoted",
  "pending_approval",
  "confirmed",
  "in_progress",
  "on_hold",
  "delivered",
  "archived",
  "cancelled",
];

const modes = ["sea", "air", "road", "multimodal"];
const directions = ["import", "export", "cross_trade", "domestic"];

const statusStyles: Record<string, string> = {
  enquiry: "bg-slate-100 text-slate-700",
  quoted: "bg-blue-100 text-blue-700",
  pending_approval: "bg-amber-100 text-amber-700",
  confirmed: "bg-cyan-100 text-cyan-700",
  in_progress: "bg-indigo-100 text-indigo-700",
  on_hold: "bg-orange-100 text-orange-700",
  delivered: "bg-green-100 text-green-700",
  operationally_completed: "bg-emerald-100 text-emerald-700",
  awaiting_financial_reconciliation: "bg-purple-100 text-purple-700",
  financially_closed: "bg-green-100 text-green-800",
  archived: "bg-gray-100 text-gray-600",
  cancelled: "bg-red-100 text-red-700",
};

function label(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function JobForm({
  job,
  customers,
  employees,
  onClose,
}: {
  job?: Job;
  customers: Customer[];
  employees: Employee[];
  onClose: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(formData: FormData) {
    setPending(true);
    setMessage("");
    setSuccess(false);

    try {
      const result = job
        ? await updateJob(job.id, formData)
        : await createJob(formData);

      setMessage(result.message);
      setSuccess(result.success);

      if (result.success) {
        window.location.reload();
      }
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {job ? "Edit Job" : "Create New Job"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter the shipment job information.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <form action={handleSubmit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Job Number *">
              <input
                name="job_number"
                required
                defaultValue={job?.job_number || ""}
                placeholder="RTC-2026-001"
                className="field"
              />
            </Field>

            <Field label="Customer *">
              <select
                name="customer_id"
                required
                defaultValue={job?.customer_id || ""}
                className="field"
              >
                <option value="">Select customer</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.company_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Job Title">
              <input
                name="job_title"
                defaultValue={job?.job_title || ""}
                placeholder="Import shipment"
                className="field"
              />
            </Field>

            <Field label="Transport Mode *">
              <select
                name="mode"
                required
                defaultValue={job?.mode || "sea"}
                className="field"
              >
                {modes.map((mode) => (
                  <option key={mode} value={mode}>
                    {label(mode)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Direction *">
              <select
                name="direction"
                required
                defaultValue={job?.direction || "import"}
                className="field"
              >
                {directions.map((direction) => (
                  <option key={direction} value={direction}>
                    {label(direction)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Status *">
              <select
                name="status"
                required
                defaultValue={job?.status || "enquiry"}
                className="field"
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {label(status)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Incoterm">
              <input
                name="incoterm"
                defaultValue={job?.incoterm || ""}
                placeholder="FOB, CIF, EXW..."
                className="field"
              />
            </Field>

            <Field label="Branch">
              <input
                name="branch"
                defaultValue={job?.branch || ""}
                placeholder="Mumbai"
                className="field"
              />
            </Field>

            <Field label="Origin">
              <input
                name="origin"
                defaultValue={job?.origin || ""}
                placeholder="Shanghai"
                className="field"
              />
            </Field>

            <Field label="Destination">
              <input
                name="destination"
                defaultValue={job?.destination || ""}
                placeholder="Mumbai"
                className="field"
              />
            </Field>

            <Field label="Assigned Employee">
              <select
                name="assigned_to"
                defaultValue={job?.assigned_to || ""}
                className="field"
              >
                <option value="">Unassigned</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.full_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Service Description">
              <input
                name="service_description"
                defaultValue={job?.service_description || ""}
                placeholder="Customs clearance and delivery"
                className="field"
              />
            </Field>
          </div>

          {message && (
            <p
              className={`rounded-lg p-3 text-sm ${
                success
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {message}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-[#c91f35] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {pending
                ? "Saving..."
                : job
                  ? "Save Changes"
                  : "Create Job"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <div className="mt-2">{children}</div>
    </label>
  );
}

export default function JobsManager({
  jobs,
  customers,
  employees,
}: Props) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [directionFilter, setDirectionFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | undefined>();

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const term = search.toLowerCase();

      const matchesSearch =
        job.job_number.toLowerCase().includes(term) ||
        (job.job_title || "").toLowerCase().includes(term) ||
        (job.customers?.[0]?.company_name || "")
          .toLowerCase()
          .includes(term);

      return (
        matchesSearch &&
        (statusFilter === "all" || job.status === statusFilter) &&
        (modeFilter === "all" || job.mode === modeFilter) &&
        (directionFilter === "all" || job.direction === directionFilter)
      );
    });
  }, [jobs, search, statusFilter, modeFilter, directionFilter]);

  const openEdit = (job: Job) => {
    setEditingJob(job);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingJob(undefined);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Jobs Overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage and monitor all logistics jobs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingJob(undefined);
            setShowForm(true);
          }}
          className="rounded-xl bg-[#c91f35] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#a7192b]"
        >
          + Create New Job
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { title: "Total Jobs", value: jobs.length },
          {
            title: "In Progress",
            value: jobs.filter((j) => j.status === "in_progress").length,
          },
          {
            title: "Delivered",
            value: jobs.filter((j) => j.status === "delivered").length,
          },
          {
            title: "On Hold",
            value: jobs.filter((j) => j.status === "on_hold").length,
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{item.title}</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job, title or customer..."
            className="field"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="field"
          >
            <option value="all">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {label(status)}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="field"
          >
            <option value="all">All modes</option>
            {modes.map((mode) => (
              <option key={mode} value={mode}>
                {label(mode)}
              </option>
            ))}
          </select>

          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value)}
            className="field"
          >
            <option value="all">All directions</option>
            {directions.map((direction) => (
              <option key={direction} value={direction}>
                {label(direction)}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-4">Job Number</th>
                <th className="px-4 py-4">Customer</th>
                <th className="px-4 py-4">Mode / Direction</th>
                <th className="px-4 py-4">Route</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">Created</th>
                <th className="px-4 py-4">Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredJobs.map((job) => (
                <tr
                  key={job.id}
                  className="border-b border-slate-100 hover:bg-slate-50"
                >
                  <td className="px-4 py-4">
                    <Link
                      href={`/dashboard/jobs/${job.id}`}
                      className="font-semibold text-blue-700 hover:underline"
                    >
                      {job.job_number}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {job.job_title || "Untitled job"}
                    </p>
                  </td>

                  <td className="px-4 py-4 font-medium text-slate-700">
                    {job.customers?.[0]?.company_name || "Unknown"}
                  </td>

                  <td className="px-4 py-4">
                    <p>{label(job.mode)}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {label(job.direction)}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {job.origin || "—"} → {job.destination || "—"}
                  </td>

                  <td className="px-4 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        statusStyles[job.status] ||
                        "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {label(job.status)}
                    </span>
                  </td>

                  <td className="px-4 py-4 text-slate-500">
                    {new Date(job.created_at).toLocaleDateString("en-IN")}
                  </td>

                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => openEdit(job)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}

              {filteredJobs.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-14 text-center text-slate-500"
                  >
                    No jobs found. Create your first job to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 text-xs text-slate-500">
          Showing {filteredJobs.length} of {jobs.length} jobs
        </div>
      </div>

      {showForm && (
        <JobForm
          job={editingJob}
          customers={customers}
          employees={employees}
          onClose={closeForm}
        />
      )}
    </div>
  );
}
