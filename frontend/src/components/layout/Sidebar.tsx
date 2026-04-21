"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Ticket, PhoneCall, BarChart3,
  ShieldCheck, Bell, BookOpen, Settings, LogOut,
  ChevronLeft, Zap, Users, ChevronRight, Plug,
} from "lucide-react";
import { useUIStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { useAlertsSummary } from "@/hooks/useAlertsSummary";
import { cn } from "@/lib/utils";

const NAV_GROUPS = [
  {
    label: "Core",
    items: [
      { href: "/dashboard",  icon: LayoutDashboard, label: "Command Center", badge: null },
      { href: "/tickets",    icon: Ticket,          label: "Tickets",        badge: null },
      { href: "/calls",      icon: PhoneCall,       label: "Calls",          badge: null },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/analytics",  icon: BarChart3,   label: "Analytics",     badge: null },
      { href: "/compliance", icon: ShieldCheck, label: "Compliance",    badge: null },
      { href: "/alerts",     icon: Bell,        label: "Alerts",        badge: null },
      { href: "/knowledge",  icon: BookOpen,    label: "Knowledge Base", badge: null },
      { href: "/customers",     icon: Users,       label: "Customers",     badge: null },
      { href: "/integrations",  icon: Plug,        label: "Integrations",  badge: null },
    ],
  },
];

const ROLE_COLOR: Record<string, string> = {
  admin:      "#6366F1",
  supervisor: "#10B981",
  agent:      "#F59E0B",
  viewer:     "#475569",
};

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();
  const { user, clearAuth } = useAuthStore();
  const { data: alertsSummary } = useAlertsSummary();

  const handleLogout = () => {
    clearAuth();
    router.push("/");
  };

  const initials = user?.full_name
    ? user.full_name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : "U";

  const roleColor = ROLE_COLOR[user?.role ?? "agent"] ?? "#6366F1";

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 68 : 236 }}
      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
      className="flex flex-col h-screen sticky top-0 z-40 overflow-hidden"
      style={{
        background: "var(--bg-panel)",
        borderRight: "1px solid var(--border)",
        flexShrink: 0,
      }}
    >
      {/* Logo */}
      <div
        className="flex items-center gap-3 px-3 py-4"
        style={{ borderBottom: "1px solid var(--border)", minHeight: 64 }}
      >
        <div
          className="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center glow-indigo"
          style={{
            background: "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
            boxShadow: "0 0 20px rgba(99,102,241,0.4)",
          }}
        >
          <Zap size={17} className="text-white" />
        </div>
        <AnimatePresence>
          {!sidebarCollapsed && (
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.1 }}
              className="flex flex-col leading-none"
            >
              <span className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                SigNity
              </span>
              <span className="gradient-text font-jakarta font-extrabold text-base leading-tight">
                NexaAI
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 flex flex-col gap-4 overflow-y-auto overflow-x-hidden">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            {/* Group label */}
            <AnimatePresence>
              {!sidebarCollapsed && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.1 }}
                  className="px-3 pb-1 text-xs font-bold uppercase tracking-widest"
                  style={{ color: "var(--text-muted)", fontSize: "0.6rem" }}
                >
                  {group.label}
                </motion.p>
              )}
            </AnimatePresence>

            {group.items.map(({ href, icon: Icon, label, badge }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              const alertsTotal = alertsSummary?.total;
              const alertsBadge =
                href === "/alerts" && typeof alertsTotal === "number" && alertsTotal > 0
                  ? String(alertsTotal)
                  : null;
              const displayBadge = alertsBadge ?? badge;
              return (
                <div key={href} className="sidebar-item-wrap">
                  <Link href={href}>
                    <motion.div
                      className={cn("nav-item relative", active && "active")}
                      whileTap={{ scale: 0.97 }}
                    >
                      {/* Active left bar glow */}
                      {active && (
                        <motion.div
                          layoutId="active-pill"
                          className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full"
                          style={{
                            background: "var(--indigo)",
                            boxShadow: "0 0 8px var(--indigo)",
                          }}
                        />
                      )}

                      <div className="relative flex-shrink-0 ml-1">
                        <div
                          style={{
                            background: active ? "rgba(99,102,241,0.18)" : "transparent",
                            borderRadius: 8,
                            padding: 5,
                            transition: "background 0.18s",
                            display: "flex",
                          }}
                        >
                          <Icon
                            size={16}
                            style={{ color: active ? "#a5b4fc" : "var(--text-secondary)" }}
                          />
                        </div>
                        {badge && (
                          <span
                            className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 rounded-full text-white flex items-center justify-center px-1"
                            style={{
                              background: "var(--crimson)",
                              fontSize: "0.58rem",
                              fontWeight: 700,
                              lineHeight: 1,
                            }}
                          >
                            {badge}
                          </span>
                        )}
                      </div>

                      <AnimatePresence>
                        {!sidebarCollapsed && (
                          <motion.span
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -6 }}
                            transition={{ duration: 0.1 }}
                            className="text-sm font-medium truncate flex-1"
                          >
                            {label}
                          </motion.span>
                        )}
                      </AnimatePresence>

                      {/* Chevron for active item */}
                      {!sidebarCollapsed && active && (
                        <ChevronRight size={12} style={{ color: "#a5b4fc", flexShrink: 0 }} />
                      )}
                    </motion.div>
                  </Link>

                  {/* Tooltip — only when collapsed */}
                  {sidebarCollapsed && (
                    <div className="sidebar-tooltip">
                      {label}
                      {displayBadge && (
                        <span
                          className="ml-2 px-1.5 py-0.5 rounded-full text-white"
                          style={{ background: "var(--crimson)", fontSize: "0.6rem", fontWeight: 700 }}
                        >
                          {displayBadge}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom section */}
      <div
        style={{
          borderTop: "1px solid var(--border)",
          padding: "10px 8px",
          display: "flex",
          flexDirection: "column",
          gap: 2,
        }}
      >
        {/* Settings */}
        <div className="sidebar-item-wrap">
          <Link href="/settings">
            <div className={cn("nav-item", pathname.startsWith("/settings") && "active")}>
              <div style={{ flexShrink: 0, padding: 5 }}>
                <Settings size={16} style={{ color: "var(--text-secondary)" }} />
              </div>
              <AnimatePresence>
                {!sidebarCollapsed && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-sm"
                  >
                    Settings
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </Link>
          {sidebarCollapsed && <div className="sidebar-tooltip">Settings</div>}
        </div>

        {/* User card */}
        <div
          className="flex items-center gap-2.5 px-2 py-2 rounded-xl"
          style={{
            background: "rgba(99,102,241,0.06)",
            border: "1px solid rgba(99,102,241,0.12)",
            marginTop: 4,
          }}
        >
          {/* Avatar */}
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
            style={{
              background: `linear-gradient(135deg, ${roleColor}33, ${roleColor}55)`,
              border: `1px solid ${roleColor}44`,
              color: roleColor,
            }}
          >
            {initials}
          </div>

          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 min-w-0"
              >
                <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {user?.full_name ?? "User"}
                </p>
                <p
                  className="text-xs capitalize font-medium"
                  style={{ color: roleColor, fontSize: "0.65rem" }}
                >
                  {user?.role ?? "agent"}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Logout */}
        <div className="sidebar-item-wrap">
          <button
            onClick={handleLogout}
            className="nav-item w-full text-left"
            style={{ color: "var(--crimson)", marginTop: 2 }}
          >
            <div style={{ flexShrink: 0, padding: 5 }}>
              <LogOut size={15} />
            </div>
            <AnimatePresence>
              {!sidebarCollapsed && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-sm"
                >
                  Logout
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          {sidebarCollapsed && <div className="sidebar-tooltip">Logout</div>}
        </div>

        {/* Collapse toggle */}
        <button
          onClick={toggleSidebar}
          className="flex items-center justify-center w-full py-2 rounded-xl transition-all"
          style={{
            color: "var(--text-muted)",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            marginTop: 4,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-elevated)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <motion.div
            animate={{ rotate: sidebarCollapsed ? 0 : 180 }}
            transition={{ duration: 0.22 }}
          >
            <ChevronRight size={14} />
          </motion.div>
        </button>
      </div>
    </motion.aside>
  );
}
