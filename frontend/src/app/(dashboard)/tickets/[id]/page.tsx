"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Zap, Clock, User, Tag, AlertCircle, CheckCircle2,
  MessageSquare, Shield, Loader2, Brain, ChevronDown,
  ChevronUp, Send, Copy, Sparkles, ThumbsUp, ThumbsDown, Info,
  Lightbulb, Target, Wand2, ShieldAlert, Heart,
} from "lucide-react";
import { ticketsApi, copilotApi } from "@/lib/api";
import { RiskBadge } from "@/components/shared/RiskBadge";
import { ScoreCircle } from "@/components/shared/ScoreCircle";
import { LiveChatPanel } from "@/components/shared/LiveChatPanel";
import { formatDate, capitalize, timeAgo } from "@/lib/utils";

type Message = {
  id: string;
  sender_type: "customer" | "agent" | "system";
  sender_name?: string | null;
  content: string;
  created_at: string;
};

type ComplianceFlag = {
  id?: string;
  flag_type: string;
  severity: "low" | "medium" | "high" | "critical";
  description: string;
  evidence?: string;
  evidence_location?: string;
  is_resolved?: boolean;
  resolution_notes?: string;
};

type SentimentTrajectoryItem = {
  message_index: number;
  sentiment: string;
  score: number;
  sender?: string;
  frustration?: number;
};

type SentimentAnalysis = {
  id: string;
  ticket_id: string;
  overall_sentiment: string;
  overall_score: number;
  sentiment_trajectory: SentimentTrajectoryItem[];
  frustration_detected: number;
  frustration_triggers: string[];
  escalation_likelihood: number;
  agent_empathy_score?: number;
  empathy_evidence: string[];
  created_at: string;
};

type Ticket = {
  id: string;
  ticket_number: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  channel: string;
  source?: string;
  customer_name: string;
  customer_email: string;
  agent_id?: string;
  agent_name?: string;
  created_at: string;
  updated_at: string;
  sla_breach_at?: string;
  intent?: string;
  sentiment?: string;
  audit_score?: {
    overall: number;
    empathy: number;
    accuracy: number;
    resolution: number;
    communication: number;
    compliance: number;
    explanation?: string;
  };
  compliance_flags?: ComplianceFlag[];
  messages?: Message[];
};

type CriterionExplanation = { score: number; reason: string; evidence: string };

type AuditResult = {
  id: string;
  ticket_id: string;
  overall_score: number;
  greeting_score: number;
  compliance_score: number;
  accuracy_score: number;
  response_time_score: number;
  empathy_score: number;
  clarity_score: number;
  resolution_score: number;
  closure_score: number;
  team_avg_score?: number;
  percentile_rank?: number | null;
  score_explanations?: {
    greeting_score?: CriterionExplanation;
    compliance_score?: CriterionExplanation;
    accuracy_score?: CriterionExplanation;
    response_time_score?: CriterionExplanation;
    empathy_score?: CriterionExplanation;
    clarity_score?: CriterionExplanation;
    resolution_score?: CriterionExplanation;
    closure_score?: CriterionExplanation;
    key_strengths?: string[];
    key_improvements?: string[];
  };
  created_at: string;
};

const PRIORITY_COLOR: Record<string, string> = {
  low: "#10B981",
  medium: "#6366F1",
  high: "#F59E0B",
  critical: "#EF4444",
};

function scoreColor(score: number) {
  if (score >= 80) return "#10B981";
  if (score >= 65) return "#6366F1";
  if (score >= 50) return "#F59E0B";
  return "#EF4444";
}

