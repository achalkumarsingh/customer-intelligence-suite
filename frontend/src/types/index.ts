// ── Auth ─────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "supervisor" | "agent" | "viewer";
  agent_tier?: string;
  team_id?: string;
  is_active: boolean;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

// ── Ticket ────────────────────────────────────────────
export interface Ticket {
  id: string;
  ticket_number: string;
  subject: string;
  description: string;
  channel: "email" | "chat" | "phone" | "social" | "web_form";
  status: "open" | "in_progress" | "waiting_customer" | "escalated" | "resolved" | "closed";
  priority: "low" | "medium" | "high" | "critical";
  customer_id: string;
  agent_id?: string;
  detected_intent?: string;
  escalation_risk?: number;
  sentiment?: string;
  sla_deadline?: string;
  created_at: string;
  updated_at: string;
}

export interface TicketListResponse {
  items: Ticket[];
  total: number;
  page: number;
  page_size: number;
}

export interface TicketMessage {
  id: string;
  ticket_id: string;
  sender_type: "customer" | "agent";
  content: string;
  is_internal_note: boolean;
  created_at: string;
}

// ── Call ──────────────────────────────────────────────
export interface Call {
  id: string;
  call_reference: string;
  call_type: string;
  status: string;
  customer_id: string;
  agent_id: string;
  duration_seconds?: number;
  transcript_raw?: string;
  summary?: string;
  escalation_risk?: number;
  churn_risk?: number;
  created_at: string;
}

// ── Audit ─────────────────────────────────────────────
export interface AuditScore {
  id: string;
  ticket_id: string;
  agent_id: string;
  overall_score: number;
  greeting_score: number;
  empathy_score: number;
  compliance_score: number;
  accuracy_score: number;
  resolution_score: number;
  clarity_score: number;
  team_avg_score?: number;
  score_explanations: Record<string, unknown>;
  created_at: string;
}

// ── Sentiment ─────────────────────────────────────────
export interface SentimentAnalysis {
  id: string;
  overall_sentiment: string;
  frustration_level: number;
  escalation_likelihood: number;
  key_phrases: string[];
  emotional_arc: string;
  created_at: string;
}

// ── Dashboard ─────────────────────────────────────────
export interface DashboardOverview {
  total_tickets: number;
  total_calls: number;
  avg_ticket_score: number;
  avg_call_score: number;
  escalation_rate: number;
  compliance_flag_count: number;
  avg_first_response_minutes: number;
  avg_resolution_hours: number;
  period: { start: string; end: string };
}

export interface AgentLeaderboardEntry {
  agent_id: string;
  agent_name: string;
  avg_score: number;
  ticket_count: number;
  rank: number;
}

export interface EscalationTrend {
  date: string;
  total_tickets: number;
  escalation_count: number;
  rate: number;
}

// ── SLA ───────────────────────────────────────────────
export interface SLAAtRisk {
  alert_id: string;
  ticket_id: string;
  ticket_number: string;
  subject: string;
  priority: string;
  risk_level: "warning" | "critical" | "breached";
  current_wait_hours: number;
  predicted_breach_time?: string;
  agent_id?: string;
  auto_escalated: boolean;
  created_at: string;
}

// ── Churn ─────────────────────────────────────────────
export interface ChurnRisk {
  alert_id: string;
  customer_id: string;
  customer_name: string;
  customer_email: string;
  churn_risk_score: number;
  risk_level: "low" | "medium" | "high" | "critical";
  status?: "active" | "acknowledged" | "resolved";
  risk_factors: string[];
  retention_playbook?: string | null;
  created_at: string;
}

// ── Customer Insight / Pattern ────────────────────────
export interface CustomerInsight {
  customer_id: string;
  total_interactions: number;
  recurring_themes: string[];
  unresolved_issues: string[];
  sentiment_trend: "improving" | "stable" | "declining";
  recommended_actions: string[];
  risk_level: string;
  summary: string;
  updated_at: string;
}

// ── Knowledge Gap ─────────────────────────────────────
export interface KnowledgeGap {
  gap_id: string;
  topic: string;
  gap_type: "missing_article" | "outdated_article" | "incomplete_article";
  frequency: number;
  priority: "low" | "medium" | "high" | "critical";
  status: "open" | "in_progress" | "resolved";
  suggested_article_title?: string;
  evidence_tickets: number;
  created_at: string;
}

// ── Quality Report ────────────────────────────────────
export interface QualityReport {
  report_id: string;
  report_type: "daily" | "weekly" | "monthly";
  period: { start: string; end: string };
  metrics: {
    tickets: { count: number; avg_score: number; min_score: number; max_score: number };
    calls: { count: number; avg_score: number };
    agents_active: number;
  };
  insights: string;
  anomalies: { type: string; severity: string; description: string }[];
  recommendations: string[];
  generated_at: string;
}

// ── Team Comparison ───────────────────────────────────
export interface TeamComparison {
  team_average: number;
  company_average: number;
  difference: number;
  agent_count: number;
  escalation_rate: number;
  top_performer: AgentLeaderboardEntry;
  bottom_performer: AgentLeaderboardEntry;
  insights: {
    team_performance_level: string;
    key_strengths: string[];
    improvement_areas: string[];
    coaching_recommendations: string[];
  };
}

// ── Copilot ───────────────────────────────────────────
export interface CopilotDraft {
  draft_text: string;
  tone_used: string;
  word_count: number;
}

// ── Search ────────────────────────────────────────────
export interface SearchResult {
  tickets: Ticket[];
  calls: Call[];
  query: string;
  total_results: number;
}

// ── Customer ──────────────────────────────────────────
export interface Customer {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  company?: string;
  account_tier: string;
  is_high_value: boolean;
  total_tickets: number;
  avg_satisfaction_score?: number;
}

// ── Routing ───────────────────────────────────────────
export interface RoutingSuggestion {
  suggested_agent_id: string;
  suggested_agent_name: string;
  agent_tier: string;
  recommended_tier: string;
  reasoning: string;
  confidence_score: number;
  complexity_level: string;
  estimated_resolution_time_minutes: number;
}

// ── AI Model Configuration ─────────────────────────────
export type AIProvider = "anthropic" | "openai" | "groq" | "ollama";

export interface AIModelConfig {
  id: string;
  provider: AIProvider;
  display_name: string;
  model_id: string;
  api_key?: string;
  is_active: boolean;
  priority: number;
  temperature: number;
  max_tokens: number;
  timeout_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface AIModelConfigCreate {
  provider: AIProvider;
  display_name: string;
  model_id: string;
  api_key?: string;
  is_active?: boolean;
  priority?: number;
  temperature?: number;
  max_tokens?: number;
  timeout_seconds?: number;
}

export interface ModelTestResponse {
  status: "success" | "failed";
  model_name: string;
  latency_ms: number;
  error?: string;
}

// ── Platform Settings ──────────────────────────────────
export interface PlatformSettings {
  pii_detection_enabled: boolean;
  sla_warning_hours: number;
  sla_critical_hours: number;
}

export interface GlobalSettingsResponse extends PlatformSettings {
  updated_at: string;
}
