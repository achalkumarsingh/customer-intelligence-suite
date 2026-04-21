"use client";

import { useState } from "react";
import { AIModelConfig } from "@/types";
import ModelCard from "./ModelCard";
import { ArrowUp, ArrowDown } from "lucide-react";
import { settingsApi } from "@/lib/api";
import { useMutation } from "@tanstack/react-query";

interface ModelsListProps {
  models: AIModelConfig[];
  onModelsReordered: () => void;
}

export default function ModelsList({ models, onModelsReordered }: ModelsListProps) {
  const [localModels, setLocalModels] = useState<AIModelConfig[]>(models);

  const reorderMutation = useMutation({
    mutationFn: (data: Array<{ id: string; priority: number }>) => settingsApi.reorderModels(data),
    onSuccess: () => onModelsReordered(),
  });

  const swap = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= localModels.length) return;
    const next = [...localModels];
    [next[index], next[target]] = [next[target], next[index]];
    setLocalModels(next);
    reorderMutation.mutate(next.map((m, i) => ({ id: m.id, priority: i + 1 })));
  };

  return (
    <div className="flex flex-col gap-2">
      {localModels.map((model, index) => (
        <div key={model.id} className="flex items-start gap-2">
          {/* Reorder controls */}
          <div className="flex flex-col gap-1 pt-3 flex-shrink-0">
            <button
              onClick={() => swap(index, -1)}
              disabled={index === 0 || reorderMutation.isPending}
              className="w-6 h-6 rounded-lg flex items-center justify-center transition-all disabled:opacity-30"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                color: "var(--text-muted)",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
            >
              <ArrowUp size={11} />
            </button>
            <button
              onClick={() => swap(index, 1)}
              disabled={index === localModels.length - 1 || reorderMutation.isPending}
              className="w-6 h-6 rounded-lg flex items-center justify-center transition-all disabled:opacity-30"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                color: "var(--text-muted)",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
            >
              <ArrowDown size={11} />
            </button>
          </div>

          <div className="flex-1">
            <ModelCard model={model} priority={index + 1} />
          </div>
        </div>
      ))}
    </div>
  );
}
