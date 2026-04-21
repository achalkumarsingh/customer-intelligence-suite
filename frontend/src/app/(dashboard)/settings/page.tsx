"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { settingsApi } from "@/lib/api";
import { AIModelConfig, PlatformSettings } from "@/types";
import ModelsList from "./components/ModelsList";
import AddModelModal from "./components/AddModelModal";
import PlatformSettingsPanel from "./components/PlatformSettingsPanel";
import { AlertCircle, Loader2, Plus, Cpu } from "lucide-react";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);

  const { data: models = [], isLoading: modelsLoading } = useQuery({
    queryKey: ["models"],
    queryFn: () => settingsApi.listModels().then((res) => res.data as AIModelConfig[]),
  });

  const { data: platformSettings } = useQuery({
    queryKey: ["platformSettings"],
    queryFn: () => settingsApi.getPlatformSettings().then((res) => res.data as PlatformSettings),
  });

  const createModelMutation = useMutation({
    mutationFn: (data: unknown) => settingsApi.createModel(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["models"] });
      setShowAddModal(false);
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (data: PlatformSettings) => settingsApi.updatePlatformSettings(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["platformSettings"] }),
  });

  if (modelsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={22} className="animate-spin" style={{ color: "var(--indigo)" }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 w-full max-w-4xl">
      {/* AI Models */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-5"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.2)" }}
            >
              <Cpu size={16} style={{ color: "var(--indigo)" }} />
            </div>
            <div>
              <h2 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                AI Models
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                Models are tried in priority order with automatic failover
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <Plus size={13} />
            Add Model
          </button>
        </div>

        {models.length === 0 ? (
          <div
            className="flex items-start gap-3 p-4 rounded-xl"
            style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)" }}
          >
            <AlertCircle size={15} style={{ color: "var(--amber)", flexShrink: 0, marginTop: 1 }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: "var(--amber)" }}>
                No models configured
              </p>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                Add at least one AI model to enable AI features.
              </p>
            </div>
          </div>
        ) : (
          <ModelsList
            models={models}
            onModelsReordered={() => queryClient.invalidateQueries({ queryKey: ["models"] })}
          />
        )}
      </motion.div>

      {/* Platform settings */}
      {platformSettings && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
        >
          <PlatformSettingsPanel
            initialSettings={platformSettings}
            onSave={(s) => updateSettingsMutation.mutate(s)}
            isLoading={updateSettingsMutation.isPending}
          />
        </motion.div>
      )}

      {showAddModal && (
        <AddModelModal
          onClose={() => setShowAddModal(false)}
          onSubmit={(data) => createModelMutation.mutate(data)}
          isLoading={createModelMutation.isPending}
        />
      )}
    </div>
  );
}
