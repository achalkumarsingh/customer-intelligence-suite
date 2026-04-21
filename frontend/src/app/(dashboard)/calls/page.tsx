"use client";

import { useState } from "react";
import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  Search,
  PhoneCall,
  Clock,
  TrendingUp,
  Mic,
  Play,
  BarChart2,
  Smile,
  Frown,
  Meh,
  Plus,
  X,
  Loader2,
} from "lucide-react";
import { callsApi, dashboardApi } from "@/lib/api";
import { ScoreCircle } from "@/components/shared/ScoreCircle";
import { timeAgo, capitalize } from "@/lib/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Call {
  id: string;
  call_reference: string;
  customer_id: string;
  agent_id?: string;
  customer_name?: string;
  customer_phone?: string;
  agent_name?: string;
  duration_seconds?: number;
  call_type: string;
  status: string;
  escalation_risk?: number;
  is_repeat_caller: boolean;
  audio_file_path?: string;
  transcript_raw?: string;
  summary?: string;
  created_at: string;
  audit_score?: {
    overall_score: number;
    empathy_score?: number;
    knowledge_accuracy_score?: number;
    resolution_clarity_score?: number;
    greeting_verification_score?: number;
    deescalation_score?: number;
    closure_score?: number;
  };
  sentiment_analysis?: {
    overall_sentiment: string;
    overall_score: number;
    escalation_likelihood: number;
  };
}

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  pending_transcription: {
    label: "Pending",
    color: "var(--text-muted)",
    bg: "var(--bg-elevated)",
  },
  transcribing: {
    label: "Transcribing…",
    color: "var(--amber)",
    bg: "rgba(245,158,11,0.1)",
  },
  transcribed: {
    label: "Transcribed",
    color: "var(--sky)",
    bg: "rgba(56,189,248,0.1)",
  },
  analyzing: {
    label: "Analyzing…",
    color: "var(--violet)",
    bg: "rgba(139,92,246,0.1)",
  },
  analyzed: {
    label: "Complete",
    color: "var(--emerald)",
    bg: "rgba(16,185,129,0.1)",
  },
  failed: {
    label: "Failed",
    color: "var(--crimson)",
    bg: "rgba(239,68,68,0.1)",
  },
};

function PipelineStatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending_transcription;
  return (
    <span
      className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide"
      style={{ color: cfg.color, background: cfg.bg }}
    >
      {cfg.label}
    </span>
  );
}

const SENTIMENT_ICON: Record<string, React.ReactElement> = {
  very_positive: <Smile size={14} style={{ color: "#10B981" }} />,
  positive: <Smile size={14} style={{ color: "#6366F1" }} />,
  neutral: <Meh size={14} style={{ color: "#94A3B8" }} />,
  negative: <Frown size={14} style={{ color: "#F59E0B" }} />,
  very_negative: <Frown size={14} style={{ color: "#EF4444" }} />,
};

const SENTIMENT_COLOR: Record<string, string> = {
  very_positive: "#10B981",
  positive: "#6366F1",
  neutral: "#94A3B8",
  negative: "#F59E0B",
  very_negative: "#EF4444",
};

