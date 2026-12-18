import type { Metadata } from "next";
import LoginForm from "./login-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Employee Login | RTC Logistics",
  description: "Secure employee access to RTC Logistics Operations.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="flex min-h-screen bg-slate-100">
      <section className="hidden flex-1 flex-col justify-between bg-slate-950 p-12 text-white lg:flex">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-600 text-xl font-bold">
              R
            </div>
            <div>
              <h1 className="text-lg font-bold">RTC LOGISTICS</h1>
              <p className="text-xs tracking-widest text-slate-400">
                OPERATIONS COMMAND
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-red-400">
            Operations management platform
          </p>
          <h2 className="text-5xl font-semibold leading-tight">
            One platform.
            <br />
            Complete shipment visibility.
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-400">
            Manage jobs, coordinate teams, track shipments and monitor
            operational performance from one centralized workspace.
          </p>
        </div>

        <p className="text-xs text-slate-500">
          Secure employee access · RTC Logistics
        </p>
      </section>

      <section className="flex w-full items-center justify-center px-6 py-12 lg:w-[520px] lg:flex-none">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <h1 className="text-xl font-bold text-slate-900">
              RTC LOGISTICS
            </h1>
            <p className="text-xs tracking-widest text-slate-500">
              OPERATIONS COMMAND
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-red-600">
              EMPLOYEE PORTAL
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
              Welcome back
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Sign in with your company account to access the operations
              dashboard.
            </p>
          </div>

          <LoginForm error={params.error} />

          <p className="mt-8 text-center text-xs leading-5 text-slate-400">
            Authorized employees only. Contact your administrator if you
            need account access.
          </p>
        </div>
      </section>
    </main>
  );
}
