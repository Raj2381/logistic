import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import DashboardSidebar from "../../dashboard-sidebar";
import WorkflowTasks from "./workflow-tasks";
import { createClient } from "@/lib/supabase/server";
import FinancialClosure from "./financial-closure";
import OperationalCompletion from "./operational-completion";
export const instant = false;

type Props = {
    params: Promise<{ id: string }>;
};

function formatLabel(value: string | null) {
    if (!value) return "Not specified";

    return value
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function Detail({
    label,
    value,
}: {
    label: string;
    value: string | null;
}) {
    return (
        <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {label}
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-800">
                {value || "—"}
            </p>
        </div>
    );
}

export default async function JobDetailsPage({ params }: Props) {
    const { id } = await params;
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

    // Fetch the job and customer information.
    const { data: job, error } = await supabase
        .from("jobs")
        .select(`
            id,
            job_number,
            job_title,
            customer_id,
            mode,
            direction,
            status,
            incoterm,
            branch,
            origin,
            destination,
            service_description,
            created_at,
            customers (
                company_name
            )
        `)
        .eq("id", id)
        .single();

    if (error) {
        console.error("Job query failed:", error);
        throw new Error(`Job query failed: ${error.message}`);
    }

    if (!job) notFound();

    const customer = Array.isArray(job.customers)
        ? job.customers[0]
        : job.customers;

    // Fetch the active workflow instance for this job.
    const {
        data: workflowInstance,
        error: workflowError,
    } = await supabase
        .from("workflow_instances")
        .select("id, status")
        .eq("job_id", id)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (workflowError) {
        console.error("Workflow query failed:", workflowError);
        throw new Error(
            `Workflow query failed: ${workflowError.message}`
        );
    }

    let workflowTasks: {
        id: string;
        task_code: string;
        title: string;
        description: string | null;
        sequence_number: number;
        status: string;
        priority: string;
        is_mandatory: boolean;
        department_name: string | null;
        assignee_name: string | null;
        waiting_reason: string | null;
        blocker_description: string | null;
    }[] = [];

    // Fetch tasks and their department/assignee names.
    if (workflowInstance) {
        const {
            data: taskRows,
            error: taskError,
        } = await supabase
            .from("workflow_tasks")
            .select(`
                id,
                task_code,
                title,
                description,
                sequence_number,
                status,
                priority,
                is_mandatory,
                department_id,
                assigned_to,
                waiting_reason,
                blocker_description
            `)
            .eq("workflow_instance_id", workflowInstance.id)
            .order("sequence_number", { ascending: true });

        if (taskError) {
            console.error("Workflow tasks query failed:", taskError);
            throw new Error(
                `Workflow tasks query failed: ${taskError.message}`
            );
        }

        const departmentIds = [
            ...new Set(
                (taskRows ?? [])
                    .map((task) => task.department_id)
                    .filter((value): value is string => Boolean(value))
            ),
        ];

        const assigneeIds = [
            ...new Set(
                (taskRows ?? [])
                    .map((task) => task.assigned_to)
                    .filter((value): value is string => Boolean(value))
            ),
        ];

        let departmentMap = new Map<string, string>();
        let assigneeMap = new Map<string, string>();

        if (departmentIds.length > 0) {
            const { data: departments, error: departmentError } =
                await supabase
                    .from("departments")
                    .select("id, name")
                    .in("id", departmentIds);

            if (departmentError) {
                throw new Error(
                    `Department query failed: ${departmentError.message}`
                );
            }

            departmentMap = new Map(
                (departments ?? []).map((department) => [
                    department.id,
                    department.name,
                ])
            );
        }

        if (assigneeIds.length > 0) {
            const { data: employees, error: employeeError } =
                await supabase
                    .from("profiles")
                    .select("id, full_name")
                    .in("id", assigneeIds);

            if (employeeError) {
                throw new Error(
                    `Employee query failed: ${employeeError.message}`
                );
            }

            assigneeMap = new Map(
                (employees ?? []).map((employee) => [
                    employee.id,
                    employee.full_name,
                ])
            );
        }

        workflowTasks = (taskRows ?? []).map((task) => ({
            id: task.id,
            task_code: task.task_code,
            title: task.title,
            description: task.description,
            sequence_number: task.sequence_number,
            status: task.status,
            priority: task.priority,
            is_mandatory: task.is_mandatory,
            department_name: task.department_id
                ? departmentMap.get(task.department_id) ?? null
                : null,
            assignee_name: task.assigned_to
                ? assigneeMap.get(task.assigned_to) ?? null
                : null,
            waiting_reason: task.waiting_reason,
            blocker_description: task.blocker_description,
        }));
    }

    return (
        <div className="min-h-screen bg-slate-50">
            <DashboardSidebar
                fullName={profile.full_name || "User"}
                role={profile.role || "Employee"}
            />

            <main className="min-h-screen lg:pl-[260px]">
                <div className="border-b border-slate-200 bg-white px-6 py-5 lg:px-8">
                    <Link
                        href="/dashboard/jobs"
                        className="text-sm font-medium text-slate-500 hover:text-slate-900"
                    >
                        ← Back to All Jobs
                    </Link>

                    <div className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Job Command Centre
                            </p>
                            <h1 className="mt-2 text-2xl font-bold text-slate-900">
                                {job.job_number}
                            </h1>
                            <p className="mt-1 text-sm text-slate-500">
                                {job.job_title || "Untitled job"}
                            </p>
                        </div>

                        <span className="w-fit rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
                            {formatLabel(job.status)}
                        </span>
                    </div>
                </div>

                <div className="space-y-6 p-6 lg:p-8">
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {[
                            {
                                label: "Transport Mode",
                                value: formatLabel(job.mode),
                            },
                            {
                                label: "Direction",
                                value: formatLabel(job.direction),
                            },
                            {
                                label: "Origin",
                                value: job.origin || "Not specified",
                            },
                            {
                                label: "Destination",
                                value: job.destination || "Not specified",
                            },
                        ].map((item) => (
                            <div
                                key={item.label}
                                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                            >
                                <p className="text-sm text-slate-500">
                                    {item.label}
                                </p>
                                <p className="mt-2 text-xl font-bold text-slate-900">
                                    {item.value}
                                </p>
                            </div>
                        ))}
                    </div>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-lg font-bold text-slate-900">
                            Job Information
                        </h2>

                        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            <Detail label="Job Number" value={job.job_number} />
                            <Detail label="Job Title" value={job.job_title} />
                            <Detail
                                label="Customer"
                                value={customer?.company_name || null}
                            />
                            <Detail label="Transport Mode" value={formatLabel(job.mode)} />
                            <Detail label="Direction" value={formatLabel(job.direction)} />
                            <Detail label="Status" value={formatLabel(job.status)} />
                            <Detail label="Incoterm" value={job.incoterm?.toUpperCase() || null} />
                            <Detail label="Branch" value={job.branch} />
                            <Detail label="Origin" value={job.origin} />
                            <Detail label="Destination" value={job.destination} />
                            <Detail
                                label="Created On"
                                value={
                                    job.created_at
                                        ? job.created_at.slice(0, 10).split("-").reverse().join("/")
                                        : "—"
                                }
                            />
                        </div>

                        <div className="mt-6 border-t border-slate-100 pt-6">
                            <Detail
                                label="Service Description"
                                value={job.service_description}
                            />
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-lg font-bold text-slate-900">
                            Customer Information
                        </h2>

                        {customer ? (
                            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                <Detail
                                    label="Company"
                                    value={customer.company_name}
                                />
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-slate-500">
                                Customer information is unavailable.
                            </p>
                        )}
                    </section>

                    {workflowInstance ? (
                        <WorkflowTasks tasks={workflowTasks} />
                    ) : (
                        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6">
                            <h2 className="text-lg font-bold text-slate-900">
                                Operational Workspace
                            </h2>
                            <p className="mt-2 text-sm text-slate-500">
                                No active workflow is currently assigned to this job.
                            </p>
                        </section>
                    )}
                    <OperationalCompletion
                        jobId={job.id}
                        jobStatus={job.status}
                        workflowStatus={workflowInstance?.status ?? null}
                        totalTasks={workflowTasks.length}
                        incompleteMandatoryTasks={
                            workflowTasks.filter(
                                (task) =>
                                    task.is_mandatory &&
                                    !["completed", "waived"].includes(task.status)
                            ).length
                        }
                        role={profile.role || "Employee"}
                    />

                    <FinancialClosure
                        jobId={job.id}
                        jobStatus={job.status}
                        role={profile.role || "Employee"}
                    />
                </div>
            </main>
        </div>
    );
}
