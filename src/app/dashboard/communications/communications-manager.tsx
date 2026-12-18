"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { recordCommunication } from "./actions";

type Job = {
    id: string;
    job_number: string;
    customer_id: string | null;
};

type Communication = {
    id: string;
    job_id: string | null;
    customer_id: string | null;
    partner_id: string | null;
    channel: string;
    direction: string;
    subject: string | null;
    message_summary: string | null;
    external_reference: string | null;
    sent_by: string | null;
    sent_at: string | null;
    created_at: string;
    job_number: string;
    customer_name: string;
    employee_name: string;
};

type Props = {
    communications: Communication[];
    jobs: Job[];
    currentUserId: string;
    loadError: string | null;
};

const channelLabels: Record<string, string> = {
    email: "Email",
    whatsapp: "WhatsApp",
    phone: "Phone",
    internal: "Internal",
};

const directionLabels: Record<string, string> = {
    inbound: "Inbound",
    outbound: "Outbound",
    internal: "Internal",
};

export default function CommunicationsManager({
    communications,
    jobs,
    currentUserId,
    loadError,
}: Props) {
    const [jobId, setJobId] = useState("");
    const [channel, setChannel] = useState<
        "email" | "whatsapp" | "phone" | "internal"
    >("email");
    const [direction, setDirection] = useState<
        "inbound" | "outbound" | "internal"
    >("outbound");
    const [subject, setSubject] = useState("");
    const [messageSummary, setMessageSummary] = useState("");
    const [externalReference, setExternalReference] = useState("");
    const [feedback, setFeedback] = useState("");
    const [search, setSearch] = useState("");
    const [filterChannel, setFilterChannel] = useState("all");
    const [isPending, startTransition] = useTransition();

    const selectedJob = jobs.find((job) => job.id === jobId);

    const filteredCommunications = useMemo(() => {
        const query = search.toLowerCase().trim();

        return communications.filter((item) => {
            const matchesSearch =
                !query ||
                [
                    item.subject,
                    item.message_summary,
                    item.job_number,
                    item.customer_name,
                    item.employee_name,
                    item.external_reference,
                ]
                    .filter(Boolean)
                    .some((value) => value!.toLowerCase().includes(query));

            const matchesChannel =
                filterChannel === "all" || item.channel === filterChannel;

            return matchesSearch && matchesChannel;
        });
    }, [communications, search, filterChannel]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setFeedback("");

        if (!jobId) {
            setFeedback("Please select a job.");
            return;
        }

        startTransition(async () => {
            const result = await recordCommunication({
                jobId,
                customerId: selectedJob?.customer_id ?? undefined,
                channel,
                direction,
                subject,
                messageSummary,
                externalReference,
            });

            setFeedback(result.message ?? "Unable to record communication.");

            if (result.success) {
                window.location.reload();
            }
        });
    };

    const total = communications.length;
    const emailCount = communications.filter(
        (item) => item.channel === "email"
    ).length;
    const whatsappCount = communications.filter(
        (item) => item.channel === "whatsapp"
    ).length;
    const phoneCount = communications.filter(
        (item) => item.channel === "phone"
    ).length;

    return (
        <div className="mx-auto max-w-7xl space-y-7 p-5 md:p-8">
            <div>
                <p className="text-sm font-medium text-blue-600">
                    RTC LOGISTICS / BUSINESS MANAGEMENT
                </p>
                <h1 className="mt-2 text-3xl font-bold text-slate-900">
                    Communications
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                    Centralized communication history across logistics jobs.
                </p>
            </div>

            {loadError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    Unable to load communication data: {loadError}
                </div>
            )}

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                    { label: "Total Records", value: total },
                    { label: "Email", value: emailCount },
                    { label: "WhatsApp", value: whatsappCount },
                    { label: "Phone", value: phoneCount },
                ].map((metric) => (
                    <div
                        key={metric.label}
                        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                        <p className="text-sm text-slate-500">{metric.label}</p>
                        <p className="mt-2 text-2xl font-bold text-slate-900">
                            {metric.value}
                        </p>
                    </div>
                ))}
            </div>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-5">
                    <h2 className="text-lg font-bold text-slate-900">
                        Record Communication
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Record an email, WhatsApp message, phone call or internal note.
                        This form logs an interaction; it does not send messages.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid gap-5 md:grid-cols-2">
                        <div>
                            <label className="mb-2 block text-sm font-medium text-slate-700">
                                Related Job *
                            </label>
                            <select
                                value={jobId}
                                onChange={(event) => setJobId(event.target.value)}
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            >
                                <option value="">Select a job</option>
                                {jobs.map((job) => (
                                    <option key={job.id} value={job.id}>
                                        {job.job_number}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-medium text-slate-700">
                                Channel *
                            </label>
                            <select
                                value={channel}
                                onChange={(event) =>
                                    setChannel(
                                        event.target.value as
                                        | "email"
                                        | "whatsapp"
                                        | "phone"
                                        | "internal"
                                    )
                                }
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            >
                                <option value="email">Email</option>
                                <option value="whatsapp">WhatsApp</option>
                                <option value="phone">Phone</option>
                                <option value="internal">Internal</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-medium text-slate-700">
                                Direction *
                            </label>
                            <select
                                value={direction}
                                onChange={(event) =>
                                    setDirection(
                                        event.target.value as
                                        | "inbound"
                                        | "outbound"
                                        | "internal"
                                    )
                                }
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            >
                                <option value="outbound">Outbound</option>
                                <option value="inbound">Inbound</option>
                                <option value="internal">Internal</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-medium text-slate-700">
                                Subject
                            </label>
                            <input
                                value={subject}
                                onChange={(event) => setSubject(event.target.value)}
                                maxLength={500}
                                placeholder="Communication subject"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-2 block text-sm font-medium text-slate-700">
                                Message Summary *
                            </label>
                            <textarea
                                value={messageSummary}
                                onChange={(event) =>
                                    setMessageSummary(event.target.value)
                                }
                                required
                                maxLength={5000}
                                rows={4}
                                placeholder="Describe the communication or discussion..."
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            />
                            <p className="mt-1 text-right text-xs text-slate-400">
                                {messageSummary.length}/5000
                            </p>
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-2 block text-sm font-medium text-slate-700">
                                External Reference
                            </label>
                            <input
                                value={externalReference}
                                onChange={(event) =>
                                    setExternalReference(event.target.value)
                                }
                                maxLength={255}
                                placeholder="Email ID, WhatsApp reference, call reference..."
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>

                    {feedback && (
                        <div className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
                            {feedback}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isPending}
                        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isPending ? "Recording..." : "Record Communication"}
                    </button>
                </form>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 md:flex-row md:items-center">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            Communication History
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {filteredCommunications.length} records
                        </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search history..."
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                        />

                        <select
                            value={filterChannel}
                            onChange={(event) => setFilterChannel(event.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="all">All channels</option>
                            <option value="email">Email</option>
                            <option value="whatsapp">WhatsApp</option>
                            <option value="phone">Phone</option>
                            <option value="internal">Internal</option>
                        </select>
                    </div>
                </div>

                {filteredCommunications.length === 0 ? (
                    <div className="p-12 text-center">
                        <p className="font-medium text-slate-700">
                            No communications found
                        </p>
                        <p className="mt-2 text-sm text-slate-500">
                            Recorded communications will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {filteredCommunications.map((item) => (
                            <article key={item.id} className="space-y-3 p-5">
                                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                                                {channelLabels[item.channel] ?? item.channel}
                                            </span>
                                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                                                {directionLabels[item.direction] ?? item.direction}
                                            </span>
                                        </div>
                                        <h3 className="mt-2 font-semibold text-slate-900">
                                            {item.subject || "No subject"}
                                        </h3>
                                    </div>

                                    <p className="text-xs text-slate-500">
                                        {item.sent_at
                                            ? new Date(item.sent_at).toLocaleString("en-IN", {
                                                timeZone: "Asia/Kolkata",
                                                day: "2-digit",
                                                month: "2-digit",
                                                year: "numeric",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                                second: "2-digit",
                                                hour12: true,
                                            })
                                            : "Time unavailable"}
                                    </p>
                                </div>

                                <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                                    {item.message_summary}
                                </p>

                                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                                    <span>Job: {item.job_number}</span>
                                    <span>Customer: {item.customer_name}</span>
                                    <span>Recorded by: {item.employee_name}</span>
                                    {item.external_reference && (
                                        <span>Reference: {item.external_reference}</span>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}