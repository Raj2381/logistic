import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";

export const instant = false;

export const metadata = {
  title: "Workflow Templates | RTC Logistics",
};

const workflowLabels: Record<string, string> = {
  "sea-import": "Sea Import",
  "sea-export": "Sea Export",
  "air-import": "Air Import",
  "air-export": "Air Export",
};

function formatLabel(value: string | null | undefined) {
  if (!value) return "Unassigned";
  return value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function WorkflowsPage() {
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

  if (!profile?.is_active) redirect("/login");

  const { data: templates, error } = await supabase
    .from("workflow_templates")
    .select("id, name, mode, direction, version, is_active")
    .order("name");

  let templateTasks: {
    id: string;
    template_id: string;
    task_code: string;
    title: string;
    department_id: string | null;
    default_assignee_role: string | null;
    sequence_number: number;
    priority: string;
    is_mandatory: boolean;
  }[] = [];

  let departments = new Map<string, string>();
  let loadError = error?.message ?? null;

  if (!loadError && templates?.length) {
    const { data: rows, error: taskError } = await supabase
      .from("workflow_template_tasks")
      .select(
        "id, template_id, task_code, title, department_id, default_assignee_role, sequence_number, priority, is_mandatory"
      )
      .in("template_id", templates.map((template) => template.id))
      .order("sequence_number");

    if (taskError) {
      loadError = taskError.message;
    } else {
      templateTasks = rows ?? [];

      const departmentIds = [
        ...new Set(
          templateTasks
            .map((task) => task.department_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      if (departmentIds.length) {
        const { data: departmentRows, error: departmentError } =
          await supabase
            .from("departments")
            .select("id, name")
            .in("id", departmentIds);

        if (departmentError) {
          loadError = departmentError.message;
        } else {
          departments = new Map(
            (departmentRows ?? []).map((department) => [
              department.id,
              department.name,
            ])
          );
        }
      }
    }
  }

  const totalTasks = templateTasks.length;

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
              Workflow Templates
            </h1>
            <p className="text-xs text-slate-500">
              Operational process definitions and task responsibilities
            </p>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] space-y-6 p-6">
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">Workflow templates</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {templates?.length ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">Defined operational tasks</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {totalTasks}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">Active templates</p>
              <p className="mt-2 text-3xl font-bold text-emerald-700">
                {templates?.filter((template) => template.is_active).length ?? 0}
              </p>
            </div>
          </section>

          {loadError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              Unable to load workflow definitions: {loadError}
              <p className="mt-1 text-xs">
                Apply the workflow-template database migration before using
                this page.
              </p>
            </div>
          )}

          {!loadError && (!templates || templates.length === 0) && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <h2 className="font-semibold text-slate-800">
                No workflow templates found
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                The operational templates will appear here after the database
                migration is applied.
              </p>
            </div>
          )}

          <div className="grid gap-6 xl:grid-cols-2">
            {(templates ?? []).map((template) => {
              const tasks = templateTasks
                .filter((task) => task.template_id === template.id)
                .sort((a, b) => a.sequence_number - b.sequence_number);

              const key = `${template.mode}-${template.direction}`;
              const completedLabel =
                workflowLabels[key] ?? template.name;

              return (
                <section
                  key={template.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">
                          {completedLabel}
                        </h2>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            template.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {template.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        {formatLabel(template.mode)} /{" "}
                        {formatLabel(template.direction)} · Version{" "}
                        {template.version}
                      </p>
                    </div>

                    <div className="rounded-lg bg-blue-50 px-3 py-2 text-right">
                      <p className="text-xl font-bold text-blue-700">
                        {tasks.length}
                      </p>
                      <p className="text-xs text-blue-600">Tasks</p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {tasks.map((task, index) => (
                      <div
                        key={task.id}
                        className="flex gap-3 px-5 py-4"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                          {index + 1}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-400">
                              {task.task_code}
                            </span>
                            {task.is_mandatory && (
                              <span className="text-[10px] font-medium uppercase tracking-wide text-red-600">
                                Mandatory
                              </span>
                            )}
                          </div>

                          <h3 className="mt-1 text-sm font-semibold text-slate-800">
                            {task.title}
                          </h3>

                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                            <span>
                              Department:{" "}
                              {task.department_id
                                ? departments.get(task.department_id) ??
                                  "Unassigned"
                                : "Unassigned"}
                            </span>
                            <span>
                              Responsible role:{" "}
                              {formatLabel(task.default_assignee_role)}
                            </span>
                            <span>
                              Priority: {formatLabel(task.priority)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}

                    {tasks.length === 0 && (
                      <p className="p-5 text-sm text-slate-500">
                        No task definitions are configured for this template.
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
}
