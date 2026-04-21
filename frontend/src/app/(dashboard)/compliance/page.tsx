"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, AlertCircle, CheckCircle2, Eye, EyeOff,
  ChevronDown, ChevronUp, FileText, Zap, Lock,
  RefreshCw, Loader2, RotateCcw, ExternalLink,
} from "lucide-react";
import { complianceApi } from "@/lib/api";
import { RiskBadge } from "@/components/shared/RiskBadge";
import { capitalize } from "@/lib/utils";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell,
} from "recharts";

type ComplianceFlag = {
  id: string;
  ticket_id?: string;
  call_id?: string;
  agent_id?: string;
  flag_type: string;
  severity: string;
  description: string;
  evidence?: string;
  evidence_location?: string;
  is_resolved: boolean;
  resolved_by?: string;
  resolution_notes?: string;
  created_at: string;
};

const FLAG_TYPE_ICON: Record<string, string> = {
  missing_disclosure: "📢",
  policy_violation: "📋",
  incorrect_commitment: "🤝",
  escalation_worthy: "📈",
  legal_risk: "⚖️",
  pii_exposure: "🔓",
  script_deviation: "📝",
  sla_breach: "⏰",
};

const FLAG_TYPE_COLOR: Record<string, string> = {
  pii_exposure: "#EF4444",
  legal_risk: "#EF4444",
  incorrect_commitment: "#F59E0B",
  missing_disclosure: "#F59E0B",
  policy_violation: "#6366F1",
  escalation_worthy: "#8B5CF6",
  script_deviation: "#EC4899",
  sla_breach: "#F97316",
};

