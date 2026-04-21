"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AIModelConfig } from "@/types";
import { settingsApi } from "@/lib/api";
import { CheckCircle2, AlertCircle, Loader2, Trash2, Zap, Activity } from "lucide-react";

interface ModelCardProps {
  model: AIModelConfig;
  priority: number;
}

const PROVIDER_COLOR: Record<string, string> = {
  anthropic: "#6366F1",
  openai:    "#10B981",
  groq:      "#F59E0B",
  ollama:    "#38BDF8",
};

export default function ModelCard({ model, priority }: ModelCardProps) {
  const queryClient = useQueryClient();
  const [isTestRunning, setIsTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<{ status: string; latency_ms?: number; error?: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const color = PROVIDER_COLOR[model.provider] ?? "#6366F1";

  const deleteModelMutation = useMutation({
    mutationFn: () => settingsApi.deleteModel(model.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["models"] });
      window.location.reload();
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      const detail = err.response?.data?.detail || err.message;
      const msg = typeof detail === "string" && detail.includes("last active model")
        ? "Cannot delete — this is the last active model. Add another model first."
        : `Delete failed: ${detail}`;
      setDeleteError(msg);
      setTimeout(() => setDeleteError(null), 5000);
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: () => settingsApi.updateModel(model.id, { is_active: !model.is_active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["models"] }),
  });

  const handleTest = async () => {
    setIsTestRunning(true);
    setTestResult(null);
    try {
      const res = await settingsApi.testModel(model.id);
      setTestResult(res.data as { status: string; latency_ms?: number; error?: string });
    } catch (error: unknown) {
      const err = error as { message?: string };
      setTestResult({ status: "failed", error: err?.message || "Test failed" });
    } finally {
      setIsTestRunning(false);
    }
  };

  return (
    <div
      className="p-4 rounded-xl flex flex-col gap-3"
      style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center font-mono font-bold text-xs flex-shrink-0"
            style={{ background: `${color}14`, color, border: `1px solid ${color}28` }}
          >
            {priority}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                {model.display_name}
              </p>
              {priority === 1 && (
                <span
                  className="text-xs px-1.5 py-0.5 rounded-full font-semibold"
                  style={{ background: "rgba(99,102,241,0.1)", color: "var(--indigo)", border: "1px solid rgba(99,102,241,0.2)" }}
                >
                  Primary
                </span>
              )}
            </div>
            <p className="text-xs mt-0.5 font-mono" style={{ color: "var(--text-muted)" }}>
              {model.provider.charAt(0).toUpperCase() + model.provider.slice(1)} · {model.model_id}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {model.is_active ? (
            <>
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--emerald)", boxShadow: "0 0 4px var(--emerald)" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--emerald)" }}>Active</span>
            </>
          ) : (
            <>
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--text-muted)" }} />
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>Inactive</span>
            </>
          )}
        </div>
      </div>

      {/* Params grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg" style={{ background: "var(--bg-card)" }}>
        {[
          { label: "Temp", value: String(model.temperature) },
          { label: "Max Tokens", value: model.max_tokens.toLocaleString() },
          { label: "Timeout", value: `${model.timeout_seconds}s` },
          { label: "API Key", value: model.api_key ? "Set" : "Env var" },
        ].map(({ label, value }) => (
          <div key={label} className="text-center">
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</p>
            <p className="text-xs font-mono font-semibold mt-0.5" style={{ color: "var(--text-secondary)" }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Test result */}
      {testResult && (
        <div
          className="flex items-center gap-2 p-2.5 rounded-lg text-xs font-semibold"
          style={{
            background: testResult.status === "success" ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)",
            border: `1px solid ${testResult.status === "success" ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)"}`,
            color: testResult.status === "success" ? "var(--emerald)" : "var(--crimson)",
          }}
        >
          {testResult.status === "success"
            ? <><CheckCircle2 size={12} /> Connected · {testResult.latency_ms}ms</>
            : <><AlertCircle size={12} /> {testResult.error}</>}
        </div>
      )}

      {/* Delete error */}
      {deleteError && (
        <div
          className="flex items-start gap-2 p-2.5 rounded-lg text-xs"
          style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", color: "var(--crimson)" }}
        >
          <AlertCircle size={12} style={{ flexShrink: 0, marginTop: 1 }} />
          {deleteError}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleTest}
          disabled={isTestRunning}
          className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5"
        >
          {isTestRunning ? <Loader2 size={11} className="animate-spin" /> : <Activity size={11} />}
          {isTestRunning ? "Testing..." : "Test"}
        </button>

        <button
          onClick={() => toggleActiveMutation.mutate()}
          disabled={toggleActiveMutation.isPending}
          className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5"
        >
          {toggleActiveMutation.isPending ? <Loader2 size={11} className="animate-spin" /> : <Zap size={11} />}
          {model.is_active ? "Disable" : "Enable"}
        </button>

        <button
          onClick={() => deleteModelMutation.mutate()}
          disabled={deleteModelMutation.isPending}
          className="btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5 ml-auto"
          style={{ color: "var(--crimson)", borderColor: "rgba(239,68,68,0.3)" }}
        >
          {deleteModelMutation.isPending ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
          Delete
        </button>
      </div>
    </div>
  );
}
