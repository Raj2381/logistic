
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import KanbanBoard from "./kanban-board";

export const instant = false;

export const metadata = {
    title: "Kanban Board | RTC Logistics",
};

export default async function KanbanPage() {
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

    const { data: instances, error: instanceError } = await supabase
        .from("workflow_instances")
        .select("id, job_id")
        .eq("status", "active");

    let tasks: {
        id: string;
        task_code: string;
        title: string;
        description: string | null;
        status: string;
        priority: string;
        due_at: string | null;
        assigned_to: string | null;
        department_name: string | null;
        job_number: string;
    }[] = [];

    let loadError: string | null = instanceError?.message ?? null;

    if (!loadError && instances && instances.length > 0) {
        const instanceIds = instances.map((instance) => instance.id);
        const jobIds = [...new Set(instances.map((instance) => instance.job_id))];

        const [
            { data: taskRows, error: taskError },
            { data: jobRows, error: jobError },
            { data: departmentRows, error: departmentError },
        ] = await Promise.all([
            supabase
                .from("workflow_tasks")
                .select(
                    "id, workflow_instance_id, task_code, title, description, status, priority, due_at, assigned_to, department_id"
                )
                .in("workflow_instance_id", instanceIds)
                .order("sequence_number", { ascending: true }),

            supabase
                .from("jobs")
                .select("id, job_number")
                .in("id", jobIds),

            supabase
                .from("departments")
                .select("id, name"),
        ]);

        loadError =
            taskError?.message ??
            jobError?.message ??
            departmentError?.message ??
            null;

        if (!loadError) {
            const jobMap = new Map(
                (jobRows ?? []).map((job) => [job.id, job.job_number])
            );

            const departmentMap = new Map(
                (departmentRows ?? []).map((department) => [
                    department.id,
                    department.name,
                ])
            );

            const instanceJobMap = new Map(
                instances.map((instance) => [instance.id, instance.job_id])
            );

            tasks = (taskRows ?? []).map((task) => {
                const instanceJobId = instances.find((instance) => {
                    return instance.id === task.workflow_instance_id;
                })?.job_id;

                return {
                    id: task.id,
                    task_code: task.task_code,
                    title: task.title,
                    description: task.description,
                    status: task.status,
                    priority: task.priority,
                    due_at: task.due_at,
                    assigned_to: task.assigned_to,
                    department_name: task.department_id
                        ? departmentMap.get(task.department_id) ?? null
                        : null,
                    job_number: instanceJobId
                        ? jobMap.get(instanceJobId) ?? "Unknown job"
                        : "Unknown job",
                };
            });
        }
    }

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
                            Kanban Board
                        </h1>
                        <p className="text-xs text-slate-500">
                            Live operational workflow tasks
                        </p>
                    </div>
                </header>

                <main className="p-6">
                    <KanbanBoard tasks={tasks} loadError={loadError} />
                </main>
            </div>
        </div>
    );
}
