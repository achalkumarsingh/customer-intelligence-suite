"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AIProvider } from "@/types";
import { X, Loader2, AlertTriangle } from "lucide-react";

interface AddModelModalProps {
  onClose: () => void;
  onSubmit: (data: unknown) => void;
  isLoading: boolean;
}

const PROVIDERS: { value: AIProvider; label: string; description: string; icon: string }[] = [
  { value: "anthropic", label: "Anthropic Claude", description: "Claude AI models (requires API key)", icon: "🤖" },
  { value: "openai",    label: "OpenAI GPT",       description: "GPT models (requires API key)",       icon: "⚡" },
  { value: "groq",      label: "Groq Llama",       description: "Fast Llama models (free tier)",       icon: "🔥" },
  { value: "ollama",    label: "Ollama (Local)",    description: "Run models locally, no API key",      icon: "🦙" },
];

const MODEL_EXAMPLES: Record<AIProvider, { modelId: string; displayName: string }[]> = {
  anthropic: [
    { modelId: "claude-haiku-4-5-20251001", displayName: "Claude Haiku" },
    { modelId: "claude-3-5-sonnet-20241022", displayName: "Claude 3.5 Sonnet" },
  ],
  openai: [
    { modelId: "gpt-4o-mini", displayName: "GPT-4o Mini" },
    { modelId: "gpt-4-turbo", displayName: "GPT-4 Turbo" },
  ],
  groq: [
    { modelId: "llama-3.1-8b-instant", displayName: "Llama 3.1 8B" },
    { modelId: "mixtral-8x7b-32768", displayName: "Mixtral 8x7B" },
  ],
  ollama: [
    { modelId: "qwen3:8b", displayName: "Qwen 3 8B (Fastest)" },
    { modelId: "mistral-nemo:latest", displayName: "Mistral Nemo" },
    { modelId: "llama3.1:8b", displayName: "Llama 3.1 8B" },
    { modelId: "qwen2.5:14b", displayName: "Qwen 2.5 14B" },
    { modelId: "deepseek-r1:14b", displayName: "DeepSeek R1 14B" },
    { modelId: "qwen2.5-coder:14b", displayName: "Qwen 2.5 Coder 14B" },
    { modelId: "llama3.2-vision:11b", displayName: "Llama 3.2 Vision" },
    { modelId: "bge-m3:latest", displayName: "BGE-M3 (Embeddings)" },
  ],
};

