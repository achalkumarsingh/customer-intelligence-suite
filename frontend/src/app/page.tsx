"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView, AnimatePresence } from "framer-motion";
import {
  Zap, Shield, Brain, BarChart2, Users, Clock, MessageSquare,
  TrendingUp, CheckCircle, ArrowRight, ExternalLink, Phone,
  Activity, Star, ChevronDown, Play, Calendar, Mail, X,
  Globe, Send, MapPin, UserPlus,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";

/* ─── Data ──────────────────────────────────────────────── */

const FEATURES = [
  { icon: <Brain size={22} />, color: "#6366F1", title: "AI-Powered Quality Auditing", desc: "Claude AI scores every ticket and call across empathy, accuracy, compliance, and resolution — automatically, at scale." },
  { icon: <Zap size={22} />, color: "#10B981", title: "Smart Ticket Routing", desc: "AI analyzes ticket content, agent workload, and past performance to auto-assign tickets to the best available agent." },
  { icon: <TrendingUp size={22} />, color: "#F59E0B", title: "Churn Risk Detection", desc: "Proactively identify at-risk customers before they leave. AI generates personalized retention playbooks in seconds." },
  { icon: <Clock size={22} />, color: "#38BDF8", title: "SLA Breach Prediction", desc: "Monitor every open ticket's SLA status in real-time. Auto-escalate critical tickets before deadlines are missed." },
  { icon: <Activity size={22} />, color: "#a78bfa", title: "Sentiment & Intent Analysis", desc: "Understand customer emotions and intent across every interaction. Track sentiment trends over time per customer." },
  { icon: <Users size={22} />, color: "#EF4444", title: "Team Performance Insights", desc: "Compare team metrics side-by-side. AI identifies what top teams do differently and generates coaching plans." },
  { icon: <MessageSquare size={22} />, color: "#10B981", title: "Copilot Draft Assist", desc: "One-click AI draft replies with adjustable tone — empathetic, professional, or concise. Save agents hours daily." },
  { icon: <Shield size={22} />, color: "#F59E0B", title: "Compliance & PII Monitoring", desc: "Detect regulatory violations and PII exposure automatically across all customer communications." },
  { icon: <BarChart2 size={22} />, color: "#6366F1", title: "Knowledge Gap Detection", desc: "AI finds topics where agents consistently struggle, then auto-drafts KB articles to close those gaps." },
];

const STATS = [
  { value: "15+", label: "Years of Innovation", color: "#6366F1" },
  { value: "1000+", label: "Projects Delivered", color: "#10B981" },
  { value: "80%", label: "Client Retention Rate", color: "#F59E0B" },
  { value: "150+", label: "AI/ML Experts", color: "#38BDF8" },
];

const HOW_IT_WORKS = [
  { step: "01", title: "Ingest Interactions", desc: "Connect your ticketing system and call center. NexaAI ingests every ticket, message, and call recording automatically.", color: "#6366F1" },
  { step: "02", title: "AI Analysis Engine", desc: "Claude AI audits quality, detects sentiment, flags compliance issues, and identifies patterns — all in real-time.", color: "#10B981" },
  { step: "03", title: "Actionable Intelligence", desc: "Supervisors get dashboards, churn alerts, SLA warnings, and coaching plans. Agents get copilot draft assistance.", color: "#F59E0B" },
  { step: "04", title: "Continuous Improvement", desc: "Track quality trends over time. Auto-generate weekly reports. Close knowledge gaps before customers notice them.", color: "#38BDF8" },
];

const TESTIMONIALS = [
  { text: "NexaAI cut our SLA breach rate by 60% in the first month. The auto-escalation alone saved us two major enterprise accounts.", author: "Sarah Chen", role: "VP Customer Success, TechFlow Inc.", rating: 5 },
  { text: "The churn risk detection is incredible. We caught a high-value customer about to cancel and retained them with the AI-generated playbook.", author: "Marcus Williams", role: "Head of Support, NovaCorp", rating: 5 },
  { text: "Our agents love the copilot. Draft reply quality is up, handle time is down. The knowledge gap detector fixed 3 major KB gaps we didn't know existed.", author: "Priya Sharma", role: "Support Operations Manager, CloudBase", rating: 5 },
];

const TIMEZONES = [
  "UTC-12:00 (Baker Island)", "UTC-11:00 (Samoa)", "UTC-10:00 (Hawaii)", "UTC-09:00 (Alaska)",
  "UTC-08:00 (Pacific)", "UTC-07:00 (Mountain)", "UTC-06:00 (Central)", "UTC-05:00 (Eastern)",
  "UTC-04:00 (Atlantic)", "UTC-03:00 (Buenos Aires)", "UTC-02:00 (Mid-Atlantic)", "UTC-01:00 (Azores)",
  "UTC+00:00 (London/Dublin)", "UTC+01:00 (Paris/Berlin)", "UTC+02:00 (Cairo/Istanbul)",
  "UTC+03:00 (Moscow/Riyadh)", "UTC+04:00 (Dubai)", "UTC+05:00 (Karachi)",
  "UTC+05:30 (India/Kolkata)", "UTC+06:00 (Dhaka)", "UTC+07:00 (Bangkok)",
  "UTC+08:00 (Singapore/Beijing)", "UTC+09:00 (Tokyo/Seoul)", "UTC+10:00 (Sydney)",
  "UTC+11:00 (Solomon Islands)", "UTC+12:00 (Auckland/Fiji)",
];

const TIME_SLOTS = [
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM",
];

/* ─── Sub-components ──────────────────────────────────────── */

function FadeIn({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.6, delay, ease: "easeOut" }} className={className}>
      {children}
    </motion.div>
  );
}

