"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Zap, Eye, EyeOff, Loader2, AlertCircle } from "lucide-react";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await authApi.login(email, password);
      const { access_token } = res.data as { access_token: string };
      // Store token first so the interceptor can attach it to the /me request
      setAuth(access_token, null);
      const me = await authApi.me();
      setAuth(access_token, me.data);
      router.push("/dashboard");
    } catch {
      setError("Invalid email or password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: "var(--bg-base)" }}
    >
      {/* Background grid */}
      <div className="absolute inset-0 grid-overlay opacity-50" />

      {/* Glow orbs */}
      <div
        className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)",
          filter: "blur(40px)",
        }}
      />
      <div
        className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(167,139,250,0.1) 0%, transparent 70%)",
          filter: "blur(30px)",
        }}
      />

      {/* Card */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative w-full max-w-md px-4"
      >
        <div
          className="glass-card p-8"
          style={{ boxShadow: "0 0 60px rgba(99,102,241,0.1)" }}
        >
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.4, type: "spring", bounce: 0.4 }}
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 glow-indigo"
              style={{ background: "linear-gradient(135deg, #6366F1, #a78bfa)" }}
            >
              <Zap size={28} className="text-white" />
            </motion.div>
            <h1 className="font-jakarta font-extrabold text-2xl gradient-text">
              SigNity NexaAI
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              Next-Gen Intelligence for Every Conversation
            </p>
          </div>

          {/* Error */}
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="flex items-center gap-2 p-3 rounded-xl mb-4"
              style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "var(--crimson)" }}
            >
              <AlertCircle size={14} />
              <span className="text-sm">{error}</span>
            </motion.div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--text-secondary)" }}>
                Email Address
              </label>
              <input
                className="nx-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@company.com"
                required
                autoComplete="email"
              />
            </div>

            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: "var(--text-secondary)" }}>
                Password
              </label>
              <div className="relative">
                <input
                  className="nx-input pr-10"
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showPw ? (
                    <EyeOff size={15} style={{ color: "var(--text-muted)" }} />
                  ) : (
                    <Eye size={15} style={{ color: "var(--text-muted)" }} />
                  )}
                </button>
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="btn-primary mt-2 flex items-center justify-center gap-2 py-3"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <Zap size={16} />
                  <span>Sign in to NexaAI</span>
                </>
              )}
            </motion.button>
          </form>

          {/* Demo hint */}
          <div
            className="mt-6 p-3 rounded-xl text-center"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border)" }}
          >
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Demo: <span style={{ color: "var(--text-secondary)" }}>admin@support.com</span>
              {" / "}
              <span style={{ color: "var(--text-secondary)" }}>admin123</span>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
