"use client";

import { motion, useMotionValue, animate } from "framer-motion";
import { useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface Props {
  label: string;
  value: number | string;
  suffix?: string;
  icon: LucideIcon;
  color?: string;
  trend?: number;
  isPercent?: boolean;
  subLabel?: string;
}

export function StatCard({ label, value, suffix, icon: Icon, color = "#6366F1", trend, isPercent, subLabel }: Props) {
  const isNumeric = typeof value === "number";
  const motionVal = useMotionValue(0);
  const displayRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!isNumeric) return;
    const ctrl = animate(motionVal, value as number, {
      duration: 0.8,
      ease: [0.4, 0, 0.2, 1],
      onUpdate: (v) => {
        if (displayRef.current) {
          displayRef.current.textContent = isPercent
            ? (v * 100).toFixed(1) + "%"
            : Math.round(v).toLocaleString();
        }
      },
    });
    return ctrl.stop;
  }, [value, isNumeric, isPercent, motionVal]);

  const trendUp = trend !== undefined && trend >= 0;
  const trendColor = trendUp ? "#10B981" : "#EF4444";

  return (
    <motion.div
      whileHover={{ y: -2, boxShadow: `0 8px 32px ${color}18` }}
      className="glass-card p-5 flex flex-col gap-3 relative overflow-hidden"
      style={{ transition: "box-shadow 0.2s, transform 0.2s" }}
    >
      {/* Subtle top color bar */}
      <div
        style={{
          position: "absolute",
          top: 0, left: 0, right: 0, height: 2,
          background: `linear-gradient(90deg, ${color}80, transparent)`,
          borderRadius: "16px 16px 0 0",
        }}
      />

      <div className="flex items-center justify-between">
        <p
          className="text-xs font-semibold uppercase tracking-widest"
          style={{ color: "var(--text-muted)", letterSpacing: "0.07em" }}
        >
          {label}
        </p>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{
            background: `${color}14`,
            border: `1px solid ${color}28`,
          }}
        >
          <Icon size={15} style={{ color }} />
        </div>
      </div>

      <div className="flex items-end gap-1.5">
        <span
          className="font-mono font-bold text-3xl leading-none"
          style={{ color: "var(--text-primary)" }}
          ref={displayRef}
        >
          {isNumeric
            ? isPercent
              ? ((value as number) * 100).toFixed(1) + "%"
              : Math.round(value as number).toLocaleString()
            : value}
        </span>
        {suffix && (
          <span className="text-sm mb-0.5 font-medium" style={{ color: "var(--text-muted)" }}>
            {suffix}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between">
        {subLabel && (
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            {subLabel}
          </span>
        )}
        {trend !== undefined && (
          <div className="flex items-center gap-1 ml-auto">
            {trendUp ? (
              <TrendingUp size={11} style={{ color: trendColor }} />
            ) : (
              <TrendingDown size={11} style={{ color: trendColor }} />
            )}
            <span className="text-xs font-bold" style={{ color: trendColor }}>
              {Math.abs(trend).toFixed(1)}%
            </span>
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              vs last period
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
