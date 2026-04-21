"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Plus, RefreshCw, ChevronDown, Grid3x3, List,
  ExternalLink, Clock, Zap,
} from "lucide-react";
import Link from "next/link";
import { ticketsApi } from "@/lib/api";
import {
  timeAgo, channelIcon, capitalize, truncate, priorityColor,
} from "@/lib/utils";
import type { Ticket } from "@/types";

const STATUS_OPTIONS = ["", "open", "in_progress", "escalated", "resolved", "closed"];
const PRIORITY_OPTIONS = ["", "low", "medium", "high", "critical"];

type ViewMode = "card" | "table";

export default function TicketsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>("card");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["tickets", { status, priority, page }],
    queryFn: () =>
      ticketsApi.list({ status: status || undefined, priority: priority || undefined, page, page_size: 20 })
        .then((r) => r.data),
  });

  const tickets: Ticket[] = data?.items ?? [];
  const total: number = data?.total ?? 0;

  const filtered = search
    ? tickets.filter(
        (t) =>
          t.subject.toLowerCase().includes(search.toLowerCase()) ||
          t.ticket_number.toLowerCase().includes(search.toLowerCase())
      )
    : tickets;

  const expandedTicket = expandedId ? filtered.find((t) => t.id === expandedId) ?? null : null;

  const getSentimentEmoji = (sentiment?: string) => {
    const emojis: Record<string, string> = {
      positive: "😊",
      negative: "😞",
      neutral: "😐",
      angry: "😠",
      frustrated: "😤",
    };
    return emojis[sentiment?.toLowerCase() || "neutral"] || "😐";
  };

  const getSentimentColor = (sentiment?: string) => {
    const colors: Record<string, string> = {
      positive: "#10B981",
      negative: "#EF4444",
      neutral: "#6B7280",
      angry: "#DC2626",
      frustrated: "#F59E0B",
    };
    return colors[sentiment?.toLowerCase() || "neutral"] || "#6B7280";
  };

  const getRiskColor = (risk?: number) => {
    if (!risk) return "var(--emerald)";
    if (risk > 0.7) return "var(--crimson)";
    if (risk > 0.4) return "var(--amber)";
    return "var(--emerald)";
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} />
          <input
            className="nx-input pl-9"
            placeholder='Search tickets… e.g. "refund issue"'
            value={search}
            onChange={(e) => { setSearch(e.target.value); setExpandedId(null); }}
          />
        </div>

        {/* Status filter */}
        <select
          className="nx-input"
          style={{ width: "auto", paddingRight: 32 }}
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
        >
          <option value="">All Status</option>
          {STATUS_OPTIONS.slice(1).map((s) => (
            <option key={s} value={s}>{capitalize(s)}</option>
          ))}
        </select>

        {/* Priority filter */}
        <select
          className="nx-input"
          style={{ width: "auto", paddingRight: 32 }}
          value={priority}
          onChange={(e) => { setPriority(e.target.value); setPage(1); }}
        >
          <option value="">All Priority</option>
          {PRIORITY_OPTIONS.slice(1).map((p) => (
            <option key={p} value={p}>{capitalize(p)}</option>
          ))}
        </select>

        <button onClick={() => refetch()} className="btn-ghost flex items-center gap-2 py-2.5 px-4">
          <RefreshCw size={13} />
        </button>

        {/* View Toggle */}
        <div className="flex gap-1 p-1 rounded-lg" style={{ background: "var(--bg-elevated)" }}>
          <button
            onClick={() => setViewMode("card")}
            className="p-2 rounded-md transition-all"
            style={{
              background: viewMode === "card" ? "var(--indigo)" : "transparent",
              color: viewMode === "card" ? "white" : "var(--text-muted)",
            }}
          >
            <Grid3x3 size={14} />
          </button>
          <button
            onClick={() => setViewMode("table")}
            className="p-2 rounded-md transition-all"
            style={{
              background: viewMode === "table" ? "var(--indigo)" : "transparent",
              color: viewMode === "table" ? "white" : "var(--text-muted)",
            }}
          >
            <List size={14} />
          </button>
        </div>

        <Link href="/tickets/new">
          <button className="btn-primary flex items-center gap-2 py-2.5 px-4 text-sm">
            <Plus size={14} /> New Ticket
          </button>
        </Link>
      </div>

      {/* Count */}
      <div className="flex items-center gap-2">
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Showing <span style={{ color: "var(--text-primary)" }}>{filtered.length}</span> of{" "}
          <span style={{ color: "var(--text-primary)" }}>{total}</span> tickets
        </p>
      </div>

      {/* Card View */}
      {viewMode === "card" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence>
              {isLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <motion.div
                      key={`skeleton-${i}`}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="skeleton h-64 rounded-2xl"
                    />
                  ))
                : filtered.map((ticket, i) => (
                    <motion.div
                      key={ticket.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="group cursor-pointer"
                    >
                      <motion.div
                        animate={{
                          opacity: expandedId && expandedId !== ticket.id ? 0.45 : 1,
                          scale: expandedId && expandedId !== ticket.id ? 0.98 : 1,
                        }}
                        transition={{ duration: 0.3 }}
                        className="glass-card p-5 h-full flex flex-col gap-3 transition-all duration-250 hover:scale-102"
                        style={{
                          background: "rgba(255,255,255,0.03)",
                          backdropFilter: "blur(20px)",
                          border: "1px solid rgba(255,255,255,0.08)",
                          borderRadius: "18px",
                          boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
                        }}
                      >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-sm leading-tight truncate" style={{ color: "var(--text-primary)" }}>
                              {ticket.subject}
                            </h3>
                            <p className="text-xs font-mono mt-1" style={{ color: "var(--text-muted)" }}>
                              #{ticket.ticket_number}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span
                              className="badge text-xs"
                              style={{
                                color: priorityColor(ticket.priority),
                                borderColor: priorityColor(ticket.priority) + "40",
                                background: priorityColor(ticket.priority) + "10",
                              }}
                            >
                              {capitalize(ticket.priority)}
                            </span>
                            <span
                              className="badge text-xs"
                              style={{
                                color: ticket.status === "escalated" ? "var(--crimson)"
                                     : ticket.status === "resolved" ? "var(--emerald)"
                                     : "var(--text-secondary)",
                                borderColor: ticket.status === "escalated" ? "rgba(239,68,68,0.3)"
                                          : ticket.status === "resolved" ? "rgba(16,185,129,0.3)"
                                          : "rgba(107,113,128,0.3)",
                                background: ticket.status === "escalated" ? "rgba(239,68,68,0.1)"
                                         : ticket.status === "resolved" ? "rgba(16,185,129,0.1)"
                                         : "rgba(107,113,128,0.1)",
                              }}
                            >
                              {capitalize(ticket.status)}
                            </span>
                          </div>
                        </div>

                        {/* Body */}
                        <div className="flex flex-col gap-2.5 flex-1">
                          {/* Channel */}
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{channelIcon(ticket.channel)}</span>
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                              {capitalize(ticket.channel)}
                            </span>
                          </div>

                          {/* Intent Chip */}
                          {ticket.detected_intent && (
                            <div
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs w-fit"
                              style={{ background: "rgba(99,102,241,0.15)", color: "var(--indigo)" }}
                            >
                              <Zap size={10} />
                              <span>{capitalize(ticket.detected_intent)}</span>
                            </div>
                          )}

                          {/* Escalation Risk Bar */}
                          {ticket.escalation_risk !== undefined && ticket.escalation_risk !== null && (
                            <div className="flex items-center gap-2">
                              <div
                                className="h-1.5 flex-1 rounded-full overflow-hidden"
                                style={{ background: "var(--bg-elevated)" }}
                              >
                                <motion.div
                                  className="h-full rounded-full"
                                  initial={{ width: 0 }}
                                  animate={{ width: `${ticket.escalation_risk * 100}%` }}
                                  transition={{ duration: 0.6 }}
                                  style={{ background: getRiskColor(ticket.escalation_risk) }}
                                />
                              </div>
                              <span className="text-xs font-semibold" style={{ color: getRiskColor(ticket.escalation_risk), minWidth: 32 }}>
                                {(ticket.escalation_risk * 100).toFixed(0)}%
                              </span>
                            </div>
                          )}

                          {/* Sentiment Indicator */}
                          {ticket.sentiment && (
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{getSentimentEmoji(ticket.sentiment)}</span>
                              <span className="text-xs" style={{ color: getSentimentColor(ticket.sentiment) }}>
                                {capitalize(ticket.sentiment)}
                              </span>
                            </div>
                          )}

                          {/* Created Time */}
                          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                            <Clock size={12} />
                            <span>{timeAgo(ticket.created_at)}</span>
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                          <Link href={`/tickets/${ticket.id}`} className="flex-1">
                            <button className="btn-primary w-full text-xs py-2 flex items-center justify-center gap-1.5">
                              <ExternalLink size={12} />
                              Open Ticket
                            </button>
                          </Link>
                          <button
                            className="btn-ghost p-2 rounded-lg"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedId(expandedId === ticket.id ? null : ticket.id);
                            }}
                          >
                            <ChevronDown
                              size={14}
                              style={{
                                transform: expandedId === ticket.id ? "rotate(180deg)" : "rotate(0deg)",
                                transition: "transform 250ms ease",
                              }}
                            />
                          </button>
                        </div>
                      </motion.div>
                    </motion.div>
                  ))}
            </AnimatePresence>
          </div>

          {/* Expanded Details Modal — fixed scrim + solid glass card */}
          <AnimatePresence>
            {expandedId && (
              <>
                {/* Full-screen dark scrim — dims the page without blurring it */}
                <motion.div
                  key="scrim"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-40 modal-scrim"
                  style={{ background: "rgba(0, 0, 0, 0.6)" }}
                  onClick={() => setExpandedId(null)}
                />

                {/* Modal card — centered, solid enough for clear text */}
                <motion.div
                  key="modal"
                  initial={{ opacity: 0, scale: 0.93, y: 24 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.93, y: 24 }}
                  transition={{ duration: 0.22, type: "spring", stiffness: 300, damping: 30 }}
                  className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md px-4"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="p-7 max-h-[85vh] overflow-y-auto modal-card"
                    style={{
                      background: "rgba(15, 15, 25, 0.93)",
                      backdropFilter: "blur(12px)",
                      WebkitBackdropFilter: "blur(12px)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "20px",
                      boxShadow:
                        "0 32px 64px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.04), inset 0 1px 0 rgba(255,255,255,0.08)",
                    }}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-4 mb-5">
                      <div className="flex-1 min-w-0">
                        <h2 className="font-semibold text-lg leading-tight" style={{ color: "var(--text-primary)" }}>
                          {expandedTicket?.subject}
                        </h2>
                        <p className="text-xs font-mono mt-2" style={{ color: "var(--text-muted)" }}>
                          #{expandedTicket?.ticket_number}
                        </p>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setExpandedId(null)}
                        className="btn-ghost p-2 rounded-lg flex-shrink-0"
                        style={{
                          background: "rgba(255,255,255,0.06)",
                          border: "1px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        <ChevronDown
                          size={18}
                          style={{
                            transform: "rotate(180deg)",
                            transition: "transform 250ms ease",
                          }}
                        />
                      </motion.button>
                    </div>

                    {/* Divider */}
                    <div
                      className="mb-5"
                      style={{
                        height: "1px",
                        background:
                          "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0) 100%)",
                      }}
                    />

                    {/* Content */}
                    <div className="flex flex-col gap-5">
                      {/* Description */}
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 }}
                      >
                        <p className="text-xs font-semibold mb-2.5 uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                          Description
                        </p>
                        <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                          {expandedTicket?.description}
                        </p>
                      </motion.div>

                      {/* SLA Deadline */}
                      {expandedTicket?.sla_deadline && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.1 }}
                          className="p-3 rounded-lg"
                          style={{
                            background: "rgba(245,158,11,0.12)",
                            border: "1px solid rgba(245,158,11,0.25)",
                          }}
                        >
                          <p className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                            SLA Deadline
                          </p>
                          <p className="text-sm font-medium" style={{ color: "var(--amber)" }}>
                            {new Date(expandedTicket?.sla_deadline || "").toLocaleString()}
                          </p>
                        </motion.div>
                      )}

                      {/* Intent Summary */}
                      {expandedTicket?.detected_intent && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.15 }}
                          className="p-3 rounded-lg"
                          style={{
                            background: "rgba(99,102,241,0.12)",
                            border: "1px solid rgba(99,102,241,0.25)",
                          }}
                        >
                          <p className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                            Detected Intent
                          </p>
                          <p className="text-sm font-medium" style={{ color: "var(--indigo)" }}>
                            {capitalize(expandedTicket?.detected_intent || "")}
                          </p>
                        </motion.div>
                      )}

                      {/* Action Button */}
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="pt-2"
                      >
                        <Link href={`/tickets/${expandedId}`} className="w-full block">
                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="btn-primary w-full text-sm py-3 flex items-center justify-center gap-2 font-semibold"
                          >
                            <Zap size={16} />
                            Full Analysis
                          </motion.button>
                        </Link>
                      </motion.div>
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Table View */}
      {viewMode === "table" && (
        <div className="glass-card overflow-hidden">
          <table className="nx-table w-full">
            <thead>
              <tr>
                <th className="text-left">Ticket</th>
                <th className="text-left">Channel</th>
                <th className="text-left">Priority</th>
                <th className="text-left">Status</th>
                <th className="text-left">Escalation Risk</th>
                <th className="text-left">Created</th>
                <th className="text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 7 }).map((_, j) => (
                        <td key={j}>
                          <div className="skeleton h-5 rounded-lg" style={{ width: j === 0 ? 200 : 80 }} />
                        </td>
                      ))}
                    </tr>
                  ))
                : filtered.map((ticket) => (
                    <React.Fragment key={ticket.id}>
                      <motion.tr
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        style={{ cursor: "pointer" }}
                        onClick={() => setExpandedId(expandedId === ticket.id ? null : ticket.id)}
                      >
                        <td>
                          <div>
                            <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
                              {truncate(ticket.subject, 45)}
                            </p>
                            <p className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
                              #{ticket.ticket_number}
                            </p>
                          </div>
                        </td>
                        <td>
                          <span className="text-lg">{channelIcon(ticket.channel)}</span>
                        </td>
                        <td>
                          <span
                            className="badge"
                            style={{ color: priorityColor(ticket.priority), borderColor: priorityColor(ticket.priority) + "40" }}
                          >
                            {ticket.priority}
                          </span>
                        </td>
                        <td>
                          <span
                            className="badge"
                            style={{
                              color: ticket.status === "escalated" ? "var(--crimson)"
                                   : ticket.status === "resolved" ? "var(--emerald)"
                                   : "var(--text-secondary)",
                            }}
                          >
                            {capitalize(ticket.status)}
                          </span>
                        </td>
                        <td>
                          {ticket.escalation_risk !== undefined && ticket.escalation_risk !== null ? (
                            <div className="flex items-center gap-2">
                              <div
                                className="h-1.5 w-20 rounded-full overflow-hidden"
                                style={{ background: "var(--bg-elevated)" }}
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${ticket.escalation_risk * 100}%`,
                                    background: ticket.escalation_risk > 0.7 ? "var(--crimson)"
                                              : ticket.escalation_risk > 0.4 ? "var(--amber)"
                                              : "var(--emerald)",
                                  }}
                                />
                              </div>
                              <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                                {(ticket.escalation_risk * 100).toFixed(0)}%
                              </span>
                            </div>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>—</span>
                          )}
                        </td>
                        <td>
                          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                            {timeAgo(ticket.created_at)}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <Link href={`/tickets/${ticket.id}`}>
                              <motion.button
                                whileHover={{ scale: 1.1 }}
                                className="w-7 h-7 rounded-lg flex items-center justify-center"
                                style={{ background: "var(--indigo-dim)", color: "var(--indigo)" }}
                              >
                                <ExternalLink size={12} />
                              </motion.button>
                            </Link>
                            <span style={{ color: "var(--text-muted)" }}>
                              {expandedId === ticket.id ? <ChevronDown size={14} style={{ transform: "rotate(180deg)" }} /> : <ChevronDown size={14} />}
                            </span>
                          </div>
                        </td>
                      </motion.tr>

                      {/* Expanded row */}
                      {expandedId === ticket.id && (
                        <tr key={`${ticket.id}-expanded`}>
                          <td colSpan={7} style={{ padding: 0 }}>
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              className="p-4 grid grid-cols-3 gap-4"
                              style={{ background: "var(--bg-elevated)", borderTop: "1px solid var(--border)" }}
                            >
                              <div>
                                <p className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>Description</p>
                                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{truncate(ticket.description, 150)}</p>
                              </div>
                              <div>
                                <p className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>Detected Intent</p>
                                <p className="text-sm" style={{ color: "var(--text-primary)" }}>{capitalize(ticket.detected_intent ?? "—")}</p>
                                {ticket.sla_deadline && (
                                  <>
                                    <p className="text-xs font-semibold mt-2 mb-1" style={{ color: "var(--text-muted)" }}>SLA Deadline</p>
                                    <p className="text-sm" style={{ color: "var(--amber)" }}>{new Date(ticket.sla_deadline).toLocaleString()}</p>
                                  </>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Link href={`/tickets/${ticket.id}`}>
                                  <button className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
                                    <Zap size={12} /> Full Analysis
                                  </button>
                                </Link>
                              </div>
                            </motion.div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Page {page} of {Math.ceil(total / 20) || 1}
        </p>
        <div className="flex gap-2">
          <button
            className="btn-ghost py-1.5 px-3 text-xs"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <button
            className="btn-ghost py-1.5 px-3 text-xs"
            disabled={filtered.length < 20}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}