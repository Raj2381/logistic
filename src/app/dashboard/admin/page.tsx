
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";

export const instant = false;

export const metadata = {
  title: "Administration | RTC Logistics",
};

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  management: "Management",
  operations_manager: "Operations Manager",
  department_head: "Department Head",
  operations_employee: "Operations Employee",
  accounts_employee: "Accounts Employee",
};

function SummaryCard({
  title,
  value,
  description,
}: {
  title: string;
  value: number;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default async function AdminPage() {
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

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  const { data: employees, error: employeesError } = await supabase
    .from("profiles")
    .select(`
      id,
      full_name,
      email,
      role,
      is_active,
      created_at,
      department_id,
      departments (
        name
      )
    `)
    .order("full_name", { ascending: true });

  if (employeesError) {
    console.error("Administration employee query failed:", employeesError);
    throw new Error("Unable to load employee directory.");
  }

  const employeeList = employees || [];
  const activeCount = employeeList.filter((employee) => employee.is_active).length;
  const inactiveCount = employeeList.length - activeCount;

  const roleCounts = Object.entries(ROLE_LABELS).map(([role, title]) => ({
    role,
    title,
    count: employeeList.filter((employee) => employee.role === role).length,
  }));

  const departmentCounts = new Map<string, number>();

  employeeList.forEach((employee) => {
    const departmentName =
      (employee.departments as unknown as { name: string } | null)?.name ||
      "Unassigned";

    departmentCounts.set(
      departmentName,
      (departmentCounts.get(departmentName) || 0) + 1
    );
  });

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <DashboardSidebar
        fullName={profile.full_name || "Employee"}
        role={profile.role}
      />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center border-b border-slate-200 bg-white px-4 sm:px-7">
          <div className="pl-12 lg:pl-0">
            <h1 className="text-lg font-bold text-slate-900">
              Administration
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              RTC Logistics / Business Management / Administration
            </p>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] space-y-7 p-4 sm:p-7">
          <section>
            <h2 className="text-base font-bold text-slate-900">
              Employee Overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Workforce accounts and access-role overview.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <SummaryCard
                title="Total Employees"
                value={employeeList.length}
                description="Registered employee profiles"
              />
              <SummaryCard
                title="Active Employees"
                value={activeCount}
                description="Accounts currently marked active"
              />
              <SummaryCard
                title="Inactive Employees"
                value={inactiveCount}
                description="Accounts currently marked inactive"
              />
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">Role Distribution</h2>
              <p className="mt-1 text-xs text-slate-500">
                Employee accounts grouped by assigned role.
              </p>

              <div className="mt-5 space-y-4">
                {roleCounts.map((item) => (
                  <div key={item.role}>
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <span className="text-slate-700">{item.title}</span>
                      <span className="font-semibold text-slate-900">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{
                          width: `${
                            employeeList.length
                              ? (item.count / employeeList.length) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">
                Department Distribution
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Employee accounts grouped by department.
              </p>

              <div className="mt-5 space-y-3">
                {Array.from(departmentCounts.entries()).map(
                  ([department, count]) => (
                    <div
                      key={department}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3"
                    >
                      <span className="text-sm text-slate-700">
                        {department}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {count}
                      </span>
                    </div>
                  )
                )}
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <h2 className="font-bold text-slate-900">Employee Directory</h2>
              <p className="mt-1 text-xs text-slate-500">
                Registered accounts, assigned roles, and account status.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Employee</th>
                    <th className="px-5 py-3 font-semibold">Department</th>
                    <th className="px-5 py-3 font-semibold">Role</th>
                    <th className="px-5 py-3 font-semibold">Account Status</th>
                    <th className="px-5 py-3 font-semibold">Created</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {employeeList.map((employee) => {
                    const departmentName =
                      (
                        employee.departments as unknown as
                          | { name: string }
                          | null
                      )?.name || "Unassigned";

                    return (
                      <tr key={employee.id}>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {employee.full_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {employee.email || "No email recorded"}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {departmentName}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {ROLE_LABELS[employee.role] || employee.role}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              employee.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {employee.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                          {new Intl.DateTimeFormat("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            timeZone: "UTC",
                          }).format(new Date(employee.created_at))}
                        </td>
                      </tr>
                    );
                  })}

                  {employeeList.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-slate-500"
                      >
                        No employee profiles found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <p className="text-xs text-slate-400">
            Employee administration is currently read-only. Account and role
            changes are not available from this page.
          </p>
        </main>
      </div>
    </div>
  );
}
