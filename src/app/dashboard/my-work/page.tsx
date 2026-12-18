
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import MyWorkManager from "./my-work-manager";

export const instant = false;

export const metadata = {
  title: "My Work | RTC Logistics",
};

export default async function MyWorkPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    redirect("/login?error=Your%20employee%20account%20is%20not%20active");
  }

  const { data: taskRows, error: taskError } = await supabase
    .from("workflow_tasks")
    .select(`
      id,
      workflow_instance_id,
      task_code,
      title,
      description,
      sequence_number,
      status,
      priority,
      due_at,
      waiting_reason,
      blocker_description,
      department_id
    `)
    .eq("assigned_to", user.id)
    .order("created_at", { ascending: false });

  let tasks: {
    id: string;
    workflow_instance_id: string;
    task_code: string;
    title: string;
    description: string | null;
    sequence_number: number;
    status: string;
    priority: string;
    due_at: string | null;
    waiting_reason: string | null;
    blocker_description: string | null;
    job_number: string;
    department_name: string | null;
  }[] = [];

  if (!taskError && taskRows && taskRows.length > 0) {
    const instanceIds = [
      ...new Set(taskRows.map((task) => task.workflow_instance_id)),
    ];

    const departmentIds = [
      ...new Set(
        taskRows
          .map((task) => task.department_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    const { data: instances, error: instanceError } = await supabase
      .from("workflow_instances")
      .select("id, job_id")
      .in("id", instanceIds);

    if (instanceError) {
      throw new Error(`Workflow lookup failed: ${instanceError.message}`);
    }

    const jobIds = [
      ...new Set((instances ?? []).map((instance) => instance.job_id)),
    ];

    const { data: jobs, error: jobError } = jobIds.length
      ? await supabase
          .from("jobs")
          .select("id, job_number")
          .in("id", jobIds)
      : { data: [], error: null };

    if (jobError) {
      throw new Error(`Job lookup failed: ${jobError.message}`);
    }

    const { data: departments, error: departmentError } =
      departmentIds.length
        ? await supabase
            .from("departments")
            .select("id, name")
            .in("id", departmentIds)
        : { data: [], error: null };

    if (departmentError) {
      throw new Error(
        `Department lookup failed: ${departmentError.message}`
      );
    }

    const jobMap = new Map(
      (jobs ?? []).map((job) => [job.id, job.job_number])
    );

    const instanceMap = new Map(
      (instances ?? []).map((instance) => [instance.id, instance.job_id])
    );

    const departmentMap = new Map(
      (departments ?? []).map((department) => [
        department.id,
        department.name,
      ])
    );

    tasks = taskRows.map((task) => {
      const jobId = instanceMap.get(task.workflow_instance_id);

      return {
        ...task,
        job_number: jobId ? jobMap.get(jobId) ?? "Unknown job" : "Unknown job",
        department_name: task.department_id
          ? departmentMap.get(task.department_id) ?? null
          : null,
      };
    });
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <DashboardSidebar
        fullName={profile.full_name || "Employee"}
        role={profile.role}
      />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center border-b border-slate-200 bg-white px-4 sm:px-7">
          <div className="pl-12 lg:pl-0">
            <h1 className="text-lg font-bold text-[#17243a]">
              My Work
            </h1>
            <p className="text-xs text-slate-500">
              RTC Logistics / Overview / My Work
            </p>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] p-4 sm:p-7">
          <MyWorkManager
            tasks={tasks}
            employeeName={profile.full_name || "Employee"}
            loadError={
              taskError
                ? "Unable to load assigned tasks. Please refresh the page."
                : null
            }
          />
        </main>
      </div>
    </div>
  );
}
