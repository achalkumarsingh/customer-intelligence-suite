"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Zap, ChevronDown, ChevronUp, CheckCircle2,
  Clock, AlertCircle, Search, Loader2,
  FileText, TrendingUp, Brain, Copy, Check, Upload,
  BookMarked, Tag, Hash, RefreshCw,
} from "lucide-react";
import { knowledgeApi } from "@/lib/api";
import { RiskBadge } from "@/components/shared/RiskBadge";
import { capitalize } from "@/lib/utils";

type KnowledgeGap = {
  gap_id: string;
  topic: string;
  gap_type: string;
  frequency: number;
  priority: string;
  status: string;
  suggested_article_title: string;
  suggested_article_content: string;
  evidence_ticket_ids: string[];
  created_at: string;
};

type KBArticle = {
  id: string;
  title: string;
  content: string;
  category?: string;
  tags: string[];
  is_active: boolean;
  times_referenced: number;
  created_at: string;
  updated_at: string;
};

const GAP_TYPE_ICON: Record<string, string> = {
  missing_article: "📄",
  outdated_article: "⏰",
  incomplete_article: "✏️",
};

const STATUS_COLOR: Record<string, string> = {
  open: "var(--amber)",
  in_progress: "var(--indigo)",
  resolved: "var(--emerald)",
};

