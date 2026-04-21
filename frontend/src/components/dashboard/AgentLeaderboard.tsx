"use client";

import { motion } from "framer-motion";
import { Trophy, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { ScoreCircle } from "@/components/shared/ScoreCircle";
import type { AgentLeaderboardEntry } from "@/types";

interface Props {
  data: AgentLeaderboardEntry[];
  loading?: boolean;
}

const RANK_COLORS = ["#F59E0B", "#94A3B8", "#CD7F32"];
const RANK_LABELS = ["🥇", "🥈", "🥉"];

export function AgentLeaderboard({ data, loading }: Props) {
  if (loading) {
    return (
      <div className="glass-card p-5">
        <h3 className="font-jakarta font-bold text-sm mb-4" style={{ color: "var(--text-primary)" }}>
          Agent Leaderboard
        </h3>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skeleton h-14 mb-2 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Trophy size={16} style={{ color: "#F59E0B" }} />
          <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
            Agent Leaderboard
          </h3>
        </div>
        <span className="text-xs" style={{ color: "var(--text-muted)" }}>
          {data.length} agents
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {data.map((agent, i) => {
          const isTop3 = i < 3;
          const needsCoaching = agent.avg_score < 70;

          return (
            <motion.div
              key={agent.agent_id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07, duration: 0.3 }}
              className="flex items-center gap-3 p-3 rounded-xl glass-card-hover cursor-pointer"
              style={{
                background: isTop3 ? `${RANK_COLORS[i]}08` : "var(--bg-elevated)",
                border: `1px solid ${isTop3 ? RANK_COLORS[i] + "30" : "var(--border)"}`,
              }}
            >
              {/* Rank */}
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={{
                  background: isTop3 ? `${RANK_COLORS[i]}20` : "var(--bg-card)",
                  color: isTop3 ? RANK_COLORS[i] : "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {isTop3 ? RANK_LABELS[i] : `#${agent.rank}`}
              </div>

              {/* Avatar */}
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={{
                  background: "var(--indigo)",
                  color: "white",
                }}
              >
                {agent.agent_name.charAt(0)}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p
                  className="text-sm font-semibold truncate"
                  style={{ color: "var(--text-primary)" }}
                >
                  {agent.agent_name}
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {agent.ticket_count} tickets
                </p>
              </div>

              {/* Score */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {needsCoaching && (
                  <span
                    className="text-xs px-2 py-0.5 rounded-lg"
                    style={{
                      background: "rgba(239,68,68,0.1)",
                      color: "var(--crimson)",
                      fontSize: "0.65rem",
                    }}
                  >
                    Needs Coaching
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <span
                    className="font-mono font-bold text-base"
                    style={{
                      color: agent.avg_score >= 85 ? "var(--emerald)"
                           : agent.avg_score >= 70 ? "var(--indigo)"
                           : "var(--crimson)",
                    }}
                  >
                    {agent.avg_score.toFixed(1)}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
