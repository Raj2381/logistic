"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/login?error=Email%20and%20password%20are%20required");
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    redirect("/login?error=Invalid%20email%20or%20password");
  }

  const isReturningUser =
    data.user.user_metadata?.rtc_has_logged_in_before === true;

  if (!isReturningUser) {
    const { error: metadataError } = await supabase.auth.updateUser({
      data: {
        ...data.user.user_metadata,
        rtc_has_logged_in_before: true,
      },
    });

    if (metadataError) {
      console.error("Could not save first-login flag:", metadataError.message);
    }
  }

  const cookieStore = await cookies();
  cookieStore.set("rtc_welcome", isReturningUser ? "back" : "first", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60,
  });

  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect("/login");
}