export default function KnowledgePage() {
  const [tab, setTab] = useState<"gaps" | "articles">("gaps");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "open" | "in_progress" | "resolved">("all");
  const [articleSearch, setArticleSearch] = useState("");
  const [analyzeResult, setAnalyzeResult] = useState<{ tickets_analyzed: number; gaps_found: number } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [publishSuccess, setPublishSuccess] = useState<string | null>(null);
  const [gapPage, setGapPage] = useState(1);
  const GAP_PAGE_SIZE = 6;
  const queryClient = useQueryClient();

  // ── Gaps query ──────────────────────────────────────────────────
  const { data: gaps = [], isLoading: gapsLoading, isError: gapsError, refetch: refetchGaps } = useQuery({
    queryKey: ["knowledge-gaps", filter],
    queryFn: () =>
      knowledgeApi.listGaps().then((r) => {
        const all = r.data as KnowledgeGap[];
        return filter === "all" ? all : all.filter((g) => g.status === filter);
      }),
    staleTime: 30_000,
  });

  // ── Articles query ───────────────────────────────────────────────
  const { data: articles = [], isLoading: articlesLoading, isError: articlesError, refetch: refetchArticles } = useQuery({
    queryKey: ["knowledge-articles", articleSearch],
    queryFn: async () => {
      if (articleSearch.trim().length >= 2) {
        return knowledgeApi.searchArticles(articleSearch).then((r) => r.data as KBArticle[]);
      }
      return knowledgeApi.listArticles(false).then((r) => r.data as KBArticle[]);
    },
    enabled: tab === "articles",
    staleTime: 30_000,
  });

  // ── Mutations ────────────────────────────────────────────────────
  const analyzeMutation = useMutation({
    mutationFn: () => knowledgeApi.analyzeGaps({ days: 30 }),
    onSuccess: (res) => {
      const data = res.data;
      setAnalyzeResult({ tickets_analyzed: data.tickets_analyzed, gaps_found: data.gaps_found });
      queryClient.invalidateQueries({ queryKey: ["knowledge-gaps"] });
      setTimeout(() => setAnalyzeResult(null), 6000);
    },
    onError: () => setAnalyzeResult(null),
  });

  const markInProgress = useMutation({
    mutationFn: (id: string) => knowledgeApi.markInProgress(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["knowledge-gaps"] }),
  });

  const markResolved = useMutation({
    mutationFn: (id: string) => knowledgeApi.markResolved(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["knowledge-gaps"] }),
  });

  const publishMutation = useMutation({
    mutationFn: (gapId: string) => knowledgeApi.publishFromGap(gapId),
    onSuccess: (_res, gapId) => {
      setPublishSuccess(gapId);
      queryClient.invalidateQueries({ queryKey: ["knowledge-gaps"] });
      queryClient.invalidateQueries({ queryKey: ["knowledge-articles"] });
      setTimeout(() => setPublishSuccess(null), 5000);
    },
  });

  // ── Helpers ──────────────────────────────────────────────────────
  const handleCopy = (gapId: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(gapId);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const openCount = (gaps as KnowledgeGap[]).filter((g) => g.status === "open").length;
  const criticalCount = (gaps as KnowledgeGap[]).filter((g) => g.priority === "critical" || g.priority === "high").length;
  const resolvedCount = (gaps as KnowledgeGap[]).filter((g) => g.status === "resolved").length;

  return (
    <div className="flex flex-col gap-5">
      {/* Stats row */}
      <div className="stat-grid">
        {[
          { label: "Open Gaps", value: openCount, color: "var(--amber)", icon: <AlertCircle size={16} /> },
          { label: "High Priority", value: criticalCount, color: "var(--crimson)", icon: <TrendingUp size={16} /> },
          { label: "Total Detected", value: (gaps as KnowledgeGap[]).length, color: "var(--indigo)", icon: <BookOpen size={16} /> },
          { label: "Resolved", value: resolvedCount, color: "var(--emerald)", icon: <CheckCircle2 size={16} /> },
        ].map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="glass-card p-4 flex items-center gap-3"
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: `${s.color}18`, color: s.color }}
            >
              {s.icon}
            </div>
            <div>
              <p className="font-mono font-bold text-2xl leading-none" style={{ color: s.color }}>
                {s.value}
              </p>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{s.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "var(--bg-elevated)" }}>
        {[
          { id: "gaps", label: "Knowledge Gaps", icon: <Brain size={13} /> },
          { id: "articles", label: "Published Articles", icon: <BookMarked size={13} /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as "gaps" | "articles")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all"
            style={{
              background: tab === t.id ? "var(--indigo)" : "transparent",
              color: tab === t.id ? "white" : "var(--text-secondary)",
            }}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* ── GAPS TAB ──────────────────────────────────────────────── */}
      {tab === "gaps" && (
        <>
          {/* AI Analysis + Filters */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Brain size={16} style={{ color: "var(--indigo)" }} />
                <h3 className="font-jakarta font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                  AI Knowledge Gap Detector
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  {(["all", "open", "in_progress", "resolved"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => { setFilter(f); setGapPage(1); }}
                      className="px-3 py-1 rounded-lg text-xs font-semibold transition-all"
                      style={{
                        background: filter === f ? "var(--indigo)" : "var(--bg-elevated)",
                        color: filter === f ? "white" : "var(--text-secondary)",
                      }}
                    >
                      {f === "in_progress" ? "In Progress" : capitalize(f)}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => analyzeMutation.mutate()}
                  disabled={analyzeMutation.isPending}
                  className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
                >
                  {analyzeMutation.isPending ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Zap size={12} />
                  )}
                  Run Analysis
                </button>
              </div>
            </div>

            <div
              className="p-3 rounded-xl text-xs flex items-start gap-2"
              style={{
                background: "rgba(99,102,241,0.08)",
                border: "1px solid rgba(99,102,241,0.2)",
                color: "var(--text-secondary)",
              }}
            >
              <Brain size={13} style={{ color: "var(--indigo)", flexShrink: 0, marginTop: 1 }} />
              <span>
                AI scans tickets with accuracy scores below 60% over the last 30 days, identifies recurring topics where
                agents struggled, and auto-drafts Knowledge Base articles for each gap detected.
              </span>
            </div>

            {analyzeResult && (
              <div
                className="mt-3 p-3 rounded-xl text-xs font-semibold flex items-center gap-2"
                style={{
                  background: analyzeResult.gaps_found > 0 ? "rgba(99,102,241,0.12)" : "rgba(245,158,11,0.1)",
                  border: `1px solid ${analyzeResult.gaps_found > 0 ? "rgba(99,102,241,0.3)" : "rgba(245,158,11,0.3)"}`,
                  color: analyzeResult.gaps_found > 0 ? "var(--indigo)" : "var(--amber)",
                }}
              >
                {analyzeResult.gaps_found > 0
                  ? `Analysis complete — scanned ${analyzeResult.tickets_analyzed} tickets, found ${analyzeResult.gaps_found} new gap${analyzeResult.gaps_found !== 1 ? "s" : ""}`
                  : `Analysis complete — scanned ${analyzeResult.tickets_analyzed} ticket${analyzeResult.tickets_analyzed !== 1 ? "s" : ""}. No new gaps detected.`}
              </div>
            )}
          </div>

          {/* Gap cards */}
          <div className="flex flex-col gap-3">
            {gapsError ? (
              <div className="glass-card p-10 flex flex-col items-center justify-center gap-3">
                <AlertCircle size={40} style={{ color: "var(--crimson)", opacity: 0.6 }} />
                <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  Failed to load knowledge gaps
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Something went wrong while fetching data. Please try again.
                </p>
                <button
                  onClick={() => refetchGaps()}
                  className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
                >
                  <RefreshCw size={12} /> Retry
                </button>
              </div>
            ) : gapsLoading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="glass-card p-4">
                  <div className="flex items-start gap-3">
                    <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 12, flexShrink: 0 }} />
                    <div className="flex-1">
                      <div className="skeleton" style={{ width: "60%", height: 14, borderRadius: 6, marginBottom: 8 }} />
                      <div className="skeleton" style={{ width: "40%", height: 10, borderRadius: 4, marginBottom: 6 }} />
                      <div className="skeleton" style={{ width: "50%", height: 10, borderRadius: 4 }} />
                    </div>
                  </div>
                </div>
              ))
            ) : (gaps as KnowledgeGap[]).length === 0 ? (
              <div className="glass-card p-10 flex flex-col items-center justify-center gap-3">
                <BookOpen size={40} style={{ color: "var(--text-muted)", opacity: 0.4 }} />
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                  No knowledge gaps detected yet. Run an analysis to scan recent tickets.
                </p>
                <button
                  onClick={() => analyzeMutation.mutate()}
                  className="btn-primary text-sm px-4 py-2 flex items-center gap-2"
                >
                  <Zap size={14} /> Scan Now
                </button>
              </div>
            ) : (
              (gaps as KnowledgeGap[]).slice((gapPage - 1) * GAP_PAGE_SIZE, gapPage * GAP_PAGE_SIZE).map((gap, i) => (
                <div
                  key={gap.gap_id || `gap-${i}`}
                  className="glass-card overflow-hidden"
                  style={{ minHeight: 72 }}
                >
                  {/* Gap header */}
                  <div
                    className="p-4 flex items-start gap-3 cursor-pointer"
                    onClick={() => setExpanded(expanded === gap.gap_id ? null : gap.gap_id)}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                      style={{ background: "var(--bg-elevated)" }}
                    >
                      {GAP_TYPE_ICON[gap.gap_type] || "📚"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
                          {gap.topic}
                        </h4>
                        <RiskBadge level={gap.priority} size="sm" />
                        <span
                          className="text-xs px-2 py-0.5 rounded-full font-semibold"
                          style={{
                            background: `${STATUS_COLOR[gap.status]}18`,
                            color: STATUS_COLOR[gap.status],
                          }}
                        >
                          {gap.status === "in_progress" ? "In Progress" : capitalize(gap.status)}
                        </span>
                      </div>
                      <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                        {capitalize(gap.gap_type.replace(/_/g, " "))} · {gap.frequency} tickets affected
                      </p>
                      <p className="text-xs mt-0.5 font-medium" style={{ color: "var(--indigo)" }}>
                        💡 {gap.suggested_article_title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span
                        className="font-mono font-bold text-sm px-2 py-0.5 rounded-lg"
                        style={{ background: "var(--bg-elevated)", color: "var(--amber)" }}
                      >
                        ×{gap.frequency}
                      </span>
                      {expanded === gap.gap_id ? (
                        <ChevronUp size={15} style={{ color: "var(--text-muted)" }} />
                      ) : (
                        <ChevronDown size={15} style={{ color: "var(--text-muted)" }} />
                      )}
                    </div>
                  </div>

                  {/* Expanded panel */}
                  <AnimatePresence>
                    {expanded === gap.gap_id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div
                          className="p-4 pt-0 flex flex-col gap-3"
                          style={{ borderTop: "1px solid var(--border)" }}
                        >
                          {/* Publish success banner */}
                          {publishSuccess === gap.gap_id && (
                            <div
                              className="mt-2 p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2"
                              style={{
                                background: "rgba(16,185,129,0.12)",
                                border: "1px solid rgba(16,185,129,0.3)",
                                color: "var(--emerald)",
                              }}
                            >
                              <CheckCircle2 size={13} />
                              Article published to Knowledge Base and gap marked as resolved.
                            </div>
                          )}

                          {/* Evidence tickets */}
                          {gap.evidence_ticket_ids?.length > 0 && (
                            <div className="flex gap-2 flex-wrap mt-2">
                              <span className="text-xs" style={{ color: "var(--text-muted)" }}>Evidence tickets:</span>
                              {gap.evidence_ticket_ids.slice(0, 5).map((tid) => (
                                <span
                                  key={tid}
                                  className="font-mono text-xs px-2 py-0.5 rounded"
                                  style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}
                                >
                                  {tid.slice(0, 8)}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* AI draft article */}
                          <div
                            className="p-4 rounded-xl"
                            style={{ background: "var(--bg-elevated)", border: "1px solid rgba(99,102,241,0.2)" }}
                          >
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                <FileText size={13} style={{ color: "var(--indigo)" }} />
                                <p className="text-xs font-bold" style={{ color: "var(--indigo)" }}>
                                  AI-Drafted KB Article
                                </p>
                              </div>
                            </div>
                            <p className="font-semibold text-sm mb-2" style={{ color: "var(--text-primary)" }}>
                              {gap.suggested_article_title}
                            </p>
                            <p
                              className="text-xs leading-relaxed"
                              style={{ color: "var(--text-secondary)", whiteSpace: "pre-line" }}
                            >
                              {gap.suggested_article_content?.slice(0, 600)}
                              {(gap.suggested_article_content?.length || 0) > 600 ? "…" : ""}
                            </p>
                          </div>

                          {/* Action buttons */}
                          <div className="flex gap-2 flex-wrap">
                            {gap.status === "open" && (
                              <button
                                onClick={() => markInProgress.mutate(gap.gap_id)}
                                disabled={markInProgress.isPending}
                                className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
                              >
                                {markInProgress.isPending ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Clock size={11} />
                                )}
                                Start Writing
                              </button>
                            )}
                            {gap.status === "in_progress" && (
                              <>
                                <button
                                  onClick={() => publishMutation.mutate(gap.gap_id)}
                                  disabled={publishMutation.isPending && publishMutation.variables === gap.gap_id}
                                  className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
                                  style={{ background: "var(--emerald)" }}
                                >
                                  {publishMutation.isPending && publishMutation.variables === gap.gap_id ? (
                                    <Loader2 size={11} className="animate-spin" />
                                  ) : (
                                    <Upload size={11} />
                                  )}
                                  Publish to KB
                                </button>
                                <button
                                  onClick={() => markResolved.mutate(gap.gap_id)}
                                  disabled={markResolved.isPending}
                                  className="btn-ghost text-xs py-2 px-4 flex items-center gap-1.5"
                                >
                                  {markResolved.isPending ? (
                                    <Loader2 size={11} className="animate-spin" />
                                  ) : (
                                    <CheckCircle2 size={11} />
                                  )}
                                  Mark Resolved
                                </button>
                              </>
                            )}
                            {gap.suggested_article_content && (
                              <button
                                onClick={() =>
                                  handleCopy(
                                    gap.gap_id,
                                    `# ${gap.suggested_article_title}\n\n${gap.suggested_article_content}`
                                  )
                                }
                                className="btn-ghost text-xs py-2 px-4 flex items-center gap-1.5"
                                style={copied === gap.gap_id ? { color: "var(--emerald)" } : {}}
                              >
                                {copied === gap.gap_id ? (
                                  <Check size={11} />
                                ) : (
                                  <Copy size={11} />
                                )}
                                {copied === gap.gap_id ? "Copied!" : "Copy Draft"}
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))
            )}
          </div>

          {/* Pagination */}
          {!gapsLoading && !gapsError && (gaps as KnowledgeGap[]).length > GAP_PAGE_SIZE && (
            <div className="flex items-center justify-between mt-1">
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Showing {Math.min((gapPage - 1) * GAP_PAGE_SIZE + 1, (gaps as KnowledgeGap[]).length)}–{Math.min(gapPage * GAP_PAGE_SIZE, (gaps as KnowledgeGap[]).length)} of {(gaps as KnowledgeGap[]).length} gaps
              </p>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.ceil((gaps as KnowledgeGap[]).length / GAP_PAGE_SIZE) }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => { setGapPage(p); setExpanded(null); }}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold transition-all"
                    style={{
                      background: gapPage === p ? "var(--indigo)" : "var(--bg-elevated)",
                      color: gapPage === p ? "white" : "var(--text-secondary)",
                      border: `1px solid ${gapPage === p ? "transparent" : "var(--border)"}`,
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── ARTICLES TAB ──────────────────────────────────────────── */}
      {tab === "articles" && (
        <div className="flex flex-col gap-4">
          {/* Search bar */}
          <div className="glass-card p-4 flex items-center gap-3">
            <Search size={15} style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search articles by keyword..."
              value={articleSearch}
              onChange={(e) => setArticleSearch(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none"
              style={{ color: "var(--text-primary)" }}
            />
            {articleSearch && (
              <button
                onClick={() => setArticleSearch("")}
                className="text-xs px-2 py-1 rounded-lg"
                style={{ color: "var(--text-muted)", background: "var(--bg-elevated)" }}
              >
                Clear
              </button>
            )}
          </div>

          {/* Article grid */}
          {articlesError ? (
            <div className="glass-card p-10 flex flex-col items-center justify-center gap-3">
              <AlertCircle size={40} style={{ color: "var(--crimson)", opacity: 0.6 }} />
              <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                Failed to load articles
              </p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Something went wrong while fetching articles. Please try again.
              </p>
              <button
                onClick={() => refetchArticles()}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
              >
                <RefreshCw size={12} /> Retry
              </button>
            </div>
          ) : articlesLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="skeleton h-36 rounded-xl" />)}
            </div>
          ) : (articles as KBArticle[]).length === 0 ? (
            <div className="glass-card p-14 flex flex-col items-center justify-center gap-3">
              <BookOpen size={44} style={{ color: "var(--text-muted)", opacity: 0.35 }} />
              <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                {articleSearch ? "No articles match your search" : "No articles published yet"}
              </p>
              <p className="text-xs text-center max-w-xs" style={{ color: "var(--text-muted)" }}>
                {articleSearch
                  ? "Try adjusting your search terms or clearing the filter."
                  : "Published articles will appear here. Head to the Knowledge Gaps tab to detect gaps and publish AI-drafted articles."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(articles as KBArticle[]).map((article, i) => (
                <motion.div
                  key={article.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="glass-card p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
                        {article.title}
                      </h4>
                      {article.category && (
                        <span
                          className="inline-flex items-center gap-1 text-xs mt-1 px-2 py-0.5 rounded-full font-medium"
                          style={{ background: "rgba(99,102,241,0.1)", color: "var(--indigo)" }}
                        >
                          <Hash size={10} />
                          {article.category}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span
                        className="font-mono text-xs px-2 py-0.5 rounded-lg"
                        style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}
                      >
                        ×{Math.round(article.times_referenced)} refs
                      </span>
                    </div>
                  </div>

                  <p
                    className="text-xs leading-relaxed line-clamp-3"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {article.content.slice(0, 200)}{article.content.length > 200 ? "…" : ""}
                  </p>

                  {article.tags?.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap">
                      {article.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
                          style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}
                        >
                          <Tag size={9} />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-auto pt-1" style={{ borderTop: "1px solid var(--border)" }}>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {new Date(article.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                    <button
                      onClick={() => handleCopy(article.id, `# ${article.title}\n\n${article.content}`)}
                      className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg transition-all"
                      style={{
                        color: copied === article.id ? "var(--emerald)" : "var(--text-muted)",
                        background: "var(--bg-elevated)",
                      }}
                    >
                      {copied === article.id ? <Check size={11} /> : <Copy size={11} />}
                      {copied === article.id ? "Copied" : "Copy"}
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
