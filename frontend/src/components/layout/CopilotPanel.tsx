"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, Send, RefreshCw, BookOpen, AlertTriangle,
  Clock, Star, ChevronRight, Loader2, MessageSquare, Wrench,
} from "lucide-react";
import { copilotApi } from "@/lib/api";
import { useUIStore } from "@/store/uiStore";
import { cn } from "@/lib/utils";

const TONES = ["professional", "empathetic", "concise", "formal"] as const;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

function ChatInterface({ ticketId }: { ticketId?: string | null }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, chatLoading]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || chatLoading) return;

    const userMsg: ChatMessage = { role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setChatLoading(true);

    try {
      const res = await copilotApi.chat(trimmed, ticketId ?? undefined);
      const reply = res.data.reply ?? "Sorry, I could not generate a response.";
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong. Please try again." },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Messages area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2.5"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <MessageSquare size={28} style={{ color: "var(--text-muted)" }} />
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Ask me anything about tickets, customers, or support best practices.
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={`msg-${i}-${msg.role}`}
            className={cn(
              "flex",
              msg.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            <div
              className={cn(
                "max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed whitespace-pre-wrap",
                msg.role === "user" ? "rounded-br-sm" : "rounded-bl-sm"
              )}
              style={{
                background:
                  msg.role === "user"
                    ? "var(--indigo, #6366F1)"
                    : "var(--bg-elevated)",
                color:
                  msg.role === "user"
                    ? "white"
                    : "var(--text-primary)",
                border:
                  msg.role === "assistant"
                    ? "1px solid var(--border)"
                    : "none",
              }}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {chatLoading && (
          <div className="flex justify-start">
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl rounded-bl-sm text-xs"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <Loader2 size={12} className="animate-spin" />
              Thinking...
            </div>
          </div>
        )}
      </div>

      {/* Input area */}
      <div
        className="p-3 flex gap-2 items-end"
        style={{ borderTop: "1px solid var(--border)" }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={chatLoading}
          placeholder="Type a message..."
          rows={1}
          className="flex-1 resize-none rounded-lg px-3 py-2 text-xs outline-none"
          style={{
            background: "var(--bg-elevated)",
            color: "var(--text-primary)",
            border: "1px solid var(--border)",
            maxHeight: 80,
            opacity: chatLoading ? 0.6 : 1,
          }}
        />
        <button
          onClick={sendMessage}
          disabled={chatLoading || !input.trim()}
          className="flex items-center justify-center rounded-lg p-2 transition-all"
          style={{
            background: input.trim() && !chatLoading ? "var(--indigo, #6366F1)" : "var(--bg-elevated)",
            color: input.trim() && !chatLoading ? "white" : "var(--text-muted)",
            border: "1px solid var(--border)",
            opacity: chatLoading ? 0.6 : 1,
          }}
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}

export function CopilotPanel() {
  const { copilotOpen, activeTicketId } = useUIStore();
  const [tone, setTone] = useState<string>("professional");
  const [draft, setDraft] = useState<string>("");
  const [kbSuggestions, setKbSuggestions] = useState<string[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"chat" | "tools">("chat");

  const generateDraft = async () => {
    if (!activeTicketId) return;
    setLoading("draft");
    setDraft("");
    try {
      const res = await copilotApi.draftReply(activeTicketId, tone);
      const text = res.data.draft_text ?? "";
      // Simulate streaming by revealing char by char
      for (let i = 0; i <= text.length; i++) {
        await new Promise((r) => setTimeout(r, 12));
        setDraft(text.slice(0, i));
      }
    } catch {
      setDraft("Could not generate draft. Try again.");
    } finally {
      setLoading(null);
    }
  };

  const suggestKB = async () => {
    if (!activeTicketId) return;
    setLoading("kb");
    try {
      const res = await copilotApi.suggestKB(activeTicketId);
      setKbSuggestions(res.data.suggestions ?? []);
    } catch {
      setKbSuggestions(["Error loading suggestions."]);
    } finally {
      setLoading(null);
    }
  };

  const suggestActions = async () => {
    if (!activeTicketId) return;
    setLoading("actions");
    try {
      const res = await copilotApi.suggestActions(activeTicketId);
      setActions(res.data.suggested_actions ?? []);
    } catch {
      setActions(["Error loading actions."]);
    } finally {
      setLoading(null);
    }
  };

  return (
    <AnimatePresence>
      {copilotOpen && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 320, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeInOut" }}
          className="flex flex-col h-full overflow-hidden flex-shrink-0"
          style={{
            background: "var(--bg-panel)",
            borderLeft: "1px solid var(--border)",
          }}
        >
          <div className="flex flex-col h-full min-w-[320px]">
            {/* Header */}
            <div className="flex items-center gap-2 p-4 pb-3">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, #6366F1, #a78bfa)" }}
              >
                <Sparkles size={14} className="text-white" />
              </div>
              <div>
                <p className="text-sm font-bold font-jakarta" style={{ color: "var(--text-primary)" }}>
                  AI Copilot
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {activeTicketId ? "Ticket active" : "Ask me anything"}
                </p>
              </div>
            </div>

            {/* Tabs - only when ticket is active */}
            {activeTicketId && (
              <div
                className="flex mx-4 mb-2 rounded-lg overflow-hidden"
                style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
              >
                <button
                  onClick={() => setActiveTab("chat")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-all"
                  )}
                  style={{
                    background: activeTab === "chat" ? "var(--indigo, #6366F1)" : "transparent",
                    color: activeTab === "chat" ? "white" : "var(--text-secondary)",
                  }}
                >
                  <MessageSquare size={12} />
                  Chat
                </button>
                <button
                  onClick={() => setActiveTab("tools")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-all"
                  )}
                  style={{
                    background: activeTab === "tools" ? "var(--indigo, #6366F1)" : "transparent",
                    color: activeTab === "tools" ? "white" : "var(--text-secondary)",
                  }}
                >
                  <Wrench size={12} />
                  Tools
                </button>
              </div>
            )}

            {/* Content area */}
            {!activeTicketId || activeTab === "chat" ? (
              <ChatInterface ticketId={activeTicketId} />
            ) : (
              <div className="flex-1 overflow-y-auto p-4 pt-2 flex flex-col gap-4">
                {/* Draft generator */}
                <Section title="Draft Reply" icon={<Send size={13} />}>
                  {/* Tone picker */}
                  <div className="flex gap-1.5 flex-wrap mb-3">
                    {TONES.map((t) => (
                      <button
                        key={t}
                        onClick={() => setTone(t)}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-all"
                        style={{
                          background: tone === t ? "var(--indigo)" : "var(--bg-elevated)",
                          color: tone === t ? "white" : "var(--text-secondary)",
                          border: `1px solid ${tone === t ? "transparent" : "var(--border)"}`,
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  {/* Draft output */}
                  {draft && (
                    <div
                      className="text-xs leading-relaxed p-3 rounded-xl mb-3"
                      style={{
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border)",
                        minHeight: 80,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {draft}
                      {loading === "draft" && <span className="ai-cursor" />}
                    </div>
                  )}

                  <button
                    onClick={generateDraft}
                    disabled={loading === "draft"}
                    className="btn-primary w-full flex items-center justify-center gap-2 text-xs py-2"
                  >
                    {loading === "draft" ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <RefreshCw size={12} />
                    )}
                    {draft ? "Regenerate" : "Generate Draft"}
                  </button>
                </Section>

                {/* KB suggestions */}
                <Section title="Knowledge Articles" icon={<BookOpen size={13} />}>
                  <button
                    onClick={suggestKB}
                    disabled={loading === "kb"}
                    className="btn-ghost w-full flex items-center justify-center gap-2 text-xs py-2 mb-3"
                  >
                    {loading === "kb" ? <Loader2 size={12} className="animate-spin" /> : <BookOpen size={12} />}
                    Find Relevant Articles
                  </button>
                  {kbSuggestions.map((s, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 p-2.5 rounded-lg mb-1.5 cursor-pointer transition-all"
                      style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
                    >
                      <Star size={12} style={{ color: "var(--indigo)", flexShrink: 0, marginTop: 2 }} />
                      <p className="text-xs" style={{ color: "var(--text-primary)" }}>{s}</p>
                    </div>
                  ))}
                </Section>

                {/* Suggested actions */}
                <Section title="Suggested Actions" icon={<AlertTriangle size={13} />}>
                  <button
                    onClick={suggestActions}
                    disabled={loading === "actions"}
                    className="btn-ghost w-full flex items-center justify-center gap-2 text-xs py-2 mb-3"
                  >
                    {loading === "actions" ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    Suggest Actions
                  </button>
                  {actions.map((a, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 p-2.5 rounded-lg mb-1.5"
                      style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
                    >
                      <ChevronRight size={12} style={{ color: "var(--indigo)" }} />
                      <p className="text-xs" style={{ color: "var(--text-primary)" }}>{a}</p>
                    </div>
                  ))}
                </Section>

                {/* SLA Countdown */}
                <SLATimer />
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function Section({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div
      className="rounded-xl p-3"
      style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
    >
      <div className="flex items-center gap-2 mb-3">
        <span style={{ color: "var(--indigo)" }}>{icon}</span>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>
          {title}
        </p>
      </div>
      {children}
    </div>
  );
}

function SLATimer() {
  // Demo SLA countdown — in real app, compute from ticket.sla_deadline
  const hours = 2;
  const minutes = 34;
  const status = hours < 1 ? "critical" : hours < 4 ? "warning" : "safe";
  const color = status === "critical" ? "var(--crimson)" : status === "warning" ? "var(--amber)" : "var(--emerald)";

  return (
    <div
      className="rounded-xl p-3"
      style={{ background: "var(--bg-card)", border: `1px solid ${color}33` }}
    >
      <div className="flex items-center gap-2 mb-2">
        <Clock size={13} style={{ color }} />
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>
          SLA Deadline
        </p>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="font-mono text-2xl font-bold" style={{ color }}>
          {hours}h {String(minutes).padStart(2, "0")}m
        </span>
        <span className="text-xs" style={{ color: "var(--text-muted)" }}>remaining</span>
      </div>
      <div
        className="mt-2 h-1.5 rounded-full overflow-hidden"
        style={{ background: "var(--bg-elevated)" }}
      >
        <div
          className="h-full rounded-full transition-all"
          style={{ width: "65%", background: color }}
        />
      </div>
    </div>
  );
}
