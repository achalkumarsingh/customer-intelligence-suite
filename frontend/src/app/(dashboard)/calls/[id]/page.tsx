"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Play,
  Pause,
  Brain,
  Mic,
  Clock,
  User,
  Phone,
  Loader2,
  Smile,
  Frown,
  Meh,
  Upload,
  FileText,
  Activity,
} from "lucide-react";
import { callsApi } from "@/lib/api";
import { ScoreCircle } from "@/components/shared/ScoreCircle";
import { RiskBadge } from "@/components/shared/RiskBadge";
import { timeAgo, capitalize, formatDate } from "@/lib/utils";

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
  audio_file_path?: string;
  transcript_raw?: string;
  summary?: string;
  created_at: string;
  audit_score?: {
    overall_score: number;
    greeting_verification_score: number;
    knowledge_accuracy_score: number;
    diagnosis_effectiveness_score: number;
    listen_talk_ratio?: number | null;
    empathy_score: number;
    deescalation_score: number;
    resolution_clarity_score: number;
    closure_score: number;
  };
  sentiment_analysis?: {
    overall_sentiment: string;
    overall_score: number;
    escalation_likelihood: number;
    sentiment_timeline?: Array<Record<string, unknown>>;
  };
}

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("auth-store");
    const parsed = JSON.parse(raw || "{}");
    return parsed?.state?.token ?? null;
  } catch {
    return null;
  }
}

function formatDuration(secs: number) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const SENTIMENT_COLORS: Record<string, string> = {
  very_positive: "#10B981",
  positive: "#6366F1",
  neutral: "#94A3B8",
  negative: "#F59E0B",
  very_negative: "#EF4444",
};

const CRITERIA: {
  label: string;
  key: keyof NonNullable<Call["audit_score"]>;
}[] = [
  { label: "Greeting", key: "greeting_verification_score" },
  { label: "Knowledge", key: "knowledge_accuracy_score" },
  { label: "Diagnosis", key: "diagnosis_effectiveness_score" },
  { label: "Empathy", key: "empathy_score" },
  { label: "De-escalation", key: "deescalation_score" },
  { label: "Resolution", key: "resolution_clarity_score" },
  { label: "Closure", key: "closure_score" },
  { label: "Listen ratio", key: "listen_talk_ratio" },
];

function barColor(score: number) {
  if (score >= 80) return "var(--emerald)";
  if (score >= 65) return "var(--indigo)";
  if (score >= 50) return "var(--amber)";
  return "var(--crimson)";
}