export default function AddModelModal({ onClose, onSubmit, isLoading }: AddModelModalProps) {
  const [mounted, setMounted] = useState(false);
  const [provider, setProvider] = useState<AIProvider>("anthropic");
  const [displayName, setDisplayName] = useState("");
  const [modelId, setModelId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [priority, setPriority] = useState(2);
  const [temperature, setTemperature] = useState(0.3);
  const [maxTokens, setMaxTokens] = useState(2000);
  const [timeoutSeconds, setTimeoutSeconds] = useState(30);
  const [validationError, setValidationError] = useState("");

  // Mount guard for SSR + lock body scroll
  useEffect(() => {
    setMounted(true);
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  // Escape to close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  useEffect(() => {
    setTimeoutSeconds(provider === "ollama" ? 60 : 30);
  }, [provider]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");
    if (!displayName || !modelId) {
      setValidationError("Display name and model ID are required.");
      return;
    }
    if (provider === "ollama" && !apiKey) {
      setValidationError("For Ollama, you must provide the endpoint URL (e.g., http://10.5.0.15:11434).");
      return;
    }
    onSubmit({ provider, display_name: displayName, model_id: modelId, api_key: apiKey || null, priority, temperature, max_tokens: maxTokens, timeout_seconds: timeoutSeconds, is_active: true });
  };

  const examples = MODEL_EXAMPLES[provider];

  if (!mounted) return null;

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        background: "rgba(0,0,0,0.7)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="glass-card flex flex-col"
        style={{
          width: "100%",
          maxWidth: "560px",
          maxHeight: "calc(100vh - 2rem)",
          overflowY: "auto",
          boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between p-5 flex-shrink-0"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <h2 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
            Add AI Model
          </h2>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-all"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", color: "var(--text-muted)" }}
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-5">
          {/* Validation error */}
          {validationError && (
            <div
              className="flex items-start gap-2 p-3 rounded-xl text-xs"
              style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", color: "var(--crimson)" }}
            >
              <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 1 }} />
              {validationError}
            </div>
          )}

          {/* Provider */}
          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: "var(--text-secondary)" }}>
              Provider *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setProvider(p.value)}
                  className="p-3 rounded-xl text-left transition-all"
                  style={{
                    background: provider === p.value ? "rgba(99,102,241,0.1)" : "var(--bg-elevated)",
                    border: `1px solid ${provider === p.value ? "rgba(99,102,241,0.4)" : "var(--border)"}`,
                  }}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-lg leading-none">{p.icon}</span>
                    <div>
                      <p className="text-xs font-semibold" style={{ color: provider === p.value ? "var(--indigo)" : "var(--text-primary)" }}>
                        {p.label}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{p.description}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Ollama warning */}
          {provider === "ollama" && (
            <div
              className="flex items-start gap-2 p-3 rounded-xl text-xs"
              style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", color: "var(--amber)" }}
            >
              <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Endpoint URL is required for Ollama. Defaults to localhost if omitted.</span>
            </div>
          )}

          {/* Display name */}
          <div>
            <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--text-secondary)" }}>
              Display Name *
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Claude Haiku"
              className="nx-input text-sm"
            />
          </div>

          {/* Model ID */}
          <div>
            <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--text-secondary)" }}>
              Model ID *
            </label>
            <input
              type="text"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              placeholder="e.g., gpt-4o-mini"
              className="nx-input text-sm"
            />
            {examples.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {examples.map((ex) => (
                  <button
                    key={ex.modelId}
                    type="button"
                    onClick={() => { setModelId(ex.modelId); setDisplayName(ex.displayName); }}
                    className="text-xs px-2 py-1 rounded-lg transition-all"
                    style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(99,102,241,0.3)"; e.currentTarget.style.color = "var(--text-primary)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--text-secondary)"; }}
                  >
                    {ex.displayName}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* API key / endpoint */}
          <div>
            <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--text-secondary)" }}>
              {provider === "ollama" ? "Endpoint URL *" : "API Key (optional)"}
            </label>
            <input
              type={provider === "ollama" ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={provider === "ollama" ? "http://10.5.0.15:11434" : "Leave empty to use environment variable"}
              className="nx-input text-sm"
            />
            {provider !== "ollama" && (
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                Leave empty to use the key from your .env file.
              </p>
            )}
          </div>

          {/* Params grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Priority", key: "priority", value: priority, min: 1, max: 10, step: 1, hint: "1 = primary, higher = fallback", setter: (v: number) => setPriority(v) },
              { label: "Temperature", key: "temperature", value: temperature, min: 0, max: 2, step: 0.1, hint: "", setter: (v: number) => setTemperature(v) },
              { label: "Max Tokens", key: "maxTokens", value: maxTokens, min: 100, max: 32000, step: 100, hint: "", setter: (v: number) => setMaxTokens(v) },
              { label: "Timeout (seconds)", key: "timeout", value: timeoutSeconds, min: 5, max: 300, step: 5, hint: "Ollama needs 60+", setter: (v: number) => setTimeoutSeconds(v) },
            ].map(({ label, key, value, min, max, step, hint, setter }) => (
              <div key={key}>
                <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--text-secondary)" }}>
                  {label}
                </label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => setter(parseFloat(e.target.value))}
                  min={min} max={max} step={step}
                  className="nx-input text-sm"
                />
                {hint && <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{hint}</p>}
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost text-xs py-2 px-4 flex-1">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary text-xs py-2 px-4 flex-1 flex items-center justify-center gap-1.5"
            >
              {isLoading && <Loader2 size={12} className="animate-spin" />}
              {isLoading ? "Creating..." : "Create Model"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
