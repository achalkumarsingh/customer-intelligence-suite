"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from "lucide-react";
import { useToastStore, type ToastType } from "@/store/toastStore";

const ICON: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 size={16} />,
  error: <XCircle size={16} />,
  warning: <AlertTriangle size={16} />,
  info: <Info size={16} />,
};

const COLORS: Record<ToastType, { bg: string; border: string; icon: string; bar: string }> = {
  success: {
    bg: "rgba(16,185,129,0.1)",
    border: "rgba(16,185,129,0.3)",
    icon: "#10B981",
    bar: "#10B981",
  },
  error: {
    bg: "rgba(239,68,68,0.1)",
    border: "rgba(239,68,68,0.35)",
    icon: "#EF4444",
    bar: "#EF4444",
  },
  warning: {
    bg: "rgba(245,158,11,0.1)",
    border: "rgba(245,158,11,0.3)",
    icon: "#F59E0B",
    bar: "#F59E0B",
  },
  info: {
    bg: "rgba(99,102,241,0.1)",
    border: "rgba(99,102,241,0.3)",
    icon: "#6366F1",
    bar: "#6366F1",
  },
};

export function ToastContainer() {
  const { toasts, remove } = useToastStore();

  return (
    <div
      style={{
        position: "fixed",
        bottom: 24,
        right: 24,
        zIndex: 99999,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        maxWidth: 380,
        width: "100%",
        pointerEvents: "none",
      }}
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const c = COLORS[t.type];
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 60, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, scale: 0.92 }}
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
              style={{
                background: "var(--bg-card)",
                border: `1px solid ${c.border}`,
                borderRadius: 14,
                padding: "12px 14px",
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                boxShadow: `0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px ${c.border}`,
                position: "relative",
                overflow: "hidden",
                pointerEvents: "all",
                cursor: "default",
              }}
            >
              {/* Color bar on left */}
              <div
                style={{
                  position: "absolute",
                  left: 0, top: 0, bottom: 0,
                  width: 3,
                  background: c.bar,
                  borderRadius: "14px 0 0 14px",
                }}
              />

              {/* Icon */}
              <div
                style={{
                  marginLeft: 6,
                  marginTop: 1,
                  color: c.icon,
                  flexShrink: 0,
                }}
              >
                {ICON[t.type]}
              </div>

              {/* Text */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    fontFamily: "var(--font-jakarta)",
                  }}
                >
                  {t.title}
                </p>
                {t.message && (
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--text-secondary)",
                      marginTop: 2,
                      lineHeight: 1.4,
                    }}
                  >
                    {t.message}
                  </p>
                )}
              </div>

              {/* Close */}
              <button
                onClick={() => remove(t.id)}
                style={{
                  flexShrink: 0,
                  width: 20, height: 20,
                  borderRadius: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-muted)",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  transition: "color 0.15s",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
              >
                <X size={12} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
