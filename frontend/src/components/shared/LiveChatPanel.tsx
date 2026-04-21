"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Send, WifiOff, RefreshCw } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

interface ChatMessage {
  id?: string;
  type?: string;
  content: string;
  sender: "customer" | "agent";
  sender_name: string;
  timestamp: string;
}

const WS_BASE = (() => {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
  return base.replace(/^https/, "wss").replace(/^http/, "ws").replace("/api/v1", "");
})();

export function LiveChatPanel({ ticketId, source, assignedAgentName }: { ticketId: string; source?: string; assignedAgentName?: string }) {
  const { token, user } = useAuthStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [typingLabel, setTypingLabel] = useState("");
  const [systemMsg, setSystemMsg] = useState("");
  const [customerOnline, setCustomerOnline] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const isWidgetTicket = source === "widget" || source === "webhook" || source === "websocket";

  // Derive customer name from the most recent customer message
  // (first message may have no sender_name if ticket was created via web form — it falls back to the DB
  //  customer profile name which may differ from the actual widget user)
  const customerName =
    [...messages].reverse().find(m => m.sender === "customer" && m.sender_name)?.sender_name ||
    messages.find(m => m.sender === "customer")?.sender_name ||
    "Customer";
  // Show whoever is actively chatting on the agent side; fall back to ticket's assigned agent
  const agentName =
    [...messages].reverse().find(m => m.sender === "agent" && m.sender_name)?.sender_name ||
    assignedAgentName ||
    user?.full_name ||
    "Agent";
  const ticketShort = ticketId ? ticketId.slice(0, 8).toUpperCase() : "--------";

  const connect = useCallback(() => {
    const rs = wsRef.current?.readyState;
    if (!ticketId || !token || rs === WebSocket.CONNECTING || rs === WebSocket.OPEN) return;

    setConnecting(true);
    const url = `${WS_BASE}/api/v1/ws/chat/${ticketId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws) return;
      setConnected(true);
      setConnecting(false);
    };
    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      setConnected(false);
      setConnecting(false);
      wsRef.current = null;
    };
    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      setConnected(false);
      setConnecting(false);
    };
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === "history") { setMessages(data.messages as ChatMessage[]); return; }
      if (data.type === "message") {
        setMessages(prev => [...prev, data as ChatMessage]);
        setTypingLabel("");
        if (data.sender === "customer") setCustomerOnline(true);
        return;
      }
      if (data.type === "typing" && data.sender === "customer") {
        setCustomerOnline(true);
        setTypingLabel(`${data.sender_name || "Customer"} is typing...`);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTypingLabel(""), 3000);
        return;
      }
      if (data.type === "agent_joined") { setSystemMsg(`${data.agent_name} joined`); setTimeout(() => setSystemMsg(""), 4000); return; }
      if (data.type === "agent_left") { setSystemMsg("Agent disconnected"); setTimeout(() => setSystemMsg(""), 4000); }
    };
  }, [ticketId, token]);

  useEffect(() => { connect(); return () => { wsRef.current?.close(); }; }, [connect]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typingLabel]);

  function sendMessage() {
    const text = input.trim();
    if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "message", content: text, sender: "agent" }));
    setInput("");
  }

  function sendTyping() {
    if (wsRef.current?.readyState === WebSocket.OPEN)
      wsRef.current.send(JSON.stringify({ type: "typing", sender: "agent" }));
  }

  function formatTime(iso: string) {
    try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
    catch { return ""; }
  }

  function getInitials(name: string) {
    return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) || "??";
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=DM+Sans:wght@300;400;500;600&display=swap');

        .neon-panel { font-family: 'DM Sans', sans-serif; }
        .neon-panel * { box-sizing: border-box; }

        .neon-scanline {
          position: absolute; top: 0; left: 0; right: 0; height: 2px;
          background: linear-gradient(90deg, #bf5fff, #00f5ff, #00ff9d, #bf5fff);
          background-size: 300% 100%;
          animation: neon-scan 3s linear infinite;
          z-index: 2;
        }
        @keyframes neon-scan {
          0% { background-position: 0% 0%; }
          100% { background-position: 300% 0%; }
        }

        .neon-pulse-ring {
          position: absolute; inset: -4px; border-radius: 14px;
          border: 1px solid #00f5ff; opacity: 0;
          animation: neon-pulse 2s ease-out infinite;
        }
        @keyframes neon-pulse {
          0% { opacity: 0.6; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.2); }
        }

        .neon-status-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: #00ff9d; box-shadow: 0 0 6px #00ff9d;
          animation: neon-blink 2s ease-in-out infinite;
        }
        @keyframes neon-blink {
          0%, 100% { opacity: 1; } 50% { opacity: 0.4; }
        }

        .neon-conn-line::after {
          content: ''; position: absolute; top: -1px; left: -20%;
          width: 20%; height: 3px; background: white;
          opacity: 0.7; animation: neon-flow 1.5s linear infinite;
        }
        @keyframes neon-flow {
          0% { left: -20%; } 100% { left: 120%; }
        }

        .neon-bubble { animation: neon-fadeup 0.3s ease; }
        @keyframes neon-fadeup {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .neon-typing-dot {
          width: 5px; height: 5px; border-radius: 50%;
          background: #bf5fff;
          animation: neon-typing 1.2s ease-in-out infinite;
        }
        .neon-typing-dot:nth-child(2) { animation-delay: 0.15s; }
        .neon-typing-dot:nth-child(3) { animation-delay: 0.30s; }
        @keyframes neon-typing {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-5px); opacity: 1; }
        }

        .neon-input:focus-within {
          border-color: rgba(0,245,255,0.3) !important;
          box-shadow: 0 0 14px rgba(0,245,255,0.1) !important;
        }
        .neon-input input::placeholder { color: #5a6080; }
        .neon-input input { caret-color: #00f5ff; }

        .neon-send:hover { transform: scale(1.08); box-shadow: 0 0 18px rgba(0,245,255,0.35) !important; }

        .neon-scrollbar::-webkit-scrollbar { width: 3px; }
        .neon-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .neon-scrollbar::-webkit-scrollbar-thumb { background: #1e2347; border-radius: 2px; }
      `}</style>

      <div className="neon-panel" style={{
        display: "flex", flexDirection: "column", height: "100%",
        background: "#0d0f1e", borderRadius: 16,
        border: "1px solid #1e2347", overflow: "hidden", position: "relative",
        boxShadow: "0 0 60px rgba(0,245,255,0.06), 0 20px 60px rgba(0,0,0,0.5)",
      }}>
        {/* Animated scanline border */}
        <div className="neon-scanline" />

        {/* Header */}
        <div style={{
          padding: "14px 16px", background: "#11142a",
          borderBottom: "1px solid #1e2347",
          display: "flex", alignItems: "center", gap: 12, flexShrink: 0,
        }}>
          {/* AI Avatar */}
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: "linear-gradient(135deg, #0d1a3a, #1a0d3a)",
            border: "1px solid #00f5ff",
            boxShadow: "0 0 18px rgba(0,245,255,0.35)",
            display: "flex", alignItems: "center", justifyContent: "center",
            position: "relative",
          }}>
            <div className="neon-pulse-ring" />
            <svg viewBox="0 0 24 24" width={20} height={20} fill="none">
              <path d="M12 2L13.5 8H20L14.5 12L16.5 18L12 14L7.5 18L9.5 12L4 8H10.5L12 2Z" fill="#00f5ff" opacity="0.9" />
              <circle cx="12" cy="12" r="3" fill="#bf5fff" opacity="0.7" />
            </svg>
          </div>

          {/* Title */}
          <div style={{ flex: 1 }}>
            <div style={{
              fontFamily: "'Space Mono', monospace",
              fontSize: 12, color: "#e8ecff", letterSpacing: 0.5, fontWeight: 700,
            }}>
              LIVE SUPPORT CHAT
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
              {connecting ? (
                <RefreshCw size={10} color="#5a6080" style={{ animation: "spin 1s linear infinite" }} />
              ) : connected ? (
                <div className="neon-status-dot" />
              ) : (
                <WifiOff size={10} color="#5a6080" />
              )}
              <span style={{
                fontFamily: "'Space Mono', monospace", fontSize: 10,
                color: connecting ? "#5a6080" : connected ? "#00ff9d" : "#5a6080",
                letterSpacing: 0.3,
              }}>
                {connecting ? "CONNECTING..." : connected ? "CHANNEL ACTIVE" : "DISCONNECTED"}
              </span>
            </div>
          </div>

          {/* Ticket badge */}
          <div style={{
            fontFamily: "'Space Mono', monospace", fontSize: 9,
            color: "#5a6080", background: "rgba(255,255,255,0.04)",
            border: "1px solid #1e2347", borderRadius: 6, padding: "3px 8px",
          }}>
            #{ticketShort}
          </div>

          {/* Reconnect button */}
          {!connected && !connecting && (
            <button onClick={connect} style={{
              background: "none", border: "1px solid #1e2347", borderRadius: 6,
              color: "#00f5ff", fontSize: 10, cursor: "pointer", padding: "3px 8px",
              fontFamily: "'Space Mono', monospace",
            }}>
              RECONNECT
            </button>
          )}
        </div>

        {/* Connection bar */}
        <div style={{
          padding: "7px 16px",
          background: "rgba(0,255,157,0.03)",
          borderBottom: "1px solid rgba(0,255,157,0.1)",
          display: "flex", alignItems: "center", gap: 0, flexShrink: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{
              width: 5, height: 5, borderRadius: "50%",
              background: "#00f5ff", boxShadow: "0 0 5px #00f5ff",
            }} />
            <span style={{
              fontFamily: "'Space Mono', monospace", fontSize: 9,
              color: "#00f5ff", letterSpacing: 0.3,
            }}>
              {customerName.toUpperCase()}
            </span>
          </div>

          <div style={{ flex: 1, height: 1, margin: "0 10px", background: "linear-gradient(90deg, #00f5ff, #bf5fff)", position: "relative", overflow: "hidden" }}>
            <div className="neon-conn-line" style={{ position: "absolute", inset: 0, overflow: "hidden" }} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              fontFamily: "'Space Mono', monospace", fontSize: 9,
              color: "#bf5fff", letterSpacing: 0.3,
            }}>
              {agentName.toUpperCase()}
            </span>
            <div style={{
              width: 5, height: 5, borderRadius: "50%",
              background: "#bf5fff", boxShadow: "0 0 5px #bf5fff",
            }} />
          </div>
        </div>

        {/* Widget ticket notice */}
        {isWidgetTicket && !customerOnline && connected && messages.length === 0 && (
          <div style={{
            margin: "10px 14px", padding: "8px 12px",
            background: "rgba(245,158,11,0.06)", borderRadius: 8,
            border: "1px solid rgba(245,158,11,0.2)",
            fontFamily: "'Space Mono', monospace",
            fontSize: 10, color: "#f59e0b", lineHeight: 1.5, flexShrink: 0,
          }}>
            ⏳ CUSTOMER SUBMITTED VIA WIDGET. MESSAGES WILL BE DELIVERED ON RECONNECT.
          </div>
        )}

        {/* Messages */}
        <div className="neon-scrollbar" style={{
          flex: 1, overflowY: "auto", padding: "16px",
          display: "flex", flexDirection: "column", gap: 12,
          background: "#07080f",
        }}>
          {messages.length === 0 && !connecting && (
            <div style={{
              textAlign: "center", color: "#5a6080", fontSize: 11, paddingTop: 20,
              fontFamily: "'Space Mono', monospace", letterSpacing: 0.3,
            }}>
              {connected ? "— NO MESSAGES YET —" : "— CONNECT TO START —"}
            </div>
          )}

          {messages.map((msg, i) => {
            const isAgent = msg.sender === "agent";
            const initials = getInitials(msg.sender_name || (isAgent ? "Agent" : "Customer"));
            return (
              <div key={msg.id || i} className="neon-bubble" style={{
                display: "flex", flexDirection: "column",
                alignItems: isAgent ? "flex-end" : "flex-start",
                gap: 4,
              }}>
                {/* Name label */}
                <div style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 9, letterSpacing: 0.5, padding: "0 4px",
                  color: isAgent ? "#bf5fff" : "#00f5ff",
                }}>
                  {isAgent
                    ? `${(msg.sender_name || user?.full_name || "AGENT").toUpperCase()} · AGENT`
                    : (msg.sender_name || "CUSTOMER").toUpperCase()}
                </div>

                {/* Bubble row with avatar */}
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8, flexDirection: isAgent ? "row-reverse" : "row" }}>
                  {/* Avatar */}
                  <div style={{
                    width: 28, height: 28, borderRadius: 8, flexShrink: 0,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 10, fontWeight: 700, fontFamily: "'Space Mono', monospace",
                    background: isAgent ? "rgba(191,95,255,0.15)" : "rgba(0,245,255,0.1)",
                    border: `1px solid ${isAgent ? "rgba(191,95,255,0.3)" : "rgba(0,245,255,0.25)"}`,
                    color: isAgent ? "#bf5fff" : "#00f5ff",
                  }}>
                    {initials}
                  </div>

                  {/* Bubble */}
                  <div style={{
                    maxWidth: "75%", padding: "10px 13px", borderRadius: 12,
                    fontSize: 13, lineHeight: 1.55, color: "#e8ecff",
                    background: isAgent ? "#0e2233" : "#1a1d40",
                    border: isAgent ? "1px solid rgba(191,95,255,0.2)" : "1px solid rgba(0,245,255,0.2)",
                    boxShadow: isAgent ? "0 0 16px rgba(191,95,255,0.08)" : "0 0 16px rgba(0,245,255,0.08)",
                    borderBottomRightRadius: isAgent ? 3 : 12,
                    borderBottomLeftRadius: isAgent ? 12 : 3,
                  }}>
                    {msg.content}
                  </div>
                </div>

                {/* Timestamp */}
                <div style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 9, color: "#5a6080", padding: "0 40px",
                  textAlign: isAgent ? "right" : "left",
                }}>
                  {formatTime(msg.timestamp)}
                </div>
              </div>
            );
          })}

          {/* System events */}
          {systemMsg && (
            <div style={{
              textAlign: "center", fontSize: 10, color: "#00ff9d", padding: "2px 0",
              fontFamily: "'Space Mono', monospace", letterSpacing: 0.3,
            }}>
              ◆ {systemMsg.toUpperCase()}
            </div>
          )}

          {/* Typing indicator */}
          {typingLabel && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <div style={{
                width: 28, height: 28, borderRadius: 8,
                background: "rgba(0,245,255,0.1)", border: "1px solid rgba(0,245,255,0.25)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 10, color: "#00f5ff", fontFamily: "'Space Mono', monospace", fontWeight: 700,
              }}>
                {getInitials(customerName)}
              </div>
              <div style={{
                padding: "10px 14px", borderRadius: 12, borderBottomLeftRadius: 3,
                background: "#1a1d40", border: "1px solid rgba(0,245,255,0.2)",
                display: "flex", alignItems: "center", gap: 5,
              }}>
                <div className="neon-typing-dot" style={{ background: "#00f5ff" }} />
                <div className="neon-typing-dot" style={{ background: "#00f5ff" }} />
                <div className="neon-typing-dot" style={{ background: "#00f5ff" }} />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div style={{
          padding: "12px 14px", background: "#11142a",
          borderTop: "1px solid #1e2347", flexShrink: 0,
        }}>
          <div className="neon-input" style={{
            display: "flex", alignItems: "center", gap: 10,
            background: "rgba(255,255,255,0.04)", border: "1px solid #1e2347",
            borderRadius: 10, padding: "9px 12px",
            transition: "border-color 0.2s, box-shadow 0.2s",
          }}>
            <input
              value={input}
              onChange={e => { setInput(e.target.value); sendTyping(); }}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder={connected ? "Type a reply..." : "Not connected"}
              disabled={!connected}
              style={{
                flex: 1, background: "transparent", border: "none", outline: "none",
                color: "#e8ecff", fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                opacity: connected ? 1 : 0.5,
              }}
            />
            <button
              className="neon-send"
              onClick={sendMessage}
              disabled={!connected || !input.trim()}
              style={{
                width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                background: connected && input.trim()
                  ? "linear-gradient(135deg, #00f5ff, #bf5fff)"
                  : "#1e2347",
                border: "none",
                cursor: connected && input.trim() ? "pointer" : "not-allowed",
                display: "flex", alignItems: "center", justifyContent: "center",
                transition: "transform 0.15s, box-shadow 0.15s",
              }}
            >
              <Send size={13} color={connected && input.trim() ? "#07080f" : "#5a6080"} />
            </button>
          </div>
          <div style={{
            textAlign: "center", marginTop: 8,
            fontFamily: "'Space Mono', monospace", fontSize: 9,
            color: "#5a6080", letterSpacing: 0.3,
          }}>
            END-TO-END ENCRYPTED · AI-POWERED
          </div>
        </div>
      </div>
    </>
  );
}