/* ─── Schedule Demo Modal ─────────────────────────────────── */
function ScheduleDemoModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", company: "", phone: "", timezone: "UTC+05:30 (India/Kolkata)", date: "", time: "", teamSize: "", message: "" });
  const [submitted, setSubmitted] = useState(false);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  // Get min date (today)
  const today = new Date().toISOString().split("T")[0];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl"
        style={{ background: "var(--bg-card)", border: "1px solid rgba(99,102,241,0.3)" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center glow-indigo" style={{ background: "linear-gradient(135deg,#6366F1,#a78bfa)" }}>
              <Calendar size={18} className="text-white" />
            </div>
            <div>
              <h2 className="font-jakarta font-bold text-lg">Schedule a Live Demo</h2>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>30-minute personalised walkthrough with our team</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
            <X size={16} />
          </button>
        </div>

        {submitted ? (
          <div className="p-10 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.5 }}
              className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
              style={{ background: "rgba(16,185,129,0.15)", border: "2px solid var(--emerald)" }}>
              <CheckCircle size={28} style={{ color: "var(--emerald)" }} />
            </motion.div>
            <h3 className="font-jakarta font-bold text-xl mb-2">Demo Scheduled!</h3>
            <p className="text-sm mb-1" style={{ color: "var(--text-secondary)" }}>
              We&apos;ve received your request for <strong style={{ color: "var(--text-primary)" }}>{form.date}</strong> at <strong style={{ color: "var(--text-primary)" }}>{form.time}</strong>
            </p>
            <p className="text-sm mb-6" style={{ color: "var(--text-secondary)" }}>
              Timezone: {form.timezone}. A confirmation will be sent to <strong style={{ color: "var(--indigo)" }}>{form.email}</strong>
            </p>
            <button onClick={onClose} className="btn-primary px-8 py-2.5">Close</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
            {/* Row 1 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Full Name *</label>
                <input required value={form.name} onChange={e => set("name", e.target.value)} placeholder="John Smith" className="nx-input" />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Work Email *</label>
                <input required type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="john@company.com" className="nx-input" />
              </div>
            </div>

            {/* Row 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Company *</label>
                <input required value={form.company} onChange={e => set("company", e.target.value)} placeholder="Acme Corp" className="nx-input" />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Phone Number</label>
                <input type="tel" value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+1 555 000 0000" className="nx-input" />
              </div>
            </div>

            {/* Timezone */}
            <div>
              <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>
                <Globe size={12} className="inline mr-1" />Your Timezone *
              </label>
              <select required value={form.timezone} onChange={e => set("timezone", e.target.value)} className="nx-input" style={{ appearance: "none" }}>
                {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>

            {/* Date + Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Preferred Date *</label>
                <input required type="date" min={today} value={form.date} onChange={e => set("date", e.target.value)} className="nx-input"
                  style={{ colorScheme: "dark" }} />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Preferred Time *</label>
                <select required value={form.time} onChange={e => set("time", e.target.value)} className="nx-input" style={{ appearance: "none" }}>
                  <option value="">Select a time slot</option>
                  {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            {/* Team size */}
            <div>
              <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Support Team Size</label>
              <div className="flex gap-2 flex-wrap">
                {["1–10", "11–50", "51–200", "200+"].map(s => (
                  <button key={s} type="button" onClick={() => set("teamSize", s)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                    style={{
                      background: form.teamSize === s ? "var(--indigo)" : "var(--bg-elevated)",
                      color: form.teamSize === s ? "white" : "var(--text-secondary)",
                      border: `1px solid ${form.teamSize === s ? "var(--indigo)" : "var(--border)"}`,
                    }}>
                    {s} agents
                  </button>
                ))}
              </div>
            </div>

            {/* Message */}
            <div>
              <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Tell us what you want to see (optional)</label>
              <textarea value={form.message} onChange={e => set("message", e.target.value)} rows={2}
                placeholder="e.g. Focus on churn detection and SLA monitoring..."
                className="nx-input resize-none" />
            </div>

            {/* Submit */}
            <motion.button type="submit" whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
              className="btn-primary py-3 flex items-center justify-center gap-2 mt-1">
              <Calendar size={16} />
              Confirm Demo Booking
              <ArrowRight size={15} />
            </motion.button>

            <p className="text-xs text-center" style={{ color: "var(--text-muted)" }}>
              We&apos;ll confirm within 2 business hours. No spam, ever.
            </p>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ─── Contact Us Modal ────────────────────────────────────── */
function ContactModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ duration: 0.3 }}
        className="w-full max-w-lg rounded-2xl"
        style={{ background: "var(--bg-card)", border: "1px solid rgba(99,102,241,0.3)" }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 pb-4" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.15)", color: "var(--emerald)" }}>
              <Mail size={18} />
            </div>
            <div>
              <h2 className="font-jakarta font-bold text-lg">Contact Us</h2>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>We reply within 24 hours</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
            <X size={16} />
          </button>
        </div>

        {submitted ? (
          <div className="p-10 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.5 }}
              className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
              style={{ background: "rgba(16,185,129,0.15)", border: "2px solid var(--emerald)" }}>
              <Send size={28} style={{ color: "var(--emerald)" }} />
            </motion.div>
            <h3 className="font-jakarta font-bold text-xl mb-2">Message Sent!</h3>
            <p className="text-sm mb-6" style={{ color: "var(--text-secondary)" }}>
              Thanks {form.name}! We&apos;ll reply to <strong style={{ color: "var(--indigo)" }}>{form.email}</strong> within 24 hours.
            </p>
            <button onClick={onClose} className="btn-primary px-8 py-2.5">Close</button>
          </div>
        ) : (
          <form onSubmit={e => { e.preventDefault(); setSubmitted(true); }} className="p-6 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Name *</label>
                <input required value={form.name} onChange={e => set("name", e.target.value)} placeholder="Your name" className="nx-input" />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Email *</label>
                <input required type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="you@company.com" className="nx-input" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Subject *</label>
              <select required value={form.subject} onChange={e => set("subject", e.target.value)} className="nx-input" style={{ appearance: "none" }}>
                <option value="">Select a topic</option>
                <option>Pricing & Plans</option>
                <option>Technical Support</option>
                <option>Partnership Inquiry</option>
                <option>Feature Request</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>Message *</label>
              <textarea required value={form.message} onChange={e => set("message", e.target.value)} rows={4}
                placeholder="How can we help you?" className="nx-input resize-none" />
            </div>

            {/* Contact details */}
            <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
              <p className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>OR REACH US DIRECTLY</p>
              <div className="flex items-center gap-2">
                <Mail size={12} style={{ color: "var(--indigo)" }} />
                <span className="text-xs" style={{ color: "var(--text-secondary)" }}>info@signitysolutions.com</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={12} style={{ color: "var(--emerald)" }} />
                <span className="text-xs" style={{ color: "var(--text-secondary)" }}>+91 172 500 4000</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin size={12} style={{ color: "var(--amber)" }} />
                <span className="text-xs" style={{ color: "var(--text-secondary)" }}>SCO 156-158, Sector 34-A, Chandigarh 160034, India</span>
              </div>
            </div>

            <motion.button type="submit" whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
              className="btn-primary py-3 flex items-center justify-center gap-2">
              <Send size={15} />
              Send Message
            </motion.button>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ─── Video / Watch Demo Modal ───────────────────────────── */
function VideoModal({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.88)", backdropFilter: "blur(14px)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.93, y: 24 }} transition={{ duration: 0.3 }}
        className="w-full max-w-4xl rounded-2xl overflow-hidden"
        style={{ border: "1px solid rgba(99,102,241,0.35)", boxShadow: "0 40px 80px rgba(0,0,0,0.6)" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Browser chrome */}
        <div className="flex items-center gap-3 px-5 py-3" style={{ background: "#0D1528", borderBottom: "1px solid var(--border)" }}>
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: "#EF4444" }} />
            <div className="w-3 h-3 rounded-full" style={{ background: "#F59E0B" }} />
            <div className="w-3 h-3 rounded-full" style={{ background: "#10B981" }} />
          </div>
          <div className="flex-1 mx-3 rounded-md px-4 py-1.5 text-xs text-center"
            style={{ background: "rgba(0,0,0,0.35)", color: "var(--text-muted)", border: "1px solid var(--border-dim)" }}>
            app.NexaAI.io/dashboard — Platform Demo
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg"
            style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
            <X size={14} />
          </button>
        </div>

        {/* Video area */}
        <div className="relative" style={{ background: "var(--bg-card)", aspectRatio: "16/9" }}>
          <div className="absolute inset-0 grid-overlay opacity-20" />

          {/* Blurred dashboard mockup */}
          <div className="absolute inset-0 p-6 flex flex-col gap-3 blur-sm opacity-40 pointer-events-none">
            <div className="grid grid-cols-4 gap-3">
              {[{ v: "87.4", c: "#6366F1", l: "Quality Score" }, { v: "94.1%", c: "#10B981", l: "SLA Compliance" }, { v: "3", c: "#EF4444", l: "Churn Alerts" }, { v: "142", c: "#F59E0B", l: "Tickets Today" }].map((m, i) => (
                <div key={i} className="rounded-xl p-3" style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                  <p className="font-mono font-bold text-2xl" style={{ color: m.c }}>{m.v}</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{m.l}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3 flex-1">
              {[1, 2, 3].map(i => (
                <div key={i} className="rounded-xl p-4" style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                  <div className="h-4 rounded mb-3" style={{ background: "var(--border)", width: "55%" }} />
                  <div className="h-3 rounded mb-2" style={{ background: "var(--border-dim)", width: "80%" }} />
                  <div className="h-3 rounded mb-2" style={{ background: "var(--border-dim)", width: "60%" }} />
                  <div className="h-3 rounded" style={{ background: "var(--border-dim)", width: "70%" }} />
                </div>
              ))}
            </div>
          </div>

          {/* Dark overlay */}
          <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(10,15,30,0.5), rgba(10,15,30,0.7))" }} />

          {/* Center content */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
            <motion.div whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.96 }}
              className="w-20 h-20 rounded-full flex items-center justify-center play-pulse"
              style={{ background: "rgba(99,102,241,0.9)", boxShadow: "0 0 40px rgba(99,102,241,0.5)", cursor: "pointer" }}>
              <Play size={34} fill="white" style={{ color: "white", marginLeft: 4 }} />
            </motion.div>
            <p className="font-jakarta font-semibold text-lg" style={{ color: "var(--text-primary)" }}>Platform Walkthrough</p>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>2-minute guided tour · No signup required</p>
            <div className="flex gap-3 mt-2">
              <button onClick={() => { onClose(); }} className="btn-primary flex items-center gap-2 py-2.5 px-6 text-sm">
                <Play size={14} />Try Live Demo Instead
              </button>
              <a href="https://signitysolutions.com" target="_blank" rel="noopener noreferrer"
                className="btn-ghost flex items-center gap-2 py-2.5 px-5 text-sm">
                <ExternalLink size={14} />Learn More
              </a>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Main Page ───────────────────────────────────────────── */

export default function LandingPage() {
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();
  const [showDemo, setShowDemo] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isAuthenticated()) router.replace("/dashboard");
  }, [isAuthenticated, router]);

  // Lock scroll when any modal open
  useEffect(() => {
    document.body.style.overflow = showDemo || showContact || showVideo ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [showDemo, showContact, showVideo]);

  // Custom cursor
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dotRef.current) dotRef.current.style.transform = `translate(${e.clientX - 5}px, ${e.clientY - 5}px)`;
      if (ringRef.current) ringRef.current.style.transform = `translate(${e.clientX - 18}px, ${e.clientY - 18}px)`;
    };
    document.addEventListener("mousemove", onMove);
    document.body.classList.add("nx-cursor-active");
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.body.classList.remove("nx-cursor-active");
    };
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden" style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}>

      {/* ── Custom Cursor ───────────────────────────────────── */}
      <div ref={dotRef} className="nx-cursor-dot" style={{ transform: "translate(-100px,-100px)" }} />
      <div ref={ringRef} className="nx-cursor-ring" style={{ transform: "translate(-100px,-100px)" }} />

      {/* ── Modals ─────────────────────────────────────────── */}
      <AnimatePresence>
        {showDemo && <ScheduleDemoModal onClose={() => setShowDemo(false)} />}
        {showContact && <ContactModal onClose={() => setShowContact(false)} />}
        {showVideo && <VideoModal onClose={() => setShowVideo(false)} />}
      </AnimatePresence>

      {/* ── Navbar ─────────────────────────────────────────── */}
      <nav
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4 navbar-landing"
        style={{ background: "rgba(10,15,30,0.85)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--border)", transition: "background 350ms cubic-bezier(0.23, 1, 0.320, 1), border-color 350ms cubic-bezier(0.23, 1, 0.320, 1)" }}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center glow-indigo" style={{ background: "linear-gradient(135deg, #6366F1, #a78bfa)" }}>
            <Zap size={18} className="text-white" />
          </div>
          <div>
            <span className="font-jakarta font-extrabold text-base gradient-text">SigNity NexaAI</span>
            <span className="text-xs ml-2 hidden sm:inline" style={{ color: "var(--text-muted)" }}>by SigNity Solutions</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <a href="#features" className="text-sm hidden md:block" style={{ color: "var(--text-secondary)" }}>Features</a>
          <a href="#how-it-works" className="text-sm hidden md:block mx-3" style={{ color: "var(--text-secondary)" }}>How It Works</a>
          <a href="#pricing" className="text-sm hidden md:block" style={{ color: "var(--text-secondary)" }}>Pricing</a>
          <a href="#company" className="text-sm hidden md:block mx-3" style={{ color: "var(--text-secondary)" }}>About</a>
          <button onClick={() => setShowContact(true)} className="text-sm hidden md:block mx-3" style={{ color: "var(--text-secondary)" }}>Contact</button>
          <ThemeToggle />
          <button onClick={() => setShowDemo(true)} className="btn-ghost text-sm py-2 px-3 hidden md:flex items-center gap-1.5">
            <Calendar size={13} />Schedule Demo
          </button>
          <Link href="/login" className="btn-ghost text-sm py-2 px-3 flex items-center gap-1.5">
            Sign In
          </Link>
          <Link href="/login" className="btn-primary text-sm py-2 px-3 flex items-center gap-1.5">
            <UserPlus size={13} />Register
          </Link>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative min-h-screen flex flex-col items-center justify-center text-center px-6 pt-24 pb-16 overflow-hidden">
        <div className="absolute inset-0 grid-overlay opacity-40" />
        <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)", filter: "blur(60px)" }} />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(167,139,250,0.08) 0%, transparent 70%)", filter: "blur(50px)" }} />

        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="flex items-center gap-2 px-4 py-1.5 rounded-full mb-6"
          style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.3)" }}>
          <div className="live-dot" />
          <span className="text-xs font-semibold" style={{ color: "#a5b4fc" }}>Powered by Claude AI · Live Demo Available</span>
        </motion.div>

        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
          className="font-jakarta font-extrabold text-5xl sm:text-6xl lg:text-7xl leading-tight max-w-5xl">
          Next-Gen Intelligence for{" "}<span className="gradient-text">Every Support Conversation</span>
        </motion.h1>

        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}
          className="text-lg sm:text-xl mt-6 max-w-2xl leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          SigNity NexaAI is an AI-powered support intelligence platform that audits quality,
          predicts churn, monitors SLA compliance, and coaches agents — all in real-time.
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-wrap items-center justify-center gap-3 mt-8">
          <Link href="/login" className="btn-primary flex items-center gap-2 py-3 px-7 text-base">
            <Zap size={18} />Launch Platform<ArrowRight size={16} />
          </Link>
          <button onClick={() => setShowDemo(true)} className="btn-ghost flex items-center gap-2 py-3 px-7 text-base"
            style={{ border: "1px solid rgba(99,102,241,0.4)", color: "#a5b4fc" }}>
            <Calendar size={18} />Schedule Demo
          </button>
          <a href="#features" className="btn-ghost flex items-center gap-2 py-3 px-5 text-base">
            <ChevronDown size={18} />Explore
          </a>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-wrap items-center justify-center gap-6 mt-10">
          {[
            { icon: <CheckCircle size={14} />, text: "No credit card required" },
            { icon: <Shield size={14} />, text: "SOC 2 Compliant" },
            { icon: <Zap size={14} />, text: "Setup in 5 minutes" },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <span style={{ color: "var(--emerald)" }}>{item.icon}</span>
              <span className="text-sm" style={{ color: "var(--text-secondary)" }}>{item.text}</span>
            </div>
          ))}
        </motion.div>

        {/* Platform preview card */}
        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.6 }}
          className="mt-16 w-full max-w-4xl relative">
          <div className="gradient-border" style={{ padding: "1px", borderRadius: "20px" }}>
            <div className="rounded-[19px] p-6 text-left" style={{ background: "var(--bg-card)" }}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: "#EF4444" }} />
                  <div className="w-3 h-3 rounded-full" style={{ background: "#F59E0B" }} />
                  <div className="w-3 h-3 rounded-full" style={{ background: "#10B981" }} />
                </div>
                <div className="text-xs px-3 py-1 rounded-full" style={{ background: "rgba(16,185,129,0.1)", color: "var(--emerald)", border: "1px solid rgba(16,185,129,0.3)" }}>Live Dashboard</div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                {[
                  { label: "Quality Score", value: "87.4", color: "#6366F1", change: "+3.2%" },
                  { label: "SLA Compliance", value: "94.1%", color: "#10B981", change: "+1.8%" },
                  { label: "Churn Alerts", value: "3", color: "#EF4444", change: "Active" },
                  { label: "Tickets Today", value: "142", color: "#F59E0B", change: "−12% wait" },
                ].map((m, i) => (
                  <div key={i} className="rounded-xl p-3" style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                    <p className="font-mono font-bold text-xl" style={{ color: m.color }}>{m.value}</p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{m.label}</p>
                    <p className="text-xs mt-1" style={{ color: "var(--emerald)" }}>{m.change}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl p-4" style={{ background: "var(--bg-elevated)", border: "1px solid rgba(99,102,241,0.2)" }}>
                <div className="flex items-center gap-2 mb-2">
                  <Brain size={13} style={{ color: "var(--indigo)" }} />
                  <span className="text-xs font-bold" style={{ color: "var(--indigo)" }}>AI Copilot · Draft Reply</span>
                  <span className="text-xs ml-auto px-2 py-0.5 rounded-full" style={{ background: "rgba(16,185,129,0.1)", color: "var(--emerald)" }}>Professional tone</span>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  &ldquo;Thank you for reaching out. I understand your concern about the delayed shipment and I sincerely apologize for the inconvenience this has caused. I&apos;ve escalated your case to our logistics team and will provide an update within 2 hours...&rdquo;
                  <span className="ai-cursor" />
                </p>
              </div>
            </div>
          </div>
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }} onClick={() => setShowVideo(true)}
            className="absolute -bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 py-2.5 px-5 rounded-full play-pulse"
            style={{ background: "rgba(99,102,241,0.9)", border: "1px solid rgba(167,139,250,0.5)", backdropFilter: "blur(10px)", color: "white", fontSize: "0.8rem", fontWeight: 600 }}>
            <Play size={14} fill="white" />Watch 2-min Demo
          </motion.button>
        </motion.div>
      </section>

      {/* ── Watch Demo ─────────────────────────────────────── */}
      <section className="py-20 px-6" style={{ background: "var(--bg-panel)" }}>
        <div className="max-w-5xl mx-auto">
          <FadeIn className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#a5b4fc" }}>See It In Action</span>
            <h2 className="font-jakarta font-extrabold text-4xl mt-3">
              Watch the platform{" "}<span className="gradient-text">in 2 minutes</span>
            </h2>
            <p className="text-base mt-3 max-w-xl mx-auto" style={{ color: "var(--text-secondary)" }}>
              See how NexaAI transforms raw support data into instant, actionable intelligence.
            </p>
          </FadeIn>

          <FadeIn delay={0.15}>
            <div className="rounded-2xl overflow-hidden"
              style={{ border: "1px solid var(--border)", boxShadow: "0 24px 60px rgba(0,0,0,0.5)" }}>
              {/* Browser chrome bar */}
              <div className="flex items-center gap-3 px-5 py-3"
                style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border)" }}>
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full" style={{ background: "#EF4444" }} />
                  <div className="w-3 h-3 rounded-full" style={{ background: "#F59E0B" }} />
                  <div className="w-3 h-3 rounded-full" style={{ background: "#10B981" }} />
                </div>
                <div className="flex-1 mx-4 rounded-md px-4 py-1.5 text-xs text-center"
                  style={{ background: "rgba(0,0,0,0.3)", color: "var(--text-muted)", border: "1px solid var(--border-dim)" }}>
                  app.NexaAI.io/dashboard
                </div>
                <div className="w-8" />
              </div>

              {/* Dashboard preview + play overlay */}
              <div className="relative cursor-pointer group" style={{ background: "var(--bg-card)", aspectRatio: "16/8" }}
                onClick={() => setShowVideo(true)}>
                <div className="absolute inset-0 grid-overlay opacity-20" />

                {/* Blurred dashboard grid */}
                <div className="absolute inset-0 p-6 flex flex-col gap-4 opacity-50 blur-[2px] pointer-events-none">
                  <div className="grid grid-cols-4 gap-3">
                    {[
                      { v: "87.4", l: "Quality Score", c: "#6366F1" },
                      { v: "94.1%", l: "SLA Compliance", c: "#10B981" },
                      { v: "3", l: "Churn Alerts", c: "#EF4444" },
                      { v: "142", l: "Tickets Today", c: "#F59E0B" },
                    ].map((m, i) => (
                      <div key={i} className="rounded-xl p-3" style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                        <p className="font-mono font-bold text-2xl" style={{ color: m.c }}>{m.v}</p>
                        <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{m.l}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-3 flex-1">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="rounded-xl p-4" style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}>
                        <div className="h-4 rounded mb-3" style={{ background: "var(--border)", width: "55%" }} />
                        <div className="h-3 rounded mb-2" style={{ background: "var(--border-dim)", width: "80%" }} />
                        <div className="h-3 rounded mb-2" style={{ background: "var(--border-dim)", width: "60%" }} />
                        <div className="h-3 rounded" style={{ background: "var(--border-dim)", width: "70%" }} />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dark gradient overlay */}
                <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(10,15,30,0.45), rgba(10,15,30,0.65))" }} />

                {/* Play button + text */}
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <motion.div
                    whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}
                    className="w-20 h-20 rounded-full flex items-center justify-center play-pulse transition-all"
                    style={{ background: "rgba(99,102,241,0.92)", boxShadow: "0 0 40px rgba(99,102,241,0.55)" }}>
                    <Play size={34} fill="white" style={{ color: "white", marginLeft: 4 }} />
                  </motion.div>
                  <p className="font-jakarta font-semibold text-lg" style={{ color: "var(--text-primary)" }}>Watch Platform Demo</p>
                  <p className="text-sm" style={{ color: "var(--text-secondary)" }}>2 minutes · No signup required</p>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────── */}
      <section id="features" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-16">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--indigo)" }}>Platform Capabilities</span>
            <h2 className="font-jakarta font-extrabold text-4xl mt-3">Everything your support team needs,{" "}<span className="gradient-text">powered by AI</span></h2>
            <p className="text-base mt-4 max-w-2xl mx-auto" style={{ color: "var(--text-secondary)" }}>
              Nine production-ready AI features that transform raw support data into actionable intelligence.
            </p>
          </FadeIn>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f, i) => (
              <FadeIn key={i} delay={i * 0.05}>
                <div className="feature-card-nx p-5 h-full">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: `${f.color}15`, color: f.color }}>{f.icon}</div>
                  <h3 className="font-jakarta font-bold text-base mb-2">{f.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>{f.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ───────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-6" style={{ background: "var(--bg-panel)" }}>
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-16">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--emerald)" }}>How It Works</span>
            <h2 className="font-jakarta font-extrabold text-4xl mt-3">From raw data to{" "}<span className="gradient-text-emerald">actionable insights</span></h2>
          </FadeIn>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((step, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="glass-card p-5 relative z-10">
                  <div className="font-mono font-bold text-3xl mb-3" style={{ color: step.color, opacity: 0.5 }}>{step.step}</div>
                  <div className="w-8 h-1 rounded-full mb-4" style={{ background: step.color }} />
                  <h3 className="font-jakarta font-bold text-base mb-2">{step.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>{step.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonials ───────────────────────────────────── */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-16">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--amber)" }}>Customer Stories</span>
            <h2 className="font-jakarta font-extrabold text-4xl mt-3">Trusted by support teams{" "}<span className="gradient-text">worldwide</span></h2>
          </FadeIn>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="glass-card p-6 h-full flex flex-col">
                  <div className="flex gap-0.5 mb-4">
                    {Array.from({ length: t.rating }).map((_, j) => <Star key={j} size={14} fill="#F59E0B" style={{ color: "#F59E0B" }} />)}
                  </div>
                  <p className="text-sm leading-relaxed flex-1" style={{ color: "var(--text-secondary)" }}>&ldquo;{t.text}&rdquo;</p>
                  <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
                    <p className="font-semibold text-sm">{t.author}</p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{t.role}</p>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ────────────────────────────────────────── */}
      <section id="pricing" className="py-24 px-6" style={{ background: "var(--bg-panel)" }}>
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-16">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--indigo)" }}>Pricing</span>
            <h2 className="font-jakarta font-extrabold text-4xl mt-3">Simple, transparent{" "}<span className="gradient-text">pricing</span></h2>
            <p className="text-base mt-4 max-w-xl mx-auto" style={{ color: "var(--text-secondary)" }}>
              Start free, scale as you grow. No hidden fees. Cancel anytime.
            </p>
          </FadeIn>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">

            {/* Starter */}
            <FadeIn delay={0}>
              <div className="glass-card p-7 flex flex-col h-full">
                <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>Starter</p>
                <div className="flex items-end gap-1 mb-1">
                  <span className="font-jakarta font-extrabold text-4xl">Free</span>
                </div>
                <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Forever, no credit card needed</p>
                <div className="flex flex-col gap-3 flex-1 mb-7">
                  {["Up to 3 agents", "200 tickets / month", "AI quality auditing", "Sentiment analysis", "Basic dashboard", "Email support"].map((f, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <CheckCircle size={14} style={{ color: "var(--emerald)", flexShrink: 0 }} />
                      <span className="text-sm" style={{ color: "var(--text-secondary)" }}>{f}</span>
                    </div>
                  ))}
                </div>
                <Link href="/login" className="btn-ghost flex items-center justify-center gap-2 py-2.5 text-sm w-full">
                  Get Started Free
                </Link>
              </div>
            </FadeIn>

            {/* Professional — highlighted */}
            <FadeIn delay={0.1}>
              <div className="relative flex flex-col h-full rounded-2xl p-[1px]"
                style={{ background: "linear-gradient(135deg, #6366F1, #a78bfa, #38BDF8)" }}>
                {/* Popular badge */}
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-bold"
                  style={{ background: "linear-gradient(135deg,#6366F1,#a78bfa)", color: "white" }}>
                  Most Popular
                </div>
                <div className="flex flex-col flex-1 p-7 rounded-[15px]" style={{ background: "var(--bg-card)" }}>
                  <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#a5b4fc" }}>Professional</p>
                  <div className="flex items-end gap-1 mb-1">
                    <span className="font-jakarta font-extrabold text-4xl">$49</span>
                    <span className="text-sm mb-1.5" style={{ color: "var(--text-muted)" }}>/mo per team</span>
                  </div>
                  <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Billed annually · $59 month-to-month</p>
                  <div className="flex flex-col gap-3 flex-1 mb-7">
                    {["Up to 25 agents", "Unlimited tickets", "Smart ticket routing", "Churn risk detection", "SLA breach prediction", "Copilot draft replies", "Compliance monitoring", "Team performance reports", "Priority support"].map((f, i) => (
                      <div key={i} className="flex items-center gap-2.5">
                        <CheckCircle size={14} style={{ color: "var(--indigo)", flexShrink: 0 }} />
                        <span className="text-sm" style={{ color: "var(--text-secondary)" }}>{f}</span>
                      </div>
                    ))}
                  </div>
                  <button onClick={() => setShowDemo(true)}
                    className="btn-primary flex items-center justify-center gap-2 py-2.5 text-sm w-full">
                    <Zap size={14} />Start Free Trial
                  </button>
                </div>
              </div>
            </FadeIn>

            {/* Enterprise */}
            <FadeIn delay={0.2}>
              <div className="glass-card p-7 flex flex-col h-full" style={{ border: "1px solid rgba(245,158,11,0.25)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--amber)" }}>Enterprise</p>
                <div className="flex items-end gap-1 mb-1">
                  <span className="font-jakarta font-extrabold text-4xl">Custom</span>
                </div>
                <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Tailored to your org's scale</p>
                <div className="flex flex-col gap-3 flex-1 mb-7">
                  {["Unlimited agents", "Unlimited tickets & calls", "All Professional features", "Knowledge gap detector", "Custom AI workflows", "SSO & advanced security", "Dedicated account manager", "Custom SLA & onboarding", "99.99% uptime SLA"].map((f, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <CheckCircle size={14} style={{ color: "var(--amber)", flexShrink: 0 }} />
                      <span className="text-sm" style={{ color: "var(--text-secondary)" }}>{f}</span>
                    </div>
                  ))}
                </div>
                <button onClick={() => setShowContact(true)}
                  className="btn-ghost flex items-center justify-center gap-2 py-2.5 text-sm w-full"
                  style={{ borderColor: "rgba(245,158,11,0.35)", color: "var(--amber)" }}>
                  <Mail size={14} />Contact Sales
                </button>
              </div>
            </FadeIn>

          </div>

          <FadeIn delay={0.3} className="mt-8 text-center">
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              All plans include a <strong style={{ color: "var(--text-secondary)" }}>14-day free trial</strong> of Professional features.{" "}
              <button onClick={() => setShowDemo(true)} className="underline" style={{ color: "var(--indigo)" }}>Book a demo</button>{" "}
              for a personalised walkthrough.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* ── Company ────────────────────────────────────────── */}
      <section id="company" className="py-24 px-6" style={{ background: "var(--bg-base)" }}>
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <FadeIn>
              <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--indigo)" }}>About the Company</span>
              <h2 className="font-jakarta font-extrabold text-4xl mt-3 mb-4">Built by{" "}<span className="gradient-text">SigNity Solutions</span></h2>
              <p className="text-base leading-relaxed mb-4" style={{ color: "var(--text-secondary)" }}>
                SigNity Solutions is a global technology services company founded in 2009, headquartered in Mohali, India. With over 15 years of expertise in AI, machine learning, and enterprise software, SigNity has delivered 1000+ projects across 40+ countries.
              </p>
              <p className="text-base leading-relaxed mb-6" style={{ color: "var(--text-secondary)" }}>
                NexaAI is SigNity&apos;s flagship AI product — born from years of building custom support automation solutions for enterprises.
              </p>
              <div className="flex flex-col gap-2 mb-6">
                {["AI & Machine Learning Solutions", "Enterprise Software Development", "Cloud & DevOps Automation", "Business Process Automation (BPA)", "Custom CRM & Support Tooling"].map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <CheckCircle size={14} style={{ color: "var(--emerald)", flexShrink: 0 }} />
                    <span className="text-sm" style={{ color: "var(--text-secondary)" }}>{s}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-3 flex-wrap">
                <a href="https://signitysolutions.com" target="_blank" rel="noopener noreferrer" className="btn-ghost inline-flex items-center gap-2 text-sm py-2.5 px-5">
                  Visit SigNity Solutions<ExternalLink size={14} />
                </a>
                <button onClick={() => setShowContact(true)} className="btn-ghost inline-flex items-center gap-2 text-sm py-2.5 px-5" style={{ color: "var(--emerald)", borderColor: "rgba(16,185,129,0.3)" }}>
                  <Mail size={14} />Contact Us
                </button>
              </div>
            </FadeIn>
            <FadeIn delay={0.2}>
              <div className="grid grid-cols-2 gap-4">
                {STATS.map((s, i) => (
                  <motion.div key={i} whileHover={{ scale: 1.02 }} className="glass-card p-6 text-center">
                    <p className="font-jakarta font-extrabold text-4xl" style={{ color: s.color }}>{s.value}</p>
                    <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>{s.label}</p>
                  </motion.div>
                ))}
                <div className="glass-card p-6 col-span-2 flex items-center gap-4" style={{ border: "1px solid rgba(99,102,241,0.3)" }}>
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 glow-indigo" style={{ background: "linear-gradient(135deg, #6366F1, #a78bfa)" }}>
                    <Zap size={22} className="text-white" />
                  </div>
                  <div>
                    <p className="font-jakarta font-bold text-base">Founded 2009 · Mohali, India</p>
                    <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>ISO 9001:2015 certified · 40+ countries served · 99.9% uptime SLA</p>
                  </div>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ── Channels ───────────────────────────────────────── */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-16">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--sky)" }}>Omni-Channel Coverage</span>
            <h2 className="font-jakarta font-extrabold text-4xl mt-3">Every channel, one{" "}<span className="gradient-text">intelligence layer</span></h2>
          </FadeIn>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: <MessageSquare size={28} />, color: "#6366F1", title: "Ticket Intelligence", items: ["Sentiment analysis per message", "Auto quality auditing", "Copilot draft replies", "SLA monitoring", "Compliance flag detection"] },
              { icon: <Phone size={28} />, color: "#10B981", title: "Call Center AI", items: ["Audio transcription", "Call quality scoring", "Frustration peak detection", "Silence ratio analysis", "Agent coaching insights"] },
              { icon: <Users size={28} />, color: "#F59E0B", title: "Customer 360°", items: ["Cross-channel timeline", "Pattern detection", "Churn risk scoring", "Retention playbooks", "Interaction history"] },
            ].map((c, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="glass-card p-6">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{ background: `${c.color}15`, color: c.color }}>{c.icon}</div>
                  <h3 className="font-jakarta font-bold text-lg mb-4">{c.title}</h3>
                  <div className="flex flex-col gap-2">
                    {c.items.map((item, j) => (
                      <div key={j} className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: c.color }} />
                        <span className="text-sm" style={{ color: "var(--text-secondary)" }}>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ────────────────────────────────────────────── */}
      <section className="py-24 px-6" style={{ background: "var(--bg-panel)" }}>
        <div className="max-w-3xl mx-auto text-center">
          <FadeIn>
            <div className="gradient-border inline-block mb-6" style={{ padding: "1px", borderRadius: "16px" }}>
              <div className="rounded-[15px] px-4 py-2 flex items-center gap-2" style={{ background: "var(--bg-card)" }}>
                <div className="live-dot" />
                <span className="text-sm font-semibold" style={{ color: "#a5b4fc" }}>Demo environment live · Login with admin@support.com</span>
              </div>
            </div>
            <h2 className="font-jakarta font-extrabold text-5xl mb-4">Ready to transform your{" "}<span className="gradient-text">support quality?</span></h2>
            <p className="text-lg mb-8" style={{ color: "var(--text-secondary)" }}>
              Join support teams using AI to catch issues before they become problems.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/login" className="btn-primary flex items-center gap-2 py-4 px-10 text-base">
                <Zap size={18} />Launch NexaAI Free<ArrowRight size={16} />
              </Link>
              <button onClick={() => setShowDemo(true)} className="btn-ghost flex items-center gap-2 py-4 px-8 text-base" style={{ border: "1px solid rgba(99,102,241,0.4)", color: "#a5b4fc" }}>
                <Calendar size={18} />Book a Demo
              </button>
              <button onClick={() => setShowContact(true)} className="btn-ghost flex items-center gap-2 py-4 px-8 text-base">
                <Mail size={18} />Contact Us
              </button>
            </div>
            <p className="text-sm mt-6" style={{ color: "var(--text-muted)" }}>
              Demo credentials: <span style={{ color: "var(--text-secondary)" }}>admin@support.com</span>{" / "}<span style={{ color: "var(--text-secondary)" }}>admin123</span>
            </p>
          </FadeIn>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="py-10 px-6" style={{ borderTop: "1px solid var(--border)" }}>
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #6366F1, #a78bfa)" }}>
                <Zap size={15} className="text-white" />
              </div>
              <div>
                <span className="font-jakarta font-bold text-sm gradient-text">SigNity NexaAI</span>
                <span className="text-xs ml-2" style={{ color: "var(--text-muted)" }}>© {new Date().getFullYear()} SigNity Solutions Pvt. Ltd.</span>
              </div>
            </div>
            <div className="flex items-center gap-5">
              <a href="#features" className="text-xs" style={{ color: "var(--text-muted)" }}>Features</a>
              <a href="#how-it-works" className="text-xs" style={{ color: "var(--text-muted)" }}>How It Works</a>
              <a href="#pricing" className="text-xs" style={{ color: "var(--text-muted)" }}>Pricing</a>
              <button onClick={() => setShowDemo(true)} className="text-xs" style={{ color: "var(--text-muted)" }}>Schedule Demo</button>
              <button onClick={() => setShowContact(true)} className="text-xs" style={{ color: "var(--text-muted)" }}>Contact</button>
              <a href="https://signitysolutions.com" target="_blank" rel="noopener noreferrer" className="text-xs flex items-center gap-1" style={{ color: "var(--text-muted)" }}>
                SigNity<ExternalLink size={10} />
              </a>
              <Link href="/login" className="text-xs" style={{ color: "var(--indigo)" }}>Sign In →</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
