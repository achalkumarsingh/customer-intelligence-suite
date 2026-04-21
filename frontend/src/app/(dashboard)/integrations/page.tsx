"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { integrationsApi } from "@/lib/api";
import {
  Plus, Copy, Check, RefreshCw, Trash2, ChevronDown, ChevronUp,
  Globe, Webhook, Code2, AlertTriangle, Loader2,
  Wifi, MessageSquare, Phone, Smartphone
} from "lucide-react";
import { toast } from "@/store/toastStore";

interface Integration {
  id: string;
  company_name: string;
  slug: string;
  api_key_prefix: string;
  is_active: boolean;
  assignment_strategy: string;
  widget_theme_color: string;
  widget_position: string;
  widget_greeting: string;
  widget_title: string;
  contact_phone: string | null;
  callback_enabled: boolean;
  allowed_origins: string[];
  total_tickets_received: number;
  created_at: string;
  api_key?: string; // only present right after creation
}

const STRATEGY_LABELS: Record<string, string> = {
  least_load: "Least Load",
  round_robin: "Round Robin",
  skill_match: "Skill Match",
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace("/api/v1", "") ?? "http://localhost:8000";

export default function IntegrationsPage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<{ id: string; key: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { data: integrations = [], isLoading, isError, refetch } = useQuery<Integration[]>({
    queryKey: ["integrations"],
    queryFn: () => integrationsApi.list().then((r) => r.data),
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: (data: unknown) => integrationsApi.create(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      setShowCreate(false);
      setNewKey({ id: res.data.id, key: res.data.api_key });
      toast.success("Integration created", "API key shown below — save it now, it won't appear again.");
    },
    onError: () => toast.error("Failed to create integration", "Please check the form and try again."),
  });

  const regenerateMutation = useMutation({
    mutationFn: (id: string) => integrationsApi.regenerateKey(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      setNewKey({ id: res.data.id, key: res.data.api_key });
      toast.success("API key rotated", "Old key is now invalid. Save the new key.");
    },
    onError: () => toast.error("Failed to rotate key"),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => integrationsApi.deactivate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Integration deactivated");
    },
    onError: () => toast.error("Failed to deactivate integration"),
  });

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  }

  function getSnippet(integration: Integration) {
    return `<script
  src="${API_BASE}/widget/support-widget.js"
  data-company-key="YOUR_API_KEY"
  data-slug="${integration.slug}"
  data-theme="${integration.widget_theme_color}"
  data-position="${integration.widget_position}"
  data-api-base="${API_BASE}"
></script>`;
  }

  function getWebhookCurl(integration: Integration) {
    return `curl -X POST ${API_BASE}/api/v1/webhooks/ingest \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -d '{
    "customer_name": "John Doe",
    "customer_email": "john@example.com",
    "customer_phone": "+91 9876543210",
    "subject": "My order hasn\\'t arrived",
    "message": "I placed order #123 and nothing arrived.",
    "priority": "medium"
  }'`;
  }

  return (
    <div className="page-enter" style={{ padding: "32px", maxWidth: 900, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
            Integrations
          </h1>
          <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
            Connect external systems · embed widgets · live chat
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px" }}>
          <Plus size={15} /> New Integration
        </button>
      </div>

      {/* Integration type overview */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 32 }}>
        {[
          { icon: <Webhook size={18} />, title: "Webhook", desc: "External system POSTs queries to your API", color: "var(--indigo)" },
          { icon: <Code2 size={18} />, title: "Widget", desc: "Embeddable JS chat bubble for any website", color: "var(--emerald)" },
          { icon: <Wifi size={18} />, title: "Live Chat", desc: "Real-time WebSocket agent ↔ customer chat", color: "var(--amber)" },
        ].map((p) => (
          <div key={p.title} className="glass-card" style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <span style={{ color: p.color }}>{p.icon}</span>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{p.title}</div>
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>{p.desc}</div>
          </div>
        ))}
      </div>

      {/* New API key banner */}
      <AnimatePresence>
        {newKey && (
          <motion.div
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="glass-card"
            style={{ padding: 16, marginBottom: 20, border: "1px solid var(--amber)", background: "rgba(245,158,11,0.05)" }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <AlertTriangle size={15} color="var(--amber)" />
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--amber)" }}>Save your API key — it won't appear again</span>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <code style={{ flex: 1, fontSize: 13, color: "var(--text-primary)", background: "var(--bg-card)", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border)", fontFamily: "var(--font-mono)", wordBreak: "break-all" }}>
                {newKey.key}
              </code>
              <button className="btn-ghost" style={{ padding: "8px 14px", flexShrink: 0 }}
                onClick={() => copyToClipboard(newKey.key, "new-key")}>
                {copiedKey === "new-key" ? <Check size={14} color="var(--emerald)" /> : <Copy size={14} />}
              </button>
              <button className="btn-ghost" style={{ padding: "8px 14px", flexShrink: 0 }}
                onClick={() => setNewKey(null)}>✕</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Integrations list */}
      {isLoading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card" style={{ padding: "16px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 10 }} />
                <div style={{ flex: 1 }}>
                  <div className="skeleton" style={{ width: 160, height: 14, borderRadius: 6, marginBottom: 8 }} />
                  <div className="skeleton" style={{ width: 240, height: 10, borderRadius: 4 }} />
                </div>
                <div className="skeleton" style={{ width: 70, height: 10, borderRadius: 4 }} />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="glass-card" style={{ padding: 40, textAlign: "center" }}>
          <AlertTriangle size={28} style={{ color: "var(--amber)", opacity: 0.6, marginBottom: 10 }} />
          <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 6 }}>Failed to load integrations</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 16 }}>Check your connection and try again.</div>
          <button className="btn-primary" onClick={() => refetch()} style={{ padding: "8px 20px", fontSize: 13 }}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      ) : integrations.length === 0 ? (
        <div className="glass-card empty-state">
          <Globe size={32} style={{ opacity: 0.3, marginBottom: 12 }} />
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>No integrations yet</div>
          <div style={{ fontSize: 13 }}>Create your first integration to get a webhook URL and embeddable widget.</div>
          <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => setShowCreate(true)}>
            Create Integration
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {integrations.map((intg) => (
            <IntegrationCard
              key={intg.id}
              integration={intg}
              expanded={expandedId === intg.id}
              onToggle={() => setExpandedId(expandedId === intg.id ? null : intg.id)}
              onCopy={copyToClipboard}
              copiedKey={copiedKey}
              onRegenerate={() => regenerateMutation.mutate(intg.id)}
              onDeactivate={() => deactivateMutation.mutate(intg.id)}
              snippet={getSnippet(intg)}
              curlExample={getWebhookCurl(intg)}
            />
          ))}
        </div>
      )}

      {/* Create modal — portaled to body, so no AnimatePresence wrapper needed here */}
      {showCreate && (
        <CreateModal
          onClose={() => setShowCreate(false)}
          onSubmit={(data) => createMutation.mutate(data)}
          loading={createMutation.isPending}
        />
      )}
    </div>
  );
}

