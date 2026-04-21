"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Clock,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  Loader2,
  Shield,
  Brain,
  X,
  BarChart3,
} from "lucide-react";
import { slaApi, alertsApi } from "@/lib/api";
import { RiskBadge } from "@/components/shared/RiskBadge";
import { timeAgo, truncate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { useAlertsSummary } from "@/hooks/useAlertsSummary";
import type { SLAAtRisk, ChurnRisk } from "@/types";
import type { PatternInsightRow, SimilarCustomer, SLAStats } from "@/types/alerts";

type TabId = "churn" | "patterns" | "sla";

function scorePillClass(score: number): string {
  if (score < 0.4) return "var(--emerald)";
  if (score < 0.7) return "var(--amber)";
  return "var(--crimson)";
}

export default function AlertsPage() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isSupervisorOrAdmin = user?.role === "admin" || user?.role === "supervisor";

  const { data: summary, isLoading: summaryLoading } = useAlertsSummary();

  const [tab, setTab] = useState<TabId>("churn");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedCustomerName, setSelectedCustomerName] = useState<string>("");

  const { data: slaList = [], isLoading: slaLoading, isError: slaError, refetch: refetchSla } = useQuery({
    queryKey: ["sla-at-risk"],
    queryFn: () => slaApi.getAtRisk().then((r) => r.data as SLAAtRisk[]),
    refetchInterval: 60_000,
    enabled: isSupervisorOrAdmin,
  });

  const { data: slaStats, isLoading: slaStatsLoading } = useQuery({
    queryKey: ["sla-stats"],
    queryFn: () => slaApi.getStats().then((r) => r.data as SLAStats),
    enabled: isSupervisorOrAdmin,
  });

  const { data: churnList = [], isLoading: churnLoading, isError: churnError, refetch: refetchChurn } = useQuery({
    queryKey: ["churn-high-risk"],
    queryFn: () => alertsApi.getHighRiskCustomers().then((r) => r.data as ChurnRisk[]),
    enabled: isSupervisorOrAdmin,
  });

  const { data: patternsPage, isLoading: patternsLoading, isError: patternsError, refetch: refetchPatterns } = useQuery({
    queryKey: ["all-patterns"],
    queryFn: () => alertsApi.getAllPatterns(0, 50).then((r) => r.data),
  });

  const { data: similarList = [], isLoading: similarLoading } = useQuery({
    queryKey: ["similar-patterns", selectedCustomerId],
    queryFn: () =>
      alertsApi.getSimilarPatterns(selectedCustomerId!).then((r) => r.data as SimilarCustomer[]),
    enabled: !!selectedCustomerId,
  });

  const checkAllMutation = useMutation({
    mutationFn: () => slaApi.checkAll(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sla-at-risk"] });
      qc.invalidateQueries({ queryKey: ["sla-stats"] });
      qc.invalidateQueries({ queryKey: ["alerts-summary"] });
    },
  });

  const slaAckMutation = useMutation({
    mutationFn: (id: string) => slaApi.acknowledgeAlert(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sla-at-risk"] });
      qc.invalidateQueries({ queryKey: ["alerts-summary"] });
      qc.invalidateQueries({ queryKey: ["sla-stats"] });
    },
  });

  const analyzeChurnMut = useMutation({
    mutationFn: (customerId: string) => alertsApi.analyzeChurn(customerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["churn-high-risk"] });
      qc.invalidateQueries({ queryKey: ["alerts-summary"] });
    },
  });

  const ackChurnMut = useMutation({
    mutationFn: (id: string) => alertsApi.acknowledgeChurnAlert(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["churn-high-risk"] });
      qc.invalidateQueries({ queryKey: ["alerts-summary"] });
    },
  });

  const resolveChurnMut = useMutation({
    mutationFn: (id: string) => alertsApi.resolveChurnAlert(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["churn-high-risk"] });
      qc.invalidateQueries({ queryKey: ["alerts-summary"] });
    },
  });

  const analyzePatternMut = useMutation({
    mutationFn: (customerId: string) => alertsApi.analyzePatterns(customerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-patterns"] });
      qc.invalidateQueries({ queryKey: ["alerts-summary"] });
    },
  });

  const patternRows: PatternInsightRow[] = patternsPage?.items ?? [];

  const tabs: { id: TabId; label: string; count: number | undefined; icon: typeof Bell }[] = [
    { id: "churn", label: "Churn", count: summary?.churn, icon: TrendingDown },
    { id: "patterns", label: "Patterns", count: summary?.pattern, icon: Brain },
    { id: "sla", label: "SLA", count: summary?.sla, icon: Clock },
  ];

  return (
    <div className="flex flex-col gap-5 page-enter">
      <div className="flex items-start gap-3">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center"
          style={{ background: "rgba(99,102,241,0.15)" }}
        >
          <Bell size={22} style={{ color: "var(--indigo)" }} />
        </div>
        <div>
          <h1 className="font-jakarta font-bold text-xl" style={{ color: "var(--text-primary)" }}>
            Smart Alerts
          </h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
            Churn risk, interaction patterns, and SLA monitoring
          </p>
        </div>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { key: "churn", label: "Churn (active)", color: "var(--crimson)", v: summary?.churn },
          { key: "pattern", label: "Pattern insights", color: "#38BDF8", v: summary?.pattern },
          { key: "sla", label: "SLA (unack.)", color: "var(--amber)", v: summary?.sla },
        ].map((card) => (
          <div key={card.key} className="glass-card p-4 flex items-center gap-3">
            <div
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ background: card.color, boxShadow: `0 0 8px ${card.color}` }}
            />
            <div>
              <p className="font-mono font-bold text-2xl" style={{ color: "var(--text-primary)" }}>
                {summaryLoading ? "—" : card.v ?? 0}
              </p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {card.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div
        className="flex items-center gap-1 p-1 rounded-xl flex-wrap"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)", width: "fit-content" }}
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all"
            style={{
              background: tab === t.id ? "var(--bg-elevated)" : "transparent",
              color: tab === t.id ? "var(--indigo)" : "var(--text-muted)",
              border: tab === t.id ? "1px solid var(--border)" : "1px solid transparent",
            }}
          >
            <t.icon size={14} />
            {t.label}
            {typeof t.count === "number" && t.count > 0 ? (
              <span
                className="px-1.5 py-0.5 rounded-md text-xs font-bold"
                style={{ background: "rgba(99,102,241,0.15)", color: "var(--indigo)" }}
              >
                {t.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* Churn */}
      {tab === "churn" && (
        <>
          {!isSupervisorOrAdmin ? (
            <div className="glass-card p-8 text-center" style={{ color: "var(--text-secondary)" }}>
              <Shield className="mx-auto mb-2 opacity-60" size={28} />
              <p className="font-semibold">Churn alerts require supervisor access.</p>
              <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
                Ask an admin or supervisor to review high-risk accounts.
              </p>
            </div>
          ) : churnError ? (
            <div className="glass-card p-6 text-center">
              <p className="text-sm text-red-400 mb-3">Could not load churn alerts.</p>
              <button type="button" className="btn-primary text-xs py-2 px-4" onClick={() => refetchChurn()}>
                Retry
              </button>
            </div>
          ) : churnLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-24 rounded-xl" />
              ))}
            </div>
          ) : churnList.length === 0 ? (
            <div className="glass-card p-12 flex flex-col items-center gap-2">
              <CheckCircle size={36} style={{ color: "var(--emerald)" }} />
              <p className="font-semibold">No high-risk customers</p>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                No active churn alerts above the default threshold.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {churnList.map((risk, i) => (
                <motion.div
                  key={risk.alert_id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="glass-card p-4 flex flex-col gap-3"
                  style={{
                    opacity:
                      ackChurnMut.isPending && ackChurnMut.variables === risk.alert_id
                        ? 0.5
                        : resolveChurnMut.isPending && resolveChurnMut.variables === risk.alert_id
                          ? 0.5
                          : 1,
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm">{risk.customer_name}</p>
                      <p className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
                        {risk.customer_id}
                      </p>
                      {risk.status ? (
                        <span
                          className="text-[10px] uppercase font-bold mt-1 inline-block px-2 py-0.5 rounded-md"
                          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
                        >
                          {risk.status}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <span
                        className="text-xs font-bold px-2 py-1 rounded-lg"
                        style={{
                          background: `${scorePillClass(risk.churn_risk_score)}22`,
                          color: scorePillClass(risk.churn_risk_score),
                        }}
                      >
                        {(risk.churn_risk_score * 100).toFixed(0)}%
                      </span>
                      <p className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>
                        churn risk
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(risk.risk_factors ?? []).slice(0, 4).map((f, fi) => (
                      <span
                        key={fi}
                        className="text-[10px] px-2 py-0.5 rounded-md"
                        style={{
                          background: "rgba(245,158,11,0.12)",
                          color: "var(--amber)",
                          border: "1px solid rgba(245,158,11,0.25)",
                        }}
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                  {analyzeChurnMut.isSuccess && analyzeChurnMut.variables === risk.customer_id ? (
                    <p className="text-xs" style={{ color: "var(--emerald)" }}>
                      Analysis refreshed. Scores updated.
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1"
                      disabled={analyzeChurnMut.isPending && analyzeChurnMut.variables === risk.customer_id}
                      onClick={() => {
                        analyzeChurnMut.mutate(risk.customer_id);
                      }}
                    >
                      {analyzeChurnMut.isPending && analyzeChurnMut.variables === risk.customer_id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <BarChart3 size={12} />
                      )}
                      Analyze
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1"
                      disabled={ackChurnMut.isPending}
                      onClick={() => ackChurnMut.mutate(risk.alert_id)}
                    >
                      {ackChurnMut.isPending && ackChurnMut.variables === risk.alert_id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <CheckCircle size={12} />
                      )}
                      Acknowledge
                    </button>
                    <button
                      type="button"
                      className="btn-primary text-xs py-1.5 px-3"
                      disabled={resolveChurnMut.isPending}
                      onClick={() => resolveChurnMut.mutate(risk.alert_id)}
                    >
                      {resolveChurnMut.isPending && resolveChurnMut.variables === risk.alert_id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        "Resolve"
                      )}
                    </button>
                    <Link
                      href={`/customers/${risk.customer_id}`}
                      className="btn-ghost text-xs py-1.5 px-3"
                    >
                      Customer
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Patterns */}
      {tab === "patterns" && (
        <>
          {patternsError ? (
            <div className="glass-card p-6 text-center">
              <p className="text-sm mb-3" style={{ color: "var(--crimson)" }}>
                Could not load pattern insights.
              </p>
              <button type="button" className="btn-primary text-xs py-2 px-4" onClick={() => refetchPatterns()}>
                Retry
              </button>
            </div>
          ) : patternsLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-24 rounded-xl" />
              ))}
            </div>
          ) : patternRows.length === 0 ? (
            <div className="glass-card p-12 text-center">
              <Brain size={36} className="mx-auto mb-2 opacity-40" />
              <p className="font-semibold">No pattern insights yet</p>
              <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
                Run pattern analysis from a customer or wait for automated jobs.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {patternRows.map((row, i) => (
                <motion.div
                  key={row.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="glass-card p-4 flex flex-col gap-2"
                  style={{
                    opacity:
                      analyzePatternMut.isPending && analyzePatternMut.variables === row.customer_id
                        ? 0.55
                        : 1,
                  }}
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{row.customer_name ?? "Customer"}</p>
                      <p className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>
                        {row.customer_id} · {row.total_interactions} interactions
                      </p>
                      <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                        Trend: <strong>{row.sentiment_trend ?? "—"}</strong> · Risk:{" "}
                        <strong>{row.risk_level}</strong>
                      </p>
                    </div>
                    <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {timeAgo(row.updated_at)}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {(row.recurring_themes ?? []).slice(0, 2).join(" · ") || "—"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-ghost text-xs py-1.5 px-3"
                      disabled={analyzePatternMut.isPending && analyzePatternMut.variables === row.customer_id}
                      onClick={() => analyzePatternMut.mutate(row.customer_id)}
                    >
                      {analyzePatternMut.isPending && analyzePatternMut.variables === row.customer_id ? (
                        <Loader2 size={12} className="animate-spin inline mr-1" />
                      ) : null}
                      Re-analyze
                    </button>
                    <button
                      type="button"
                      className="btn-primary text-xs py-1.5 px-3"
                      onClick={() => {
                        setSelectedCustomerId(row.customer_id);
                        setSelectedCustomerName(row.customer_name ?? row.customer_id);
                      }}
                    >
                      View similar
                    </button>
                    <Link href={`/customers/${row.customer_id}`} className="btn-ghost text-xs py-1.5 px-3">
                      Open customer
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          <AnimatePresence>
            {selectedCustomerId ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex justify-end"
                style={{ background: "rgba(0,0,0,0.45)" }}
                onClick={() => setSelectedCustomerId(null)}
              >
                <motion.div
                  initial={{ x: 320 }}
                  animate={{ x: 0 }}
                  exit={{ x: 320 }}
                  className="w-full max-w-md h-full glass-card p-5 flex flex-col shadow-2xl"
                  style={{
                    borderRadius: "0",
                    borderLeft: "1px solid var(--border)",
                    background: "var(--bg-panel)",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                        Similar customers
                      </p>
                      <p className="font-semibold text-sm mt-1">{selectedCustomerName}</p>
                      <p className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>
                        {selectedCustomerId}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost p-2"
                      aria-label="Close"
                      onClick={() => setSelectedCustomerId(null)}
                    >
                      <X size={18} />
                    </button>
                  </div>
                  {similarLoading ? (
                    <div className="flex flex-col gap-2">
                      {[1, 2, 3].map((j) => (
                        <div key={j} className="skeleton h-14 rounded-lg" />
                      ))}
                    </div>
                  ) : similarList.length === 0 ? (
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                      No similar profiles found (same risk band heuristic).
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2 overflow-y-auto flex-1">
                      {similarList.map((s) => (
                        <li
                          key={s.customer_id}
                          className="rounded-lg p-3 text-sm"
                          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-dim)" }}
                        >
                          <Link href={`/customers/${s.customer_id}`} className="font-semibold hover:underline">
                            {s.customer_name ?? s.customer_id}
                          </Link>
                          <p className="text-[10px] font-mono mt-1" style={{ color: "var(--text-muted)" }}>
                            {s.customer_id}
                          </p>
                          {typeof s.interaction_count === "number" ? (
                            <p className="text-xs mt-1">Interactions: {s.interaction_count}</p>
                          ) : null}
                          {s.risk_level ? (
                            <p className="text-xs mt-0.5">Risk: {s.risk_level}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </motion.div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </>
      )}

      {/* SLA */}
      {tab === "sla" && (
        <>
          {!isSupervisorOrAdmin ? (
            <div className="glass-card p-8 text-center" style={{ color: "var(--text-secondary)" }}>
              <Shield className="mx-auto mb-2 opacity-60" size={28} />
              <p className="font-semibold">SLA alerts require supervisor access.</p>
              <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
                Supervisors can scan tickets and acknowledge breach predictions.
              </p>
            </div>
          ) : (
            <>
              {!slaStatsLoading && slaStats ? (
                <div
                  className="flex flex-wrap gap-4 text-sm px-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span>
                    <strong style={{ color: "var(--crimson)" }}>{slaStats.breached}</strong> breached
                  </span>
                  <span>
                    <strong style={{ color: "var(--amber)" }}>{slaStats.at_risk}</strong> at risk
                  </span>
                  <span>
                    <strong style={{ color: "var(--emerald)" }}>{slaStats.total_acknowledged}</strong>{" "}
                    acknowledged
                  </span>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                  {(slaList as SLAAtRisk[]).length} tickets in critical/breached SLA state
                </p>
                <button
                  type="button"
                  className="btn-primary flex items-center gap-2 py-2 px-4 text-xs"
                  disabled={checkAllMutation.isPending}
                  onClick={() => checkAllMutation.mutate()}
                >
                  {checkAllMutation.isPending ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <RefreshCw size={12} />
                  )}
                  {checkAllMutation.isPending ? "Scanning…" : "Scan all tickets"}
                </button>
              </div>

              {slaError ? (
                <div className="glass-card p-6 text-center">
                  <p className="text-sm mb-3 text-red-400">Could not load SLA alerts.</p>
                  <button type="button" className="btn-primary text-xs py-2 px-4" onClick={() => refetchSla()}>
                    Retry
                  </button>
                </div>
              ) : slaLoading ? (
                <div className="flex flex-col gap-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="skeleton h-20 rounded-xl" />
                  ))}
                </div>
              ) : (slaList as SLAAtRisk[]).length === 0 ? (
                <div className="glass-card p-12 flex flex-col items-center gap-2">
                  <CheckCircle size={40} style={{ color: "var(--emerald)" }} />
                  <p className="font-semibold">No SLA alerts</p>
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                    No critical or breached SLA rows. Run a scan to refresh.
                  </p>
                </div>
              ) : (
                (slaList as SLAAtRisk[]).map((alert, i) => (
                  <motion.div
                    key={alert.alert_id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="glass-card p-4 flex flex-wrap items-center gap-4"
                    style={{
                      borderColor:
                        alert.risk_level === "breached"
                          ? "rgba(239,68,68,0.35)"
                          : alert.risk_level === "critical"
                            ? "rgba(245,158,11,0.35)"
                            : "var(--border)",
                      opacity:
                        slaAckMutation.isPending && slaAckMutation.variables === alert.alert_id ? 0.5 : 1,
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <RiskBadge level={alert.risk_level} pulse={alert.risk_level === "breached"} />
                        <Link
                          href={`/tickets/${alert.ticket_id}`}
                          className="text-xs font-mono hover:underline"
                          style={{ color: "var(--indigo)" }}
                        >
                          #{alert.ticket_number}
                        </Link>
                      </div>
                      <p className="text-sm font-semibold">{truncate(alert.subject, 70)}</p>
                      {alert.predicted_breach_time ? (
                        <p className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>
                          Due: {new Date(alert.predicted_breach_time).toLocaleString()}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <p
                        className="font-mono font-bold text-lg"
                        style={{
                          color:
                            alert.risk_level === "breached" ? "var(--crimson)" : "var(--amber)",
                        }}
                      >
                        {alert.current_wait_hours.toFixed(1)}h
                      </p>
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                        wait
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost text-xs py-2 px-3"
                      disabled={slaAckMutation.isPending}
                      onClick={() => slaAckMutation.mutate(alert.alert_id)}
                    >
                      Acknowledge
                    </button>
                  </motion.div>
                ))
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