function formatDuration(secs: number) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function CallsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sentimentFilter, setSentimentFilter] = useState("all");
  const [logOpen, setLogOpen] = useState(false);
  const [logCustomerId, setLogCustomerId] = useState("");
  const [logType, setLogType] = useState("support");
  const [logDuration, setLogDuration] = useState("");

  const pageSize = 15;

  const { data, isLoading, isError: callsError, refetch } = useQuery({
    queryKey: ["calls", page, sentimentFilter],
    queryFn: () =>
      callsApi.list({ page, page_size: pageSize }).then((r) => r.data),
  });

  const { data: sentimentDist } = useQuery({
    queryKey: ["calls-sentiment-dist"],
    queryFn: () =>
      dashboardApi.sentimentDistribution().then((r) => r.data as Record<string, number>),
  });

  const createMutation = useMutation({
    mutationFn: (body: { customer_id: string; call_type: string; duration_seconds?: number }) =>
      callsApi.create(body),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["calls"] });
      setLogOpen(false);
      router.push(`/calls/${(res.data as Call).id}`);
    },
  });

  const calls: Call[] = (data as { items?: Call[] })?.items || [];
  const total: number = (data as { total?: number })?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  const avgDuration = calls.length
    ? Math.round(
        calls.reduce((s, c) => s + (c.duration_seconds || 0), 0) / calls.length
      )
    : 0;

  const analyzedCount = calls.filter((c) => c.status === "analyzed").length;
  const transcribedCount = calls.filter((c) => !!c.transcript_raw).length;
  const escalatedCount = calls.filter(
    (c) => (c.escalation_risk ?? 0) > 0.6
  ).length;

  const filtered = calls.filter((c) => {
    const q = search.toLowerCase();
    const matchesQ =
      !q ||
      (c.customer_name?.toLowerCase().includes(q) ?? false) ||
      (c.customer_phone?.includes(q) ?? false) ||
      (c.agent_name?.toLowerCase().includes(q) ?? false);
    const sent = c.sentiment_analysis?.overall_sentiment ?? "";
    const matchesSentiment = sentimentFilter === "all" || sent === sentimentFilter;
    return matchesQ && matchesSentiment;
  });

  const submitLogCall = () => {
    if (!logCustomerId.trim()) return;
    const d = logDuration.trim() ? parseInt(logDuration, 10) : undefined;
    createMutation.mutate({
      customer_id: logCustomerId.trim(),
      call_type: logType,
      ...(Number.isFinite(d) ? { duration_seconds: d } : {}),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div />
        <button
          type="button"
          className="btn-primary flex items-center gap-2 px-4 py-2 text-sm font-semibold"
          onClick={() => setLogOpen(true)}
        >
          <Plus size={16} />
          Log call
        </button>
      </div>

      <AnimatePresence>
        {logOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="glass-card p-5" style={{ border: "1px solid var(--border)" }}>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-jakarta text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  New call log
                </h3>
                <button type="button" className="btn-ghost p-1" onClick={() => setLogOpen(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[10px] font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                    Customer ID
                  </label>
                  <input
                    className="nx-input mt-1 w-full text-xs"
                    value={logCustomerId}
                    onChange={(e) => setLogCustomerId(e.target.value)}
                    placeholder="UUID"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                    Call type
                  </label>
                  <select
                    className="nx-input mt-1 w-full text-xs"
                    value={logType}
                    onChange={(e) => setLogType(e.target.value)}
                  >
                    {["support", "technical", "complaints", "retention", "billing"].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                    Duration (seconds, optional)
                  </label>
                  <input
                    className="nx-input mt-1 w-full text-xs"
                    value={logDuration}
                    onChange={(e) => setLogDuration(e.target.value)}
                    placeholder="120"
                  />
                </div>
              </div>
              <button
                type="button"
                className="btn-primary mt-4 flex items-center justify-center gap-2 py-2 text-sm font-semibold disabled:opacity-50"
                disabled={createMutation.isPending}
                onClick={submitLogCall}
              >
                {createMutation.isPending ? <Loader2 className="animate-spin" size={16} /> : null}
                Create & open
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="stat-grid">
        {[
          {
            label: "Total calls",
            value: total,
            color: "var(--indigo)",
            icon: <PhoneCall size={16} />,
          },
          {
            label: "Analyzed",
            value: analyzedCount,
            color: "var(--emerald)",
            icon: <Mic size={16} />,
          },
          {
            label: "Transcribed",
            value: transcribedCount,
            color: "var(--sky)",
            icon: <BarChart2 size={16} />,
          },
          {
            label: "High escalation risk",
            value: escalatedCount,
            color: "var(--crimson)",
            icon: <TrendingUp size={16} />,
          },
          {
            label: "Avg duration",
            value: formatDuration(avgDuration),
            color: "var(--text-primary)",
            icon: <Clock size={16} />,
          },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="glass-card p-4"
          >
            <div
              className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ background: `${s.color}18`, color: s.color }}
            >
              {s.icon}
            </div>
            <p className="font-mono text-2xl font-bold" style={{ color: s.color }}>
              {s.value}
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              {s.label}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="glass-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <BarChart2 size={15} style={{ color: "var(--indigo)" }} />
          <h3 className="font-jakarta text-sm font-bold" style={{ color: "var(--text-primary)" }}>
            Sentiment distribution — tickets (dashboard)
          </h3>
        </div>
        <div className="flex flex-wrap gap-3">
          {[
            { label: "Very Positive", key: "very_positive", color: "#10B981" },
            { label: "Positive", key: "positive", color: "#6366F1" },
            { label: "Neutral", key: "neutral", color: "#94A3B8" },
            { label: "Negative", key: "negative", color: "#F59E0B" },
            { label: "Very Negative", key: "very_negative", color: "#EF4444" },
          ].map((s) => {
            const count = sentimentDist?.[s.key] ?? 0;
            const distTotal = Object.values(sentimentDist ?? {}).reduce((a, b) => a + b, 0);
            const pct = distTotal > 0 ? Math.round((count / distTotal) * 100) : 0;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setSentimentFilter(sentimentFilter === s.key ? "all" : s.key)}
                className="min-w-[100px] flex-1 rounded-xl p-3 transition-all"
                style={{
                  background:
                    sentimentFilter === s.key ? `${s.color}20` : "var(--bg-elevated)",
                  border: `1px solid ${sentimentFilter === s.key ? `${s.color}50` : "var(--border)"}`,
                }}
              >
                <p className="font-mono text-xl font-bold" style={{ color: s.color }}>
                  {count}
                </p>
                <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                  {s.label}
                </p>
                <div
                  className="mt-2 h-1 rounded-full"
                  style={{ background: "var(--bg-card)" }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, background: s.color }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="glass-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Phone size={15} style={{ color: "var(--indigo)" }} />
            <h3 className="font-jakarta text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              All calls
            </h3>
            <span
              className="rounded-full px-2 py-0.5 text-xs font-bold"
              style={{ background: "rgba(99,102,241,0.15)", color: "var(--indigo)" }}
            >
              {total}
            </span>
          </div>
          <div className="relative">
            <Search
              size={13}
              className="absolute top-1/2 left-2.5 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search calls…"
              className="nx-input pl-7 text-xs"
              style={{ width: 200, height: 32 }}
            />
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton h-14 rounded-xl" />
            ))}
          </div>
        ) : callsError ? (
          <div className="flex flex-col items-center gap-3 py-10">
            <p className="text-sm" style={{ color: "var(--crimson)" }}>Failed to load calls.</p>
            <button className="btn-ghost px-4 py-2 text-xs" onClick={() => refetch()}>Retry</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="nx-table w-full">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Agent</th>
                  <th>Pipeline</th>
                  <th>Duration</th>
                  <th>Type</th>
                  <th>Sentiment</th>
                  <th>Score</th>
                  <th>Risk</th>
                  <th>Time</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((call, i) => {
                  const sent = call.sentiment_analysis?.overall_sentiment ?? "";
                  const score = call.audit_score?.overall_score;
                  return (
                    <motion.tr
                      key={call.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.02 }}
                    >
                      <td>
                        <div>
                          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                            {call.customer_name ?? "Unknown"}
                          </p>
                          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                            {call.customer_phone ?? "—"}
                          </p>
                        </div>
                      </td>
                      <td className="text-sm" style={{ color: "var(--text-secondary)" }}>
                        {call.agent_name ?? "—"}
                      </td>
                      <td>
                        <PipelineStatusBadge status={call.status} />
                      </td>
                      <td>
                        <span className="font-mono text-sm" style={{ color: "var(--text-primary)" }}>
                          {formatDuration(call.duration_seconds || 0)}
                        </span>
                      </td>
                      <td>
                        <span
                          className="rounded-full px-2 py-0.5 text-xs font-medium"
                          style={{
                            background: "var(--bg-elevated)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {capitalize(call.call_type || "support")}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          {SENTIMENT_ICON[sent] || <Meh size={14} />}
                          <span
                            className="text-xs"
                            style={{
                              color: SENTIMENT_COLOR[sent] || "var(--text-muted)",
                            }}
                          >
                            {sent ? sent.replace(/_/g, " ") : "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        {score !== undefined && score !== null ? (
                          <ScoreCircle score={score} size={36} strokeWidth={3} animate={false} />
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>—</span>
                        )}
                      </td>
                      <td className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {(call.escalation_risk ?? 0) > 0.6 ? (
                          <span style={{ color: "var(--crimson)" }} className="font-bold">
                            High
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {timeAgo(call.created_at)}
                      </td>
                      <td>
                        <Link
                          href={`/calls/${call.id}`}
                          className="flex items-center gap-1 text-xs font-semibold transition-opacity hover:opacity-80"
                          style={{ color: "var(--indigo)" }}
                        >
                          <Play size={11} />
                          Review
                        </Link>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div
            className="mt-4 flex items-center justify-between pt-4"
            style={{ borderTop: "1px solid var(--border)" }}
          >
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Page {page} of {totalPages} · {total} calls
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
