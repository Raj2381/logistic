
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function closeJobFinancially(
    jobId: string,
    noFinancialActivityException: boolean,
    exceptionReason: string
) {
    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(jobId)) {
        return {
            success: false,
            error: "Invalid job ID.",
        };
    }

    const supabase = await createClient();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        return {
            success: false,
            error: "Please sign in before closing a job.",
        };
    }

    const { error } = await supabase.rpc("close_job_financially", {
        p_job_id: jobId,
        p_no_financial_activity_exception:
            noFinancialActivityException,
        p_exception_reason: exceptionReason.trim() || null,
    });

    if (error) {
        console.error("Financial closure failed:", error.message);

        return {
            success: false,
            error: error.message,
        };
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/jobs");
    revalidatePath(`/dashboard/jobs/${jobId}`);

    return {
        success: true,
        error: null,
    };
}
