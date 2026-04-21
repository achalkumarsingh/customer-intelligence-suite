"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Phone, PhoneCall, Loader2, X } from "lucide-react";
import { callsApi } from "@/lib/api";
import { useUIStore } from "@/store/uiStore";
import { toast } from "@/store/toastStore";

const CALL_TYPES = [
  { value: "support", label: "Support" },
  { value: "technical", label: "Technical" },
  { value: "complaints", label: "Complaints" },
  { value: "retention", label: "Retention" },
  { value: "billing", label: "Billing" },
];

/** Real Twilio CallSid (required for status + recording webhooks). Avoid fake CA_* placeholders. */
function waitForOutgoingCallSid(
  call: import("@twilio/voice-sdk").Call,
  timeoutMs = 20000
): Promise<string> {
  const readSid = (): string | undefined =>
    call.parameters?.CallSid ||
    (typeof call.outboundConnectionId === "string" ? call.outboundConnectionId : undefined);
  const immediate = readSid();
  if (immediate) return Promise.resolve(immediate);
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => {
      call.removeListener("accept", onAccept);
      reject(new Error("Timed out waiting for Twilio CallSid"));
    }, timeoutMs);
    const onAccept = () => {
      window.clearTimeout(t);
      call.removeListener("accept", onAccept);
      const sid = readSid();
      if (sid) resolve(sid);
      else reject(new Error("Call accepted but CallSid is missing"));
    };
    call.on("accept", onAccept);
    const late = readSid();
    if (late) {
      window.clearTimeout(t);
      call.removeListener("accept", onAccept);
      resolve(late);
    }
  });
}

export function SoftphoneWidget() {
  const { activeCall, setActiveCall } = useUIStore();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tokenInfo, setTokenInfo] = useState<{ token: string; identity: string } | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [phone, setPhone] = useState("");
  const [callType, setCallType] = useState("support");
  const deviceRef = useRef<{ disconnect: () => void; mute: (v: boolean) => void } | null>(null);
  const twilioDeviceRef = useRef<import("@twilio/voice-sdk").Device | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await callsApi.getTwilioToken();
        if (!cancelled) setTokenInfo(r.data);
      } catch {
        if (!cancelled) setTokenInfo(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isMock = tokenInfo?.token?.startsWith("mock_") ?? true;

  const startCall = useCallback(async () => {
    if (!customerId.trim() || !phone.trim()) {
      toast.error("Missing fields", "Enter customer ID and phone number.");
      return;
    }
    setLoading(true);
    deviceRef.current = null;
    try {
      const dialRes = await callsApi.dial({
        customer_id: customerId.trim(),
        customer_phone: phone.trim(),
        call_type: callType,
      });
      const created = dialRes.data as {
        id: string;
        call_reference: string;
        customer_name?: string;
      };

      if (isMock || !tokenInfo?.token) {
        await callsApi.linkSid(created.id, `CA_mock_${Date.now()}`);
        const noop = () => {};
        deviceRef.current = { disconnect: noop, mute: noop };
        setActiveCall({
          callId: created.id,
          callReference: created.call_reference,
          customerName: created.customer_name || "Customer",
          customerPhone: phone.trim(),
          startTime: Date.now(),
          isMuted: false,
          isOnHold: false,
          twilioConnection: deviceRef.current,
        });
        toast.success("Mock call started", "Simulated connection — Twilio SDK not used.");
        setOpen(false);
        return;
      }

      const { Device } = await import("@twilio/voice-sdk");
      if (!twilioDeviceRef.current) {
        twilioDeviceRef.current = new Device(tokenInfo.token, { logLevel: "error" });
        await twilioDeviceRef.current.register();
      }
      const device = twilioDeviceRef.current;
      const conn = await device.connect({ params: { To: phone.trim() } });
      const sid = await waitForOutgoingCallSid(conn);
      await callsApi.linkSid(created.id, sid);

      const twilioConn = conn as { disconnect: () => void; mute?: (v: boolean) => void };
      deviceRef.current = {
        disconnect: () => twilioConn.disconnect(),
        mute: (v: boolean) => twilioConn.mute?.(v),
      };

      setActiveCall({
        callId: created.id,
        callReference: created.call_reference,
        customerName: created.customer_name || "Customer",
        customerPhone: phone.trim(),
        startTime: Date.now(),
        isMuted: false,
        isOnHold: false,
        twilioConnection: deviceRef.current,
      });
      toast.success("Call connected", created.call_reference);
      setOpen(false);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Connection failed";
      toast.error("Call failed", msg);
    } finally {
      setLoading(false);
    }
  }, [customerId, phone, callType, isMock, tokenInfo, setActiveCall]);

  if (activeCall) return null;

  return (
    <>
      <motion.button
        type="button"
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-transform"
        style={{
          background: "var(--indigo)",
          color: "#fff",
          boxShadow: "0 8px 32px rgba(99,102,241,0.35)",
        }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(true)}
        aria-label="Open softphone"
      >
        <Phone size={22} />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed bottom-24 right-6 z-50 w-[320px]"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
          >
            <div
              className="glass-card overflow-hidden p-4"
              style={{ border: "1px solid var(--border)" }}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PhoneCall size={18} style={{ color: "var(--indigo)" }} />
                  <span className="font-jakarta text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    Softphone
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                    style={{
                      background: isMock ? "rgba(245,158,11,0.15)" : "rgba(16,185,129,0.15)",
                      color: isMock ? "var(--amber)" : "var(--emerald)",
                    }}
                  >
                    {isMock ? "Mock" : "Live"}
                  </span>
                  <button type="button" className="btn-ghost p-1" onClick={() => setOpen(false)} aria-label="Close">
                    <X size={16} />
                  </button>
                </div>
              </div>

              <label
                className="mb-1 block text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: "var(--text-muted)" }}
              >
                Customer ID (UUID)
              </label>
              <input
                className="nx-input mb-2 w-full text-xs"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                placeholder="00000000-0000-0000-0000-000000000000"
              />

              <label
                className="mb-1 block text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: "var(--text-muted)" }}
              >
                Phone number
              </label>
              <input
                className="nx-input mb-2 w-full text-xs"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+15551234567"
                onKeyDown={(e) => e.key === "Enter" && startCall()}
              />

              <label
                className="mb-1 block text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: "var(--text-muted)" }}
              >
                Call type
              </label>
              <select className="nx-input mb-3 w-full text-xs" value={callType} onChange={(e) => setCallType(e.target.value)}>
                {CALL_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-sm font-semibold disabled:opacity-50"
                disabled={loading}
                onClick={startCall}
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <Phone size={18} />}
                {loading ? "Connecting…" : "Dial"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
