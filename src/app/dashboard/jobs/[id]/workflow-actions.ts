"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type TaskStatus = "in_progress" | "completed";

export async function transitionTask(
  taskId: string,
  newStatus: TaskStatus
) {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(taskId)) {
      return {
        success: false,
        message: "Invalid task ID.",
      };
    }

    if (!["in_progress", "completed"].includes(newStatus)) {
      return {
        success: false,
        message: "Invalid task status.",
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
        message: "Please sign in again.",
      };
    }

    const { data, error } = await supabase.rpc(
      "transition_workflow_task",
      {
        p_task_id: taskId,
        p_new_status: newStatus,
      }
    );

    if (error) {
      console.error("Workflow transition error:", error);

      return {
        success: false,
        message: error.message,
      };
    }

    revalidatePath("/dashboard/jobs");
    revalidatePath("/dashboard/jobs/[id]", "page");

    return {
      success: true,
      message:
        newStatus === "in_progress"
          ? "Task started successfully."
          : "Task completed successfully.",
      data,
    };
  } catch (error) {
    console.error("Unexpected workflow error:", error);

    return {
      success: false,
      message: "An unexpected error occurred.",
    };
  }
}
