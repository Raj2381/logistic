
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardSidebar from "../dashboard-sidebar";
import QuotationManager from "./quotation-manager";

export const instant = false;

export const metadata = {
    title: "Quotes & Enquiries | RTC Logistics",
};

export default async function QuotationsPage() {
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
        redirect("/login");
    }

    const [
        quotationsResult,
        customersResult,
        jobsResult,
        itemsResult,
    ] = await Promise.all([
        supabase
            .from("quotations")
            .select(`
                id,
                quotation_number,
                customer_id,
                job_id,
                status,
                currency,
                subtotal,
                tax_amount,
                total_amount,
                valid_until,
                terms,
                created_by,
                approved_by,
                approved_at,
                sent_at,
                accepted_at,
                created_at
            `)
            .order("created_at", { ascending: false }),

        supabase
            .from("customers")
            .select("id, company_name")
            .eq("is_active", true)
            .order("company_name"),

        supabase
            .from("jobs")
            .select("id, job_number, customer_id")
            .order("created_at", { ascending: false }),

        supabase
            .from("quotation_items")
            .select(`
                id,
                quotation_id,
                description,
                quantity,
                unit_price,
                tax_rate,
                line_total
            `)
            .order("created_at"),
    ]);

    const errors = [
        quotationsResult.error && "Quotations",
        customersResult.error && "Customers",
        jobsResult.error && "Jobs",
        itemsResult.error && "Quotation items",
    ].filter(Boolean);

    if (errors.length > 0) {
        console.error("QUOTATION PAGE ERRORS:", {
            quotations: quotationsResult.error?.message,
            customers: customersResult.error?.message,
            jobs: jobsResult.error?.message,
            items: itemsResult.error?.message,
        });

        throw new Error(
            `Quotation data could not be loaded: ${errors.join(", ")}`
        );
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
                            Quotes & Enquiries
                        </h1>

                        <p className="text-xs text-slate-500">
                            RTC Logistics / Operations / Commercial
                        </p>
                    </div>
                </header>

                <main className="mx-auto max-w-[1600px] p-4 sm:p-7">
                    <QuotationManager
                        quotations={quotationsResult.data ?? []}
                        customers={customersResult.data ?? []}
                        jobs={jobsResult.data ?? []}
                        items={itemsResult.data ?? []}
                        role={profile.role}
                    />
                </main>
            </div>
        </div>
    );
}
