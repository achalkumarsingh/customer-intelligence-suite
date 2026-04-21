"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Cell,
  ReferenceLine,
  ReferenceArea,
} from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  TicketCheck,
  PhoneCall,
  AlertTriangle,
  Star,
  Target,
  Brain,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Download,
  X,
  Award,
  Zap,
  Shield,
  BookOpen,
  BarChart2,
  Activity,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
} from "lucide-react";
import { dashboardApi, reportsApi, coachingApi, complianceApi, callsApi } from "@/lib/api";
import { timeAgo } from "@/lib/utils";
import { StatCard } from "@/components/shared/StatCard";
import { ScoreCircle } from "@/components/shared/ScoreCircle";
import type {
  DashboardOverview,
  AgentLeaderboardEntry,
  EscalationTrend,
  TeamComparison,
  QualityReport,
} from "@/types";
import { toast } from "@/store/toastStore";

type PeriodDays = 14 | 30 | 60;

type AgentQuadrant = "stars" | "underutilized" | "needs_coaching" | "priority_coaching";

interface AgentMatrixPoint extends AgentLeaderboardEntry {
  quadrant: AgentQuadrant;
  x: number;
  y: number;
}

interface CoachingAgent {
  agent_id: string;
  agent_name: string;
  current_score: number;
  target_score: number;
  gap: number;
  tickets_audited: number;
  recommended_focus: string;
  training_link: string;
}

interface DrilldownState {
  agent: AgentLeaderboardEntry | null;
  isOpen: boolean;
}

/** Maps `/compliance/score-averages` (actual + optional *_score aliases). */
interface ComplianceScoreAveragesPayload {
  greeting?: number;
  greeting_score?: number;
  empathy?: number;
  policy?: number;
  compliance_score?: number;
  accuracy?: number;
  resolution?: number;
  resolution_score?: number;
  clarity?: number;
  responsiveness?: number;
  response_time_score?: number;
  closure?: number;
}

interface CoachingPlanApiResponse {
  coaching_text?: string;
  coaching_notes?: string;
  content?: string;
}

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: "easeOut" as const },
};

