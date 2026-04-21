"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Ticket, PhoneCall, TrendingUp, AlertTriangle,
  ShieldAlert, Clock, BarChart2, Zap,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart,
} from "recharts";
import { dashboardApi } from "@/lib/api";
import { StatCard } from "@/components/shared/StatCard";
import { SentimentHeatmap } from "@/components/dashboard/SentimentHeatmap";
import { AgentLeaderboard } from "@/components/dashboard/AgentLeaderboard";
import { RiskBadge } from "@/components/shared/RiskBadge";
import { timeAgo, channelIcon, truncate } from "@/lib/utils";
import type { EscalationTrend, AgentLeaderboardEntry } from "@/types";

export default function DashboardPage() {
  const { data: overview, isLoading: ovLoading } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: () => dashboardApi.overview().then((r) => r.data),
    refetchInterval: 30_000,
    staleTime: 60_000,
  });

  const { data: leaderboard = [], isLoading: lbLoading } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => dashboardApi.leaderboard(10).then((r) => r.data),
    staleTime: 60_000,
  });

  const { data: trends = [], isError: trendsError } = useQuery({
    queryKey: ["escalation-trends"],
    queryFn: () => dashboardApi.escalationTrends(14).then((r) => r.data),
    staleTime: 60_000,
  });

  const { data: teamData, isError: teamError } = useQuery({
    queryKey: ["team-comparison"],
    queryFn: () => dashboardApi.teamComparison().then((r) => r.data),
    staleTime: 60_000,
  });

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Row */}
      <div className="stat-grid">
        <StatCard
          label="Total Tickets"
          value={overview?.total_tickets ?? 0}
          icon={Ticket}
          color="#6366F1"
          trend={overview?.ticket_trend}
        />
        <StatCard
          label="Total Calls"
          value={overview?.total_calls ?? 0}
          icon={PhoneCall}
          color="#38BDF8"
          trend={overview?.call_trend}
        />
        <StatCard
          label="Avg Quality Score"
          value={overview?.avg_ticket_score ?? 0}
          suffix="/ 100"
          icon={TrendingUp}
          color="#10B981"
          trend={overview?.score_trend}
        />
        <StatCard
          label="Escalation Rate"
          value={overview?.escalation_rate ?? 0}
          icon={AlertTriangle}
          color="#EF4444"
          isPercent
          trend={overview?.escalation_trend}
        />
      </div>

      {/* Second row: Trend chart + AI Insights */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Escalation Trend Chart */}
        <div className="xl:col-span-2 glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                Escalation Trend
              </h3>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                Last 14 days
              </p>
            </div>
          </div>
          {trendsError ? (
            <div className="flex items-center justify-center h-[160px]">
              <p className="text-xs" style={{ color: "var(--crimson)" }}>Failed to load chart</p>
            </div>
          ) : (
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={trends}>
              <defs>
                <linearGradient id="gradEsc" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366F1" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="date"
                tick={{ fill: "#475569", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => v?.slice(5)}
              />
              <YAxis hide />
              <Tooltip
                contentStyle={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  color: "var(--text-primary)",
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="total_tickets"
                stroke="#6366F1"
                fill="url(#gradTotal)"
                strokeWidth={2}
                dot={false}
                name="Total"
              />
              <Area
                type="monotone"
                dataKey="escalation_count"
                stroke="#EF4444"
                fill="url(#gradEsc)"
                strokeWidth={2}
                dot={false}
                name="Escalated"
              />
            </AreaChart>
          </ResponsiveContainer>
          )}
        </div>

        {/* AI Team Insights */}
        <div className="glass-card p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Zap size={14} style={{ color: "var(--indigo)" }} />
            <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
              AI Team Insights
            </h3>
          </div>
          {teamError ? (
            <div className="flex items-center justify-center py-6">
              <p className="text-xs" style={{ color: "var(--crimson)" }}>Failed to load insights</p>
            </div>
          ) : teamData ? (
            <>
              <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: "var(--bg-elevated)" }}>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>Team vs Company</span>
                <span
                  className="font-mono font-bold text-sm"
                  style={{ color: teamData.difference >= 0 ? "var(--emerald)" : "var(--crimson)" }}
                >
                  {teamData.difference >= 0 ? "+" : ""}{teamData.difference.toFixed(1)} pts
                </span>
              </div>

              {teamData?.insights?.key_strengths?.slice(0, 2)?.map((s: string, i: number) => (
                <div key={i} className="flex items-start gap-2">
                  <span style={{ color: "var(--emerald)", fontSize: 14, flexShrink: 0 }}>✓</span>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{s}</p>
                </div>
              ))}
              {teamData?.insights?.improvement_areas?.slice(0, 1)?.map((a: string, i: number) => (
                <div key={i} className="flex items-start gap-2">
                  <span style={{ color: "var(--amber)", fontSize: 14, flexShrink: 0 }}>⚡</span>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{a}</p>
                </div>
              ))}
            </>
          ) : (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => <div key={i} className="skeleton h-8 rounded-xl" />)}
            </div>
          )}
        </div>
      </div>

      {/* Third row: Heatmap + Leaderboard */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SentimentHeatmap />
        <AgentLeaderboard data={leaderboard as AgentLeaderboardEntry[]} loading={lbLoading} />
      </div>

      {/* Quick stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ovLoading ? (
          <>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-[72px] rounded-xl" />
            ))}
          </>
        ) : (
          <>
            <div className="glass-card p-4 flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(239,68,68,0.1)" }}
              >
                <ShieldAlert size={18} style={{ color: "var(--crimson)" }} />
              </div>
              <div>
                <p className="font-mono font-bold text-xl" style={{ color: "var(--text-primary)" }}>
                  {overview?.compliance_flag_count ?? 0}
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>Compliance Flags</p>
              </div>
            </div>
            <div className="glass-card p-4 flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(99,102,241,0.1)" }}
              >
                <BarChart2 size={18} style={{ color: "var(--indigo)" }} />
              </div>
              <div>
                <p className="font-mono font-bold text-xl" style={{ color: "var(--text-primary)" }}>
                  {overview?.avg_call_score?.toFixed(1) ?? "—"}
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>Avg Call Score</p>
              </div>
            </div>
            <div className="glass-card p-4 flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(16,185,129,0.1)" }}
              >
                <Clock size={18} style={{ color: "var(--emerald)" }} />
              </div>
              <div>
                <p className="font-mono font-bold text-xl" style={{ color: "var(--text-primary)" }}>
                  {overview?.avg_resolution_hours?.toFixed(1) ?? "—"}h
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>Avg Resolution</p>
              </div>
            </div>
            <div className="glass-card p-4 flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(245,158,11,0.1)" }}
              >
                <Ticket size={18} style={{ color: "#F59E0B" }} />
              </div>
              <div>
                <p className="font-mono font-bold text-xl" style={{ color: "var(--text-primary)" }}>
                  {overview?.pending_tickets ?? overview?.total_tickets ?? 0}
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>Pending Tickets</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
