"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Bell, Sparkles, X, Command } from "lucide-react";
import { useUIStore } from "@/store/uiStore";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAlertsSummary } from "@/hooks/useAlertsSummary";

export function Header({ title }: { title?: string }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { copilotOpen, setCopilotOpen } = useUIStore();
  const router = useRouter();
  const { data: alertsSummary } = useAlertsSummary();
  const headerAlertsTotal = alertsSummary?.total;
  const showHeaderAlertsBadge =
    typeof headerAlertsTotal === "number" && headerAlertsTotal > 0;

  // ⌘K / Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape" && focused) {
        setQuery("");
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [focused]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    inputRef.current?.blur();
  };

  return (
    <header
      className="flex items-center justify-between px-5 py-2.5 sticky top-0 z-30"
      style={{
        background: "rgba(8,12,26,0.88)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderBottom: "1px solid var(--border)",
        minHeight: 56,
        transition: "background 350ms cubic-bezier(0.23, 1, 0.320, 1), border-color 350ms cubic-bezier(0.23, 1, 0.320, 1)",
      }}
    >
      {/* Page title */}
      <div className="min-w-0 flex-shrink-0 mr-4">
        {title && (
          <div className="flex items-center gap-2">
            <h1
              className="font-jakarta font-bold text-base leading-none"
              style={{ color: "var(--text-primary)" }}
            >
              {title}
            </h1>
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{
                background: "var(--indigo)",
                boxShadow: "0 0 6px var(--indigo)",
              }}
            />
          </div>
        )}
      </div>

      {/* Search */}
      <form
        onSubmit={handleSearch}
        className="flex-1 max-w-md mx-auto relative"
      >
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: focused ? "var(--indigo)" : "var(--text-muted)", transition: "color 0.2s" }}
        />
        <input
          ref={inputRef}
          className="nx-input pl-9 pr-20 py-2.5 text-sm"
          style={{
            borderColor: focused ? "var(--indigo)" : "var(--border)",
            boxShadow: focused ? "0 0 0 3px rgba(99,102,241,0.12)" : "none",
            transition: "border-color 0.2s, box-shadow 0.2s",
            fontSize: "0.82rem",
          }}
          placeholder="Search tickets, agents…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />

        {/* Right side of input */}
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          <AnimatePresence>
            {query ? (
              <motion.button
                key="clear"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                type="button"
                onClick={() => { setQuery(""); inputRef.current?.focus(); }}
                className="w-5 h-5 rounded-full flex items-center justify-center"
                style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
              >
                <X size={10} style={{ color: "var(--text-muted)" }} />
              </motion.button>
            ) : (
              <motion.div
                key="shortcut"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-0.5"
              >
                <kbd><Command size={9} style={{ display: "inline" }} /></kbd>
                <kbd>K</kbd>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </form>

      {/* Right actions */}
      <div className="flex items-center gap-2 ml-4 flex-shrink-0">
        {/* Theme Toggle */}
        <ThemeToggle />

        {/* Live indicator */}
        <div
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg"
          style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)" }}
        >
          <div className="live-dot" style={{ width: 6, height: 6 }} />
          <span className="text-xs font-mono font-semibold" style={{ color: "var(--emerald)", fontSize: "0.68rem" }}>
            LIVE
          </span>
        </div>

        {/* Notifications — alerts summary */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.93 }}
          onClick={() => router.push("/alerts")}
          className="relative w-8 h-8 rounded-xl flex items-center justify-center"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            color: "var(--text-secondary)",
          }}
          aria-label="Open alerts"
        >
          <Bell size={14} />
          {showHeaderAlertsBadge ? (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-white flex items-center justify-center"
              style={{
                background: "var(--crimson)",
                boxShadow: "0 0 6px var(--crimson)",
                border: "1px solid var(--bg-panel)",
                fontSize: "0.62rem",
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              {headerAlertsTotal > 99 ? "99+" : headerAlertsTotal}
            </span>
          ) : null}
        </motion.button>

        {/* AI Copilot toggle */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setCopilotOpen(!copilotOpen)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold"
          style={{
            background: copilotOpen
              ? "linear-gradient(135deg, #6366F1, #8B5CF6)"
              : "var(--bg-elevated)",
            border: `1px solid ${copilotOpen ? "transparent" : "var(--border)"}`,
            color: copilotOpen ? "white" : "var(--text-secondary)",
            boxShadow: copilotOpen ? "0 0 20px rgba(99,102,241,0.4), 0 4px 12px rgba(99,102,241,0.2)" : "none",
            transition: "all 0.2s",
            fontSize: "0.8rem",
          }}
        >
          <Sparkles size={13} />
          <span className="hidden sm:inline">AI Copilot</span>
        </motion.button>
      </div>
    </header>
  );
}
