"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { CopilotPanel } from "@/components/layout/CopilotPanel";
import { ToastContainer } from "@/components/shared/ToastContainer";
import { SoftphoneWidget } from "@/components/calls/SoftphoneWidget";
import { ActiveCallBanner } from "@/components/calls/ActiveCallBanner";
import { useAuthStore } from "@/store/authStore";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard":  "Command Center",
  "/tickets":    "Ticket Intelligence",
  "/calls":      "Call Analytics",
  "/analytics":  "Analytics & Coaching",
  "/compliance": "Trust & Compliance",
  "/alerts":     "Smart Alerts",
  "/knowledge":  "Knowledge Base",
  "/customers":    "Customers",
  "/settings":     "Settings",
  "/integrations": "Integrations",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const pathname = usePathname();

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/");
    }
  }, [isAuthenticated, router]);

  const title =
    PAGE_TITLES[pathname] ??
    (pathname.startsWith("/tickets/") ? "Ticket Detail" :
     pathname.startsWith("/calls/")   ? "Call Review"   :
     pathname.startsWith("/customers/") ? "Customer Profile" : "");

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg-base)" }}>
      <Sidebar />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header title={title} />
        <ActiveCallBanner />

        <div className="flex flex-1 overflow-hidden min-h-0">
          <main className="flex-1 overflow-y-auto p-5 lg:p-6">
            <div key={pathname} className="page-enter">
              {children}
            </div>
          </main>

          <CopilotPanel />
        </div>
      </div>

      <SoftphoneWidget />
      <ToastContainer />
    </div>
  );
}
