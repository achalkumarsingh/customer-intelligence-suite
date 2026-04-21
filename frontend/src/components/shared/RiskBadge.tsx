"use client";

import { motion } from "framer-motion";
import { getRiskColor, capitalize } from "@/lib/utils";

interface Props {
  level: string;
  pulse?: boolean;
  size?: "sm" | "md";
}

export function RiskBadge({ level, pulse = false, size = "md" }: Props) {
  const color = getRiskColor(level);
  const isCritical = level === "critical" || level === "breached";
  const px = size === "sm" ? "6px 10px" : "4px 12px";
  const fontSize = size === "sm" ? "0.65rem" : "0.7rem";

  return (
    <motion.div
      animate={pulse && isCritical ? { opacity: [1, 0.6, 1] } : {}}
      transition={{ repeat: Infinity, duration: 1.5 }}
      className="inline-flex items-center gap-1.5"
      style={{
        background: `${color}18`,
        border: `1px solid ${color}55`,
        borderRadius: 99,
        padding: px,
        fontSize,
        fontWeight: 700,
        color,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        fontFamily: "var(--font-inter)",
        whiteSpace: "nowrap",
      }}
    >
      <div
        style={{
          width: 5, height: 5,
          borderRadius: "50%",
          background: color,
          boxShadow: `0 0 6px ${color}`,
        }}
      />
      {capitalize(level)}
    </motion.div>
  );
}