export default function CompliancePage() {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [piiMasked, setPiiMasked] = useState(true);
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "unresolved" | "resolved">("all");
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");
  const queryClient = useQueryClient();

  const { data: flags = [], isLoading, refetch } = useQuery({
    queryKey: ["compliance-flags", filterSeverity, filterStatus],
    queryFn: () =>
      complianceApi.listFlags({
        severity: filterSeverity !== "all" ? filterSeverity : undefined,
        unresolved_only: filterStatus === "unresolved" ? true : undefined,
      }).then((r) => r.data as ComplianceFlag[]),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["compliance-stats"],
    queryFn: () => complianceApi.getStats(30).then((r) => r.data),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const { data: scoreAvg, isLoading: scoreAvgLoading } = useQuery({
    queryKey: ["compliance-score-averages"],
    queryFn: () => complianceApi.getScoreAverages().then((r) => r.data as Record<string, number>),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      complianceApi.resolveFlag(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["compliance-flags"] });
      queryClient.invalidateQueries({ queryKey: ["compliance-stats"] });
      setResolvingId(null);
      setResolveNotes("");
    },
  });

  const reopenMutation = useMutation({
    mutationFn: (id: string) => complianceApi.reopenFlag(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["compliance-flags"] });
      queryClient.invalidateQueries({ queryKey: ["compliance-stats"] });
    },
  });

  const displayed = (flags as ComplianceFlag[]).filter((f) => {
    if (filterStatus === "resolved") return f.is_resolved;
    if (filterStatus === "unresolved") return !f.is_resolved;
    return true;
  });

  const unresolvedCount = stats?.unresolved_count ?? (flags as ComplianceFlag[]).filter((f) => !f.is_resolved).length;
  const criticalCount = stats?.critical_unresolved ?? 0;
  const resolutionRate = stats?.resolution_rate ?? 0;
  const totalCount = stats?.total_flags ?? (flags as ComplianceFlag[]).length;

  const radarData = [
    { criteria: "Accuracy",      value: scoreAvg?.accuracy       ?? 0 },
    { criteria: "Empathy",       value: scoreAvg?.empathy        ?? 0 },
    { criteria: "Policy",        value: scoreAvg?.policy         ?? 0 },
    { criteria: "Responsive",    value: scoreAvg?.responsiveness ?? 0 },
    { criteria: "Resolution",    value: scoreAvg?.resolution     ?? 0 },
    { criteria: "Clarity",       value: scoreAvg?.clarity        ?? 0 },
  ];

  const byType = stats?.by_type ?? {};
  const violationStats = Object.entries(byType).map(([key, count]) => ({
    name: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    count: count as number,
    color: FLAG_TYPE_COLOR[key] ?? "#6366F1",
  }));

  return (
    <div className="flex flex-col gap-5">
      {/* Header Stats */}
      <div className="stat-grid">
        {statsLoading ? (
          [1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card p-4 flex items-center gap-3">
              <div className="skeleton w-9 h-9 rounded-xl flex-shrink-0" />
              <div className="flex-1">
                <div className="skeleton h-6 w-16 rounded-lg mb-1" />
                <div className="skeleton h-3 w-24 rounded-lg" />
              </div>
            </div>
          ))
        ) : (
          [{
            label: "Active Violations",
            value: unresolvedCount,
            sub: `${totalCount} total`,
            color: unresolvedCount > 0 ? "var(--crimson)" : "var(--emerald)",
            icon: <AlertCircle size={16} />,
          },
          {
            label: "Critical Unresolved",
            value: criticalCount,
            sub: "needs immediate action",
            color: criticalCount > 0 ? "var(--crimson)" : "var(--emerald)",
            icon: <Shield size={16} />,
          },
          {
            label: "Resolution Rate",
            value: `${resolutionRate}%`,
            sub: "flags resolved",
            color: resolutionRate >= 80 ? "var(--emerald)" : resolutionRate >= 50 ? "var(--amber)" : "var(--crimson)",
            icon: <CheckCircle2 size={16} />,
          },
          {
            label: "Recent Flags",
            value: stats?.recent_flags ?? 0,
            sub: "last 30 days",
            color: "var(--indigo)",
            icon: <Lock size={16} />,
          }].map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="glass-card p-4 flex items-center gap-3"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${s.color}18`, color: s.color }}
              >
                {s.icon}
              </div>
              <div>
                <p className="font-mono font-bold text-xl leading-none" style={{ color: s.color }}>
                  {s.value}
                </p>
                <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{s.label}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)", opacity: 0.7 }}>{s.sub}</p>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap size={15} style={{ color: "var(--indigo)" }} />
            <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
              Compliance Radar
            </h3>
          </div>
          {scoreAvgLoading ? (
            <div className="h-[220px] flex items-center justify-center">
              <div className="skeleton w-40 h-40 rounded-full" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="var(--border)" />
                <PolarAngleAxis dataKey="criteria" tick={{ fill: "var(--text-muted)", fontSize: 10 }} />
                <Radar name="Score" dataKey="value" stroke="#6366F1" fill="#6366F1" fillOpacity={0.2} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle size={15} style={{ color: "var(--amber)" }} />
            <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
              Violation Breakdown
            </h3>
          </div>
          {violationStats.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center">
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>No violations to display</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={violationStats} barSize={24}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "var(--text-muted)", fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip
                  contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text-primary)", fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {violationStats.map((v, i) => <Cell key={i} fill={v.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* PII Shield Banner */}
      <motion.div className="glass-card p-4 flex items-center justify-between" style={{ border: "1px solid rgba(99,102,241,0.3)" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(99,102,241,0.15)" }}>
            <Shield size={18} style={{ color: "var(--indigo)" }} />
          </div>
          <div>
            <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>PII Detection Shield — Active</p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>Auto-masking credit cards, SSN, emails in flagged evidence</p>
          </div>
        </div>
        <button
          onClick={() => setPiiMasked(!piiMasked)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
          style={{
            background: piiMasked ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
            color: piiMasked ? "var(--emerald)" : "var(--crimson)",
            border: `1px solid ${piiMasked ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"}`,
          }}
        >
          {piiMasked ? <EyeOff size={12} /> : <Eye size={12} />}
          {piiMasked ? "Masked" : "Revealed"}
        </button>
      </motion.div>

      {/* Flags Table */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <FileText size={15} style={{ color: "var(--indigo)" }} />
            <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
              Compliance Flags
            </h3>
            {unresolvedCount > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(239,68,68,0.15)", color: "var(--crimson)" }}>
                {unresolvedCount} open
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Severity filter */}
            <div className="flex gap-1">
              {["all", "critical", "high", "medium", "low"].map((s) => (
                <button
                  key={s}
                  onClick={() => setFilterSeverity(s)}
                  className="px-2 py-1 rounded-lg text-xs font-semibold transition-all"
                  style={{
                    background: filterSeverity === s ? "var(--indigo)" : "var(--bg-elevated)",
                    color: filterSeverity === s ? "white" : "var(--text-secondary)",
                  }}
                >
                  {capitalize(s)}
                </button>
              ))}
            </div>
            {/* Status filter */}
            <div className="flex gap-1">
              {(["all", "unresolved", "resolved"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setFilterStatus(s)}
                  className="px-2 py-1 rounded-lg text-xs font-semibold transition-all"
                  style={{
                    background: filterStatus === s ? "var(--indigo)" : "var(--bg-elevated)",
                    color: filterStatus === s ? "white" : "var(--text-secondary)",
                  }}
                >
                  {capitalize(s)}
                </button>
              ))}
            </div>
            <button onClick={() => refetch()} className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1">
              <RefreshCw size={11} /> Refresh
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => <div key={i} className="skeleton h-14 rounded-xl" />)}
          </div>
        ) : displayed.length === 0 ? (
          <div className="py-14 flex flex-col items-center gap-3">
            <Shield size={44} style={{ color: "var(--emerald)", opacity: 0.4 }} />
            <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              No compliance flags found
            </p>
            <p className="text-xs text-center max-w-sm" style={{ color: "var(--text-muted)" }}>
              {filterSeverity !== "all" || filterStatus !== "all"
                ? "No flags match the current filters. Try adjusting severity or status filters to see more results."
                : "Great news! There are no compliance violations to review. Flags will appear here when the system detects policy violations, PII exposures, or other compliance issues."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {displayed.map((flag, i) => (
              <motion.div
                key={flag.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="rounded-xl overflow-hidden"
                style={{ border: `1px solid ${flag.is_resolved ? "var(--border)" : `${FLAG_TYPE_COLOR[flag.flag_type] ?? "#6366F1"}30`}` }}
              >
                {/* Flag Row */}
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer"
                  style={{ background: "var(--bg-elevated)" }}
                  onClick={() => setExpanded(expanded === flag.id ? null : flag.id)}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
                    style={{ background: `${FLAG_TYPE_COLOR[flag.flag_type] ?? "#6366F1"}18` }}
                  >
                    {FLAG_TYPE_ICON[flag.flag_type] ?? "⚠️"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
                        {flag.flag_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                      </span>
                      <RiskBadge level={flag.severity} size="sm" />
                      {flag.is_resolved ? (
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: "rgba(16,185,129,0.15)", color: "var(--emerald)" }}>
                          Resolved
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: "rgba(239,68,68,0.12)", color: "var(--crimson)" }}>
                          Open
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
                      {flag.description}
                    </p>
                  </div>
                  <div className="flex-shrink-0" style={{ color: "var(--text-muted)" }}>
                    {expanded === flag.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </div>
                </div>

                {/* Expanded */}
                <AnimatePresence>
                  {expanded === flag.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 flex flex-col gap-3" style={{ borderTop: "1px solid var(--border)", background: "var(--bg-elevated)" }}>
                        {/* Evidence */}
                        {flag.evidence && (
                          <div className="p-3 rounded-lg" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                            <p className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>Evidence</p>
                            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                              {piiMasked
                                ? flag.evidence.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "████ ████ ████ ████")
                                    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, "████@████.███")
                                : flag.evidence}
                            </p>
                          </div>
                        )}

                        {/* Resolution notes if resolved */}
                        {flag.is_resolved && flag.resolution_notes && (
                          <div className="p-3 rounded-lg" style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)" }}>
                            <p className="text-xs font-semibold mb-1" style={{ color: "var(--emerald)" }}>Resolution Notes</p>
                            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{flag.resolution_notes}</p>
                          </div>
                        )}

                        {/* Resolve form */}
                        {!flag.is_resolved && resolvingId === flag.id && (
                          <div className="flex flex-col gap-2">
                            <textarea
                              value={resolveNotes}
                              onChange={(e) => setResolveNotes(e.target.value)}
                              placeholder="Add resolution notes..."
                              rows={2}
                              className="nx-input text-xs resize-none"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => resolveMutation.mutate({ id: flag.id, notes: resolveNotes })}
                                disabled={resolveMutation.isPending || !resolveNotes.trim()}
                                className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                              >
                                {resolveMutation.isPending ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                                Confirm Resolve
                              </button>
                              <button onClick={() => setResolvingId(null)} className="btn-ghost text-xs py-1.5 px-3">Cancel</button>
                            </div>
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex gap-2">
                          {!flag.is_resolved && resolvingId !== flag.id && (
                            <button
                              onClick={(e) => { e.stopPropagation(); setResolvingId(flag.id); setResolveNotes(""); }}
                              className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                            >
                              <CheckCircle2 size={11} /> Mark Resolved
                            </button>
                          )}
                          {flag.is_resolved && (
                            <button
                              onClick={(e) => { e.stopPropagation(); reopenMutation.mutate(flag.id); }}
                              disabled={reopenMutation.isPending}
                              className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1"
                            >
                              {reopenMutation.isPending ? <Loader2 size={11} className="animate-spin" /> : <RotateCcw size={11} />}
                              Reopen
                            </button>
                          )}
                          {flag.ticket_id && (
                            <a href={`/tickets/${flag.ticket_id}`} className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1">
                              <ExternalLink size={11} /> View Ticket
                            </a>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
