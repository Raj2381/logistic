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
        default_assignee_role: string | null;
        department_name: string | null;
        assignee_name: string | null;
        blocked_by: {
            task_code: string;
            title: string;
            status: string;
        }[];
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

        const taskIds = (taskRows ?? []).map((task) => task.id);

        const { data: dependencyRows, error: dependencyError } =
            taskIds.length > 0
                ? await supabase
                    .from("task_dependencies")
                    .select("predecessor_task_id, successor_task_id")
                    .in("successor_task_id", taskIds)
                : { data: [], error: null };

        if (dependencyError) {
            throw new Error(
                `Workflow dependency query failed: ${dependencyError.message}`
            );
        }

        const taskById = new Map(
            (taskRows ?? []).map((task) => [task.id, task])
        );

        const blockedByMap = new Map<
            string,
            { task_code: string; title: string; status: string }[]
        >();

        for (const dependency of dependencyRows ?? []) {
            const predecessor = taskById.get(dependency.predecessor_task_id);

            if (!predecessor || predecessor.status === "completed") {
                continue;
            }

            const current = blockedByMap.get(dependency.successor_task_id) ?? [];

            current.push({
                task_code: predecessor.task_code,
                title: predecessor.title,
                status: predecessor.status,
            });

            blockedByMap.set(dependency.successor_task_id, current);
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
            default_assignee_role: null,
            blocked_by: blockedByMap.get(task.id) ?? [],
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

    const completedTaskCount = workflowTasks.filter(
        (task) => task.status === "completed"
    ).length;

    const readyTaskCount = workflowTasks.filter(
        (task) => task.status === "ready"
    ).length;

    const activeTaskCount = workflowTasks.filter(
        (task) => task.status === "in_progress"
    ).length;

    const totalTaskCount = workflowTasks.length;

    const taskProgress = totalTaskCount
        ? Math.round((completedTaskCount / totalTaskCount) * 100)
        : 0;

    return (
        <div className="min-h-screen bg-[#f5f7fb]">
            <DashboardSidebar
                fullName={profile.full_name || "User"}
                role={profile.role || "Employee"}
            />

            <main className="min-h-screen lg:pl-[260px]">
                <div className="border-b border-slate-200 bg-white">
                    <div className="mx-auto max-w-[1600px] px-5 py-5 sm:px-7 lg:px-9">
                        <Link
                            href="/dashboard/jobs"
                            className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
                        >
                            <span aria-hidden="true">←</span>
                            All Jobs
                        </Link>

                        <div className="mt-5 flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                                        Job Command Centre
                                    </span>
                                    <span className="text-xs text-slate-400">
                                        {formatLabel(job.mode)} / {formatLabel(job.direction)}
                                    </span>
                                </div>

                                <h1 className="mt-3 break-words text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                                    {job.job_number}
                                </h1>
                                <p className="mt-1 text-sm text-slate-500">
                                    {job.job_title || "Untitled job"}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Customer
                                    </p>
                                    <p className="mt-1 max-w-[220px] truncate text-sm font-semibold text-slate-800">
                                        {customer?.company_name || "Not assigned"}
                                    </p>
                                </div>
                                <span className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800">
                                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                                    {formatLabel(job.status)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-7 lg:p-9">
                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {[
                            {
                                label: "Transport mode",
                                value: formatLabel(job.mode),
                                icon: "↗",
                                note: "Shipping method",
                            },
                            {
                                label: "Direction",
                                value: formatLabel(job.direction),
                                icon: "⇄",
                                note: "Movement type",
                            },
                            {
                                label: "Origin",
                                value: job.origin || "Not specified",
                                icon: "⌖",
                                note: "Departure location",
                            },
                            {
                                label: "Destination",
                                value: job.destination || "Not specified",
                                icon: "◎",
                                note: "Arrival location",
                            },
                        ].map((item) => (
                            <div
                                key={item.label}
                                className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                            >
                                <div className="flex items-start justify-between">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                        {item.label}
                                    </p>
                                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-lg font-semibold text-blue-700">
                                        {item.icon}
                                    </span>
                                </div>
                                <p className="mt-4 truncate text-xl font-bold text-slate-900">
                                    {item.value}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                    {item.note}
                                </p>
                            </div>
                        ))}
                    </section>

                    <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                        Operational overview
                                    </p>
                                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                                        Workflow progress
                                    </h2>
                                </div>
                                <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                                    {totalTaskCount} total tasks
                                </span>
                            </div>

                            {workflowInstance ? (
                                <>
                                    <div className="mt-6 flex items-end justify-between gap-3">
                                        <div>
                                            <p className="text-3xl font-bold tracking-tight text-slate-950">
                                                {taskProgress}%
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                Tasks completed
                                            </p>
                                        </div>
                                        <p className="text-sm font-semibold text-slate-600">
                                            {completedTaskCount} of {totalTaskCount}
                                        </p>
                                    </div>

                                    <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className="h-full rounded-full bg-blue-600 transition-all"
                                            style={{ width: `${taskProgress}%` }}
                                        />
                                    </div>

                                    <div className="mt-6 grid grid-cols-3 gap-3">
                                        {[
                                            {
                                                label: "Completed",
                                                value: completedTaskCount,
                                                color: "text-emerald-700",
                                                bg: "bg-emerald-50",
                                            },
                                            {
                                                label: "Ready",
                                                value: readyTaskCount,
                                                color: "text-blue-700",
                                                bg: "bg-blue-50",
                                            },
                                            {
                                                label: "In progress",
                                                value: activeTaskCount,
                                                color: "text-amber-700",
                                                bg: "bg-amber-50",
                                            },
                                        ].map((item) => (
                                            <div
                                                key={item.label}
                                                className={`rounded-xl ${item.bg} p-3`}
                                            >
                                                <p className={`text-xl font-bold ${item.color}`}>
                                                    {item.value}
                                                </p>
                                                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                                                    {item.label}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
                                    <p className="text-sm font-semibold text-slate-700">
                                        No workflow generated
                                    </p>
                                    <p className="mt-1 text-sm text-slate-500">
                                        An operational workflow is not currently assigned to this job.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                Job snapshot
                            </p>
                            <h2 className="mt-1 text-lg font-bold text-slate-900">
                                Key information
                            </h2>

                            <div className="mt-5 space-y-4">
                                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                                    <span className="text-sm text-slate-500">Customer</span>
                                    <span className="max-w-[60%] text-right text-sm font-semibold text-slate-800">
                                        {customer?.company_name || "Not assigned"}
                                    </span>
                                </div>
                                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                                    <span className="text-sm text-slate-500">Incoterm</span>
                                    <span className="text-right text-sm font-semibold text-slate-800">
                                        {job.incoterm?.toUpperCase() || "—"}
                                    </span>
                                </div>
                                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                                    <span className="text-sm text-slate-500">Branch</span>
                                    <span className="text-right text-sm font-semibold text-slate-800">
                                        {job.branch || "—"}
                                    </span>
                                </div>
                                <div className="flex items-start justify-between gap-4">
                                    <span className="text-sm text-slate-500">Created on</span>
                                    <span className="text-right text-sm font-semibold text-slate-800">
                                        {job.created_at
                                            ? new Date(job.created_at).toLocaleDateString("en-IN", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            })
                                            : "—"}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Record details
                                </p>
                                <h2 className="mt-1 text-lg font-bold text-slate-900">
                                    Job information
                                </h2>
                            </div>
                            <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
                                {job.job_number}
                            </span>
                        </div>

                        <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                            <Detail label="Job Number" value={job.job_number} />
                            <Detail label="Job Title" value={job.job_title} />
                            <Detail label="Customer" value={customer?.company_name || null} />
                            <Detail label="Transport Mode" value={formatLabel(job.mode)} />
                            <Detail label="Direction" value={formatLabel(job.direction)} />
                            <Detail label="Status" value={formatLabel(job.status)} />
                            <Detail label="Incoterm" value={job.incoterm?.toUpperCase() || null} />
                            <Detail label="Branch" value={job.branch} />
                            <Detail label="Origin" value={job.origin} />
                            <Detail label="Destination" value={job.destination} />
                        </div>

                        <div className="mt-6 border-t border-slate-100 pt-5">
                            <Detail
                                label="Service Description"
                                value={job.service_description}
                            />
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                Account details
                            </p>
                            <h2 className="mt-1 text-lg font-bold text-slate-900">
                                Customer information
                            </h2>
                        </div>

                        {customer ? (
                            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                <Detail label="Company" value={customer.company_name} />
                            </div>
                        ) : (
                            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                                Customer information is unavailable.
                            </p>
                        )}
                    </section>

                    {workflowInstance ? (
                        <WorkflowTasks tasks={workflowTasks} />
                    ) : (
                        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6">
                            <h2 className="text-lg font-bold text-slate-900">
                                Operational workspace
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