export default function TicketDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const queryClient = useQueryClient();

  const [draftReply, setDraftReply] = useState("");
  const [draftMeta, setDraftMeta] = useState<{ tone_used?: string; confidence_score?: number } | null>(null);
  const [tone, setTone] = useState<"empathetic" | "professional" | "concise">("empathetic");
  const [aiExpanded, setAiExpanded] = useState(true);
  const [rightTab, setRightTab] = useState<"details" | "chat" | "audit">("details");
  const [copied, setCopied] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [expandedCriterion, setExpandedCriterion] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [assignedAgent, setAssignedAgent] = useState<{ id: string; name: string } | null>(null);
  const [detectedIntent, setDetectedIntent] = useState<string | null>(null);
  const [intentAnalysis, setIntentAnalysis] = useState<{ primary_intent?: string; escalation_risk?: number; is_repeat_issue?: boolean; sla_breach_risk?: number; tags?: string[] } | null>(null);
  const [complianceFlags, setComplianceFlags] = useState<ComplianceFlag[]>([]);
  const [sentimentAnalysis, setSentimentAnalysis] = useState<SentimentAnalysis | null>(null);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(e.target as Node)) {
        setStatusDropdownOpen(false);
      }
    }
    if (statusDropdownOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [statusDropdownOpen]);

  const { data: ticket, isLoading, isError: ticketError } = useQuery({
    queryKey: ["ticket", id],
    queryFn: () => ticketsApi.get(id).then((r) => r.data as Ticket),
  });

  const { data: messages = [] } = useQuery({
    queryKey: ["ticket-messages", id],
    queryFn: () => ticketsApi.messages(id).then((r) => r.data),
    enabled: !!id,
  });

  const auditMutation = useMutation({
    mutationFn: () => ticketsApi.audit(id),
    onSuccess: (res) => {
      setAuditResult(res.data as AuditResult);
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    },
    onError: () => { setSuccessMessage("Error: Audit failed. Please try again."); setTimeout(() => setSuccessMessage(null), 3000); },
  });

  const draftMutation = useMutation({
    mutationFn: () => copilotApi.draftReply(id, tone),
    onSuccess: (res) => {
      const data = res.data as { draft_text?: string; tone_used?: string; confidence_score?: number };
      setDraftReply(data?.draft_text || "");
      setDraftMeta({ tone_used: data?.tone_used, confidence_score: data?.confidence_score });
    },
    onError: () => { setSuccessMessage("Error: Draft generation failed."); setTimeout(() => setSuccessMessage(null), 3000); },
  });

  const routingMutation = useMutation({
    mutationFn: () => ticketsApi.autoAssign(id),
    onSuccess: (res) => {
      const data = res.data as { assigned_agent_id: string; agent_name: string };
      setAssignedAgent({ id: data.assigned_agent_id, name: data.agent_name });
      setSuccessMessage(`Assigned to ${data.agent_name}`);
      setTimeout(() => setSuccessMessage(null), 3000);
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    },
    onError: () => { setSuccessMessage("Error: Auto-assign failed."); setTimeout(() => setSuccessMessage(null), 3000); },
  });

  const detectIntentMutation = useMutation({
    mutationFn: () => ticketsApi.detectIntent(id),
    onSuccess: (res) => {
      const data = res.data as { primary_intent?: string; escalation_risk?: number; is_repeat_issue?: boolean; sla_breach_risk?: number; tags?: string[] };
      const intent = data.primary_intent || "";
      if (intent) {
        setDetectedIntent(intent);
        setIntentAnalysis(data);
        setSuccessMessage(`Intent detected: ${capitalize(intent)}`);
        setTimeout(() => setSuccessMessage(null), 3000);
      }
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    },
    onError: () => { setSuccessMessage("Error: Intent detection failed."); setTimeout(() => setSuccessMessage(null), 3000); },
  });

  const complianceMutation = useMutation({
    mutationFn: () => ticketsApi.compliance(id),
    onSuccess: (res) => {
      const data = res.data as { violations?: ComplianceFlag[] };
      const flags = data.violations || [];
      setComplianceFlags(flags);
      setSuccessMessage(`Compliance check complete: ${flags.length} issue(s) found`);
      setTimeout(() => setSuccessMessage(null), 3000);
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    },
    onError: () => { setSuccessMessage("Error: Compliance check failed."); setTimeout(() => setSuccessMessage(null), 3000); },
  });

  const sentimentMutation = useMutation({
    mutationFn: () => ticketsApi.sentiment(id),
    onSuccess: (res) => {
      const data = res.data as SentimentAnalysis;
      setSentimentAnalysis(data);
      setSuccessMessage(`Sentiment analysis complete`);
      setTimeout(() => setSuccessMessage(null), 3000);
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    },
    onError: () => { setSuccessMessage("Error: Sentiment analysis failed."); setTimeout(() => setSuccessMessage(null), 3000); },
  });

  const statusMutation = useMutation({
    mutationFn: (newStatus: string) => ticketsApi.update(id, { status: newStatus }),
    onSuccess: (_, newStatus) => {
      setSuccessMessage(`Status updated to ${capitalize(newStatus.replace("_", " "))}`);
      setTimeout(() => setSuccessMessage(null), 3000);
      setStatusDropdownOpen(false);
      queryClient.invalidateQueries({ queryKey: ["ticket", id] });
    },
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      ticketsApi.addMessage(id, {
        sender_type: "agent",
        content: draftReply,
        is_internal_note: false,
      }),
    onSuccess: () => {
      setDraftReply("");
      setDraftMeta(null);
      setSuccessMessage(`Sent response successfully`);
      setTimeout(() => setSuccessMessage(null), 3000);
      queryClient.invalidateQueries({ queryKey: ["ticket-messages", id] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {[1, 2, 3].map((i) => <div key={i} className="skeleton h-32 rounded-xl" />)}
      </div>
    );
  }

  if (ticketError) {
    return (
      <div className="glass-card p-10 text-center flex flex-col items-center gap-4">
        <AlertCircle size={32} style={{ color: "var(--crimson)" }} />
        <p style={{ color: "var(--crimson)" }}>Failed to load ticket. Please try again.</p>
        <button className="btn-ghost px-4 py-2 text-sm" onClick={() => router.back()}>
          Go Back
        </button>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="glass-card p-10 text-center">
        <p style={{ color: "var(--text-muted)" }}>Ticket not found.</p>
      </div>
    );
  }

  const audit = auditResult; // use live result from mutation

  const CRITERIA = audit ? [
    { key: "greeting_score",       label: "Greeting",       score: audit.greeting_score,       color: scoreColor(audit.greeting_score) },
    { key: "empathy_score",        label: "Empathy",        score: audit.empathy_score,        color: scoreColor(audit.empathy_score) },
    { key: "accuracy_score",       label: "Accuracy",       score: audit.accuracy_score,       color: scoreColor(audit.accuracy_score) },
    { key: "clarity_score",        label: "Clarity",        score: audit.clarity_score,        color: scoreColor(audit.clarity_score) },
    { key: "resolution_score",     label: "Resolution",     score: audit.resolution_score,     color: scoreColor(audit.resolution_score) },
    { key: "compliance_score",     label: "Compliance",     score: audit.compliance_score,     color: scoreColor(audit.compliance_score) },
    { key: "response_time_score",  label: "Response Time",  score: audit.response_time_score,  color: scoreColor(audit.response_time_score) },
    { key: "closure_score",        label: "Closure",        score: audit.closure_score,        color: scoreColor(audit.closure_score) },
  ] : [];

  return (
    <div className="flex flex-col gap-4">
      {/* Success Toast */}
      <AnimatePresence>
        {successMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-lg"
            style={{ background: "rgba(16,185,129,0.95)", color: "white", backdropFilter: "blur(8px)" }}
          >
            <CheckCircle2 size={16} />
            <span className="text-sm font-medium">{successMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Back + Header */}
      <div className="glass-card p-4">
        <div className="flex items-start gap-3">
          <button onClick={() => router.back()} className="btn-ghost p-2 rounded-xl mt-0.5 flex-shrink-0">
            <ArrowLeft size={16} />
          </button>
          <div className="flex-1 min-w-0">
            {/* Row 1: ticket number + badges + status */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded"
                style={{ background: "var(--bg-elevated)", color: "var(--indigo)" }}>
                {ticket.ticket_number || ticket.id.slice(0, 8).toUpperCase()}
              </span>
              <RiskBadge level={ticket.priority} size="sm" />

              {/* Status dropdown */}
              <div ref={statusDropdownRef} style={{ position: "relative", zIndex: 2 }}>
                <button
                  onClick={() => setStatusDropdownOpen(o => !o)}
                  disabled={statusMutation.isPending}
                  className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold"
                  style={{
                    background: ({
                      open: "rgba(99,102,241,0.15)", in_progress: "rgba(245,158,11,0.15)",
                      waiting_customer: "rgba(59,130,246,0.15)", escalated: "rgba(239,68,68,0.15)",
                      resolved: "rgba(16,185,129,0.15)", closed: "rgba(107,114,128,0.15)",
                    } as Record<string,string>)[ticket.status] ?? "var(--bg-elevated)",
                    color: ({
                      open: "var(--indigo)", in_progress: "#F59E0B",
                      waiting_customer: "#3B82F6", escalated: "#EF4444",
                      resolved: "var(--emerald)", closed: "#6B7280",
                    } as Record<string,string>)[ticket.status] ?? "var(--text-secondary)",
                    cursor: "pointer", border: "1.5px solid currentColor",
                  }}
                >
                  {statusMutation.isPending ? <Loader2 size={10} className="animate-spin" /> : <ChevronDown size={10} />}
                  {capitalize(ticket.status.replace(/_/g, " "))}
                </button>
                {statusDropdownOpen && (
                  <div style={{
                    position: "absolute", top: "calc(100% + 6px)", left: 0, zIndex: 100,
                    background: "var(--bg-card)", border: "1px solid var(--border)",
                    borderRadius: 10, padding: "4px", minWidth: 175,
                    boxShadow: "0 12px 40px rgba(0,0,0,0.35)",
                  }}>
                    {[
                      { value: "open",             label: "Open",             color: "var(--indigo)" },
                      { value: "in_progress",      label: "In Progress",      color: "#F59E0B" },
                      { value: "waiting_customer", label: "Waiting Customer", color: "#3B82F6" },
                      { value: "escalated",        label: "Escalated",        color: "#EF4444" },
                      { value: "resolved",         label: "Resolved",         color: "var(--emerald)" },
                      { value: "closed",           label: "Closed",           color: "#6B7280" },
                    ].map(s => (
                      <button key={s.value} onClick={() => statusMutation.mutate(s.value)}
                        disabled={ticket.status === s.value}
                        style={{
                          display: "flex", alignItems: "center", gap: 8,
                          width: "100%", padding: "8px 10px", borderRadius: 7,
                          background: ticket.status === s.value ? "rgba(99,102,241,0.08)" : "transparent",
                          border: "none", cursor: ticket.status === s.value ? "default" : "pointer",
                          fontSize: 12, fontWeight: 500, color: s.color, textAlign: "left",
                        }}>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
                        {s.label}
                        {ticket.status === s.value && <span style={{ marginLeft: "auto", fontSize: 10, opacity: 0.5 }}>✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: subject */}
            <h1 className="font-jakarta font-bold text-base mt-2 leading-snug" style={{ color: "var(--text-primary)" }}>
              {ticket.subject}
            </h1>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
              {ticket.customer_name || "Unknown Customer"} · {capitalize(ticket.channel)} · {timeAgo(ticket.created_at)}
              {ticket.agent_name && <span> · <span style={{ color: "var(--text-secondary)" }}>Agent: {ticket.agent_name}</span></span>}
            </p>
          </div>
        </div>

        {/* AI Action strip — compact icon+label buttons */}
        <div className="flex flex-wrap gap-2 mt-3 pt-3" style={{ borderTop: "1px solid var(--border)" }}>
          {[
            {
              label: "AI Audit", icon: Brain, onClick: () => { auditMutation.mutate(); setRightTab("audit"); },
              loading: auditMutation.isPending, done: !!auditResult, primary: true,
            },
            {
              label: "Detect Intent", icon: Target, onClick: () => detectIntentMutation.mutate(),
              loading: detectIntentMutation.isPending, done: !!detectedIntent,
            },
            {
              label: "Compliance", icon: Shield, onClick: () => complianceMutation.mutate(),
              loading: complianceMutation.isPending, done: complianceFlags.length > 0,
            },
            {
              label: "Sentiment", icon: Heart, onClick: () => sentimentMutation.mutate(),
              loading: sentimentMutation.isPending, done: !!sentimentAnalysis,
            },
            {
              label: "Auto-Assign", icon: Zap, onClick: () => routingMutation.mutate(),
              loading: routingMutation.isPending, done: !!assignedAgent,
            },
          ].map((a) => (
            <button key={a.label} onClick={a.onClick} disabled={a.loading}
              className="flex items-center gap-1.5 text-xs py-1.5 px-3 rounded-lg font-medium transition-all"
              style={{
                background: a.done
                  ? "rgba(16,185,129,0.12)"
                  : a.primary
                  ? "var(--indigo)"
                  : "var(--bg-elevated)",
                color: a.done ? "var(--emerald)" : a.primary ? "white" : "var(--text-secondary)",
                border: `1px solid ${a.done ? "rgba(16,185,129,0.3)" : a.primary ? "transparent" : "var(--border)"}`,
                opacity: a.loading ? 0.7 : 1,
              }}>
              {a.loading
                ? <Loader2 size={11} className="animate-spin" />
                : a.done
                ? <CheckCircle2 size={11} />
                : <a.icon size={11} />}
              {a.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Left — Conversation */}
        <div className="xl:col-span-2 flex flex-col gap-4">
          {/* Customer Description */}
          <div className="glass-card p-4">
            <p className="text-xs font-bold mb-2" style={{ color: "var(--text-muted)" }}>
              ORIGINAL REQUEST
            </p>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {ticket.description}
            </p>
            {ticket.intent && (
              <div
                className="mt-3 flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg w-fit"
                style={{ background: "rgba(99,102,241,0.1)", color: "var(--indigo)" }}
              >
                <Brain size={11} />
                <span>AI Intent: <strong>{capitalize(detectedIntent || ticket.intent)}</strong></span>
              </div>
            )}
            {!ticket.intent && detectedIntent && (
              <div
                className="mt-3 flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg w-fit"
                style={{ background: "rgba(99,102,241,0.1)", color: "var(--indigo)" }}
              >
                <Brain size={11} />
                <span>AI Intent: <strong>{capitalize(detectedIntent)}</strong></span>
              </div>
            )}
          </div>

          {/* Intent Analysis Card */}
          <AnimatePresence>
            {intentAnalysis && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.95 }}
                transition={{ duration: 0.4, type: "spring", stiffness: 300, damping: 30 }}
                className="glass-card p-5 relative overflow-hidden"
                style={{ border: "1px solid rgba(99,102,241,0.3)", background: "linear-gradient(135deg, rgba(99,102,241,0.08) 0%, rgba(168,85,247,0.05) 100%)" }}
              >
                {/* Animated background gradient */}
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    background: "radial-gradient(circle at 20% 50%, rgba(99,102,241,0.2) 0%, transparent 50%)",
                    animation: "pulse 4s ease-in-out infinite",
                  }}
                />

                <div className="relative z-10">
                  {/* Header */}
                  <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 rounded-lg" style={{ background: "rgba(99,102,241,0.15)" }}>
                      <Target size={16} style={{ color: "var(--indigo)" }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                        CUSTOMER INTENT ANALYSIS
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                        AI-powered intent detection
                      </p>
                    </div>
                  </div>

                  {/* Main Intent Display */}
                  <div className="mb-4 p-4 rounded-xl" style={{ background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.2)" }}>
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-lg" style={{ background: "var(--indigo)", color: "white" }}>
                        <Wand2 size={20} />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                          PRIMARY INTENT
                        </p>
                        <p className="text-lg font-bold mt-1" style={{ color: "var(--indigo)" }}>
                          {capitalize(intentAnalysis.primary_intent || "Unknown")}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Risk Indicators Grid */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    {/* Escalation Risk */}
                    <div className="p-3 rounded-lg" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)" }}>
                      <p className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                        ESCALATION RISK
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
                          <motion.div
                            className="h-full rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${((intentAnalysis.escalation_risk || 0) * 100)}%` }}
                            transition={{ duration: 0.8, delay: 0.2 }}
                            style={{ background: "var(--crimson)" }}
                          />
                        </div>
                        <span className="text-sm font-bold" style={{ color: "var(--crimson)", minWidth: 32 }}>
                          {Math.round((intentAnalysis.escalation_risk || 0) * 100)}%
                        </span>
                      </div>
                    </div>

                    {/* SLA Breach Risk */}
                    <div className="p-3 rounded-lg" style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)" }}>
                      <p className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                        SLA BREACH RISK
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
                          <motion.div
                            className="h-full rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${((intentAnalysis.sla_breach_risk || 0) * 100)}%` }}
                            transition={{ duration: 0.8, delay: 0.3 }}
                            style={{ background: "var(--amber)" }}
                          />
                        </div>
                        <span className="text-sm font-bold" style={{ color: "var(--amber)", minWidth: 32 }}>
                          {Math.round((intentAnalysis.sla_breach_risk || 0) * 100)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Repeat Issue Badge */}
                  {intentAnalysis.is_repeat_issue && (
                    <div className="mb-4 p-3 rounded-lg flex items-center gap-2" style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.2)" }}>
                      <AlertCircle size={14} style={{ color: "var(--purple)", flexShrink: 0 }} />
                      <span className="text-xs font-semibold" style={{ color: "var(--purple)" }}>
                        This is a repeat issue from this customer
                      </span>
                    </div>
                  )}

                  {/* Tags */}
                  {(intentAnalysis.tags?.length ?? 0) > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-semibold mb-2" style={{ color: "var(--text-muted)" }}>
                        TAGS
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {intentAnalysis.tags?.map((tag, i) => (
                          <span
                            key={i}
                            className="text-xs px-2.5 py-1 rounded-full font-semibold"
                            style={{ background: "rgba(99,102,241,0.15)", color: "var(--indigo)" }}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Insight */}
                  <div className="p-3 rounded-lg flex items-start gap-2" style={{ background: "rgba(99,102,241,0.08)" }}>
                    <Lightbulb size={14} style={{ color: "var(--indigo)", marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <p className="text-xs font-semibold" style={{ color: "var(--indigo)" }}>
                        RECOMMENDED ACTION
                      </p>
                      <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                        {intentAnalysis.escalation_risk && intentAnalysis.escalation_risk > 0.7
                          ? "High escalation risk detected. Prioritize this ticket and consider involving a senior agent."
                          : intentAnalysis.is_repeat_issue
                          ? "This customer has contacted before. Check previous interactions for context."
                          : "Route to appropriate team based on the detected intent and provide timely response."}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Sentiment Timeline Card */}
          <AnimatePresence>
            {sentimentAnalysis && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.95 }}
                transition={{ duration: 0.4, type: "spring", stiffness: 300, damping: 30 }}
                className="glass-card p-5 relative overflow-hidden"
                style={{ border: "1px solid rgba(236,72,153,0.3)", background: "linear-gradient(135deg, rgba(236,72,153,0.08) 0%, rgba(168,85,247,0.05) 100%)" }}
              >
                {/* Animated background gradient */}
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    background: "radial-gradient(circle at 20% 50%, rgba(236,72,153,0.2) 0%, transparent 50%)",
                    animation: "pulse 4s ease-in-out infinite",
                  }}
                />

                <div className="relative z-10">
                  {/* Header */}
                  <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 rounded-lg" style={{ background: "rgba(236,72,153,0.15)" }}>
                      <Heart size={16} style={{ color: "#EC4899" }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                        SENTIMENT JOURNEY
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                        Emotional trajectory through conversation
                      </p>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="mb-4 space-y-2">
                    {sentimentAnalysis.sentiment_trajectory.map((item, i) => {
                      const sentimentEmojis: Record<string, string> = {
                        positive: "😊",
                        negative: "😞",
                        neutral: "😐",
                        angry: "😠",
                        frustrated: "😤",
                      };
                      const sentimentColors: Record<string, string> = {
                        positive: "#10B981",
                        negative: "#EF4444",
                        neutral: "#6B7280",
                        angry: "#DC2626",
                        frustrated: "#F59E0B",
                      };
                      const emoji = sentimentEmojis[item.sentiment] || "😐";
                      const color = sentimentColors[item.sentiment] || "#6B7280";

                      return (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.05 }}
                          className="flex items-center gap-3 p-2 rounded-lg"
                          style={{ background: "rgba(0,0,0,0.1)" }}
                        >
                          <span className="text-lg flex-shrink-0">{emoji}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold capitalize" style={{ color }}>
                                {item.sentiment}
                              </span>
                              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                                Message {item.message_index + 1}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
                                <motion.div
                                  className="h-full rounded-full"
                                  initial={{ width: 0 }}
                                  animate={{ width: `${item.score * 100}%` }}
                                  transition={{ duration: 0.6, delay: i * 0.05 + 0.2 }}
                                  style={{ background: color }}
                                />
                              </div>
                              <span className="text-xs font-bold" style={{ color, minWidth: 28 }}>
                                {Math.round(item.score * 100)}%
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* Frustration Alert */}
                  {sentimentAnalysis.frustration_detected > 0.6 && (
                    <div className="mb-3 p-3 rounded-lg flex items-start gap-2" style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)" }}>
                      <AlertCircle size={14} style={{ color: "var(--amber)", marginTop: 1, flexShrink: 0 }} />
                      <div>
                        <p className="text-xs font-semibold" style={{ color: "var(--amber)" }}>
                          High Frustration Detected
                        </p>
                        <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                          {sentimentAnalysis.frustration_triggers.length > 0
                            ? `Triggers: ${sentimentAnalysis.frustration_triggers.slice(0, 2).join(", ")}`
                            : "Customer showing signs of frustration"}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Message Thread */}
          <div className="glass-card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                CONVERSATION THREAD
              </p>
              <span className="text-xs px-2 py-0.5 rounded-full font-bold"
                style={{ background: "rgba(99,102,241,0.12)", color: "var(--indigo)" }}>
                {(messages as Message[]).length} message{(messages as Message[]).length !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="flex flex-col gap-3 overflow-y-auto" style={{ maxHeight: 420 }}>
              {(messages as Message[]).map((msg, i) => {
                // Find sentiment for this message
                const msgSentiment = sentimentAnalysis?.sentiment_trajectory.find(
                  (s) => s.message_index === i
                );
                const sentimentEmojis: Record<string, string> = {
                  positive: "😊",
                  negative: "😞",
                  neutral: "😐",
                  angry: "😠",
                  frustrated: "😤",
                };
                const sentimentEmoji = msgSentiment ? sentimentEmojis[msgSentiment.sentiment] || "😐" : null;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className={`flex gap-2 ${msg.sender_type === "agent" ? "flex-row-reverse" : ""}`}
                  >
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      style={{
                        background:
                          msg.sender_type === "agent"
                            ? "rgba(99,102,241,0.2)"
                            : msg.sender_type === "customer"
                            ? "rgba(16,185,129,0.2)"
                            : "var(--bg-elevated)",
                        color:
                          msg.sender_type === "agent"
                            ? "var(--indigo)"
                            : msg.sender_type === "customer"
                            ? "var(--emerald)"
                            : "var(--text-muted)",
                      }}
                    >
                      {(msg.sender_name || (msg.sender_type === "agent" ? "A" : "C")).charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 flex flex-col gap-1">
                      <div
                        className="flex-1 p-3 rounded-xl text-sm leading-relaxed max-w-[80%]"
                        style={{
                          background:
                            msg.sender_type === "agent"
                              ? "rgba(99,102,241,0.1)"
                              : "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                          border: `1px solid ${msg.sender_type === "agent" ? "rgba(99,102,241,0.2)" : "var(--border)"}`,
                        }}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                            {msg.sender_name || (msg.sender_type === "agent" ? "Agent" : msg.sender_type === "customer" ? "Customer" : "System")}
                          </span>
                          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                            {timeAgo(msg.created_at)}
                          </span>
                        </div>
                        {msg.content}
                      </div>
                      {sentimentEmoji && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="text-lg"
                          style={{ marginLeft: msg.sender_type === "agent" ? "auto" : 0 }}
                        >
                          {sentimentEmoji}
                        </motion.div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              {(messages as Message[]).length === 0 && (
                <p className="text-xs text-center py-4" style={{ color: "var(--text-muted)" }}>
                  No messages yet.
                </p>
              )}
            </div>
          </div>

          {/* AI Draft Reply */}
          <div className="glass-card p-4">
            <div
              className="flex items-center justify-between mb-3 cursor-pointer"
              onClick={() => setAiExpanded(!aiExpanded)}
            >
              <div className="flex items-center gap-2">
                <Sparkles size={14} style={{ color: "var(--indigo)" }} />
                <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  AI Draft Reply
                </p>
              </div>
              {aiExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </div>
            <AnimatePresence>
              {aiExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex gap-2 mb-3">
                    {(["empathetic", "professional", "concise"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTone(t)}
                        className="px-3 py-1 rounded-lg text-xs font-semibold transition-all"
                        style={{
                          background: tone === t ? "var(--indigo)" : "var(--bg-elevated)",
                          color: tone === t ? "white" : "var(--text-secondary)",
                        }}
                      >
                        {capitalize(t)}
                      </button>
                    ))}
                    <button
                      onClick={() => draftMutation.mutate()}
                      disabled={draftMutation.isPending}
                      className="btn-primary text-xs py-1 px-3 flex items-center gap-1.5 ml-auto"
                    >
                      {draftMutation.isPending ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <Zap size={11} />
                      )}
                      Generate
                    </button>
                  </div>
                  {/* Generated meta */}
                  {draftMeta && draftReply && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-3 mb-2 px-1"
                    >
                      <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                        style={{ background: "rgba(99,102,241,0.12)", color: "var(--indigo)" }}>
                        {capitalize(draftMeta.tone_used ?? tone)} tone
                      </span>
                      {draftMeta.confidence_score !== undefined && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                          style={{ background: "rgba(16,185,129,0.1)", color: "var(--emerald)" }}>
                          {Math.round(draftMeta.confidence_score * 100)}% confidence
                        </span>
                      )}
                      <span className="text-xs ml-auto" style={{ color: "var(--text-muted)" }}>
                        AI-generated · edit before sending
                      </span>
                    </motion.div>
                  )}

                  <motion.textarea
                    key={draftReply ? "filled" : "empty"}
                    initial={draftReply ? { opacity: 0, y: 8 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35 }}
                    value={draftReply}
                    onChange={(e) => setDraftReply(e.target.value)}
                    className="nx-input w-full text-sm resize-none"
                    rows={draftReply ? 10 : 4}
                    placeholder="Click Generate to create an AI-powered reply draft..."
                    style={{
                      fontFamily: "var(--font-inter)",
                      lineHeight: 1.65,
                      borderColor: draftReply ? "rgba(99,102,241,0.35)" : undefined,
                    }}
                  />

                  {draftReply && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex gap-2 mt-2"
                    >
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(draftReply);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5"
                      >
                        {copied ? <CheckCircle2 size={11} style={{ color: "var(--emerald)" }} /> : <Copy size={11} />}
                        {copied ? "Copied!" : "Copy"}
                      </button>
                      <button
                        onClick={() => { setDraftReply(""); setDraftMeta(null); }}
                        className="btn-ghost text-xs py-1.5 px-3"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Clear
                      </button>
                      <button
                        onClick={() => sendMutation.mutate()}
                        disabled={sendMutation.isPending || !draftReply.trim()}
                        className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 ml-auto"
                      >
                        {sendMutation.isPending ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <Send size={11} />
                        )}
                        {sendMutation.isPending ? "Sending..." : "Send Reply"}
                      </button>
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right — Tabbed Sidebar */}
        <div className="flex flex-col gap-4">
          {/* Tab switcher */}
          <div className="glass-card p-1 flex gap-1">
            {([
              { key: "details", label: "Details",   icon: <User size={12} /> },
              { key: "chat",    label: "Live Chat",  icon: <MessageSquare size={12} /> },
              { key: "audit",   label: "AI Audit",   icon: <Brain size={12} /> },
            ] as const).map(t => (
              <button key={t.key} onClick={() => setRightTab(t.key)}
                className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg transition-all"
                style={{
                  background: rightTab === t.key ? "var(--indigo)" : "transparent",
                  color: rightTab === t.key ? "white" : "var(--text-muted)",
                }}>
                {t.icon}{t.label}
                {t.key === "audit" && auditResult && (
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--emerald)", flexShrink: 0 }} />
                )}
              </button>
            ))}
          </div>

          {/* DETAILS TAB */}
          {rightTab === "details" && (
            <div className="glass-card p-4">
              <p className="text-xs font-bold mb-3" style={{ color: "var(--text-muted)" }}>TICKET DETAILS</p>
              {[
                { label: "Customer", value: ticket.customer_name || "Unknown", icon: <User size={12} /> },
                { label: "Email",    value: ticket.customer_email || "—",      icon: <MessageSquare size={12} /> },
                {
                  label: "Agent",
                  value: assignedAgent?.name || ticket.agent_name || "Unassigned",
                  icon: <Tag size={12} />,
                  highlight: !!assignedAgent,
                  action: !assignedAgent && !ticket.agent_name ? (
                    <button onClick={() => routingMutation.mutate()}
                      disabled={routingMutation.isPending}
                      className="text-xs px-2 py-0.5 rounded-md font-semibold flex items-center gap-1"
                      style={{ background: "rgba(99,102,241,0.12)", color: "var(--indigo)", border: "1px solid rgba(99,102,241,0.2)" }}>
                      {routingMutation.isPending ? <Loader2 size={9} className="animate-spin" /> : <Zap size={9} />}
                      Assign
                    </button>
                  ) : null,
                },
                { label: "Channel",  value: capitalize(ticket.channel),       icon: <Tag size={12} /> },
                { label: "Source",   value: capitalize(ticket.source || "manual"), icon: <Info size={12} /> },
                { label: "Created",  value: formatDate(ticket.created_at),    icon: <Clock size={12} /> },
                {
                  label: "SLA",
                  value: ticket.sla_breach_at ? formatDate(ticket.sla_breach_at) : "No breach",
                  icon: <AlertCircle size={12} />,
                  critical: !!ticket.sla_breach_at,
                },
              ].map((d, i, arr) => (
                <div key={i} className="flex items-center gap-2 py-2.5 px-2 rounded-lg"
                  style={{
                    borderBottom: i < arr.length - 1 ? "1px solid var(--border)" : "none",
                    background: (d as { highlight?: boolean }).highlight ? "rgba(16,185,129,0.06)" : "transparent",
                  }}>
                  <span style={{ color: "var(--text-muted)", flexShrink: 0 }}>{d.icon}</span>
                  <span className="text-xs font-semibold" style={{ color: "var(--text-muted)", width: 58, flexShrink: 0 }}>
                    {d.label}
                  </span>
                  <span className="text-xs font-medium flex-1 truncate"
                    style={{ color: (d as { critical?: boolean }).critical ? "var(--crimson)" : "var(--text-primary)" }}
                    title={String(d.value)}>
                    {d.value}
                  </span>
                  {(d as { action?: React.ReactNode }).action}
                </div>
              ))}

              {/* Tags row */}
              {(intentAnalysis?.tags?.length ?? 0) > 0 && (
                <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--border)" }}>
                  <p className="text-xs font-semibold mb-2" style={{ color: "var(--text-muted)" }}>TAGS</p>
                  <div className="flex flex-wrap gap-1.5">
                    {intentAnalysis!.tags!.map((tag, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{ background: "rgba(99,102,241,0.1)", color: "var(--indigo)" }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Compliance Flags summary */}
              {(complianceFlags.length > 0 || (ticket.compliance_flags?.length ?? 0) > 0) && (
                <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="flex items-center gap-1.5 mb-2">
                    <ShieldAlert size={12} style={{ color: "var(--crimson)" }} />
                    <p className="text-xs font-semibold" style={{ color: "var(--crimson)" }}>COMPLIANCE FLAGS</p>
                    <span className="text-xs px-1.5 py-0.5 rounded-full font-bold ml-auto"
                      style={{ background: "rgba(239,68,68,0.12)", color: "var(--crimson)" }}>
                      {complianceFlags.length || ticket.compliance_flags?.length || 0} issue(s)
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {(complianceFlags.length > 0 ? complianceFlags : ticket.compliance_flags || []).map((flag, i) => {
                      const sevColors: Record<string, string> = { critical: "var(--crimson)", high: "var(--amber)", medium: "var(--indigo)", low: "var(--emerald)" };
                      const c = sevColors[flag.severity] || "var(--text-muted)";
                      return (
                        <div key={flag.id || `flag-${i}`} className="p-2 rounded-lg text-xs"
                          style={{ background: c + "12", border: `1px solid ${c}30` }}>
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="font-bold" style={{ color: c }}>{capitalize(flag.flag_type.replace(/_/g, " "))}</span>
                            <span className="px-1 rounded font-semibold ml-auto" style={{ background: c + "20", color: c }}>{capitalize(flag.severity)}</span>
                          </div>
                          <p style={{ color: "var(--text-muted)" }}>{flag.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* LIVE CHAT TAB */}
          {rightTab === "chat" && (
            <div style={{ height: 480 }}>
              <LiveChatPanel ticketId={ticket.id} source={ticket.source} assignedAgentName={assignedAgent?.name || ticket.agent_name} />
            </div>
          )}

          {/* AUDIT TAB */}
          {rightTab === "audit" && (
            <>
          {auditMutation.isPending && (
            <div className="glass-card p-6 flex flex-col items-center gap-3"
              style={{ border: "1px solid rgba(99,102,241,0.2)" }}>
              <Loader2 size={24} className="animate-spin" style={{ color: "var(--indigo)" }} />
              <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Claude is auditing this ticket…
              </p>
            </div>
          )}

          {audit && !auditMutation.isPending && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
              className="glass-card p-4" style={{ border: "1px solid rgba(99,102,241,0.2)" }}>

              {/* Header + overall */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Brain size={14} style={{ color: "var(--indigo)" }} />
                  <p className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>AI QUALITY SCORECARD</p>
                </div>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {new Date(audit.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>

              {/* Overall score circle + team avg */}
              <div className="flex items-center justify-center gap-6 mb-5">
                <ScoreCircle score={audit.overall_score} size={88} label="Overall" />
                {audit.team_avg_score !== undefined && (
                  <div className="text-center">
                    <p className="font-mono font-bold text-2xl" style={{ color: "var(--text-secondary)" }}>
                      {Math.round(audit.team_avg_score)}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>Team avg</p>
                    <p className="text-xs mt-1" style={{
                      color: audit.overall_score >= audit.team_avg_score ? "var(--emerald)" : "var(--crimson)"
                    }}>
                      {audit.overall_score >= audit.team_avg_score ? "▲" : "▼"}{" "}
                      {Math.abs(Math.round(audit.overall_score - audit.team_avg_score))} pts
                    </p>
                  </div>
                )}
              </div>

              {/* 8 criteria bars — click to expand explanation */}
              <div className="flex flex-col gap-1.5 mb-4">
                {CRITERIA.map((c, i) => {
                  const expl = audit.score_explanations?.[c.key as keyof typeof audit.score_explanations] as CriterionExplanation | undefined;
                  const isOpen = expandedCriterion === c.key;
                  return (
                    <div key={c.key}>
                      <div
                        className="flex items-center gap-2 py-1 rounded-lg px-1 cursor-pointer"
                        style={{ background: isOpen ? "rgba(99,102,241,0.06)" : "transparent" }}
                        onClick={() => setExpandedCriterion(isOpen ? null : c.key)}
                      >
                        <span className="text-xs flex-shrink-0" style={{ color: "var(--text-muted)", width: 84 }}>{c.label}</span>
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
                          <motion.div className="h-full rounded-full"
                            initial={{ width: 0 }} animate={{ width: `${c.score}%` }}
                            transition={{ duration: 0.8, delay: i * 0.06 }}
                            style={{ background: c.color }} />
                        </div>
                        <span className="font-mono text-xs font-bold w-7 text-right flex-shrink-0" style={{ color: c.color }}>
                          {Math.round(c.score)}
                        </span>
                        {expl && <Info size={10} style={{ color: "var(--text-muted)", flexShrink: 0 }} />}
                      </div>

                      <AnimatePresence>
                        {isOpen && expl && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}
                            className="overflow-hidden">
                            <div className="mx-1 mb-1 p-2.5 rounded-lg text-xs"
                              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                              <p className="leading-relaxed mb-1.5" style={{ color: "var(--text-secondary)" }}>
                                {expl.reason}
                              </p>
                              <div className="p-2 rounded-md italic text-xs"
                                style={{ background: "rgba(99,102,241,0.07)", color: "var(--text-muted)", borderLeft: `2px solid ${c.color}` }}>
                                &ldquo;{expl.evidence}&rdquo;
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              {/* Key Strengths */}
              {(audit.score_explanations?.key_strengths?.length ?? 0) > 0 && (
                <div className="mb-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <ThumbsUp size={11} style={{ color: "var(--emerald)" }} />
                    <p className="text-xs font-bold" style={{ color: "var(--emerald)" }}>Key Strengths</p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {audit.score_explanations!.key_strengths!.map((s, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded-lg text-xs"
                        style={{ background: "rgba(16,185,129,0.07)", border: "1px solid rgba(16,185,129,0.15)" }}>
                        <CheckCircle2 size={10} style={{ color: "var(--emerald)", marginTop: 1, flexShrink: 0 }} />
                        <span style={{ color: "var(--text-secondary)" }}>{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Key Improvements */}
              {(audit.score_explanations?.key_improvements?.length ?? 0) > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <ThumbsDown size={11} style={{ color: "var(--amber)" }} />
                    <p className="text-xs font-bold" style={{ color: "var(--amber)" }}>Improvements Needed</p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {audit.score_explanations!.key_improvements!.map((s, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded-lg text-xs"
                        style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.15)" }}>
                        <AlertCircle size={10} style={{ color: "var(--amber)", marginTop: 1, flexShrink: 0 }} />
                        <span style={{ color: "var(--text-secondary)" }}>{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {!audit && !auditMutation.isPending && (
            <div className="glass-card p-8 flex flex-col items-center gap-3 text-center"
              style={{ border: "1px dashed var(--border)" }}>
              <Brain size={32} style={{ color: "var(--text-muted)", opacity: 0.35 }} />
              <div>
                <p className="text-sm font-semibold" style={{ color: "var(--text-secondary)" }}>No audit yet</p>
                <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Click the AI Audit button to analyze this ticket</p>
              </div>
              <button onClick={() => { auditMutation.mutate(); }}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 mt-1">
                <Brain size={11} /> Run AI Audit
              </button>
            </div>
          )}
          </>
          )}


        </div>
      </div>
    </div>
  );
}
