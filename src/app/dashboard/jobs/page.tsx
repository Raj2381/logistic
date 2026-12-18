
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import JobsManager from "./jobs-manager";

export const instant = false;

export const metadata = {
  title: "All Jobs | RTC Logistics",
};

export default async function JobsPage() {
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

  const { data: jobs, error: jobsError } = await supabase
    .from("jobs")
    .select(`
      id,
      job_number,
      customer_id,
      job_title,
      mode,
      direction,
      status,
      incoterm,
      branch,
      origin,
      destination,
      assigned_to,
      service_description,
      created_at,
      customers (
        company_name
      )
    `)
    .order("created_at", { ascending: false });

  if (jobsError) {
    console.error("Jobs fetch error:", jobsError);
  }

  const { data: customers, error: customersError } = await supabase
    .from("customers")
    .select("id, company_name")
    .eq("is_active", true)
    .order("company_name");

  if (customersError) {
    console.error("Customers fetch error:", customersError);
  }

  const { data: employees, error: employeesError } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("is_active", true)
    .order("full_name");

  if (employeesError) {
    console.error("Employees fetch error:", employeesError);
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
            <h1 className="text-lg font-bold text-slate-900">
              All Jobs
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              RTC Logistics / Operations / All Jobs
            </p>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] p-4 sm:p-7">
          <JobsManager
            jobs={jobs || []}
            customers={customers || []}
            employees={employees || []}
          />
        </main>
      </div>
    </div>
  );
}
