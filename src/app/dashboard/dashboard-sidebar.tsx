"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/login/actions";

const navigation = [
  {
    heading: "WORKSPACE",
    items: [
      { label: "Overview", icon: "◫", href: "/dashboard" },
      { label: "All Jobs", icon: "▤", href: "/dashboard/jobs" },
      { label: "Sea Tracking", icon: "⇢", href: "/dashboard/tracking" },
      { label: "Air Tracking", icon: "✈", href: "/dashboard/tracking/air" },
      { label: "Workflow Templates", icon: "⟳", href: "/dashboard/workflows" },
      { label: "My Work", icon: "✓", href: "/dashboard/my-work" },
      { label: "Kanban Board", icon: "▦", href: "/dashboard/kanban" },
    ],
  },
  {
    heading: "OPERATIONS",
    items: [
      { label: "Quotes & Enquiries", icon: "◇", href: "/dashboard/quotations" },
      { label: "Customers", icon: "♙", href: "/dashboard/customers" },
    ],
  },
  {
    heading: "MANAGEMENT",
    items: [
      { label: "Finance", icon: "₹", href: "/dashboard/finance" },
      { label: "Documents", icon: "▧", href: "/dashboard/documents" },
      { label: "Communications", icon: "✉", href: "/dashboard/communications" },
      { label: "Reports & Analytics", icon: "▥", href: "/dashboard/reports" },
      { label: "Administration", icon: "⚙", href: "/dashboard/admin" },
    ],
  },
];

type Props = {
  fullName: string;
  role: string;
};

export default function DashboardSidebar({ fullName, role }: Props) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      <button
        type="button"
        aria-label="Open navigation"
        onClick={() => setSidebarOpen(true)}
        className="fixed left-4 top-5 z-30 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-600 shadow-sm lg:hidden"
      >
        ☰
      </button>

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-[#14243a] text-white transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e33b46] text-xl font-bold">
            R
          </div>

          <div>
            <p className="text-sm font-bold tracking-wide">RTC LOGISTICS</p>
            <p className="mt-0.5 text-[10px] tracking-[1.8px] text-slate-400">
              OPERATIONS COMMAND
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5">
          {navigation.map((group) => (
            <div key={group.heading} className="mb-6">
              <p className="mb-2 px-3 text-[10px] font-semibold tracking-[1.5px] text-slate-500">
                {group.heading}
              </p>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = item.href
                    ? pathname === item.href ||
                      (item.href !== "/dashboard" &&
                        pathname.startsWith(`${item.href}/`))
                    : false;

                  const className = `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition ${
                    isActive
                      ? "bg-[#263b55] font-semibold text-white"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`;

                  const content = (
                    <>
                      <span className="flex w-5 justify-center text-base">
                        {item.icon}
                      </span>

                      <span className="flex-1">{item.label}</span>

                      {isActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#f05b63]" />
                      )}
                    </>
                  );

                  const itemKey = item.href || item.label;

                  if (item.href) {
                    return (
                      <Link
                        key={itemKey}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={className}
                      >
                        {content}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={itemKey}
                      type="button"
                      onClick={() => setSidebarOpen(false)}
                      className={className}
                    >
                      {content}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#344b68] text-sm font-semibold">
              {fullName.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{fullName}</p>
              <p className="mt-1 truncate text-[10px] capitalize text-slate-400">
                {role.replaceAll("_", " ")}
              </p>
            </div>
          </div>

          <form action={signOut} className="mt-3">
            <button
              type="submit"
              className="w-full rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