// ── Integration Card ──────────────────────────────────────────────────────

function IntegrationCard({
  integration, expanded, onToggle, onCopy, copiedKey,
  onRegenerate, onDeactivate, snippet, curlExample,
}: {
  integration: Integration;
  expanded: boolean;
  onToggle: () => void;
  onCopy: (text: string, id: string) => void;
  copiedKey: string | null;
  onRegenerate: () => void;
  onDeactivate: () => void;
  snippet: string;
  curlExample: string;
}) {
  const [activeTab, setActiveTab] = useState<"widget" | "webhook" | "chat">("widget");

  return (
    <div className="glass-card" style={{ padding: 0, overflow: "hidden" }}>
      {/* Card header */}
      <div
        onClick={onToggle}
        style={{ padding: "16px 20px", cursor: "pointer", display: "flex", alignItems: "center", gap: 14 }}
      >
        <div style={{
          width: 40, height: 40, borderRadius: 10,
          background: integration.widget_theme_color + "22",
          border: `1.5px solid ${integration.widget_theme_color}44`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 18, flexShrink: 0,
        }}>🏢</div>

        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{integration.company_name}</span>
            <span style={{
              fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 20,
              background: integration.is_active ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
              color: integration.is_active ? "var(--emerald)" : "#ef4444",
            }}>
              {integration.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2, display: "flex", gap: 12 }}>
            <span>/{integration.slug}</span>
            <span>{STRATEGY_LABELS[integration.assignment_strategy] || integration.assignment_strategy}</span>
            <span>{integration.total_tickets_received} tickets</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <code style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            {integration.api_key_prefix}
          </code>
          {expanded ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
        </div>
      </div>

      {/* Expanded content */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}
            style={{ overflow: "hidden" }}
          >
            <div style={{ borderTop: "1px solid var(--border)", padding: "20px" }}>
              {/* Tab buttons */}
              <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                {[
                  { key: "widget", label: "Widget Embed", icon: <Code2 size={13} /> },
                  { key: "webhook", label: "Webhook API", icon: <Webhook size={13} /> },
                  { key: "chat", label: "Live Chat", icon: <MessageSquare size={13} /> },
                ].map(({ key, label, icon }) => (
                  <button
                    key={key}
                    onClick={() => setActiveTab(key as typeof activeTab)}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 500,
                      cursor: "pointer", transition: "all 0.15s",
                      background: activeTab === key ? "var(--indigo)" : "var(--bg-elevated)",
                      color: activeTab === key ? "white" : "var(--text-secondary)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>

              {/* Widget tab */}
              {activeTab === "widget" && (
                <div>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
                    Paste this snippet inside the <code style={{ fontFamily: "var(--font-mono)", color: "var(--text-secondary)" }}>&lt;body&gt;</code> of any website. Replace <code style={{ fontFamily: "var(--font-mono)", color: "var(--amber)" }}>YOUR_API_KEY</code> with the actual key.
                  </p>
                  <CodeBlock code={snippet} id={`snippet-${integration.id}`} onCopy={onCopy} copiedId={copiedKey} />

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 16 }}>
                    <InfoRow icon={<MessageSquare size={13} />} label="Greeting" value={integration.widget_greeting} />
                    <InfoRow icon={<Smartphone size={13} />} label="Position" value={integration.widget_position} />
                    <InfoRow icon={<Phone size={13} />} label="Contact Phone" value={integration.contact_phone || "Not set"} />
                    <InfoRow icon={<Phone size={13} />} label="Callback" value={integration.callback_enabled ? "Enabled" : "Disabled"} />
                  </div>
                </div>
              )}

              {/* Webhook tab */}
              {activeTab === "webhook" && (
                <div>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
                    POST to this endpoint from any backend. Include your API key as the <code style={{ fontFamily: "var(--font-mono)", color: "var(--amber)" }}>X-API-Key</code> header.
                  </p>
                  <CodeBlock code={curlExample} id={`curl-${integration.id}`} onCopy={onCopy} copiedId={copiedKey} lang="bash" />
                  <div style={{ marginTop: 14, padding: "12px 16px", background: "var(--bg-card)", borderRadius: 8, fontSize: 12, color: "var(--text-muted)", lineHeight: 1.7 }}>
                    <strong style={{ color: "var(--text-secondary)" }}>Endpoints:</strong>
                    <br />POST <code style={{ fontFamily: "var(--font-mono)" }}>/api/v1/webhooks/ingest</code> — create ticket
                    <br />POST <code style={{ fontFamily: "var(--font-mono)" }}>/api/v1/webhooks/callback</code> — request callback
                    <br />POST <code style={{ fontFamily: "var(--font-mono)" }}>/api/v1/webhooks/widget-ingest</code> — widget form submit
                  </div>
                </div>
              )}

              {/* Live Chat tab */}
              {activeTab === "chat" && (
                <div>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
                    After a ticket is created, connect via WebSocket for real-time chat.
                  </p>
                  <CodeBlock
                    code={`// Connect as customer (no auth required)\nconst ws = new WebSocket(\n  "ws://yourplatform.com/api/v1/ws/chat/{ticket_id}?sender_name=John"\n);\n\n// Connect as agent (JWT required)\nconst ws = new WebSocket(\n  "ws://yourplatform.com/api/v1/ws/chat/{ticket_id}?token=JWT_TOKEN"\n);\n\n// Send a message\nws.send(JSON.stringify({ type: "message", content: "Hello!" }));\n\n// Receive messages\nws.onmessage = (e) => {\n  const data = JSON.parse(e.data);\n  // data.type: "message" | "typing" | "agent_joined" | "history"\n};`}
                    id={`ws-${integration.id}`}
                    onCopy={onCopy}
                    copiedId={copiedKey}
                    lang="js"
                  />
                </div>
              )}

              {/* Actions */}
              <div style={{ display: "flex", gap: 8, marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
                <button className="btn-ghost" style={{ fontSize: 12, padding: "7px 14px", display: "flex", alignItems: "center", gap: 6 }}
                  onClick={onRegenerate}>
                  <RefreshCw size={13} /> Rotate Key
                </button>
                {integration.is_active && (
                  <button
                    onClick={onDeactivate}
                    style={{ fontSize: 12, padding: "7px 14px", display: "flex", alignItems: "center", gap: 6, background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "#ef4444", cursor: "pointer" }}
                  >
                    <Trash2 size={13} /> Deactivate
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Code Block ────────────────────────────────────────────────────────────

function CodeBlock({ code, id, onCopy, copiedId, lang = "html" }: {
  code: string; id: string; onCopy: (text: string, id: string) => void;
  copiedId: string | null; lang?: string;
}) {
  return (
    <div style={{ position: "relative", background: "var(--bg-card)", borderRadius: 10, border: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 14px", borderBottom: "1px solid var(--border)" }}>
        <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{lang}</span>
        <button className="btn-ghost" style={{ padding: "4px 10px", fontSize: 11, display: "flex", alignItems: "center", gap: 5 }}
          onClick={() => onCopy(code, id)}>
          {copiedId === id ? <><Check size={12} color="var(--emerald)" /> Copied</> : <><Copy size={12} /> Copy</>}
        </button>
      </div>
      <pre style={{ margin: 0, padding: "14px 16px", fontSize: 12, overflowX: "auto", color: "var(--text-secondary)", fontFamily: "var(--font-mono)", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
        {code}
      </pre>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 12px", background: "var(--bg-elevated)", borderRadius: 8 }}>
      <span style={{ color: "var(--text-muted)", marginTop: 1 }}>{icon}</span>
      <div>
        <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 1 }}>{label}</div>
        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{value}</div>
      </div>
    </div>
  );
}

// ── Create Modal ──────────────────────────────────────────────────────────

function CreateModal({ onClose, onSubmit, loading }: {
  onClose: () => void;
  onSubmit: (data: unknown) => void;
  loading: boolean;
}) {
  const [form, setForm] = useState({
    company_name: "",
    slug: "",
    assignment_strategy: "least_load",
    widget_theme_color: "#6366f1",
    widget_position: "bottom-right",
    widget_greeting: "Hi! How can we help you today?",
    widget_title: "Support",
    contact_phone: "",
    callback_enabled: true,
  });
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  function handleSlugify(name: string) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setForm((f) => ({ ...f, company_name: name, slug }));
  }

  function handleSubmit() {
    if (!form.company_name.trim() || !form.slug.trim()) {
      setError("Company name and slug are required.");
      return;
    }
    if (!/^[a-z0-9\-]+$/.test(form.slug)) {
      setError("Slug must be lowercase letters, numbers, and hyphens only.");
      return;
    }
    setError("");
    onSubmit({ ...form, contact_phone: form.contact_phone || null });
  }

  // Escape key to close
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape" && !loading) onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, loading]);

  if (!mounted) return null;

  // Portal to document.body so the modal escapes backdrop-filter stacking contexts
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
      onClick={(e) => { if (e.target === e.currentTarget && !loading) onClose(); }}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }}
        transition={{ type: "spring", stiffness: 350, damping: 30 }}
        style={{
          width: "100%", maxWidth: 520, padding: 28, maxHeight: "85vh", overflowY: "auto",
          background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 16,
          boxShadow: "0 25px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05) inset",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>New Integration</h2>
            <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Configure widget, webhook & live chat</p>
          </div>
          <button onClick={onClose} disabled={loading}
            style={{ padding: "6px 10px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-muted)", cursor: "pointer", fontSize: 14 }}>✕</button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Company Name *">
            <input className="nx-input text-sm" value={form.company_name}
              onChange={(e) => handleSlugify(e.target.value)}
              placeholder="Acme Corp" autoFocus />
          </Field>

          <Field label="Slug *" hint="Used in widget embed URL. Lowercase, hyphens only.">
            <input className="nx-input text-sm" value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
              placeholder="acme-corp" style={{ fontFamily: "var(--font-mono)" }} />
          </Field>

          <Field label="Assignment Strategy">
            <select className="nx-input text-sm" value={form.assignment_strategy}
              onChange={(e) => setForm((f) => ({ ...f, assignment_strategy: e.target.value }))}>
              <option value="least_load">Least Load — agent with fewest open tickets</option>
              <option value="round_robin">Round Robin — rotate between agents</option>
              <option value="skill_match">Skill Match — AI-based routing</option>
            </select>
          </Field>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Widget Title">
              <input className="nx-input text-sm" value={form.widget_title}
                onChange={(e) => setForm((f) => ({ ...f, widget_title: e.target.value }))}
                placeholder="Support" />
            </Field>
            <Field label="Theme Color">
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="color" value={form.widget_theme_color}
                  onChange={(e) => setForm((f) => ({ ...f, widget_theme_color: e.target.value }))}
                  style={{ width: 36, height: 36, border: "none", background: "none", cursor: "pointer", borderRadius: 6 }} />
                <input className="nx-input text-sm" value={form.widget_theme_color}
                  onChange={(e) => setForm((f) => ({ ...f, widget_theme_color: e.target.value }))}
                  style={{ fontFamily: "var(--font-mono)", flex: 1 }} />
              </div>
            </Field>
          </div>

          <Field label="Greeting Message">
            <input className="nx-input text-sm" value={form.widget_greeting}
              onChange={(e) => setForm((f) => ({ ...f, widget_greeting: e.target.value }))}
              placeholder="Hi! How can we help you today?" />
          </Field>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Widget Position">
              <select className="nx-input text-sm" value={form.widget_position}
                onChange={(e) => setForm((f) => ({ ...f, widget_position: e.target.value }))}>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
              </select>
            </Field>
            <Field label="Contact Phone">
              <input className="nx-input text-sm" value={form.contact_phone}
                onChange={(e) => setForm((f) => ({ ...f, contact_phone: e.target.value }))}
                placeholder="+91 9876543210" />
            </Field>
          </div>

          <Field label="">
            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
              <input type="checkbox" checked={form.callback_enabled}
                onChange={(e) => setForm((f) => ({ ...f, callback_enabled: e.target.checked }))} />
              <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Enable "Request Callback" tab in widget</span>
            </label>
          </Field>

          {error && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
              style={{ fontSize: 12, color: "#ef4444", display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", background: "rgba(239,68,68,0.08)", borderRadius: 8, border: "1px solid rgba(239,68,68,0.2)" }}>
              <AlertTriangle size={13} /> {error}
            </motion.div>
          )}

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", paddingTop: 8, borderTop: "1px solid var(--border)" }}>
            <button onClick={onClose} disabled={loading}
              style={{ padding: "10px 18px", background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-secondary)", cursor: "pointer", fontSize: 13 }}>Cancel</button>
            <button className="btn-primary" onClick={handleSubmit} disabled={loading}
              style={{ padding: "10px 20px", display: "flex", alignItems: "center", gap: 8 }}>
              {loading ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Creating...</> : <><Plus size={14} /> Create Integration</>}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      {label && <label style={{ fontSize: 12, fontWeight: 500, color: "var(--text-muted)", display: "block", marginBottom: 6 }}>{label}</label>}
      {children}
      {hint && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>{hint}</div>}
    </div>
  );
}
