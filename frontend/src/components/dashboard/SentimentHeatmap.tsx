"use client";

import { useState } from "react";
import { motion } from "framer-motion";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Deterministic seeded pseudo-random (no Math.random — avoids SSR hydration mismatch)
function seeded(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function generateMockData() {
  return DAYS.map((day, di) =>
    HOURS.map((hour) => {
      const base = (hour >= 9 && hour <= 18) ? 0.5 : 0.2;
      const spike = (hour === 10 || hour === 14) ? 0.3 : 0;
      const weekend = (day === "Sat" || day === "Sun") ? -0.2 : 0;
      return Math.max(0, Math.min(1, base + spike + weekend + (seeded(di * 24 + hour) * 0.3 - 0.15)));
    })
  );
}

const DATA = generateMockData();

function sentimentColor(value: number): string {
  if (value > 0.75) return "#10B981";
  if (value > 0.55) return "#34D399";
  if (value > 0.4)  return "#6366F1";
  if (value > 0.25) return "#F59E0B";
  return "#EF4444";
}

export interface SentimentDistribution {
  positive: number;
  neutral: number;
  negative: number;
}

export function SentimentHeatmap({ distribution }: { distribution?: SentimentDistribution }) {
  const [tooltip, setTooltip] = useState<{ day: string; hour: number; val: number } | null>(null);

  const total = distribution ? distribution.positive + distribution.neutral + distribution.negative : 0;

  return (
    <div
      className="glass-card p-5"
      style={{ position: "relative" }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
            Sentiment Heatmap
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
            7-day × 24-hour sentiment intensity
          </p>
        </div>
        {/* Legend */}
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            {["#EF4444", "#F59E0B", "#6366F1", "#34D399", "#10B981"].map((c) => (
              <div key={c} style={{ width: 14, height: 14, background: c, borderRadius: 3, opacity: 0.9 }} />
            ))}
          </div>
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>Low → High</span>
        </div>
      </div>

      {/* Real Data Stat Pills */}
      {distribution && total > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="p-2 rounded-lg text-center" style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)" }}>
            <p className="text-[10px] uppercase font-bold" style={{ color: "#10B981" }}>Positive</p>
            <p className="text-lg font-mono font-bold" style={{ color: "var(--text-primary)" }}>
              {distribution.positive} <span className="text-xs font-normal opacity-70">({((distribution.positive / total) * 100).toFixed(0)}%)</span>
            </p>
          </div>
          <div className="p-2 rounded-lg text-center" style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)" }}>
            <p className="text-[10px] uppercase font-bold" style={{ color: "#6366F1" }}>Neutral</p>
            <p className="text-lg font-mono font-bold" style={{ color: "var(--text-primary)" }}>
              {distribution.neutral} <span className="text-xs font-normal opacity-70">({((distribution.neutral / total) * 100).toFixed(0)}%)</span>
            </p>
          </div>
          <div className="p-2 rounded-lg text-center" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <p className="text-[10px] uppercase font-bold" style={{ color: "#EF4444" }}>Negative</p>
            <p className="text-lg font-mono font-bold" style={{ color: "var(--text-primary)" }}>
              {distribution.negative} <span className="text-xs font-normal opacity-70">({((distribution.negative / total) * 100).toFixed(0)}%)</span>
            </p>
          </div>
        </div>
      )}

      {/* Hour axis */}
      <div className="flex mb-1" style={{ paddingLeft: 36 }}>
        {HOURS.filter((h) => h % 3 === 0).map((h) => (
          <div
            key={h}
            className="text-center font-mono"
            style={{
              width: `${(3 / 24) * 100}%`,
              fontSize: "0.6rem",
              color: "var(--text-muted)",
            }}
          >
            {String(h).padStart(2, "0")}h
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="flex flex-col gap-1">
        {DAYS.map((day, di) => (
          <div key={day} className="flex items-center gap-1">
            <span
              className="text-right font-mono"
              style={{ width: 28, fontSize: "0.65rem", color: "var(--text-muted)", flexShrink: 0 }}
            >
              {day}
            </span>
            <div className="flex gap-0.5 flex-1">
              {HOURS.map((hour) => {
                const val = DATA[di][hour];
                const col = sentimentColor(val);
                return (
                  <motion.div
                    key={hour}
                    className="heatmap-cell flex-1"
                    style={{
                      height: 18,
                      background: col,
                      opacity: 0.15 + val * 0.8,
                      position: "relative",
                    }}
                    whileHover={{ scale: 1.4, zIndex: 10, opacity: 1 }}
                    onHoverStart={() => setTooltip({ day, hour, val })}
                    onHoverEnd={() => setTooltip(null)}
                    initial={{ opacity: 0, scaleY: 0 }}
                    animate={{ opacity: 0.15 + val * 0.8, scaleY: 1 }}
                    transition={{ delay: di * 0.05 + hour * 0.01, duration: 0.3 }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute z-20 px-3 py-2 rounded-xl text-xs pointer-events-none"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
            top: 60, right: 20,
          }}
        >
          <strong>{tooltip.day}</strong> at <strong>{String(tooltip.hour).padStart(2, "0")}:00</strong>
          <br />
          Sentiment:{" "}
          <span style={{ color: sentimentColor(tooltip.val), fontWeight: 700 }}>
            {tooltip.val > 0.65 ? "Positive" : tooltip.val > 0.4 ? "Neutral" : "Negative"}
          </span>{" "}
          ({(tooltip.val * 100).toFixed(0)}%)
        </div>
      )}
    </div>
  );
}
