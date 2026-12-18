
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import CustomerManager from "./customer-manager";

export const instant = false;

export const metadata = {
  title: "Customers | RTC Logistics",
};

export default async function CustomersPage() {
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

  const { data: customers, error } = await supabase
    .from("customers")
    .select(`
      id,
      customer_code,
      company_name,
      contact_name,
      email,
      phone,
      billing_address,
      tax_identifier,
      payment_terms,
      credit_limit,
      is_active,
      created_at,
      updated_at
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("CUSTOMER DIRECTORY ERROR:", error);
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
              Customer Management
            </h1>
            <p className="text-xs text-slate-500">
              RTC Logistics / Operations / Customers
            </p>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] p-4 sm:p-7">
          <CustomerManager
            customers={customers ?? []}
            currentUser={profile.full_name || "Employee"}
            role={profile.role}
            loadError={
              error
                ? "Unable to load customer records. Please refresh the page."
                : null
            }
          />
        </main>
      </div>
    </div>
  );
}
