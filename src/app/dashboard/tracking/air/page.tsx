export const instant = false;

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "@/app/dashboard/dashboard-sidebar";
import { createAirShipment, addTrackingMilestone } from "../actions";

function dateLabel(value: string | null) {
  if (!value) return "Not scheduled";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function statusStyle(status: string | null) {
  if (status === "delayed") return "bg-red-50 text-red-700";
  if (status === "arrived" || status === "delivered") return "bg-emerald-50 text-emerald-700";
  if (status === "in_transit") return "bg-blue-50 text-blue-700";
  return "bg-amber-50 text-amber-700";
}

export default async function AirTrackingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile?.is_active) redirect("/login");

  const { error: refreshError } = await supabase.rpc(
    "refresh_shipment_tracking_statuses"
  );

  const [{ data: jobs }, { data: shipments, error: shipmentError }] = await Promise.all([
    supabase.from("jobs")
      .select("id, job_number, job_title, mode, direction, status")
      .eq("mode", "air")
      .order("created_at", { ascending: false }),
    supabase.from("shipments")
      .select("id, job_id, shipment_number, mode, direction, carrier_name, container_number, booking_number, master_document_number, house_document_number, pol, pod, vessel_or_flight, voyage_or_flight_number, etd, eta, status, tracking_status, last_tracking_update")
      .eq("mode", "air")
      .order("created_at", { ascending: false }),
  ]);

  const jobMap = new Map((jobs ?? []).map((job) => [job.id, job]));
  const shipmentIds = (shipments ?? []).map((shipment) => shipment.id);

  const { data: milestones } = shipmentIds.length
    ? await supabase.from("milestones")
        .select("id, shipment_id, milestone_code, title, description, actual_at, planned_at, status, source")
        .in("shipment_id", shipmentIds)
        .order("created_at", { ascending: false })
    : { data: [] };

  type TrackingMilestone = {
    id: string;
    shipment_id: string;
    milestone_code: string;
    title: string;
    description: string | null;
    actual_at: string | null;
    planned_at: string | null;
    status: string;
    source: string;
  };

  const milestoneMap = new Map<string, TrackingMilestone[]>();
  for (const event of milestones ?? []) {
    const current = milestoneMap.get(event.shipment_id) ?? [];
    current.push(event);
    milestoneMap.set(event.shipment_id, current);
  }

  const trackingError = shipmentError?.message ?? refreshError?.message ?? null;

  return (
    <div className="min-h-screen bg-[#f5f7fb]">
      <DashboardSidebar fullName={profile.full_name} role={profile.role} />
      <main className="min-h-screen px-5 py-7 sm:px-7 lg:ml-[260px] lg:px-9 lg:py-9">
        <div className="mx-auto max-w-[1600px]">
          <div className="mb-8 flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-7">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[2px] text-blue-700">Shipment visibility</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Air Tracking</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Monitor air waybills, flight movements, airport schedules, arrival estimates and operational milestones.</p>
            </div>
            <div className="max-w-sm rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium leading-5 text-amber-800">
              Manual tracking mode · Carrier API connection pending
            </div>
          </div>

          {trackingError && (
            <div className="mb-6 border-b border-slate-100 pb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              Could not load shipments: {trackingError}
            </div>
          )}

          <section className="mb-8 grid gap-4 sm:grid-cols-3">
            {[
              ["Air shipments", shipments?.length ?? 0],
              ["In transit", (shipments ?? []).filter((s) => s.tracking_status === "in_transit").length],
              ["Delayed", (shipments ?? []).filter((s) => s.tracking_status === "delayed").length],
            ].map(([label, count]) => (
              <div key={label} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6">
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">{count}</p>
              </div>
            ))}
          </section>

          <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6 sm:p-7">
            <div className="mb-6 border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold tracking-tight text-slate-950">Register air shipment</h2>
              <p className="mt-1 text-sm text-slate-500">Attach airline, air waybill and flight details to an existing air job.</p>
            </div>
            <form action={createAirShipment} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <label className="text-xs font-semibold text-slate-600">Job
                <select name="job_id" required defaultValue="" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-normal outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100">
                  <option value="" disabled>Select air job</option>
                  {(jobs ?? []).map((job) => (
                    <option key={job.id} value={job.id}>{job.job_number} · {job.job_title ?? job.direction}</option>
                  ))}
                </select>
              </label>
              {([
                ["shipment_number", "Internal shipment reference", true],
                ["carrier_name", "Airline / carrier", false],
                ["master_document_number", "Master Air Waybill (MAWB)", false],
                ["house_document_number", "House Air Waybill (HAWB)", false],
                ["pol", "Origin airport (IATA code)", false],
                ["pod", "Destination airport (IATA code)", false],
                ["vessel_or_flight", "Flight number", false],
                ["voyage_or_flight_number", "Flight / route reference", false],
                ["etd", "Estimated departure", false],
                ["eta", "Estimated arrival", false],
              ] as const).map(([name, label, required]) => (
                <label key={name} className="text-xs font-semibold text-slate-600">{label}
                  <input name={name} required={required === true} type={name === "etd" || name === "eta" ? "datetime-local" : "text"} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-normal outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100" />
                </label>
              ))}
              <div className="md:col-span-3">
                <button className="rounded-xl bg-[#17375e] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#244b78] focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2">Register shipment</button>
              </div>
            </form>
          </section>

          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Shipment tracking records</h2>
              <span className="text-xs text-slate-500">{shipments?.length ?? 0} records</span>
            </div>

            {(shipments ?? []).length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="font-semibold text-slate-800">No air shipments registered yet</p>
                <p className="mt-2 text-sm text-slate-500">Register a shipment above to start recording its tracking milestones.</p>
              </div>
            )}

            {(shipments ?? []).map((shipment) => {
              const job = jobMap.get(shipment.job_id);
              const events = milestoneMap.get(shipment.id) ?? [];
              return (
                <article key={shipment.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">{job?.job_number ?? "Job reference unavailable"}</p>
                      <h3 className="mt-1 text-lg font-bold text-slate-900">{shipment.shipment_number}</h3>
                      <p className="mt-1 text-sm text-slate-500">{shipment.carrier_name || "Carrier not specified"} · {shipment.master_document_number || shipment.house_document_number || "Air waybill not specified"}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyle(shipment.tracking_status)}`}>
                      {(shipment.tracking_status ?? "pending").replaceAll("_", " ")}
                    </span>
                  </div>

                  <div className="mt-5 grid gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div><p className="text-[10px] uppercase tracking-wider text-slate-400">MAWB / HAWB</p><p className="mt-1 text-sm font-semibold text-slate-800">{shipment.booking_number || shipment.master_document_number || "—"}</p></div>
                    <div><p className="text-[10px] uppercase tracking-wider text-slate-400">Flight / Route</p><p className="mt-1 text-sm font-semibold text-slate-800">{shipment.vessel_or_flight || "—"} {shipment.voyage_or_flight_number || ""}</p></div>
                    <div><p className="text-[10px] uppercase tracking-wider text-slate-400">Origin airport</p><p className="mt-1 text-sm font-semibold text-slate-800">{shipment.pol || "—"}</p></div>
                    <div><p className="text-[10px] uppercase tracking-wider text-slate-400">Destination airport</p><p className="mt-1 text-sm font-semibold text-slate-800">{shipment.pod || "—"}</p></div>
                    <div><p className="text-[10px] uppercase tracking-wider text-slate-400">ETD</p><p className="mt-1 text-sm font-semibold text-slate-800">{dateLabel(shipment.etd)}</p></div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Estimated arrival</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">{dateLabel(shipment.eta)}</p>
                      <p className={`mt-1 text-[10px] font-semibold ${
                        shipment.tracking_status === "delayed"
                          ? "text-red-600"
                          : shipment.eta && new Date(shipment.eta).getTime() < Date.now()
                            ? "text-red-600"
                            : "text-slate-400"
                      }`}>
                        {shipment.tracking_status === "delayed"
                          ? "Arrival overdue / delay recorded"
                          : shipment.eta && new Date(shipment.eta).getTime() < Date.now()
                            ? "ETA passed"
                            : shipment.eta
                              ? "ETA monitoring active"
                              : "No ETA provided"}
                      </p>
                    </div>
                    <div><p className="text-[10px] uppercase tracking-wider text-slate-400">Job status</p><p className="mt-1 text-sm font-semibold capitalize text-slate-800">{job?.status?.replaceAll("_", " ") ?? "—"}</p></div>
                    <div><p className="text-[10px] uppercase tracking-wider text-slate-400">Last tracking update</p><p className="mt-1 text-sm font-semibold text-slate-800">{dateLabel(shipment.last_tracking_update)}</p></div>
                  </div>

                  <div className="mt-6 grid gap-6 border-t border-slate-100 pt-5 lg:grid-cols-[1fr_340px]">
                    <div>
                      <h4 className="mb-3 text-sm font-bold text-slate-800">Milestone timeline</h4>
                      {events.length === 0 ? (
                        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No milestones recorded. Add the first shipment event.</p>
                      ) : (
                        <ol className="space-y-3">
                          {events.map((event) => (
                            <li key={event.id} className="flex gap-3">
                              <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${event.status === "delayed" ? "bg-red-500" : event.status === "completed" ? "bg-emerald-500" : "bg-amber-400"}`} />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-800">{event.title}</p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {event.description || event.milestone_code}
                                  {" · "}
                                  {event.actual_at ? new Date(event.actual_at).toLocaleString("en-IN") : "Date not recorded"}
                                </p>
                                <span className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                                  event.source === "carrier"
                                    ? "bg-blue-100 text-blue-800"
                                    : event.source === "manual"
                                      ? "bg-slate-100 text-slate-700"
                                      : "bg-violet-100 text-violet-800"
                                }`}>
                                  {event.source === "carrier" ? "Carrier update" :
                                   event.source === "manual" ? "Manual entry" :
                                   `${event.source} update`}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <form action={addTrackingMilestone} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                      <input type="hidden" name="shipment_id" value={shipment.id} />
                      <h4 className="mb-3 text-sm font-bold text-slate-800">Add milestone</h4>
                      <input name="title" required placeholder="Event title" className="mb-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
                      <input name="milestone_code" required placeholder="Event code (e.g. VESSEL_DEPARTED)" className="mb-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
                      <input name="description" placeholder="Location / notes" className="mb-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
                      <input name="actual_at" type="datetime-local" className="mb-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
                      <select name="status" defaultValue="completed" className="mb-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
                        <option value="completed">Completed</option>
                        <option value="pending">Pending</option>
                        <option value="delayed">Delayed</option>
                      </select>
                      <button className="w-full rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2">Save milestone</button>
                      <p className="mt-2 text-[10px] leading-4 text-slate-400">Manually entered event. Not a live carrier update.</p>
                    </form>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </main>
    </div>
  );
}