function formatDate(iso: string | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function capitalizeWords(s: string): string {
  if (!s) return "—";
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

type AnalyticsCallListItem = {
  id: string;
  call_reference: string;
  call_type: string;
  status: string;
  customer_name?: string | null;
  created_at: string;
  audit_score?: { overall_score?: number } | null;
  sentiment_analysis?: { overall_sentiment?: string } | null;
};

export default function AnalyticsPage() {
  const [periodDays, setPeriodDays] = useState<PeriodDays>(30);
  const [trendDays, setTrendDays] = useState<PeriodDays>(30);
  const [drilldown, setDrilldown] = useState<DrilldownState>({ agent: null, isOpen: false });
  const [expandedCoachingId, setExpandedCoachingId] = useState<string | null>(null);
  const [generatingPlanFor, setGeneratingPlanFor] = useState<Set<string>>(new Set());
  const [generatedPlans, setGeneratedPlans] = useState<Record<string, string>>({});
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportData, setReportData] = useState<QualityReport | null>(null);
  const [showReportPanel, setShowReportPanel] = useState(false);
  const [reportAiUnavailable, setReportAiUnavailable] = useState(false);
  const [reportErrorBanner, setReportErrorBanner] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const overviewParams = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - periodDays);
    return {
      start_date: start.toISOString(),
      end_date: end.toISOString(),
    };
  }, [periodDays]);

  const {
    data: overview,
    isLoading: ovLoading,
    isError: ovError,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ["dashboard-overview", periodDays],
    queryFn: () => dashboardApi.overview(overviewParams).then((r) => r.data as DashboardOverview),
    refetchInterval: 60_000,
  });

  const {
    data: leaderboard = [],
    isLoading: lbLoading,
    isError: lbError,
    refetch: refetchLeaderboard,
  } = useQuery({
    queryKey: ["leaderboard", "full"],
    queryFn: () => dashboardApi.leaderboard(50).then((r) => r.data as AgentLeaderboardEntry[]),
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: trends = [],
    isLoading: trendsLoading,
    isError: trendsError,
    refetch: refetchTrends,
  } = useQuery({
    queryKey: ["escalation-trends", trendDays],
    queryFn: () =>
      dashboardApi.escalationTrends(trendDays).then((r) => r.data as EscalationTrend[]),
  });

  const {
    data: teamData,
    isLoading: teamLoading,
    isError: teamError,
    refetch: refetchTeam,
  } = useQuery({
    queryKey: ["team-comparison"],
    queryFn: () => dashboardApi.teamComparison().then((r) => r.data as TeamComparison),
    staleTime: 10 * 60 * 1000,
  });

  const {
    data: coachingAgents = [],
    isLoading: coachingLoading,
    isError: coachingError,
    refetch: refetchCoaching,
  } = useQuery({
    queryKey: ["team-coaching-plan"],
    queryFn: () => dashboardApi.teamCoachingPlan().then((r) => r.data as CoachingAgent[]),
    staleTime: 5 * 60 * 1000,
  });

  const { data: latestReport } = useQuery({
    queryKey: ["reports", "latest"],
    queryFn: () => reportsApi.latest(1).then((r) => (r.data as QualityReport[])?.[0] ?? null),
    staleTime: Infinity,
    retry: false,
  });

  const { data: scoreAverages } = useQuery({
    queryKey: ["compliance-score-averages"],
    queryFn: () => complianceApi.getScoreAverages().then((r) => r.data as ComplianceScoreAveragesPayload),
    staleTime: 10 * 60 * 1000,
  });

  const { data: callsInsightData, isLoading: callsInsightLoading } = useQuery({
    queryKey: ["analytics-calls-insight"],
    queryFn: () =>
      callsApi.list({ page: 1, page_size: 50 }).then(
        (r) =>
          r.data as {
            items: AnalyticsCallListItem[];
            total: number;
          },
      ),
    staleTime: 60_000,
  });

  const callsInsight = useMemo(() => {
    const items = callsInsightData?.items ?? [];
    const recent = items.slice(0, 5);
    const typeMap: Record<string, number> = {};
    const sentMap: Record<string, number> = {};
    for (const c of items) {
      const t = (c.call_type || "unknown").toLowerCase();
      typeMap[t] = (typeMap[t] ?? 0) + 1;
      const raw = (c.sentiment_analysis?.overall_sentiment || "").trim();
      const s = raw ? raw.toLowerCase() : "pending";
      sentMap[s] = (sentMap[s] ?? 0) + 1;
    }
    const typeChart = Object.entries(typeMap)
      .map(([name, count]) => ({ name: capitalizeWords(name), count }))
      .sort((a, b) => b.count - a.count);
    const sentChart = Object.entries(sentMap)
      .map(([name, count]) => ({ name: capitalizeWords(name), count }))
      .sort((a, b) => b.count - a.count);
    return {
      recent,
      typeChart,
      sentChart,
      total: callsInsightData?.total ?? 0,
      loaded: items.length,
    };
  }, [callsInsightData]);

  const matrixPoints: AgentMatrixPoint[] = useMemo(() => {
    if (!leaderboard.length) return [];
    const sorted_scores = [...leaderboard].map((a) => a.avg_score).sort((a, b) => a - b);
    const sorted_counts = [...leaderboard].map((a) => a.ticket_count).sort((a, b) => a - b);
    const mid = Math.floor(sorted_scores.length / 2);
    const medianScore = sorted_scores[mid] ?? 0;
    const medianCount = sorted_counts[mid] ?? 0;

    return leaderboard.map((agent) => {
      const highVol = agent.ticket_count >= medianCount;
      const highScore = agent.avg_score >= medianScore;
      let quadrant: AgentQuadrant;
      if (highVol && highScore) quadrant = "stars";
      else if (!highVol && highScore) quadrant = "underutilized";
      else if (highVol && !highScore) quadrant = "needs_coaching";
      else quadrant = "priority_coaching";
      return { ...agent, quadrant, x: agent.ticket_count, y: agent.avg_score };
    });
  }, [leaderboard]);

  const QUADRANT_COLORS: Record<AgentQuadrant, string> = {
    stars: "#10B981",
    underutilized: "#6366F1",
    needs_coaching: "#F59E0B",
    priority_coaching: "#EF4444",
  };

  const QUADRANT_LABELS: Record<AgentQuadrant, string> = {
    stars: "Stars",
    underutilized: "Underutilized",
    needs_coaching: "Needs Coaching",
    priority_coaching: "Priority Coaching",
  };

  const { medianCount, medianScore, xMin, xMax } = useMemo(() => {
    if (!matrixPoints.length) {
      return { medianCount: 0, medianScore: 0, xMin: 0, xMax: 1 };
    }
    const sorted_scores = [...matrixPoints].map((a) => a.avg_score).sort((a, b) => a - b);
    const sorted_counts = [...matrixPoints].map((a) => a.x).sort((a, b) => a - b);
    const mid = Math.floor(sorted_scores.length / 2);
    const mScore = sorted_scores[mid] ?? 0;
    const mCount = sorted_counts[mid] ?? 0;
    const xs = matrixPoints.map((p) => p.x);
    const minX = Math.min(0, ...xs);
    const maxX = Math.max(mCount * 2, ...xs, 1);
    return { medianCount: mCount, medianScore: mScore, xMin: minX, xMax: maxX };
  }, [matrixPoints]);

  const radarData = [
    { criterion: "Greeting", score: scoreAverages?.greeting_score ?? scoreAverages?.greeting ?? 0 },
    { criterion: "Empathy", score: scoreAverages?.empathy ?? 0 },
    {
      criterion: "Compliance",
      score: scoreAverages?.compliance_score ?? scoreAverages?.policy ?? 0,
    },
    { criterion: "Accuracy", score: scoreAverages?.accuracy ?? 0 },
    {
      criterion: "Resolution",
      score: scoreAverages?.resolution_score ?? scoreAverages?.resolution ?? 0,
    },
    { criterion: "Clarity", score: scoreAverages?.clarity ?? 0 },
    {
      criterion: "Response Time",
      score: scoreAverages?.response_time_score ?? scoreAverages?.responsiveness ?? 0,
    },
    { criterion: "Closure", score: scoreAverages?.closure ?? 0 },
  ];

  const handleGeneratePlan = async (agentId: string) => {
    setGeneratingPlanFor((prev) => new Set(prev).add(agentId));
    try {
      const res = await coachingApi.generatePlan(agentId).then((r) => r.data as CoachingPlanApiResponse);
      const text =
        res?.coaching_notes ?? res?.coaching_text ?? res?.content ?? JSON.stringify(res ?? {});
      setGeneratedPlans((prev) => ({ ...prev, [agentId]: text }));
    } catch {
      toast.error("Coaching plan failed", "Could not generate plan for this agent.");
    } finally {
      setGeneratingPlanFor((prev) => {
        const s = new Set(prev);
        s.delete(agentId);
        return s;
      });
    }
  };

  const handleGenerateReport = async () => {
    setReportErrorBanner(null);
    setReportAiUnavailable(false);
    setIsGeneratingReport(true);
    try {
      const res = await reportsApi.generateWeekly().then(
        (r) => r.data as QualityReport & { ai_available?: boolean },
      );
      setReportData(res);
      setReportAiUnavailable(res.ai_available === false);
      setShowReportPanel(true);
      queryClient.invalidateQueries({ queryKey: ["reports", "latest"] });
    } catch {
      setReportErrorBanner("Failed to generate weekly report. Please try again.");
      toast.error("Report generation failed", "The server could not create a weekly report.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const failedBlock = (refetch: () => void) => (
    <div className="empty-state">
      Failed to load data.{" "}
      <button type="button" className="btn-ghost" onClick={() => refetch()}>
        Retry
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-6 page-enter">
      {/* Section 1 */}
      <motion.div {...fadeUp} className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-start gap-3">
          <Brain size={28} style={{ color: "var(--indigo)", flexShrink: 0, marginTop: 4 }} />
          <div>
            <h1
              style={{
                fontFamily: "var(--font-jakarta)",
                fontSize: 24,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              Analytics & Coaching
            </h1>
            <p style={{ color: "var(--text-muted)", fontSize: 14, marginTop: 4 }}>
              Performance intelligence across tickets, calls, and agents
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <BookOpen size={16} style={{ color: "var(--text-muted)" }} />
          <Users size={16} style={{ color: "var(--text-muted)" }} />
          <Activity size={16} style={{ color: "var(--text-muted)" }} />
          {([14, 30, 60] as PeriodDays[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setPeriodDays(d);
                setTrendDays(d);
              }}
              className={periodDays === d ? "btn-primary" : "btn-ghost"}
              style={{ fontSize: 13, padding: "6px 14px" }}
            >
              {d}d
            </button>
          ))}
        </div>
      </motion.div>

      {/* Section 2 */}
      <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.05 }}>
        {ovError ? (
          failedBlock(refetchOverview)
        ) : ovLoading ? (
          <div className="stat-grid">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton h-28 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="stat-grid">
            {(
              [
                <StatCard
                  key="tickets"
                  label="Avg Ticket Quality"
                  value={overview?.avg_ticket_score ?? 0}
                  suffix="/ 100"
                  icon={TicketCheck}
                  color="#6366F1"
                  subLabel={`${overview?.total_tickets ?? 0} tickets audited`}
                />,
                <StatCard
                  key="calls"
                  label="Avg Call Quality"
                  value={overview?.avg_call_score ?? 0}
                  suffix="/ 100"
                  icon={PhoneCall}
                  color="#10B981"
                  subLabel={`${overview?.total_calls ?? 0} calls reviewed`}
                />,
                <StatCard
                  key="esc"
                  label="Escalation Rate"
                  value={overview?.escalation_rate ?? 0}
                  isPercent
                  icon={AlertTriangle}
                  color="#EF4444"
                  subLabel="of all tickets escalated"
                />,
                <StatCard
                  key="compliance"
                  label="Compliance Flags"
                  value={overview?.compliance_flag_count ?? 0}
                  icon={Shield}
                  color="#F59E0B"
                  subLabel="active violations"
                />,
                <StatCard
                  key="resolution"
                  label="Avg Resolution"
                  value={overview?.avg_resolution_hours ?? 0}
                  suffix="h"
                  icon={Clock}
                  color="#38BDF8"
                  subLabel={`First response: ${overview?.avg_first_response_minutes ?? 0}m`}
                />,
              ] as const
            ).map((card, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: "easeOut", delay: i * 0.05 }}
              >
                {card}
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Call activity — drill-down to /calls */}
      <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.065 }}>
        <div className="glass-card card-accent-top p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <div className="flex items-start gap-2">
              <PhoneCall size={20} style={{ color: "#10B981", flexShrink: 0, marginTop: 2 }} />
              <div>
                <h2
                  style={{
                    fontFamily: "var(--font-jakarta)",
                    fontSize: 16,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                  }}
                >
                  Call activity
                </h2>
                <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                  Up to 50 newest calls for type & sentiment mix
                  {callsInsight.total > 0 ? ` · ${callsInsight.total} total in system` : ""}
                </p>
              </div>
            </div>
            <Link
              href="/calls"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors"
              style={{
                color: "var(--indigo)",
                border: "1px solid var(--border)",
                background: "var(--bg-elevated)",
              }}
            >
              View all calls
              <ArrowUpRight size={16} />
            </Link>
          </div>

          {callsInsightLoading ? (
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="skeleton h-44 rounded-xl lg:col-span-1" />
              <div className="skeleton h-44 rounded-xl" />
              <div className="skeleton h-44 rounded-xl" />
            </div>
          ) : callsInsight.total === 0 && callsInsight.loaded === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>
              No calls recorded yet. Open{" "}
              <Link href="/calls" className="underline" style={{ color: "var(--indigo)", fontWeight: 600 }}>
                Call Analytics
              </Link>{" "}
              to log or upload a call.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              <div
                className="rounded-xl p-3"
                style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-dim)" }}
              >
                <p
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "var(--text-muted)",
                    marginBottom: 10,
                  }}
                >
                  Recent calls
                </p>
                <ul className="flex flex-col gap-1">
                  {callsInsight.recent.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/calls/${c.id}`}
                        className="block rounded-lg px-2 py-2 transition-colors"
                        style={{ border: "1px solid transparent" }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "var(--bg-surface)";
                          e.currentTarget.style.borderColor = "var(--border-dim)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "transparent";
                          e.currentTarget.style.borderColor = "transparent";
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className="font-mono text-xs font-semibold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {c.call_reference}
                          </span>
                          <span className="shrink-0 text-[10px]" style={{ color: "var(--text-muted)" }}>
                            {timeAgo(c.created_at)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                          {c.customer_name ?? "—"} · {capitalizeWords(c.call_type || "support")}
                          {typeof c.audit_score?.overall_score === "number"
                            ? ` · ${c.audit_score.overall_score.toFixed(0)}`
                            : ""}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
                {callsInsight.recent.length === 0 ? (
                  <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>No items in current page.</p>
                ) : null}
              </div>

              <div
                className="rounded-xl p-3"
                style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-dim)" }}
              >
                <p
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "var(--text-muted)",
                    marginBottom: 10,
                  }}
                >
                  By call type
                </p>
                {callsInsight.typeChart.length === 0 ? (
                  <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>No data.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart
                      data={callsInsight.typeChart}
                      layout="vertical"
                      margin={{ left: 8, right: 8, top: 4, bottom: 4 }}
                    >
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={88}
                        tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="count" name="Calls" fill="#10B981" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div
                className="rounded-xl p-3"
                style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-dim)" }}
              >
                <p
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "var(--text-muted)",
                    marginBottom: 10,
                  }}
                >
                  By sentiment
                </p>
                {callsInsight.sentChart.length === 0 ? (
                  <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>No data.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart
                      data={callsInsight.sentChart}
                      layout="vertical"
                      margin={{ left: 8, right: 8, top: 4, bottom: 4 }}
                    >
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={88}
                        tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="count" name="Calls" radius={[0, 4, 4, 0]}>
                        {callsInsight.sentChart.map((_, i) => (
                          <Cell
                            key={i}
                            fill={["#10B981", "#6366F1", "#F59E0B", "#EF4444", "#94A3B8"][i % 5]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Section 3 */}
      <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.08 }}>
        {trendsError ? (
          failedBlock(refetchTrends)
        ) : (
          <div className="glass-card card-accent-top p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
              <div>
                <h2
                  style={{
                    fontFamily: "var(--font-jakarta)",
                    fontSize: 16,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                  }}
                >
                  Quality Trends
                </h2>
                <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                  Ticket volume vs escalations over time
                </p>
              </div>
              <div className="flex gap-2">
                {([14, 30, 60] as PeriodDays[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setTrendDays(d)}
                    className={trendDays === d ? "btn-primary" : "btn-ghost"}
                    style={{ fontSize: 12, padding: "4px 10px" }}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            {trendsLoading ? (
              <div className="skeleton h-48 rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trends} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradTickets" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradEsc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    tick={{
                      fill: "#4A6080",
                      fontSize: 11,
                      fontFamily: "var(--font-inter)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => String(v).slice(5)}
                  />
                  <YAxis hide />
                  <CartesianGrid stroke="var(--border-dim)" strokeDasharray="3 3" vertical={false} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      color: "var(--text-primary)",
                      fontSize: 12,
                      fontFamily: "var(--font-inter)",
                    }}
                    labelStyle={{ color: "var(--text-muted)", marginBottom: 4 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total_tickets"
                    name="Total Tickets"
                    stroke="#6366F1"
                    fill="url(#gradTickets)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="escalation_count"
                    name="Escalations"
                    stroke="#EF4444"
                    fill="url(#gradEsc)"
                    strokeWidth={2}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}

            <div className="flex gap-4 mt-3 flex-wrap">
              {[
                { color: "#6366F1", label: "Total Tickets" },
                { color: "#EF4444", label: "Escalations" },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: color }} />
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* Section 4 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <motion.div
          {...fadeUp}
          transition={{ ...fadeUp.transition, delay: 0.1 }}
          className="glass-card p-5 xl:col-span-2"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2
                style={{
                  fontFamily: "var(--font-jakarta)",
                  fontSize: 16,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                }}
              >
                Agent Performance Matrix
              </h2>
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                Volume × Quality — click any agent to drill down
              </p>
            </div>
            <Star size={18} style={{ color: "var(--amber)" }} />
          </div>

          {lbError ? (
            failedBlock(refetchLeaderboard)
          ) : lbLoading ? (
            <div className="skeleton h-64 rounded-xl" />
          ) : !matrixPoints.length ? (
            <div className="empty-state flex flex-col items-center gap-2 py-12">
              <BarChart2 size={32} style={{ color: "var(--text-muted)" }} />
              <span style={{ color: "var(--text-secondary)" }}>No agent data yet</span>
            </div>
          ) : (
            <>
              <div className="relative">
                <ResponsiveContainer width="100%" height={280}>
                  <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                    <ReferenceArea
                      x1={medianCount}
                      x2={xMax}
                      y1={medianScore}
                      y2={100}
                      fill="#10B981"
                      fillOpacity={0.06}
                      strokeOpacity={0}
                    />
                    <ReferenceArea
                      x1={xMin}
                      x2={medianCount}
                      y1={medianScore}
                      y2={100}
                      fill="#6366F1"
                      fillOpacity={0.06}
                      strokeOpacity={0}
                    />
                    <ReferenceArea
                      x1={medianCount}
                      x2={xMax}
                      y1={0}
                      y2={medianScore}
                      fill="#F59E0B"
                      fillOpacity={0.06}
                      strokeOpacity={0}
                    />
                    <ReferenceArea
                      x1={xMin}
                      x2={medianCount}
                      y1={0}
                      y2={medianScore}
                      fill="#EF4444"
                      fillOpacity={0.06}
                      strokeOpacity={0}
                    />
                    <CartesianGrid stroke="var(--border-dim)" strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      domain={[xMin, xMax]}
                      name="Ticket Volume"
                      tick={{ fill: "#4A6080", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      label={{
                        value: "Ticket Volume",
                        position: "insideBottom",
                        offset: -10,
                        fill: "#4A6080",
                        fontSize: 11,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="Quality Score"
                      domain={[0, 100]}
                      tick={{ fill: "#4A6080", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      label={{
                        value: "Quality Score",
                        angle: -90,
                        position: "insideLeft",
                        fill: "#4A6080",
                        fontSize: 11,
                      }}
                    />
                    <ZAxis range={[60, 60]} />
                    <ReferenceLine
                      x={medianCount}
                      stroke="var(--border)"
                      strokeDasharray="4 4"
                      label={{
                        value: "Median volume",
                        fill: "var(--text-muted)",
                        fontSize: 10,
                        position: "top",
                      }}
                    />
                    <ReferenceLine
                      y={medianScore}
                      stroke="var(--border)"
                      strokeDasharray="4 4"
                      label={{
                        value: "Median score",
                        fill: "var(--text-muted)",
                        fontSize: 10,
                        position: "right",
                      }}
                    />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3" }}
                      contentStyle={{
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--border)",
                        borderRadius: 10,
                        color: "var(--text-primary)",
                        fontSize: 12,
                      }}
                      content={({ payload }) => {
                        if (!payload?.length) return null;
                        const d = payload[0]?.payload as AgentMatrixPoint;
                        if (!d?.agent_name) return null;
                        return (
                          <div className="glass-card p-3" style={{ minWidth: 160 }}>
                            <p
                              style={{
                                fontWeight: 600,
                                color: "var(--text-primary)",
                                fontSize: 13,
                                fontFamily: "var(--font-jakarta)",
                              }}
                            >
                              {d.agent_name}
                            </p>
                            <p style={{ color: "var(--text-muted)", fontSize: 12 }}>
                              Score:{" "}
                              <span
                                style={{
                                  color: QUADRANT_COLORS[d.quadrant],
                                  fontFamily: "var(--font-mono)",
                                }}
                              >
                                {d.avg_score.toFixed(1)}
                              </span>
                            </p>
                            <p style={{ color: "var(--text-muted)", fontSize: 12 }}>
                              Tickets:{" "}
                              <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>
                                {d.ticket_count}
                              </span>
                            </p>
                            <p style={{ fontSize: 11, marginTop: 4 }}>
                              <span
                                className="badge"
                                style={{
                                  background: QUADRANT_COLORS[d.quadrant] + "22",
                                  color: QUADRANT_COLORS[d.quadrant],
                                }}
                              >
                                {QUADRANT_LABELS[d.quadrant]}
                              </span>
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      name="Agents"
                      data={matrixPoints}
                      onClick={(d: AgentMatrixPoint) => {
                        if (d?.agent_id) {
                          setDrilldown({ agent: d, isOpen: true });
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      {matrixPoints.map((entry, i) => (
                        <Cell key={entry.agent_id ?? i} fill={QUADRANT_COLORS[entry.quadrant]} fillOpacity={0.85} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ margin: "20px", marginBottom: 36 }}
                  aria-hidden
                >
                  <span
                    style={{
                      position: "absolute",
                      left: 8,
                      top: 8,
                      fontSize: 10,
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-inter)",
                    }}
                  >
                    {QUADRANT_LABELS.underutilized}
                  </span>
                  <span
                    style={{
                      position: "absolute",
                      right: 8,
                      top: 8,
                      fontSize: 10,
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-inter)",
                    }}
                  >
                    {QUADRANT_LABELS.stars}
                  </span>
                  <span
                    style={{
                      position: "absolute",
                      left: 8,
                      bottom: 8,
                      fontSize: 10,
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-inter)",
                    }}
                  >
                    {QUADRANT_LABELS.priority_coaching}
                  </span>
                  <span
                    style={{
                      position: "absolute",
                      right: 8,
                      bottom: 8,
                      fontSize: 10,
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-inter)",
                    }}
                  >
                    {QUADRANT_LABELS.needs_coaching}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                {(Object.keys(QUADRANT_COLORS) as AgentQuadrant[]).map((q) => {
                  const count = matrixPoints.filter((p) => p.quadrant === q).length;
                  return (
                    <div
                      key={q}
                      className="flex items-center gap-1.5 badge"
                      style={{
                        background: QUADRANT_COLORS[q] + "18",
                        color: QUADRANT_COLORS[q],
                        fontSize: 12,
                      }}
                    >
                      <div
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: QUADRANT_COLORS[q],
                        }}
                      />
                      {QUADRANT_LABELS[q]} ({count})
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </motion.div>

        <motion.div
          {...fadeUp}
          transition={{ ...fadeUp.transition, delay: 0.12 }}
          className="glass-card card-accent-left p-5"
        >
          <div className="flex items-center gap-2 mb-4">
            <Users size={18} style={{ color: "var(--indigo)" }} />
            <h2
              style={{
                fontFamily: "var(--font-jakarta)",
                fontSize: 16,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              Team Intelligence
            </h2>
          </div>

          {teamError ? (
            failedBlock(refetchTeam)
          ) : teamLoading ? (
            <div className="flex flex-col gap-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="skeleton h-6 rounded-lg" />
              ))}
            </div>
          ) : teamData ? (
            <div className="flex flex-col gap-4">
              <div className="flex gap-3">
                <div
                  className="flex-1 rounded-xl p-3 text-center"
                  style={{ background: "var(--bg-elevated)" }}
                >
                  <p style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Team Avg</p>
                  <p
                    style={{
                      fontSize: 28,
                      fontWeight: 700,
                      fontFamily: "var(--font-mono)",
                      color: "var(--indigo)",
                    }}
                  >
                    {teamData.team_average != null ? teamData.team_average.toFixed(1) : "—"}
                  </p>
                </div>
                <div
                  className="flex-1 rounded-xl p-3 text-center"
                  style={{ background: "var(--bg-elevated)" }}
                >
                  <p style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Company Avg</p>
                  <p
                    style={{
                      fontSize: 28,
                      fontWeight: 700,
                      fontFamily: "var(--font-mono)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {teamData.company_average != null ? teamData.company_average.toFixed(1) : "—"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {teamData.difference != null && teamData.difference >= 0 ? (
                  <ArrowUpRight size={16} style={{ color: "var(--emerald)" }} />
                ) : (
                  <ArrowDownRight size={16} style={{ color: "var(--crimson)" }} />
                )}
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 14,
                    fontWeight: 600,
                    color:
                      teamData.difference != null && teamData.difference >= 0
                        ? "var(--emerald)"
                        : "var(--crimson)",
                  }}
                >
                  {teamData.difference != null && teamData.difference >= 0 ? "+" : ""}
                  {teamData.difference?.toFixed(1) ?? "—"} vs company
                </span>
              </div>

              <div className="divider" />

              <div>
                <p
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--emerald)",
                    marginBottom: 6,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    fontFamily: "var(--font-jakarta)",
                  }}
                >
                  Strengths
                </p>
                {teamData.insights?.key_strengths?.slice(0, 3).map((s, i) => (
                  <div key={i} className="flex items-start gap-2 mb-2">
                    <CheckCircle2 size={13} style={{ color: "var(--emerald)", marginTop: 2, flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>{s}</span>
                  </div>
                ))}
              </div>

              <div>
                <p
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--amber)",
                    marginBottom: 6,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    fontFamily: "var(--font-jakarta)",
                  }}
                >
                  Improve
                </p>
                {teamData.insights?.improvement_areas?.slice(0, 3).map((a, i) => (
                  <div key={i} className="flex items-start gap-2 mb-2">
                    <AlertTriangle size={13} style={{ color: "var(--amber)", marginTop: 2, flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>{a}</span>
                  </div>
                ))}
              </div>

              <div>
                <p
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--indigo)",
                    marginBottom: 8,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    fontFamily: "var(--font-jakarta)",
                  }}
                >
                  Coaching
                </p>
                <ol style={{ margin: 0, paddingLeft: 18, color: "var(--text-secondary)", fontSize: 13 }}>
                  {teamData.insights?.coaching_recommendations?.slice(0, 2).map((rec, i) => (
                    <li key={i} style={{ marginBottom: 6 }}>
                      <span style={{ color: "var(--indigo)" }}>{i + 1}. </span>
                      {rec}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="divider" />
              <div className="flex flex-col gap-2">
                {teamData.top_performer && (
                  <div
                    className="flex items-center justify-between rounded-lg p-2"
                    style={{
                      background: "rgba(16,185,129,0.08)",
                      border: "1px solid rgba(16,185,129,0.2)",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Award size={14} style={{ color: "var(--emerald)" }} />
                      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {teamData.top_performer.agent_name}
                      </span>
                    </div>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                        color: "var(--emerald)",
                        fontWeight: 600,
                      }}
                    >
                      {teamData.top_performer.avg_score?.toFixed(1) ?? "—"}
                    </span>
                  </div>
                )}
                {teamData.bottom_performer && (
                  <div
                    className="flex items-center justify-between rounded-lg p-2"
                    style={{
                      background: "rgba(239,68,68,0.08)",
                      border: "1px solid rgba(239,68,68,0.2)",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Target size={14} style={{ color: "var(--crimson)" }} />
                      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {teamData.bottom_performer.agent_name}
                      </span>
                    </div>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                        color: "var(--crimson)",
                        fontWeight: 600,
                      }}
                    >
                      {teamData.bottom_performer.avg_score?.toFixed(1) ?? "—"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="empty-state">No team data available</div>
          )}
        </motion.div>
      </div>

      {/* Section 5 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.14 }} className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Target size={18} style={{ color: "var(--indigo)" }} />
            <h2
              style={{
                fontFamily: "var(--font-jakarta)",
                fontSize: 16,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              Coaching plans
            </h2>
          </div>

          {coachingError ? (
            failedBlock(refetchCoaching)
          ) : coachingLoading ? (
            <div className="flex flex-col gap-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="skeleton h-20 rounded-xl" />
              ))}
            </div>
          ) : !coachingAgents.length ? (
            <div className="empty-state flex flex-col items-center gap-2 py-10">
              <CheckCircle2 size={32} style={{ color: "var(--emerald)" }} />
              <span style={{ color: "var(--text-secondary)" }}>All agents above target score</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {coachingAgents.map((agent, index) => {
                const expanded = expandedCoachingId === agent.agent_id;
                const target = Math.max(agent.target_score ?? 1, 1);
                const pct = Math.min(100, ((agent.current_score ?? 0) / target) * 100);
                const barColor =
                  (agent.current_score ?? 0) < 60
                    ? "var(--crimson)"
                    : (agent.current_score ?? 0) < 75
                      ? "var(--amber)"
                      : "var(--emerald)";
                const isGenerating = generatingPlanFor.has(agent.agent_id);
                const planText = generatedPlans[agent.agent_id];

                return (
                  <motion.div
                    key={agent.agent_id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.04 }}
                    className="rounded-xl p-4"
                    style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-dim)" }}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p
                          style={{
                            fontFamily: "var(--font-jakarta)",
                            fontWeight: 600,
                            fontSize: 14,
                            color: "var(--text-primary)",
                          }}
                        >
                          {agent.agent_name}
                        </p>
                        <span className="badge" style={{ fontSize: 11, marginTop: 4, display: "inline-block" }}>
                          {agent.recommended_focus}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn-ghost p-1"
                        aria-expanded={expanded}
                        onClick={() =>
                          setExpandedCoachingId(expanded ? null : agent.agent_id)
                        }
                      >
                        <ChevronDown
                          size={18}
                          style={{
                            color: "var(--text-muted)",
                            transform: expanded ? "rotate(180deg)" : undefined,
                            transition: "transform 0.2s",
                          }}
                        />
                      </button>
                    </div>
                    <div className="flex items-baseline gap-2 mt-3">
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 18, color: "var(--text-primary)" }}>
                        {(agent.current_score ?? 0).toFixed(1)}
                      </span>
                      <span style={{ color: "var(--text-muted)", fontSize: 13 }}>/</span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 14, color: "var(--text-secondary)" }}>
                        {agent.target_score ?? 0}
                      </span>
                    </div>
                    <div className="mt-2 h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-card)" }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                    </div>

                    <AnimatePresence>
                      {expanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-4 mt-3 flex flex-col gap-3" style={{ borderTop: "1px solid var(--border-dim)" }}>
                            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
                              Tickets audited:{" "}
                              <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>
                                {agent.tickets_audited ?? 0}
                              </span>
                            </p>
                            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
                              Gap to target:{" "}
                              <span style={{ fontFamily: "var(--font-mono)", color: "var(--amber)" }}>
                                {(agent.gap ?? 0).toFixed(1)} pts
                              </span>
                            </p>
                            {agent.training_link ? (
                              <a
                                href={agent.training_link}
                                className="flex items-center gap-1"
                                style={{ fontSize: 12, color: "var(--indigo-light)" }}
                              >
                                Training resources <ChevronRight size={14} />
                              </a>
                            ) : null}
                            <button
                              type="button"
                              className="btn-primary flex items-center justify-center gap-2"
                              style={{ fontSize: 13 }}
                              disabled={isGenerating}
                              onClick={() => handleGeneratePlan(agent.agent_id)}
                            >
                              {isGenerating ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <Zap size={16} />
                              )}
                              Generate Coaching Plan
                            </button>
                            {planText ? (
                              <div
                                className="rounded-lg p-3 text-sm"
                                style={{
                                  background: "var(--bg-card)",
                                  border: "1px solid var(--border)",
                                  color: "var(--text-secondary)",
                                  whiteSpace: "pre-wrap",
                                }}
                              >
                                {planText}
                              </div>
                            ) : null}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.16 }} className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart2 size={18} style={{ color: "var(--indigo)" }} />
            <h2
              style={{
                fontFamily: "var(--font-jakarta)",
                fontSize: 16,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              Audit score breakdown
            </h2>
          </div>
          <div style={{ width: "100%", height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                <PolarGrid stroke="var(--border)" />
                <PolarAngleAxis
                  dataKey="criterion"
                  tick={{
                    fill: "var(--text-muted)",
                    fontSize: 11,
                    fontFamily: "var(--font-inter)",
                  }}
                />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar
                  name="Avg Score"
                  dataKey="score"
                  stroke="#6366F1"
                  fill="#6366F1"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    fontSize: 12,
                    color: "var(--text-primary)",
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Section 6 */}
      <motion.div {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.18 }} className="glass-card card-accent-top p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h2
              style={{
                fontFamily: "var(--font-jakarta)",
                fontSize: 16,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              Weekly quality report
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4 }}>
              AI-generated summary, anomalies, and recommendations
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary flex items-center gap-2"
              style={{ fontSize: 13 }}
              disabled={isGeneratingReport}
              onClick={handleGenerateReport}
            >
              {isGeneratingReport ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
              Regenerate
            </button>
            <button
              type="button"
              className="btn-ghost flex items-center gap-2"
              style={{ fontSize: 13 }}
              onClick={() => toast.info("Export", "Download will be available in a future release.")}
            >
              <Download size={16} />
              Export
            </button>
          </div>
        </div>

        {reportErrorBanner ? (
          <div className="banner banner-error mb-4">
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 13, lineHeight: 1.55, fontFamily: "var(--font-inter)" }}>{reportErrorBanner}</span>
          </div>
        ) : null}

        {latestReport && !reportData && !showReportPanel ? (
          <div
            className="rounded-xl p-4 mb-4"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
          >
            <p style={{ fontFamily: "var(--font-jakarta)", fontWeight: 600, color: "var(--text-primary)", fontSize: 14 }}>
              Latest report
            </p>
            <div className="flex flex-wrap gap-3 mt-2" style={{ fontSize: 12, color: "var(--text-muted)" }}>
              <span style={{ fontFamily: "var(--font-mono)" }}>ID: {latestReport.report_id}</span>
              <span>Anomalies: {latestReport.anomalies?.length ?? 0}</span>
              <span>Generated: {formatDate(latestReport.generated_at)}</span>
            </div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 8 }}>
              Period: {formatDate(latestReport.period?.start)} → {formatDate(latestReport.period?.end)}
            </p>
            <button
              type="button"
              className="btn-primary mt-3"
              style={{ fontSize: 13 }}
              disabled={isGeneratingReport}
              onClick={handleGenerateReport}
            >
              Generate new weekly report
            </button>
          </div>
        ) : null}

        {reportData && showReportPanel ? (
          <div className="flex flex-col gap-5">
            {reportAiUnavailable ? (
              <div className="banner banner-warning" role="status">
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2, color: "var(--amber)" }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      fontWeight: 600,
                      fontFamily: "var(--font-jakarta)",
                      color: "var(--text-primary)",
                      lineHeight: 1.4,
                      marginBottom: 6,
                    }}
                  >
                    AI narrative unavailable
                  </p>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      fontFamily: "var(--font-inter)",
                      color: "var(--text-secondary)",
                      lineHeight: 1.55,
                    }}
                  >
                    Showing a rule-based summary below. Configure a working model under Settings → AI models to
                    restore full LLM insights.
                  </p>
                </div>
              </div>
            ) : null}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  label: "Tickets",
                  value: reportData.metrics?.tickets?.count ?? 0,
                },
                {
                  label: "Avg ticket score",
                  value: reportData.metrics?.tickets?.avg_score?.toFixed(1) ?? "0",
                },
                {
                  label: "Calls",
                  value: reportData.metrics?.calls?.count ?? 0,
                },
                {
                  label: "Avg call score",
                  value: reportData.metrics?.calls?.avg_score?.toFixed(1) ?? "0",
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl p-3 text-center"
                  style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-dim)" }}
                >
                  <p style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>{m.label}</p>
                  <p style={{ fontFamily: "var(--font-mono)", fontSize: 20, fontWeight: 700, color: "var(--text-primary)" }}>
                    {m.value}
                  </p>
                </div>
              ))}
            </div>

            {reportData.insights ? (
              <div
                className="rounded-lg p-4"
                style={{
                  borderLeft: "3px solid var(--indigo)",
                  background: "var(--bg-elevated)",
                  fontStyle: "italic",
                  color: "var(--text-secondary)",
                  fontSize: 14,
                  lineHeight: 1.6,
                }}
              >
                {reportData.insights}
              </div>
            ) : null}

            {(reportData.anomalies ?? []).map((a, i) => {
              const sev = (a.severity ?? "").toLowerCase();
              const bannerClass =
                sev === "high" || sev === "critical"
                  ? "banner-error"
                  : sev === "medium"
                    ? "banner-warning"
                    : "banner-info";
              return (
                <div key={i} className={`${bannerClass} flex flex-col gap-2`} style={{ fontSize: 13 }}>
                  <span className="badge w-fit">{a.type ?? "Anomaly"}</span>
                  <span style={{ color: "var(--text-secondary)" }}>{a.description}</span>
                </div>
              );
            })}

            <div>
              <p
                style={{
                  fontFamily: "var(--font-jakarta)",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  marginBottom: 8,
                }}
              >
                Recommendations
              </p>
              <ol style={{ margin: 0, paddingLeft: 0, listStyle: "none" }}>
                {(reportData.recommendations ?? []).map((rec, i) => (
                  <li key={i} className="flex items-start gap-2 mb-2">
                    <Zap size={16} style={{ color: "var(--indigo)", flexShrink: 0, marginTop: 2 }} />
                    <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>{rec}</span>
                  </li>
                ))}
              </ol>
            </div>

            <p style={{ fontSize: 11, color: "var(--text-muted)" }}>
              Generated: {formatDate(reportData.generated_at)} | Period:{" "}
              {reportData.period?.start?.slice(0, 10) ?? "—"} → {reportData.period?.end?.slice(0, 10) ?? "—"}
            </p>
          </div>
        ) : null}
      </motion.div>

      {/* Drilldown drawer */}
      <AnimatePresence>
        {drilldown.isOpen && drilldown.agent
          ? (() => {
              if (!drilldown.agent) return null;
              const agent: AgentLeaderboardEntry = drilldown.agent;
              const q = matrixPoints.find((p) => p.agent_id === agent.agent_id)?.quadrant ?? null;
              return (
                <>
                  <motion.button
                    type="button"
                    aria-label="Close panel"
                    className="fixed inset-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    style={{ zIndex: 50, background: "rgba(0,0,0,0.6)", border: "none", cursor: "pointer" }}
                    onClick={() => setDrilldown({ agent: null, isOpen: false })}
                  />
                  <motion.div
                    role="dialog"
                    aria-modal
                    className="fixed top-0 right-0 bottom-0 flex flex-col shadow-xl"
                    initial={{ x: "100%" }}
                    animate={{ x: 0 }}
                    exit={{ x: "100%" }}
                    transition={{ type: "spring", damping: 25, stiffness: 200 }}
                    style={{
                      width: 420,
                      maxWidth: "100%",
                      zIndex: 51,
                      overflowY: "auto",
                      background: "var(--bg-panel)",
                      borderLeft: "1px solid var(--border)",
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="p-5 flex flex-col gap-4 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3
                            style={{
                              fontFamily: "var(--font-jakarta)",
                              fontSize: 18,
                              fontWeight: 600,
                              color: "var(--text-primary)",
                            }}
                          >
                            {agent.agent_name}
                          </h3>
                          {q ? (
                            <div className="mt-2">
                              <span
                                className="badge"
                                style={{
                                  background: QUADRANT_COLORS[q] + "22",
                                  color: QUADRANT_COLORS[q],
                                }}
                              >
                                {QUADRANT_LABELS[q]}
                              </span>
                            </div>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className="btn-ghost p-2"
                          onClick={() => setDrilldown({ agent: null, isOpen: false })}
                        >
                          <X size={20} style={{ color: "var(--text-muted)" }} />
                        </button>
                      </div>

                      <div className="flex justify-center py-2">
                        <ScoreCircle score={agent.avg_score ?? 0} size={100} label="Quality Score" />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-lg p-2" style={{ background: "var(--bg-elevated)" }}>
                          <p style={{ fontSize: 10, color: "var(--text-muted)" }}>Tickets</p>
                          <p style={{ fontFamily: "var(--font-mono)", fontWeight: 600, color: "var(--text-primary)" }}>
                            {agent.ticket_count}
                          </p>
                        </div>
                        <div className="rounded-lg p-2" style={{ background: "var(--bg-elevated)" }}>
                          <p style={{ fontSize: 10, color: "var(--text-muted)" }}>Rank</p>
                          <p style={{ fontFamily: "var(--font-mono)", fontWeight: 600, color: "var(--text-primary)" }}>
                            {agent.rank ?? "—"}
                          </p>
                        </div>
                        <div className="rounded-lg p-2" style={{ background: "var(--bg-elevated)" }}>
                          <p style={{ fontSize: 10, color: "var(--text-muted)" }}>Zone</p>
                          <p style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                            {q ? QUADRANT_LABELS[q] : "—"}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn-primary flex items-center justify-center gap-2"
                        disabled={generatingPlanFor.has(agent.agent_id)}
                        onClick={() => handleGeneratePlan(agent.agent_id)}
                      >
                        {generatingPlanFor.has(agent.agent_id) ? (
                          <Loader2 size={18} className="animate-spin" />
                        ) : (
                          <Brain size={18} />
                        )}
                        Generate Coaching Plan
                      </button>

                      {generatedPlans[agent.agent_id] ? (
                        <div
                          className="rounded-lg p-3 text-sm flex-1"
                          style={{
                            background: "var(--bg-card)",
                            border: "1px solid var(--border)",
                            color: "var(--text-secondary)",
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {generatedPlans[agent.agent_id]}
                        </div>
                      ) : null}
                    </div>
                  </motion.div>
                </>
              );
            })()
          : null}
      </AnimatePresence>
    </div>
  );
}
