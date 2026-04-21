import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatScore(score: number): string {
  return score.toFixed(1);
}

export function getRiskColor(level: string): string {
  const map: Record<string, string> = {
    low: "#10B981",
    medium: "#F59E0B",
    high: "#EF4444",
    critical: "#FF3D71",
    warning: "#F59E0B",
    breached: "#EF4444",
  };
  return map[level?.toLowerCase()] ?? "#94A3B8";
}

export function getRiskClass(level: string): string {
  const map: Record<string, string> = {
    low: "risk-low",
    medium: "risk-medium",
    high: "risk-high",
    critical: "risk-critical",
    warning: "risk-medium",
    breached: "risk-high",
  };
  return map[level?.toLowerCase()] ?? "";
}

export function getScoreColor(score: number): string {
  if (score >= 85) return "#10B981";
  if (score >= 70) return "#6366F1";
  if (score >= 55) return "#F59E0B";
  return "#EF4444";
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeAgo(dateStr: string): string {
  if (!dateStr) return "—";
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;

  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function truncate(str: string, len = 60): string {
  if (!str) return "";
  return str.length > len ? str.slice(0, len) + "…" : str;
}

export function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, " ");
}

export function sentimentEmoji(sentiment: string): string {
  const map: Record<string, string> = {
    very_positive: "😄",
    positive: "🙂",
    neutral: "😐",
    negative: "😞",
    very_negative: "😠",
  };
  return map[sentiment] ?? "😐";
}

export function channelIcon(channel: string): string {
  const map: Record<string, string> = {
    email: "📧",
    chat: "💬",
    phone: "📞",
    social: "📱",
    web_form: "🌐",
  };
  return map[channel] ?? "📋";
}

export function priorityColor(priority: string): string {
  const map: Record<string, string> = {
    low: "#10B981",
    medium: "#6366F1",
    high: "#F59E0B",
    critical: "#EF4444",
  };
  return map[priority?.toLowerCase()] ?? "#94A3B8";
}
