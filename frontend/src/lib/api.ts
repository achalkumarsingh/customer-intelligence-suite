import axios, { AxiosError } from "axios";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export const api = axios.create({
  baseURL: BASE,
  headers: { "Content-Type": "application/json" },
});

// ── Auth token injection ──────────────────────────────
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem("auth-store");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const token = parsed?.state?.token;
        if (token) config.headers.Authorization = `Bearer ${token}`;
      } catch {}
    }
  }
  return config;
});

// ── 401 → clear session ───────────────────────────────
api.interceptors.response.use(
  (r) => r,
  (err: AxiosError) => {
    if (err.response?.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("auth-store");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post("/auth/login", { email, password }),
  me: () => api.get("/auth/me"),
};

// ── Tickets ───────────────────────────────────────────
export const ticketsApi = {
  list: (params?: Record<string, unknown>) => api.get("/tickets/", { params }),
  get: (id: string) => api.get(`/tickets/${id}`),
  create: (data: unknown) => api.post("/tickets/", data),
  update: (id: string, data: unknown) => api.patch(`/tickets/${id}`, data),
  messages: (id: string) => api.get(`/tickets/${id}/messages`),
  addMessage: (id: string, data: unknown) => api.post(`/tickets/${id}/messages`, data),
  audit: (id: string) => api.post(`/tickets/${id}/audit`),
  sentiment: (id: string) => api.post(`/tickets/${id}/analyze-sentiment`),
  compliance: (id: string) => api.post(`/tickets/${id}/check-compliance`),
  detectIntent: (id: string) => api.post(`/tickets/${id}/detect-intent`),
  fullAnalysis: (id: string) => api.post(`/tickets/${id}/full-analysis`),
  suggestRouting: (id: string) => api.post(`/tickets/${id}/suggest-routing`),
  autoAssign: (id: string) => api.post(`/tickets/${id}/auto-assign`),
};

// ── Calls ─────────────────────────────────────────────
const API_PUBLIC_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export const callsApi = {
  list: (params?: Record<string, unknown>) => api.get("/calls/", { params }),
  get: (id: string) => api.get(`/calls/${id}`),
  create: (data: unknown) => api.post("/calls/", data),
  uploadAudio: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.post(`/calls/${id}/upload-audio`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  transcribe: (id: string) => api.post(`/calls/${id}/transcribe`),
  audit: (id: string) => api.post(`/calls/${id}/audit`),
  sentiment: (id: string) => api.post(`/calls/${id}/analyze-sentiment`),
  summary: (id: string) => api.post(`/calls/${id}/summary`),
  getAudioUrl: (id: string) => `${API_PUBLIC_BASE}/calls/${id}/audio`,
  getTwilioToken: () => api.post("/calls/token"),
  dial: (data: {
    customer_id: string;
    customer_phone: string;
    call_type: string;
  }) => api.post("/calls/dial", data),
  linkSid: (id: string, callSid: string) =>
    api.patch(`/calls/${id}/link-sid`, null, {
      params: { call_sid: callSid },
    }),
};

// ── Dashboard ─────────────────────────────────────────
export const dashboardApi = {
  overview: (params?: Record<string, unknown>) => api.get("/dashboard/overview", { params }),
  leaderboard: (limit = 10, bottom = false) =>
    api.get("/dashboard/leaderboard", { params: { limit, bottom } }),
  escalationTrends: (days = 30) =>
    api.get("/dashboard/escalation-trends", { params: { days } }),
  complianceHeatmap: () => api.get("/dashboard/compliance-heatmap"),
  sentimentDistribution: () => api.get("/dashboard/sentiment-distribution"),
  teamComparison: () => api.get("/dashboard/team/comparison"),
  teamCoachingPlan: () => api.get("/dashboard/team/coaching-plan"),
};

// ── SLA ───────────────────────────────────────────────
export const slaApi = {
  getAtRisk: () => api.get("/sla/at-risk"),
  checkAll: () => api.post("/sla/check-all"),
  acknowledgeAlert: (alertId: string) => api.post(`/sla/alert/${alertId}/acknowledge`),
  getStats: () => api.get("/sla/stats"),
};

// ── Alerts (Churn + Patterns + summary) ───────────────
export const alertsApi = {
  getSummary: () => api.get("/alerts/summary"),
  getHighRiskCustomers: (threshold?: number) =>
    api.get("/alerts/churn/high-risk", {
      params: threshold !== undefined ? { threshold } : undefined,
    }),
  analyzeChurn: (customerId: string) => api.post(`/alerts/churn/analyze/${customerId}`),
  acknowledgeChurnAlert: (alertId: string) =>
    api.post(`/alerts/churn/alert/${alertId}/acknowledge`),
  resolveChurnAlert: (alertId: string) =>
    api.post(`/alerts/churn/alert/${alertId}/resolve`),
  getAllPatterns: (skip = 0, limit = 50) =>
    api.get("/alerts/patterns", { params: { skip, limit } }),
  getPatternsByCustomer: (customerId: string) => api.get(`/alerts/patterns/${customerId}`),
  getSimilarPatterns: (customerId: string, limit = 8) =>
    api.get(`/alerts/patterns/${customerId}/similar`, { params: { limit } }),
  analyzePatterns: (customerId: string) => api.post(`/alerts/patterns/analyze/${customerId}`),
};

// ── Reports ───────────────────────────────────────────
export const reportsApi = {
  generateDaily: () => api.post("/reports/quality/daily"),
  generateWeekly: () => api.post("/reports/quality/weekly"),
  generateMonthly: () => api.post("/reports/quality/monthly"),
  get: (id: string) => api.get(`/reports/${id}`),
  latest: (limit = 10) => api.get("/reports/latest", { params: { limit } }),
};

// ── Knowledge Gaps ────────────────────────────────────
export const knowledgeApi = {
  analyze: (days = 30, threshold = 60.0) =>
    api.post("/knowledge/gaps/analyze", null, { params: { days, accuracy_threshold: threshold } }),
  analyzeGaps: (params?: { days?: number }) =>
    api.post("/knowledge/gaps/analyze", null, { params: { days: params?.days ?? 30 } }),
  listGaps: () => api.get("/knowledge/gaps/open", { params: { limit: 50 } }),
  openGaps: (limit = 20) => api.get("/knowledge/gaps/open", { params: { limit } }),
  getGap: (id: string) => api.get(`/knowledge/gaps/${id}`),
  markInProgress: (id: string) => api.post(`/knowledge/gaps/${id}/in-progress`),
  markResolved: (id: string) => api.post(`/knowledge/gaps/${id}/resolved`),
  publishFromGap: (gapId: string) => api.post(`/knowledge/articles/from-gap/${gapId}`),
  listArticles: (activeOnly = true) => api.get("/knowledge/articles", { params: { active_only: activeOnly } }),
  searchArticles: (q: string) => api.get("/knowledge/articles/search", { params: { q } }),
};

// ── Compliance ─────────────────────────────────────────
export const complianceApi = {
  listFlags: (params?: { severity?: string; flag_type?: string; unresolved_only?: boolean }) =>
    api.get("/compliance/flags", { params }),
  getFlag: (id: string) => api.get(`/compliance/flags/${id}`),
  resolveFlag: (id: string, notes: string) =>
    api.patch(`/compliance/flags/${id}/resolve`, { resolution_notes: notes }),
  reopenFlag: (id: string) => api.patch(`/compliance/flags/${id}/reopen`),
  getStats: (days = 30) => api.get("/compliance/stats", { params: { days } }),
  getScoreAverages: () => api.get("/compliance/score-averages"),
  getReport: () => api.get("/compliance/report"),
};

// ── Copilot ───────────────────────────────────────────
export const copilotApi = {
  draftReply: (ticketId: string, tone = "professional") =>
    api.post("/copilot/draft-reply", { ticket_id: ticketId, tone }),
  suggestKB: (ticketId: string) =>
    api.post("/copilot/suggest-kb", { ticket_id: ticketId }),
  suggestActions: (ticketId: string) =>
    api.post("/copilot/suggest-actions", { ticket_id: ticketId }),
  chat: (message: string, ticketId?: string) =>
    api.post("/copilot/chat", { message, ticket_id: ticketId }),
};

// ── Customers ─────────────────────────────────────────
export const customersApi = {
  list: (params?: Record<string, unknown>) => api.get("/customers/", { params }),
  get: (id: string) => api.get(`/customers/${id}`),
  create: (data: unknown) => api.post("/customers/", data),
  interactionTimeline: (id: string) => api.get(`/customers/${id}/interaction-timeline`),
  analyzePatterns: (id: string) => api.post(`/customers/${id}/pattern-analysis`),
};

// ── Search ────────────────────────────────────────────
export const searchApi = {
  search: (query: string) => api.get("/search/", { params: { q: query } }),
};

// ── Coaching ──────────────────────────────────────────
export const coachingApi = {
  notes: (agentId: string) => api.get(`/coaching/notes/${agentId}`),
  generatePlan: (agentId: string) => api.post(`/coaching/generate-plan/${agentId}`),
};

// ── Integrations (Phase 1-3) ──────────────────────────
export const integrationsApi = {
  list: () => api.get("/admin/integrations/"),
  get: (id: string) => api.get(`/admin/integrations/${id}`),
  create: (data: unknown) => api.post("/admin/integrations/", data),
  update: (id: string, data: unknown) => api.put(`/admin/integrations/${id}`, data),
  deactivate: (id: string) => api.delete(`/admin/integrations/${id}`),
  regenerateKey: (id: string) => api.post(`/admin/integrations/${id}/regenerate-key`),
};

// ── Admin Settings ────────────────────────────────────
export const settingsApi = {
  // AI Model Configuration
  listModels: () => api.get("/admin/settings/models"),
  getModel: (id: string) => api.get(`/admin/settings/models/${id}`),
  createModel: (data: unknown) => api.post("/admin/settings/models", data),
  updateModel: (id: string, data: unknown) => api.put(`/admin/settings/models/${id}`, data),
  deleteModel: (id: string) => api.delete(`/admin/settings/models/${id}`),
  testModel: (id: string) => api.post(`/admin/settings/models/${id}/test`),
  reorderModels: (data: Array<{ id: string; priority: number }>) =>
    api.put("/admin/settings/models/reorder", data),

  // Platform Settings
  getPlatformSettings: () => api.get("/admin/settings/platform"),
  updatePlatformSettings: (data: unknown) => api.put("/admin/settings/platform", data),
};
