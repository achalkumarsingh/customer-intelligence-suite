"use client";

import { useState } from "react";
import { PlatformSettings } from "@/types";
import { Save, Loader2, Shield, Clock, Lock, Info } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

interface Props {
  initialSettings: PlatformSettings;
  onSave: (settings: PlatformSettings) => void;
  isLoading: boolean;
}

export default function PlatformSettingsPanel({ initialSettings, onSave, isLoading }: Props) {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "admin";
  const [settings, setSettings] = useState<PlatformSettings>(initialSettings);
  const [hasChanges, setHasChanges] = useState(false);

  const handleChange = (key: keyof PlatformSettings, value: unknown) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  return (
    <div className="glass-card p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center gap-3 pb-4" style={{ borderBottom: "1px solid var(--border)" }}>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.2)" }}
        >
          <Shield size={16} style={{ color: "var(--indigo)" }} />
        </div>
        <div>
          <h2 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
            Platform Settings
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
            Configure global security, privacy, and SLA policies
          </p>
        </div>
      </div>

      {/* Read-only notice */}
      {!isAdmin && (
        <div
          className="flex items-center gap-2 p-3 rounded-xl text-xs"
          style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)" }}
        >
          <Lock size={12} style={{ color: "var(--indigo)" }} />
          <span style={{ color: "var(--text-secondary)" }}>
            Viewing in read-only mode — only admins can modify settings.
          </span>
        </div>
      )}

      {/* PII Detection */}
      <div
        className="flex items-center justify-between p-4 rounded-xl"
        style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
            style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)" }}
          >
            <Lock size={14} style={{ color: "var(--amber)" }} />
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              PII Detection & Masking
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Auto-detect and mask emails, phone numbers, SSNs, and credit card numbers
            </p>
          </div>
        </div>

        {isAdmin ? (
          <div
            className="flex items-center gap-2 flex-shrink-0 ml-4 cursor-pointer"
            onClick={() => handleChange("pii_detection_enabled", !settings.pii_detection_enabled)}
          >
            <div
              className="relative w-10 h-5 rounded-full"
              style={{
                background: settings.pii_detection_enabled ? "var(--emerald)" : "var(--border)",
                transition: "background 0.2s",
              }}
            >
              <div
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white"
                style={{
                  left: settings.pii_detection_enabled ? "calc(100% - 18px)" : "2px",
                  transition: "left 0.2s",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                }}
              />
            </div>
            <span
              className="text-xs font-semibold"
              style={{ color: settings.pii_detection_enabled ? "var(--emerald)" : "var(--text-muted)" }}
            >
              {settings.pii_detection_enabled ? "Enabled" : "Disabled"}
            </span>
          </div>
        ) : (
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0"
            style={{
              background: settings.pii_detection_enabled ? "rgba(16,185,129,0.1)" : "rgba(71,85,105,0.2)",
              color: settings.pii_detection_enabled ? "var(--emerald)" : "var(--text-muted)",
              border: `1px solid ${settings.pii_detection_enabled ? "rgba(16,185,129,0.3)" : "var(--border)"}`,
            }}
          >
            {settings.pii_detection_enabled ? "Enabled" : "Disabled"}
          </span>
        )}
      </div>

      {/* SLA Configuration */}
      <div
        className="p-4 rounded-xl flex flex-col gap-4"
        style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
      >
        <div className="flex items-center gap-2">
          <Clock size={14} style={{ color: "var(--sky)" }} />
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            SLA Thresholds
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--amber)" }}>
              Warning threshold
            </label>
            {isAdmin ? (
              <div className="relative">
                <input
                  type="number"
                  value={settings.sla_warning_hours}
                  onChange={(e) => handleChange("sla_warning_hours", parseInt(e.target.value))}
                  min="1" max="168"
                  className="nx-input pr-10 text-sm"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--text-muted)" }}>
                  hrs
                </span>
              </div>
            ) : (
              <div
                className="px-3 py-2 rounded-xl text-sm font-mono font-semibold"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--amber)" }}
              >
                {settings.sla_warning_hours}h
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--crimson)" }}>
              Critical threshold
            </label>
            {isAdmin ? (
              <div className="relative">
                <input
                  type="number"
                  value={settings.sla_critical_hours}
                  onChange={(e) => handleChange("sla_critical_hours", parseInt(e.target.value))}
                  min="1" max="24"
                  className="nx-input pr-10 text-sm"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--text-muted)" }}>
                  hrs
                </span>
              </div>
            ) : (
              <div
                className="px-3 py-2 rounded-xl text-sm font-mono font-semibold"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--crimson)" }}
              >
                {settings.sla_critical_hours}h
              </div>
            )}
          </div>
        </div>

        <div
          className="flex items-start gap-2 p-3 rounded-lg text-xs"
          style={{ background: "rgba(56,189,248,0.06)", border: "1px solid rgba(56,189,248,0.15)" }}
        >
          <Info size={12} style={{ color: "var(--sky)", flexShrink: 0, marginTop: 1 }} />
          <span style={{ color: "var(--text-secondary)" }}>
            Warning threshold should be higher than critical. Example: Warning = 20h, Critical = 4h.
          </span>
        </div>
      </div>

      {/* Save */}
      {isAdmin && (
        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={() => { onSave(settings); setHasChanges(false); }}
            disabled={!hasChanges || isLoading}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
            style={hasChanges ? { background: "var(--emerald)" } : {}}
          >
            {isLoading ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            {isLoading ? "Saving..." : "Save Settings"}
          </button>
          {hasChanges && (
            <span className="text-xs font-semibold" style={{ color: "var(--amber)" }}>
              Unsaved changes
            </span>
          )}
        </div>
      )}
    </div>
  );
}
