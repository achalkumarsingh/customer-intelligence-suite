/** Alerts / SLA summary and list shapes aligned with backend responses. */

export interface AlertsSummary {
  churn: number;
  pattern: number;
  sla: number;
  total: number;
}

export interface SLAStats {
  breached: number;
  at_risk: number;
  total_acknowledged: number;
}

export interface PatternInsightRow {
  id: string;
  customer_id: string;
  customer_name?: string | null;
  total_interactions: number;
  sentiment_trend?: string | null;
  risk_level: string;
  recurring_themes: string[];
  unresolved_issues: string[];
  recommended_actions: string[];
  summary?: string | null;
  updated_at: string;
}

export interface SimilarCustomer {
  customer_id: string;
  customer_name?: string;
  interaction_count?: number;
  themes?: unknown;
  risk_level?: string;
  match_score?: number;
}

export interface PatternInsightsPage {
  items: PatternInsightRow[];
  total: number;
  skip: number;
  limit: number;
}
