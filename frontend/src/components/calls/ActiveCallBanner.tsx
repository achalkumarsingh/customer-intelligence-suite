"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PhoneOff, Mic, MicOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "@/store/uiStore";
import { toast } from "@/store/toastStore";

function formatBannerDuration(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function ActiveCallBanner() {
  const { activeCall, updateActiveCall, clearActiveCall } = useUIStore();
  const queryClient = useQueryClient();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!activeCall) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [activeCall]);

  void tick;

  const hangUp = () => {
    const dur = activeCall ? Date.now() - activeCall.startTime : 0;
    const c = activeCall?.twilioConnection as { disconnect?: () => void } | null;
    c?.disconnect?.();
    clearActiveCall();
    toast.success("Call ended", `Duration ${formatBannerDuration(dur)}`);
    queryClient.invalidateQueries({ queryKey: ["calls"] });
    if (activeCall?.callId) {
      queryClient.invalidateQueries({ queryKey: ["call", activeCall.callId] });
    }
  };

  const toggleMute = () => {
    if (!activeCall?.twilioConnection) return;
    const conn = activeCall.twilioConnection as { mute?: (v: boolean) => void };
    const next = !activeCall.isMuted;
    conn.mute?.(next);
    updateActiveCall({ isMuted: next });
  };

  return (
    <AnimatePresence>
      {activeCall && (
        <motion.div
          className="flex w-full shrink-0 items-center justify-between gap-4 px-4 py-2 shadow-lg z-[60]"
          style={{ background: "var(--indigo)", color: "#fff" }}
          initial={{ y: -48 }}
          animate={{ y: 0 }}
          exit={{ y: -48 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="live-dot shrink-0" />
            <div className="min-w-0">
              <p className="truncate font-jakarta text-sm font-bold">{activeCall.customerName}</p>
              <p className="truncate font-mono text-xs opacity-90">{activeCall.customerPhone}</p>
            </div>
          </div>
          <div className="font-mono text-sm font-bold tabular-nums">
            {formatBannerDuration(Date.now() - activeCall.startTime)}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-opacity hover:opacity-90"
              style={{
                background: activeCall.isMuted ? "var(--crimson)" : "rgba(255,255,255,0.2)",
              }}
              onClick={toggleMute}
              aria-label={activeCall.isMuted ? "Unmute" : "Mute"}
            >
              {activeCall.isMuted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <button
              type="button"
              className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold"
              style={{ background: "var(--crimson)", color: "#fff" }}
              onClick={hangUp}
            >
              <PhoneOff size={16} />
              Hang up
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