export default function CallDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const queryClient = useQueryClient();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const { data: call, isLoading } = useQuery({
    queryKey: ["call", id],
    queryFn: () => callsApi.get(id).then((r) => r.data as Call),
    refetchInterval: (q) => {
      const d = q.state.data as Call | undefined;
      const s = d?.status;
      return s === "transcribing" || s === "analyzing" ? 3000 : false;
    },
  });

  const loadAudio = useCallback(async () => {
    if (!call?.audio_file_path && !call?.id) return;
    const token = getAuthToken();
    if (!token) return;
    try {
      const url = callsApi.getAudioUrl(id);
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const blob = await res.blob();
      const u = URL.createObjectURL(blob);
      setAudioSrc((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return u;
      });
    } catch {
      setAudioSrc(null);
    }
  }, [call?.audio_file_path, call?.id, id]);

  useEffect(() => {
    if (call?.audio_file_path) loadAudio();
    return () => {
      setAudioSrc((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [call?.audio_file_path, loadAudio]);

  const transcribeMut = useMutation({
    mutationFn: () => callsApi.transcribe(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["call", id] }),
  });
  const auditMut = useMutation({
    mutationFn: () => callsApi.audit(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["call", id] }),
  });
  const sentimentMut = useMutation({
    mutationFn: () => callsApi.sentiment(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["call", id] }),
  });
  const summaryMut = useMutation({
    mutationFn: () => callsApi.summary(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["call", id] }),
  });

  const uploadMut = useMutation({
    mutationFn: (file: File) => callsApi.uploadAudio(id, file),
    onSuccess: () => {
      setUploadMsg("Processing started automatically.");
      queryClient.invalidateQueries({ queryKey: ["call", id] });
      queryClient.invalidateQueries({ queryKey: ["calls"] });
    },
  });

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const max = 50 * 1024 * 1024;
    if (file.size > max) {
      setUploadMsg("File too large (max 50MB).");
      return;
    }
    uploadMut.mutate(file);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-32 rounded-xl" />
        ))}
      </div>
    );
  }

  if (!call) {
    return (
      <div className="glass-card p-10 text-center">
        <p style={{ color: "var(--text-muted)" }}>Call not found.</p>
      </div>
    );
  }

  const audit = call.audit_score;
  const sentLabel = call.sentiment_analysis?.overall_sentiment ?? "";
  const sentimentColor = SENTIMENT_COLORS[sentLabel] ?? "#94A3B8";
  const highRisk = (call.escalation_risk ?? 0) > 0.6;

  const STEPS = [
    { key: "upload", label: "Audio", Icon: Upload, done: !!call.audio_file_path },
    { key: "transcribe", label: "Transcript", Icon: Mic, done: !!call.transcript_raw },
    { key: "audit", label: "Audit", Icon: Brain, done: !!call.audit_score },
    {
      key: "sentiment",
      label: "Sentiment",
      Icon: Activity,
      done: !!call.sentiment_analysis,
    },
    { key: "summary", label: "Summary", Icon: FileText, done: !!call.summary },
  ];

  const timeline = call.sentiment_analysis?.sentiment_timeline ?? [];
  const showSentimentChart = Array.isArray(timeline) && timeline.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => router.back()} className="btn-ghost mt-0.5 rounded-xl p-2">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded px-2 py-0.5 font-mono text-xs font-bold"
              style={{ background: "var(--bg-elevated)", color: "var(--indigo)" }}
            >
              {call.call_reference}
            </span>
            {highRisk && <RiskBadge level="high" size="sm" />}
          </div>
          <h1 className="font-jakarta mt-1 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            {call.customer_name ?? "Customer"} — {capitalize(call.call_type || "support")} call
          </h1>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            {call.customer_phone ?? "—"} · {formatDuration(call.duration_seconds || 0)} ·{" "}
            {timeAgo(call.created_at)}
          </p>
        </div>
      </div>

      {uploadMsg && (
        <div className="banner banner-success gap-2 text-sm">
          {uploadMsg}
        </div>
      )}

      {/* Pipeline */}
      <div className="glass-card flex flex-wrap items-center gap-3 p-4">
        {STEPS.map((step, i) => {
          const prevDone = i === 0 || STEPS[i - 1]?.done;
          const done = step.done;
          const active = prevDone && !done;
          const Icon = step.Icon;
          return (
            <div key={step.key} className="flex items-center gap-2">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg"
                style={{
                  background: done
                    ? "rgba(16,185,129,0.15)"
                    : active
                      ? "rgba(99,102,241,0.2)"
                      : "var(--bg-elevated)",
                  color: done ? "var(--emerald)" : active ? "var(--indigo)" : "var(--text-muted)",
                }}
              >
                <Icon size={16} />
              </div>
              <span
                className="text-xs font-semibold"
                style={{ color: done || active ? "var(--text-primary)" : "var(--text-muted)" }}
              >
                {step.label}
              </span>
              {i < STEPS.length - 1 && (
                <span className="px-1 text-xs" style={{ color: "var(--border)" }}>
                  →
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          {!call.audio_file_path ? (
            <div
              className="glass-card flex flex-col items-center gap-3 p-8"
              style={{
                border: `2px dashed ${dragOver ? "var(--indigo)" : "var(--border)"}`,
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                onFile(e.dataTransfer.files[0]);
              }}
            >
              <Upload size={32} style={{ color: "var(--text-muted)" }} />
              <p className="text-center text-sm" style={{ color: "var(--text-secondary)" }}>
                Drag & drop audio here, or choose a file
              </p>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                id="call-audio-up"
                onChange={(e) => onFile(e.target.files?.[0])}
              />
              <label htmlFor="call-audio-up" className="btn-primary cursor-pointer px-4 py-2 text-sm">
                {uploadMut.isPending ? <Loader2 className="animate-spin" size={16} /> : "Select file"}
              </label>
            </div>
          ) : (
            <div className="glass-card p-5">
              <h3 className="font-jakarta mb-4 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                Recording
              </h3>
              <audio
                ref={audioRef}
                src={audioSrc ?? undefined}
                preload="metadata"
                onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
                onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
                onEnded={() => setPlaying(false)}
                className="hidden"
              />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!audioRef.current || !audioSrc) return;
                    if (playing) {
                      audioRef.current.pause();
                      setPlaying(false);
                    } else {
                      void audioRef.current.play();
                      setPlaying(true);
                    }
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ background: "var(--indigo)", color: "#fff" }}
                  disabled={!audioSrc}
                >
                  {playing ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    className="h-2 w-full cursor-pointer rounded-full"
                    style={{ background: "var(--bg-elevated)" }}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      const pct = (e.clientX - r.left) / r.width;
                      if (audioRef.current && duration) {
                        audioRef.current.currentTime = pct * duration;
                      }
                    }}
                  >
                    <div
                      className="h-2 rounded-full"
                      style={{
                        width: `${duration ? (currentTime / duration) * 100 : 0}%`,
                        background: "var(--indigo)",
                      }}
                    />
                  </button>
                  <div className="mt-1 flex justify-between font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                    <span>{formatDuration(Math.floor(currentTime))}</span>
                    <span>{formatDuration(Math.floor(duration))}</span>
                  </div>
                </div>
              </div>
              {!audioSrc && <p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>Loading audio…</p>}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {call.audio_file_path &&
              !call.transcript_raw &&
              call.status !== "transcribing" && (
                <button
                  type="button"
                  className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"
                  disabled={transcribeMut.isPending}
                  onClick={() => transcribeMut.mutate()}
                >
                  {transcribeMut.isPending ? <Loader2 className="animate-spin" size={14} /> : <Mic size={14} />}
                  Transcribe
                </button>
              )}
            {call.transcript_raw && !call.audit_score && (
              <button
                type="button"
                className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"
                disabled={auditMut.isPending}
                onClick={() => auditMut.mutate()}
              >
                {auditMut.isPending ? <Loader2 className="animate-spin" size={14} /> : <Brain size={14} />}
                Audit
              </button>
            )}
            {call.transcript_raw && !call.sentiment_analysis && (
              <button
                type="button"
                className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"
                disabled={sentimentMut.isPending}
                onClick={() => sentimentMut.mutate()}
              >
                {sentimentMut.isPending ? <Loader2 className="animate-spin" size={14} /> : <Activity size={14} />}
                Sentiment
              </button>
            )}
            {call.transcript_raw && !call.summary && (
              <button
                type="button"
                className="btn-ghost flex items-center gap-2 px-3 py-2 text-xs"
                disabled={summaryMut.isPending}
                onClick={() => summaryMut.mutate()}
              >
                {summaryMut.isPending ? <Loader2 className="animate-spin" size={14} /> : <FileText size={14} />}
                Summary
              </button>
            )}
          </div>

          <div className="glass-card p-5">
            <h3 className="font-jakarta mb-3 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Transcript
            </h3>
            {call.transcript_raw ? (
              <div
                className="max-h-96 overflow-y-auto rounded-xl p-4 text-sm leading-relaxed"
                style={{
                  background: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                  whiteSpace: "pre-wrap",
                }}
              >
                {call.transcript_raw}
              </div>
            ) : (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                No transcript yet.
              </p>
            )}
            {call.summary && (
              <div className="mt-4">
                <p className="mb-1 text-[10px] font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                  Summary
                </p>
                <div
                  className="rounded-xl p-4 text-sm leading-relaxed"
                  style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}
                >
                  {call.summary}
                </div>
              </div>
            )}
          </div>

          {showSentimentChart && (
            <div className="glass-card p-5">
              <h3 className="font-jakarta mb-4 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                Sentiment timeline
              </h3>
              <div className="flex h-28 items-end gap-1">
                {timeline.map((seg, idx) => {
                  const score = Number(seg.score ?? seg.sentiment_score ?? 0);
                  const sent =
                    String(seg.sentiment ?? seg.overall_sentiment ?? "neutral").replace(/-/g, "_") || "neutral";
                  const h = Math.min(100, Math.abs(score) * 100);
                  const c = SENTIMENT_COLORS[sent] ?? "#94A3B8";
                  const tsec = Number(seg.time_seconds ?? seg.start ?? idx * 10);
                  const mm = Math.floor(tsec / 60);
                  const ss = Math.floor(tsec % 60);
                  return (
                    <div key={idx} className="group relative flex-1" title={`${mm}:${ss.toString().padStart(2, "0")} — ${sent}`}>
                      <motion.div
                        className="w-full rounded-t"
                        style={{ background: c, height: `${Math.max(8, h)}%` }}
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(8, h)}%` }}
                        transition={{ delay: idx * 0.02 }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-1 flex justify-between text-[10px]" style={{ color: "var(--text-muted)" }}>
                <span>Start</span>
                <span>End</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="glass-card p-4">
            <p className="mb-3 text-xs font-bold" style={{ color: "var(--text-muted)" }}>
              Call details
            </p>
            {[
              { label: "Customer", value: call.customer_name, icon: <User size={12} /> },
              { label: "Phone", value: call.customer_phone, icon: <Phone size={12} /> },
              { label: "Agent", value: call.agent_name || "—", icon: <User size={12} /> },
              { label: "Type", value: capitalize(call.call_type || "support"), icon: <Phone size={12} /> },
              { label: "Duration", value: formatDuration(call.duration_seconds || 0), icon: <Clock size={12} /> },
              { label: "Date", value: formatDate(call.created_at), icon: <Clock size={12} /> },
            ].map((d, i) => (
              <div
                key={d.label}
                className="flex items-center gap-2 py-2"
                style={{ borderBottom: i < 5 ? "1px solid var(--border)" : "none" }}
              >
                <span style={{ color: "var(--text-muted)" }}>{d.icon}</span>
                <span className="w-16 flex-shrink-0 text-xs" style={{ color: "var(--text-muted)" }}>
                  {d.label}
                </span>
                <span className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>
                  {d.value}
                </span>
              </div>
            ))}
            <div
              className="mt-3 flex items-center gap-3 rounded-xl p-3"
              style={{ background: `${sentimentColor}10` }}
            >
              {sentLabel.includes("positive") ? (
                <Smile size={20} style={{ color: sentimentColor }} />
              ) : sentLabel.includes("negative") ? (
                <Frown size={20} style={{ color: sentimentColor }} />
              ) : (
                <Meh size={20} style={{ color: sentimentColor }} />
              )}
              <div>
                <p className="text-xs font-bold" style={{ color: sentimentColor }}>
                  {capitalize(sentLabel.replace(/_/g, " ") || "neutral")}
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Sentiment · escal. {((call.sentiment_analysis?.escalation_likelihood ?? 0) * 100).toFixed(0)}%
                </p>
              </div>
            </div>
          </div>

          {audit ? (
            <div className="glass-card p-4">
              <div className="mb-4 flex items-center gap-2">
                <Brain size={14} style={{ color: "var(--indigo)" }} />
                <p className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                  Quality scorecard
                </p>
              </div>
              <div className="mb-4 flex justify-center">
                <ScoreCircle score={audit.overall_score} size={80} label="Overall" />
              </div>
              <div className="flex flex-col gap-2">
                {CRITERIA.map((c) => {
                  const raw = audit[c.key];
                  const score = typeof raw === "number" ? raw : 0;
                  const color = barColor(score);
                  return (
                    <div key={c.key} className="flex items-center gap-2">
                      <span className="w-24 flex-shrink-0 text-xs" style={{ color: "var(--text-muted)" }}>
                        {c.label}
                      </span>
                      <div
                        className="h-1.5 flex-1 overflow-hidden rounded-full"
                        style={{ background: "var(--bg-elevated)" }}
                      >
                        <motion.div
                          className="h-full rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, score)}%` }}
                          transition={{ duration: 0.6 }}
                          style={{ background: color }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono text-xs font-bold" style={{ color }}>
                        {Math.round(score)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              className="glass-card flex flex-col items-center gap-2 p-6 text-center"
              style={{ border: "1px dashed var(--border)" }}
            >
              <Brain size={28} style={{ color: "var(--text-muted)", opacity: 0.4 }} />
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                No audit yet. Run the pipeline or use manual actions.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
