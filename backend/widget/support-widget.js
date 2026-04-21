/**
 * Support Intelligence Widget — v2.0 (Holo Glass)
 * Embeddable customer support widget.
 *
 * Usage:
 *   <script
 *     src="https://yourplatform.com/widget/v1.js"
 *     data-company-key="sk_live_xxxxxxxx"
 *     data-slug="your-company-slug"
 *     data-theme="#5b4fff"
 *     data-position="bottom-right"
 *   ></script>
 *
 * Phases:
 *   Phase 1+2: Form submission → webhook → ticket created
 *   Phase 3:   After ticket created → WebSocket live chat
 */

(function () {
  "use strict";

  // ── Config ────────────────────────────────────────────────────────────────

  const script = document.currentScript || (function () {
    const scripts = document.getElementsByTagName("script");
    return scripts[scripts.length - 1];
  })();

  const API_BASE = (script.getAttribute("data-api-base") || window.location.origin) + "/api/v1";
  const COMPANY_KEY = script.getAttribute("data-company-key") || "";
  const COMPANY_SLUG = script.getAttribute("data-slug") || "";
  const THEME = script.getAttribute("data-theme") || "#5b4fff";
  const POSITION = script.getAttribute("data-position") || "bottom-right";
  const PHONE_OVERRIDE = script.getAttribute("data-phone") || null;

  let config = {
    company_name: "Support",
    greeting: "Hi! How can we help you today?",
    title: "Support",
    theme_color: THEME,
    position: POSITION,
    contact_phone: PHONE_OVERRIDE,
    callback_enabled: true,
  };

  // Phase 3 state
  let ws = null;
  let ticketId = null;
  let ticketNumber = null;
  let customerName = "";
  let reconnectTimer = null;
  let reconnectAttempts = 0;

  // ── Session Persistence (localStorage) ───────────────────────────────────
  const SESSION_KEY = `sip_session_${COMPANY_SLUG || "default"}`;

  function saveSession() {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ticketId, ticketNumber, customerName }));
    } catch (e) { /* localStorage blocked */ }
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s.ticketId || !s.ticketNumber) return false;
      ticketId = s.ticketId;
      ticketNumber = s.ticketNumber;
      customerName = s.customerName || "Customer";
      return true;
    } catch (e) { return false; }
  }

  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    ticketId = null;
    ticketNumber = null;
    customerName = "";
    reconnectAttempts = 0;
    clearTimeout(reconnectTimer);
    if (ws) { ws.close(); ws = null; }
  }

  // ── Shadow DOM Host ───────────────────────────────────────────────────────

  const host = document.createElement("div");
  host.id = "sip-widget-host";
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });

  // ── Styles (Holo Glass) ───────────────────────────────────────────────────

  const styleEl = document.createElement("style");
  styleEl.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

    :host { all: initial; }

    * {
      box-sizing: border-box; margin: 0; padding: 0;
      font-family: 'Syne', -apple-system, BlinkMacSystemFont, sans-serif;
    }

    /* ── Bubble ── */
    #sip-bubble {
      position: fixed;
      width: 60px; height: 60px;
      border-radius: 50%;
      background: linear-gradient(135deg, #5b4fff 0%, #ff4fb8 100%);
      box-shadow: 0 8px 32px rgba(91,79,255,0.45), 0 0 0 0 rgba(91,79,255,0.3);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      z-index: 999999;
      border: none;
      transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s;
      animation: sip-pulse-ring 3s ease-in-out infinite;
    }
    #sip-bubble:hover {
      transform: scale(1.1);
      box-shadow: 0 12px 40px rgba(91,79,255,0.6), 0 0 0 8px rgba(91,79,255,0.15);
    }
    #sip-bubble svg { width: 28px; height: 28px; fill: white; }

    @keyframes sip-pulse-ring {
      0%, 100% { box-shadow: 0 8px 32px rgba(91,79,255,0.45), 0 0 0 0 rgba(91,79,255,0.25); }
      50% { box-shadow: 0 8px 32px rgba(91,79,255,0.45), 0 0 0 10px rgba(91,79,255,0.0); }
    }

    /* ── Panel ── */
    #sip-panel {
      position: fixed;
      width: 370px;
      max-height: 620px;
      border-radius: 24px;
      background: rgba(255,255,255,0.72);
      backdrop-filter: blur(24px) saturate(180%);
      -webkit-backdrop-filter: blur(24px) saturate(180%);
      border: 1px solid rgba(255,255,255,0.55);
      box-shadow:
        0 24px 64px rgba(91,79,255,0.18),
        0 8px 32px rgba(0,0,0,0.08),
        inset 0 1px 0 rgba(255,255,255,0.9);
      z-index: 999998;
      display: flex; flex-direction: column;
      overflow: hidden;
      transform: scale(0.9) translateY(16px);
      opacity: 0;
      pointer-events: none;
      transition: transform 0.28s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s ease;
    }
    #sip-panel.open {
      transform: scale(1) translateY(0);
      opacity: 1;
      pointer-events: all;
    }

    /* Blob background */
    #sip-panel::before {
      content: '';
      position: absolute;
      width: 220px; height: 220px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(91,79,255,0.18) 0%, transparent 70%);
      top: -60px; left: -60px;
      pointer-events: none;
      z-index: 0;
      animation: sip-blob1 8s ease-in-out infinite;
    }
    #sip-panel::after {
      content: '';
      position: absolute;
      width: 180px; height: 180px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255,79,184,0.15) 0%, transparent 70%);
      bottom: 40px; right: -40px;
      pointer-events: none;
      z-index: 0;
      animation: sip-blob2 10s ease-in-out infinite;
    }
    @keyframes sip-blob1 {
      0%, 100% { transform: translate(0,0) scale(1); }
      33% { transform: translate(20px, 30px) scale(1.1); }
      66% { transform: translate(-10px, 15px) scale(0.95); }
    }
    @keyframes sip-blob2 {
      0%, 100% { transform: translate(0,0) scale(1); }
      40% { transform: translate(-20px,-20px) scale(1.08); }
      70% { transform: translate(10px, -10px) scale(0.92); }
    }

    /* Position variants */
    .pos-br #sip-bubble, .pos-br #sip-panel { right: 24px; }
    .pos-bl #sip-bubble, .pos-bl #sip-panel { left: 24px; }
    #sip-bubble { bottom: 24px; }
    #sip-panel { bottom: 96px; }

    /* ── Header ── */
    .sip-header {
      position: relative; z-index: 1;
      background: linear-gradient(135deg, rgba(91,79,255,0.9) 0%, rgba(255,79,184,0.85) 100%);
      backdrop-filter: blur(12px);
      padding: 18px 20px;
      display: flex; align-items: center; gap: 12px;
      color: white;
      border-radius: 24px 24px 0 0;
      border-bottom: 1px solid rgba(255,255,255,0.2);
    }
    .sip-header-avatar {
      width: 40px; height: 40px; border-radius: 50%;
      background: rgba(255,255,255,0.25);
      border: 2px solid rgba(255,255,255,0.4);
      display: flex; align-items: center; justify-content: center;
      font-size: 18px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.15);
      flex-shrink: 0;
    }
    .sip-header-info { flex: 1; min-width: 0; }
    .sip-header-title {
      font-size: 15px; font-weight: 700; letter-spacing: 0.02em;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .sip-header-subtitle {
      font-size: 11px; opacity: 0.85; margin-top: 2px;
      font-family: 'JetBrains Mono', monospace;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .sip-header-status {
      display: flex; align-items: center; gap: 5px; margin-top: 3px;
    }
    .sip-status-dot {
      width: 7px; height: 7px; border-radius: 50%;
      background: #4ade80;
      box-shadow: 0 0 6px rgba(74,222,128,0.8);
      animation: sip-dot-pulse 2s ease-in-out infinite;
    }
    .sip-status-dot.offline { background: #f87171; box-shadow: 0 0 6px rgba(248,113,113,0.8); animation: none; }
    @keyframes sip-dot-pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.4; }
    }
    .sip-status-text { font-size: 10px; opacity: 0.9; font-family: 'JetBrains Mono', monospace; }
    .sip-header-close {
      background: rgba(255,255,255,0.2);
      border: 1px solid rgba(255,255,255,0.3);
      color: white;
      width: 30px; height: 30px; border-radius: 50%;
      cursor: pointer; font-size: 14px;
      display: flex; align-items: center; justify-content: center;
      transition: background 0.15s, transform 0.15s;
      flex-shrink: 0;
    }
    .sip-header-close:hover { background: rgba(255,255,255,0.35); transform: rotate(90deg); }

    /* ── Tabs ── */
    .sip-tabs {
      position: relative; z-index: 1;
      display: flex;
      background: rgba(255,255,255,0.5);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid rgba(91,79,255,0.12);
    }
    .sip-tab {
      flex: 1; padding: 11px 4px; text-align: center;
      font-size: 11.5px; font-weight: 600; color: rgba(60,40,120,0.55);
      cursor: pointer;
      border: none; border-bottom: 2px solid transparent;
      background: none;
      transition: color 0.2s, border-color 0.2s, background 0.2s;
      letter-spacing: 0.01em;
    }
    .sip-tab.active {
      color: #5b4fff;
      border-bottom-color: #5b4fff;
      background: rgba(91,79,255,0.06);
    }
    .sip-tab:hover:not(.active) {
      color: #5b4fff;
      background: rgba(91,79,255,0.04);
    }

    /* ── Body ── */
    .sip-body {
      position: relative; z-index: 1;
      flex: 1; overflow-y: auto; padding: 20px;
      background: transparent;
    }
    .sip-body.chat-mode { padding: 0; display: flex; flex-direction: column; }

    /* Scrollbar */
    .sip-body::-webkit-scrollbar { width: 4px; }
    .sip-body::-webkit-scrollbar-track { background: transparent; }
    .sip-body::-webkit-scrollbar-thumb { background: rgba(91,79,255,0.2); border-radius: 2px; }

    /* ── Glass Form ── */
    .sip-field { margin-bottom: 14px; }
    .sip-label {
      font-size: 11px; font-weight: 600;
      color: rgba(60,40,120,0.65); margin-bottom: 5px; display: block;
      text-transform: uppercase; letter-spacing: 0.06em;
    }
    .sip-input, .sip-textarea, .sip-select {
      width: 100%; padding: 10px 14px;
      border: 1.5px solid rgba(91,79,255,0.18);
      border-radius: 12px;
      font-size: 13.5px; color: #2d1f6e;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
      background: rgba(255,255,255,0.65);
      backdrop-filter: blur(8px);
      font-family: 'Syne', sans-serif;
    }
    .sip-input::placeholder, .sip-textarea::placeholder { color: rgba(91,79,255,0.35); }
    .sip-input:focus, .sip-textarea:focus, .sip-select:focus {
      border-color: #5b4fff;
      box-shadow: 0 0 0 3px rgba(91,79,255,0.12);
      background: rgba(255,255,255,0.85);
    }
    .sip-textarea { resize: vertical; min-height: 82px; }
    .sip-select {
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%235b4fff' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 12px center;
      padding-right: 32px;
      cursor: pointer;
    }
    .sip-error { font-size: 11px; color: #e53e3e; margin-top: 4px; font-family: 'JetBrains Mono', monospace; }

    /* ── Priority pills ── */
    .sip-priority { display: flex; gap: 8px; }
    .sip-prio-btn {
      flex: 1; padding: 7px; border-radius: 10px;
      border: 1.5px solid rgba(91,79,255,0.2);
      font-size: 12px; cursor: pointer;
      background: rgba(255,255,255,0.5);
      color: rgba(60,40,120,0.6);
      transition: all 0.2s; font-weight: 500;
      font-family: 'Syne', sans-serif;
    }
    .sip-prio-btn:hover { border-color: #5b4fff; color: #5b4fff; background: rgba(91,79,255,0.06); }
    .sip-prio-btn.selected {
      border-color: #5b4fff; color: #5b4fff;
      background: linear-gradient(135deg, rgba(91,79,255,0.12), rgba(255,79,184,0.08));
      box-shadow: 0 2px 8px rgba(91,79,255,0.15);
    }

    /* ── Submit button ── */
    .sip-submit {
      width: 100%; padding: 12px;
      background: linear-gradient(135deg, #5b4fff 0%, #ff4fb8 100%);
      color: white; border: none; border-radius: 12px;
      font-size: 14px; font-weight: 700; letter-spacing: 0.03em;
      cursor: pointer; margin-top: 6px;
      transition: opacity 0.15s, transform 0.15s, box-shadow 0.2s;
      box-shadow: 0 4px 20px rgba(91,79,255,0.35);
      font-family: 'Syne', sans-serif;
    }
    .sip-submit:hover {
      opacity: 0.92;
      box-shadow: 0 6px 28px rgba(91,79,255,0.5);
      transform: translateY(-1px);
    }
    .sip-submit:active { transform: scale(0.98); }
    .sip-submit:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }

    /* ── Success screen ── */
    .sip-success {
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      text-align: center; padding: 36px 20px; gap: 14px;
    }
    .sip-success-icon {
      width: 64px; height: 64px; border-radius: 50%;
      background: linear-gradient(135deg, rgba(91,79,255,0.15), rgba(255,79,184,0.12));
      border: 2px solid rgba(91,79,255,0.2);
      display: flex; align-items: center; justify-content: center;
      font-size: 30px;
      box-shadow: 0 4px 20px rgba(91,79,255,0.15);
    }
    .sip-success-title {
      font-size: 17px; font-weight: 700; color: #2d1f6e;
    }
    .sip-success-sub {
      font-size: 13px; color: rgba(60,40,120,0.65); line-height: 1.6; max-width: 240px;
    }
    .sip-ticket-badge {
      background: linear-gradient(135deg, rgba(91,79,255,0.1), rgba(255,79,184,0.08));
      border: 1px solid rgba(91,79,255,0.2);
      border-radius: 8px; padding: 7px 16px;
      font-size: 12px; font-weight: 600;
      color: #5b4fff;
      font-family: 'JetBrains Mono', monospace;
    }
    .sip-link-btn {
      background: rgba(255,255,255,0.6);
      border: 1.5px solid rgba(91,79,255,0.3);
      color: #5b4fff;
      border-radius: 10px; padding: 9px 22px;
      font-size: 13px; font-weight: 600;
      cursor: pointer; transition: all 0.2s;
      font-family: 'Syne', sans-serif;
    }
    .sip-link-btn:hover {
      background: rgba(91,79,255,0.08);
      border-color: #5b4fff;
      box-shadow: 0 2px 12px rgba(91,79,255,0.18);
    }

    /* ── Call section ── */
    .sip-call-section {
      display: flex; flex-direction: column; gap: 12px; align-items: center; padding: 8px 0;
    }
    .sip-call-greet {
      font-size: 13px; color: rgba(60,40,120,0.65); text-align: center; margin-bottom: 4px;
      line-height: 1.5;
    }
    .sip-call-btn {
      display: flex; align-items: center; gap: 12px;
      width: 100%; padding: 13px 16px;
      border: 1.5px solid rgba(91,79,255,0.18);
      border-radius: 14px;
      background: rgba(255,255,255,0.55);
      backdrop-filter: blur(8px);
      cursor: pointer; font-size: 14px;
      color: #2d1f6e; font-weight: 500;
      transition: all 0.2s;
      text-decoration: none;
      font-family: 'Syne', sans-serif;
    }
    .sip-call-btn:hover {
      border-color: #5b4fff;
      background: rgba(91,79,255,0.06);
      box-shadow: 0 4px 16px rgba(91,79,255,0.12);
      transform: translateY(-1px);
    }
    .sip-call-icon {
      width: 38px; height: 38px; border-radius: 12px;
      background: linear-gradient(135deg, rgba(91,79,255,0.15), rgba(255,79,184,0.1));
      display: flex; align-items: center; justify-content: center;
      font-size: 18px; flex-shrink: 0;
    }
    .sip-call-info { flex: 1; }
    .sip-call-label { font-size: 13px; font-weight: 700; color: #2d1f6e; }
    .sip-call-sublabel { font-size: 11px; color: rgba(60,40,120,0.55); margin-top: 2px; }
    .sip-call-arrow { color: rgba(91,79,255,0.4); font-size: 18px; }

    /* ── Chat mode ── */
    .sip-chat-messages {
      flex: 1; overflow-y: auto; padding: 16px;
      display: flex; flex-direction: column; gap: 12px;
      background: transparent;
    }
    .sip-chat-messages::-webkit-scrollbar { width: 3px; }
    .sip-chat-messages::-webkit-scrollbar-thumb { background: rgba(91,79,255,0.2); border-radius: 2px; }

    .sip-chat-conn-bar {
      padding: 5px 16px;
      background: rgba(255,255,255,0.4);
      border-top: 1px solid rgba(91,79,255,0.1);
      border-bottom: 1px solid rgba(91,79,255,0.1);
      display: flex; align-items: center; justify-content: center; gap: 8px;
      font-size: 10px; font-family: 'JetBrains Mono', monospace;
      color: rgba(91,79,255,0.6); letter-spacing: 0.08em;
    }
    .sip-conn-line {
      height: 1px; flex: 1; max-width: 50px;
      background: linear-gradient(90deg, transparent, #5b4fff, #ff4fb8, transparent);
      opacity: 0.5;
      animation: sip-conn-flow 2s linear infinite;
    }
    @keyframes sip-conn-flow {
      0% { opacity: 0.2; }
      50% { opacity: 0.8; }
      100% { opacity: 0.2; }
    }

    .sip-chat-input-row {
      display: flex; gap: 8px; padding: 12px 14px;
      border-top: 1px solid rgba(91,79,255,0.12);
      background: rgba(255,255,255,0.5);
      backdrop-filter: blur(8px);
    }
    .sip-chat-input {
      flex: 1;
      border: 1.5px solid rgba(91,79,255,0.2);
      border-radius: 22px;
      padding: 9px 16px; font-size: 13px;
      outline: none;
      background: rgba(255,255,255,0.7);
      color: #2d1f6e;
      font-family: 'Syne', sans-serif;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .sip-chat-input::placeholder { color: rgba(91,79,255,0.35); }
    .sip-chat-input:focus {
      border-color: #5b4fff;
      box-shadow: 0 0 0 3px rgba(91,79,255,0.1);
    }
    .sip-chat-send {
      width: 40px; height: 40px; border-radius: 50%;
      background: linear-gradient(135deg, #5b4fff, #ff4fb8);
      border: none; color: white; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 3px 14px rgba(91,79,255,0.4);
      transition: transform 0.15s, box-shadow 0.15s, opacity 0.15s;
    }
    .sip-chat-send:hover {
      transform: scale(1.08);
      box-shadow: 0 4px 18px rgba(91,79,255,0.55);
    }
    .sip-chat-send:disabled { opacity: 0.45; cursor: not-allowed; transform: none; }

    /* ── Message bubbles ── */
    .sip-msg { max-width: 82%; display: flex; flex-direction: column; }
    .sip-msg.customer { align-self: flex-end; align-items: flex-end; }
    .sip-msg.agent { align-self: flex-start; align-items: flex-start; }

    .sip-msg-row { display: flex; align-items: flex-end; gap: 7px; }
    .sip-msg.customer .sip-msg-row { flex-direction: row-reverse; }

    .sip-msg-avatar {
      width: 26px; height: 26px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-size: 10px; font-weight: 700; flex-shrink: 0;
      letter-spacing: 0.02em;
    }
    .sip-msg.customer .sip-msg-avatar {
      background: linear-gradient(135deg, #5b4fff, #ff4fb8);
      color: white;
      box-shadow: 0 2px 8px rgba(91,79,255,0.4);
    }
    .sip-msg.agent .sip-msg-avatar {
      background: linear-gradient(135deg, #10b981, #06b6d4);
      color: white;
      box-shadow: 0 2px 8px rgba(16,185,129,0.35);
    }

    .sip-msg-bubble {
      padding: 10px 14px; border-radius: 18px; font-size: 13px; line-height: 1.55;
      word-break: break-word;
    }
    .sip-msg.customer .sip-msg-bubble {
      background: linear-gradient(135deg, #5b4fff 0%, #8b72ff 100%);
      color: white;
      border-bottom-right-radius: 5px;
      box-shadow: 0 3px 14px rgba(91,79,255,0.35);
    }
    .sip-msg.agent .sip-msg-bubble {
      background: rgba(255,255,255,0.75);
      backdrop-filter: blur(8px);
      color: #2d1f6e;
      border: 1px solid rgba(91,79,255,0.15);
      border-bottom-left-radius: 5px;
      box-shadow: 0 3px 12px rgba(0,0,0,0.07);
    }

    .sip-msg-name {
      font-size: 10px; font-weight: 700; margin-bottom: 4px;
      letter-spacing: 0.04em; text-transform: uppercase;
      font-family: 'JetBrains Mono', monospace;
    }
    .sip-msg.customer .sip-msg-name { color: #5b4fff; }
    .sip-msg.agent .sip-msg-name { color: #10b981; }

    .sip-msg-time {
      font-size: 9.5px; color: rgba(91,79,255,0.4); margin-top: 4px;
      font-family: 'JetBrains Mono', monospace;
    }
    .sip-msg.customer .sip-msg-time { text-align: right; }
    .sip-msg.agent .sip-msg-time { text-align: left; }

    /* ── Status messages ── */
    .sip-typing-indicator {
      font-size: 11.5px; color: rgba(91,79,255,0.6);
      padding: 4px 8px; font-style: italic;
      font-family: 'JetBrains Mono', monospace;
    }
    .sip-agent-joined {
      font-size: 11px; text-align: center;
      color: #10b981; padding: 5px 12px;
      background: rgba(16,185,129,0.08);
      border: 1px solid rgba(16,185,129,0.18);
      border-radius: 20px; align-self: center;
      font-family: 'JetBrains Mono', monospace;
    }
    .sip-offline-note {
      font-size: 11.5px; text-align: center;
      color: rgba(91,79,255,0.65); padding: 7px 14px;
      background: rgba(91,79,255,0.06);
      border: 1px solid rgba(91,79,255,0.12);
      border-radius: 12px; align-self: center;
      font-family: 'JetBrains Mono', monospace;
    }

    /* ── New conversation footer ── */
    .sip-chat-footer {
      text-align: center; padding: 7px 0 9px;
      background: rgba(255,255,255,0.35);
      border-top: 1px solid rgba(91,79,255,0.1);
    }
    #sip-end-chat {
      font-size: 11px; color: rgba(91,79,255,0.55);
      background: none; border: none; cursor: pointer;
      text-decoration: underline; font-family: 'JetBrains Mono', monospace;
      letter-spacing: 0.04em;
      transition: color 0.15s;
    }
    #sip-end-chat:hover { color: #ff4fb8; }
  `;
  shadow.appendChild(styleEl);

  // ── HTML Structure ────────────────────────────────────────────────────────

  const wrapper = document.createElement("div");
  wrapper.id = "sip-wrapper";
  wrapper.className = `pos-${POSITION === "bottom-left" ? "bl" : "br"}`;
  wrapper.style.setProperty("--theme", THEME);
  wrapper.style.setProperty("--theme-light", hexToAlpha(THEME, 0.1));

  wrapper.innerHTML = `
    <button id="sip-bubble" aria-label="Open support chat">
      <svg viewBox="0 0 24 24"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg>
    </button>

    <div id="sip-panel" role="dialog" aria-label="Support chat">
      <!-- Header -->
      <div class="sip-header">
        <div class="sip-header-avatar">💬</div>
        <div class="sip-header-info">
          <div class="sip-header-title" id="sip-title">Support</div>
          <div class="sip-header-subtitle" id="sip-subtitle">We usually reply within minutes</div>
        </div>
        <button class="sip-header-close" id="sip-close" aria-label="Close">✕</button>
      </div>

      <!-- Tabs -->
      <div class="sip-tabs" id="sip-tabs">
        <button class="sip-tab active" data-tab="message">💬 Message</button>
        <button class="sip-tab" data-tab="callback" id="sip-tab-callback">📞 Call Back</button>
        <button class="sip-tab" data-tab="callus" id="sip-tab-callus">📱 Call Us</button>
      </div>

      <!-- Body -->
      <div class="sip-body" id="sip-body">
        <!-- content injected by JS -->
      </div>
    </div>
  `;

  shadow.appendChild(wrapper);

  // ── DOM Refs ──────────────────────────────────────────────────────────────

  const bubble = shadow.getElementById("sip-bubble");
  const panel = shadow.getElementById("sip-panel");
  const closeBtn = shadow.getElementById("sip-close");
  const body = shadow.getElementById("sip-body");
  const tabs = shadow.querySelectorAll(".sip-tab");
  const titleEl = shadow.getElementById("sip-title");
  const subtitleEl = shadow.getElementById("sip-subtitle");

  let isOpen = false;

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  async function init() {
    if (COMPANY_SLUG) {
      try {
        const res = await fetch(`${API_BASE}/webhooks/widget-config/${COMPANY_SLUG}`);
        if (res.ok) {
          const data = await res.json();
          Object.assign(config, data);
          // data-phone on script tag always wins over API config
          if (PHONE_OVERRIDE) config.contact_phone = PHONE_OVERRIDE;
          // Apply config
          wrapper.style.setProperty("--theme", config.theme_color);
          wrapper.style.setProperty("--theme-light", hexToAlpha(config.theme_color, 0.1));
          titleEl.textContent = config.title || "Support";
          subtitleEl.textContent = config.greeting || "We usually reply within minutes";

          // Show/hide callback tab
          const callbackTab = shadow.getElementById("sip-tab-callback");
          if (!config.callback_enabled) callbackTab.style.display = "none";

          // Show/hide call us tab
          const callusTab = shadow.getElementById("sip-tab-callus");
          if (!config.contact_phone) callusTab.style.display = "none";
        }
      } catch (e) { /* use defaults */ }
    }

    // Show/hide call us tab based on final config (covers no-slug case too)
    const callusTab = shadow.getElementById("sip-tab-callus");
    if (!config.contact_phone) callusTab.style.display = "none";
    else callusTab.style.display = "";

    // Restore previous chat session if one exists (page refresh / navigation)
    if (loadSession()) {
      openLiveChat(ticketNumber);
    } else {
      renderTab("message");
    }
  }

  // ── Toggle ────────────────────────────────────────────────────────────────

  bubble.addEventListener("click", () => {
    isOpen = !isOpen;
    panel.classList.toggle("open", isOpen);
    bubble.innerHTML = isOpen
      ? `<svg viewBox="0 0 24 24" fill="white"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>`
      : `<svg viewBox="0 0 24 24"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg>`;
  });

  closeBtn.addEventListener("click", () => {
    isOpen = false;
    panel.classList.remove("open");
    bubble.innerHTML = `<svg viewBox="0 0 24 24"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg>`;
  });

  // ── Tabs ──────────────────────────────────────────────────────────────────

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const name = tab.dataset.tab;
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      renderTab(name);
    });
  });

  // ── Renderers ─────────────────────────────────────────────────────────────

  function renderTab(tab) {
    if (tab === "message") renderMessageForm();
    else if (tab === "callback") renderCallbackForm();
    else if (tab === "callus") renderCallUs();
  }

  function renderMessageForm() {
    body.className = "sip-body";
    body.innerHTML = `
      <div class="sip-field">
        <label class="sip-label">Your Name *</label>
        <input class="sip-input" id="f-name" type="text" placeholder="John Doe" autocomplete="name"/>
      </div>
      <div class="sip-field">
        <label class="sip-label">Email *</label>
        <input class="sip-input" id="f-email" type="email" placeholder="john@example.com" autocomplete="email"/>
      </div>
      <div class="sip-field">
        <label class="sip-label">Phone (optional)</label>
        <input class="sip-input" id="f-phone" type="tel" placeholder="+91 9876543210"/>
      </div>
      <div class="sip-field">
        <label class="sip-label">Subject *</label>
        <input class="sip-input" id="f-subject" type="text" placeholder="How can we help?"/>
      </div>
      <div class="sip-field">
        <label class="sip-label">Message *</label>
        <textarea class="sip-textarea" id="f-message" placeholder="Describe your issue..."></textarea>
      </div>
      <div class="sip-field">
        <label class="sip-label">Priority</label>
        <div class="sip-priority">
          <button class="sip-prio-btn" data-v="low">Low</button>
          <button class="sip-prio-btn selected" data-v="medium">Medium</button>
          <button class="sip-prio-btn" data-v="high">High</button>
        </div>
      </div>
      <div id="f-error" class="sip-error" style="display:none"></div>
      <button class="sip-submit" id="f-submit">Send Message →</button>
    `;

    // Priority selector
    let selectedPriority = "medium";
    body.querySelectorAll(".sip-prio-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        body.querySelectorAll(".sip-prio-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedPriority = btn.dataset.v;
      });
    });

    body.querySelector("#f-submit").addEventListener("click", async () => {
      const name = body.querySelector("#f-name").value.trim();
      const email = body.querySelector("#f-email").value.trim();
      const phone = body.querySelector("#f-phone").value.trim();
      const subject = body.querySelector("#f-subject").value.trim();
      const message = body.querySelector("#f-message").value.trim();
      const errEl = body.querySelector("#f-error");

      if (!name || !email || !subject || !message) {
        errEl.textContent = "Please fill in all required fields.";
        errEl.style.display = "block";
        return;
      }
      if (!isValidEmail(email)) {
        errEl.textContent = "Please enter a valid email address.";
        errEl.style.display = "block";
        return;
      }
      errEl.style.display = "none";

      const btn = body.querySelector("#f-submit");
      btn.disabled = true;
      btn.textContent = "Sending...";

      try {
        const res = await fetch(`${API_BASE}/webhooks/widget-ingest`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": COMPANY_KEY,
          },
          body: JSON.stringify({ customer_name: name, customer_email: email, customer_phone: phone || null, subject, message, priority: selectedPriority }),
        });

        if (!res.ok) throw new Error("Failed");
        const data = await res.json();
        customerName = name;
        ticketId = data.ticket_id;
        ticketNumber = data.ticket_number;
        saveSession();
        renderSuccess(data.ticket_number, "message");

        // Phase 3: open live chat if WebSocket supported
        if (ticketId) {
          setTimeout(() => openLiveChat(data.ticket_number), 1500);
        }
      } catch (e) {
        btn.disabled = false;
        btn.textContent = "Send Message →";
        errEl.textContent = "Something went wrong. Please try again.";
        errEl.style.display = "block";
      }
    });
  }

  function renderCallbackForm() {
    body.className = "sip-body";
    body.innerHTML = `
      <div class="sip-field">
        <label class="sip-label">Your Name *</label>
        <input class="sip-input" id="cb-name" type="text" placeholder="John Doe" autocomplete="name"/>
      </div>
      <div class="sip-field">
        <label class="sip-label">Phone Number *</label>
        <input class="sip-input" id="cb-phone" type="tel" placeholder="+91 9876543210"/>
      </div>
      <div class="sip-field">
        <label class="sip-label">Email (optional)</label>
        <input class="sip-input" id="cb-email" type="email" placeholder="john@example.com"/>
      </div>
      <div class="sip-field">
        <label class="sip-label">Preferred Time</label>
        <select class="sip-select" id="cb-time">
          <option value="">Any time</option>
          <option value="morning">Morning (9am – 12pm)</option>
          <option value="afternoon">Afternoon (12pm – 4pm)</option>
          <option value="evening">Evening (4pm – 7pm)</option>
        </select>
      </div>
      <div class="sip-field">
        <label class="sip-label">Reason (optional)</label>
        <input class="sip-input" id="cb-reason" type="text" placeholder="Brief reason for call..."/>
      </div>
      <div id="cb-error" class="sip-error" style="display:none"></div>
      <button class="sip-submit" id="cb-submit">Request Call Back →</button>
    `;

    body.querySelector("#cb-submit").addEventListener("click", async () => {
      const name = body.querySelector("#cb-name").value.trim();
      const phone = body.querySelector("#cb-phone").value.trim();
      const email = body.querySelector("#cb-email").value.trim();
      const time = body.querySelector("#cb-time").value;
      const reason = body.querySelector("#cb-reason").value.trim();
      const errEl = body.querySelector("#cb-error");

      if (!name || !phone) {
        errEl.textContent = "Name and phone number are required.";
        errEl.style.display = "block";
        return;
      }
      errEl.style.display = "none";

      const btn = body.querySelector("#cb-submit");
      btn.disabled = true;
      btn.textContent = "Requesting...";

      try {
        const res = await fetch(`${API_BASE}/webhooks/callback`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": COMPANY_KEY,
          },
          body: JSON.stringify({ customer_name: name, customer_phone: phone, customer_email: email || null, preferred_time: time || null, reason: reason || null }),
        });

        if (!res.ok) throw new Error("Failed");
        const data = await res.json();
        renderSuccess(data.ticket_number, "callback");
      } catch (e) {
        btn.disabled = false;
        btn.textContent = "Request Call Back →";
        errEl.textContent = "Something went wrong. Please try again.";
        errEl.style.display = "block";
      }
    });
  }

  function renderCallUs() {
    body.className = "sip-body";
    const phone = config.contact_phone || "";
    body.innerHTML = `
      <div class="sip-call-section">
        <p class="sip-call-greet">${escapeHtml(config.greeting)}</p>
        ${phone ? `
        <a href="tel:${escapeHtml(phone)}" class="sip-call-btn" id="direct-call">
          <div class="sip-call-icon">📞</div>
          <div class="sip-call-info">
            <div class="sip-call-label">Call Directly</div>
            <div class="sip-call-sublabel">${escapeHtml(phone)}</div>
          </div>
          <span class="sip-call-arrow">›</span>
        </a>
        ` : ""}
        ${config.callback_enabled ? `
        <button class="sip-call-btn" id="switch-to-callback">
          <div class="sip-call-icon">🕐</div>
          <div class="sip-call-info">
            <div class="sip-call-label">Request a Call Back</div>
            <div class="sip-call-sublabel">We'll call you at your preferred time</div>
          </div>
          <span class="sip-call-arrow">›</span>
        </button>
        ` : ""}
        <button class="sip-call-btn" id="switch-to-message">
          <div class="sip-call-icon">💬</div>
          <div class="sip-call-info">
            <div class="sip-call-label">Send a Message</div>
            <div class="sip-call-sublabel">We'll reply to your email</div>
          </div>
          <span class="sip-call-arrow">›</span>
        </button>
      </div>
    `;

    body.querySelector("#switch-to-message")?.addEventListener("click", () => {
      shadow.querySelector('[data-tab="message"]').click();
    });
    body.querySelector("#switch-to-callback")?.addEventListener("click", () => {
      shadow.querySelector('[data-tab="callback"]').click();
    });
  }

  function renderSuccess(ticketNum, type) {
    const isCallback = type === "callback";
    body.className = "sip-body";
    body.innerHTML = `
      <div class="sip-success">
        <div class="sip-success-icon">${isCallback ? "📞" : "✅"}</div>
        <div class="sip-success-title">${isCallback ? "Callback Requested!" : "Message Sent!"}</div>
        <div class="sip-success-sub">
          ${isCallback
            ? "An agent will call you at your preferred time."
            : "We received your message and will get back to you shortly."}
        </div>
        <div class="sip-ticket-badge">#${escapeHtml(ticketNum)}</div>
        <button class="sip-link-btn" id="sip-new-query">New Conversation</button>
      </div>
    `;
    body.querySelector("#sip-new-query").addEventListener("click", () => {
      clearSession();
      shadow.getElementById("sip-tabs").style.display = "";
      renderMessageForm();
      shadow.querySelectorAll(".sip-tab").forEach(t => t.classList.remove("active"));
      shadow.querySelector('[data-tab="message"]').classList.add("active");
    });
  }

  // ── Phase 3: Live Chat ─────────────────────────────────────────────────────

  function openLiveChat(tNum) {
    if (!ticketId) return;

    const wsProtocol = API_BASE.startsWith("https") ? "wss:" : "ws:";
    const wsBase = API_BASE.replace(/^https?:/, wsProtocol);
    const wsUrl = `${wsBase}/ws/chat/${ticketId}?sender_name=${encodeURIComponent(customerName || "Customer")}`;

    body.className = "sip-body chat-mode";

    // Connection status state
    body.innerHTML = `
      <div class="sip-chat-conn-bar" id="sip-conn-bar">
        <div class="sip-conn-line"></div>
        <span id="sip-conn-label">CONNECTING...</span>
        <div class="sip-conn-line"></div>
      </div>
      <div class="sip-chat-messages" id="sip-messages">
        <div class="sip-offline-note">Connecting to support... You can type while we connect.</div>
      </div>
      <div id="sip-typing-row" style="padding:4px 16px;min-height:20px;position:relative;z-index:1"></div>
      <div class="sip-chat-input-row">
        <input class="sip-chat-input" id="sip-chat-input" type="text" placeholder="Type a message..." />
        <button class="sip-chat-send" id="sip-chat-send" disabled>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="white"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
        </button>
      </div>
      <div class="sip-chat-footer">
        <button id="sip-end-chat">Start new conversation</button>
      </div>
    `;

    // Hide tabs in chat mode
    shadow.getElementById("sip-tabs").style.display = "none";
    subtitleEl.textContent = `#${tNum}`;

    body.querySelector("#sip-end-chat").addEventListener("click", () => {
      clearSession();
      shadow.getElementById("sip-tabs").style.display = "";
      subtitleEl.textContent = config.greeting || "We usually reply within minutes";
      renderMessageForm();
      shadow.querySelectorAll(".sip-tab").forEach(t => t.classList.remove("active"));
      shadow.querySelector('[data-tab="message"]').classList.add("active");
    });

    const messagesEl = body.querySelector("#sip-messages");
    const inputEl = body.querySelector("#sip-chat-input");
    const sendBtn = body.querySelector("#sip-chat-send");
    const typingEl = body.querySelector("#sip-typing-row");
    const connLabel = body.querySelector("#sip-conn-label");

    function setConnected(connected) {
      if (connLabel) {
        connLabel.textContent = connected ? "LIVE · CUSTOMER ←→ AGENT" : "RECONNECTING...";
        connLabel.style.color = connected ? "rgba(91,79,255,0.7)" : "rgba(255,79,184,0.65)";
      }
    }

    function getInitials(name) {
      if (!name) return "?";
      const parts = name.trim().split(/\s+/);
      return parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : name.slice(0, 2).toUpperCase();
    }

    function appendMessage(content, sender, senderName, time) {
      const isMe = sender === "customer";
      const div = document.createElement("div");
      div.className = `sip-msg ${sender}`;
      const displayName = isMe ? (customerName || "You") : (senderName || "Support Agent");
      const initials = getInitials(displayName);
      div.innerHTML = `
        <div class="sip-msg-name">${escapeHtml(isMe ? "You" : displayName)}</div>
        <div class="sip-msg-row">
          <div class="sip-msg-avatar">${escapeHtml(initials)}</div>
          <div class="sip-msg-bubble">${escapeHtml(content)}</div>
        </div>
        <div class="sip-msg-time">${formatTime(time)}</div>
      `;
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    try {
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        sendBtn.disabled = false;
        setConnected(true);
        messagesEl.querySelector(".sip-offline-note")?.remove();
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.type === "history") {
          messagesEl.innerHTML = "";
          if (data.messages.length === 0) {
            const note = document.createElement("div");
            note.className = "sip-offline-note";
            note.textContent = "An agent will join shortly.";
            messagesEl.appendChild(note);
          }
          data.messages.forEach(m => appendMessage(m.content, m.sender, m.sender_name, m.timestamp));
        } else if (data.type === "message") {
          appendMessage(data.content, data.sender, data.sender_name, data.timestamp);
          typingEl.textContent = "";
        } else if (data.type === "typing") {
          typingEl.innerHTML = `<span class="sip-typing-indicator">${escapeHtml(data.sender_name || "Support")} is typing…</span>`;
          clearTimeout(ws._typingTimeout);
          ws._typingTimeout = setTimeout(() => { typingEl.textContent = ""; }, 3000);
        } else if (data.type === "agent_joined") {
          const el = document.createElement("div");
          el.className = "sip-agent-joined";
          el.textContent = `${data.agent_name} joined the chat`;
          messagesEl.appendChild(el);
          messagesEl.scrollTop = messagesEl.scrollHeight;
        } else if (data.type === "agent_left") {
          const el = document.createElement("div");
          el.className = "sip-offline-note";
          el.textContent = "Agent disconnected. We'll follow up via email.";
          messagesEl.appendChild(el);
          messagesEl.scrollTop = messagesEl.scrollHeight;
        }
      };

      ws.onerror = () => {
        sendBtn.disabled = true;
        setConnected(false);
      };

      ws.onclose = () => {
        sendBtn.disabled = true;
        setConnected(false);

        // Show reconnecting notice
        const note = document.createElement("div");
        note.className = "sip-offline-note";
        note.id = "sip-reconnect-note";
        note.textContent = "Connection lost. Reconnecting...";
        messagesEl.appendChild(note);
        messagesEl.scrollTop = messagesEl.scrollHeight;

        // Auto-reconnect with backoff (max 30s)
        reconnectAttempts++;
        const delay = Math.min(3000 * reconnectAttempts, 30000);
        reconnectTimer = setTimeout(() => {
          const existing = messagesEl.querySelector("#sip-reconnect-note");
          if (existing) existing.remove();
          openLiveChat(tNum);
        }, delay);
      };

    } catch (e) {
      // WebSocket not available, stay on success screen
    }

    function sendMessage() {
      const text = inputEl.value.trim();
      if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ type: "message", content: text, sender: "customer" }));
      inputEl.value = "";
    }

    sendBtn.addEventListener("click", sendMessage);
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });

    inputEl.addEventListener("input", () => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "typing", sender: "customer" }));
      }
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function formatTime(iso) {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch { return ""; }
  }

  function hexToAlpha(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  // ── Boot ──────────────────────────────────────────────────────────────────
  init();

})();
