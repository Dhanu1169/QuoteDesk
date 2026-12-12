import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSignature,
  Lock,
  Plug,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { api, setStoredToken } from '../api';
import type { AuthSession } from '../types';

interface AuthPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regCompany, setRegCompany] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchTab = (next: 'login' | 'register') => {
    setError(null);
    setTab(next);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await api.login(loginEmail, loginPassword);
      setStoredToken(session.token);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await api.register({
        email: regEmail,
        password: regPassword,
        name: regName,
        companyName: regCompany,
      });
      setStoredToken(session.token);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOneClickDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      const session = await api.demoLogin();
      setStoredToken(session.token);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enter demo workspace');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="brand-accent-bar fixed inset-x-0 top-0 z-40" />

      <div className="min-h-screen lg:grid lg:grid-cols-12">
        {/* Left Hero Canvas with Moving Orbs & 3D Flip Cards */}
        <div className="hero-mesh relative flex flex-col justify-between overflow-hidden px-8 py-12 text-slate-100 lg:col-span-7 lg:px-16 lg:py-16">
          {/* Moving Glowing Background Orbs */}
          <div className="animate-orb-a pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/25 blur-3xl" />
          <div className="animate-orb-b pointer-events-none absolute right-0 -bottom-24 h-96 w-96 rounded-full bg-cyan-500/20 blur-3xl" />

          <div className="animate-fade-up relative z-10 max-w-xl">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/40 transition-transform duration-300 hover:scale-110 hover:rotate-3">
                  <FileSignature className="h-5 w-5" />
                </div>
                <span className="font-display text-xl font-extrabold tracking-tight text-white">QuoteDesk</span>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-sm">
                <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-400" />
                Zero AI Inside • $0 LLM Cost
              </span>
            </div>

            <h1 className="font-display mt-11 text-4xl leading-[1.1] font-extrabold tracking-tight text-white sm:text-5xl">
              Claude drafts the deal.
              <span className="gradient-text-flow block">QuoteDesk gets it signed.</span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
              Live B2B proposals, optional scope configurators, and legal e-signatures — powered by your customer&apos;s
              own Claude plan via MCP.
            </p>

            {/* 3 Interactive 3D Hover-Flipping Workflow Cards */}
            <div className="mt-9 grid gap-3.5 sm:grid-cols-3">
              <div className="flip-scene flip-hover-card cursor-pointer">
                <div className="flip-card-inner">
                  <div className="flip-face glass-dark rounded-2xl border border-white/15 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono-code text-[11px] font-bold text-indigo-300">01</span>
                      <Plug className="h-4 w-4 text-indigo-300" />
                    </div>
                    <div className="text-xs font-bold text-white">Ask Claude</div>
                    <p className="mt-1 text-[11px] text-slate-400">Hover to see MCP flow</p>
                  </div>
                  <div className="flip-face flip-face-back rounded-2xl border border-indigo-400/50 bg-indigo-950/90 p-4">
                    <div className="text-[11px] font-bold text-indigo-300">Remote MCP</div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-200">
                      Paste call notes in Claude. Structured deliverables land in seconds.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flip-scene flip-hover-card cursor-pointer">
                <div className="flip-card-inner">
                  <div className="flip-face glass-dark rounded-2xl border border-white/15 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono-code text-[11px] font-bold text-sky-300">02</span>
                      <SlidersHorizontal className="h-4 w-4 text-sky-300" />
                    </div>
                    <div className="text-xs font-bold text-white">Tune &amp; Publish</div>
                    <p className="mt-1 text-[11px] text-slate-400">Hover to see controls</p>
                  </div>
                  <div className="flip-face flip-face-back rounded-2xl border border-sky-400/50 bg-sky-950/90 p-4">
                    <div className="text-[11px] font-bold text-sky-300">Human Editor</div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-200">
                      Adjust prices, discounts, taxes &amp; optional upsells anytime.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flip-scene flip-hover-card cursor-pointer">
                <div className="flip-card-inner">
                  <div className="flip-face glass-dark rounded-2xl border border-white/15 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono-code text-[11px] font-bold text-emerald-300">03</span>
                      <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                    </div>
                    <div className="text-xs font-bold text-white">Client Signs</div>
                    <p className="mt-1 text-[11px] text-slate-400">Hover to see portal</p>
                  </div>
                  <div className="flip-face flip-face-back rounded-2xl border border-emerald-400/50 bg-emerald-950/90 p-4">
                    <div className="text-[11px] font-bold text-emerald-300">Live 24/7 URL</div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-200">
                      Clients toggle add-ons &amp; e-sign days after chat ends.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Floating Deal Preview */}
          <div className="animate-float glass-dark relative z-10 mt-10 hidden max-w-md rounded-2xl border border-white/20 p-4 transition-transform duration-300 hover:scale-[1.02] sm:block">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono-code text-[11px] text-indigo-300">QD-2026-003 • LIVE CLIENT PORTAL</div>
                <div className="mt-0.5 text-sm font-bold text-white">Acme FinTech — Spend Audit SOW</div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Signed
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs text-slate-300">
              <span>Signed by Elena Rostova (VP Finance)</span>
              <span className="font-mono-code font-bold text-white">$4,500.00</span>
            </div>
          </div>
        </div>

        {/* Right Panel: True 3D Flipping Sign In / Create Workspace Card */}
        <div className="dot-grid flex items-center justify-center px-6 py-12 lg:col-span-5 lg:px-12">
          <div className="animate-fade-up w-full max-w-md space-y-5">
            {/* 3D Flip Mode Switcher */}
            <div className="card-elevated flex rounded-2xl p-1.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all ${
                  tab === 'login'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchTab('register')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all ${
                  tab === 'register'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Create Account
              </button>
            </div>

            {error && (
              <div className="animate-scale-in rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {/* 3D Perspective Flip Container */}
            <div className="flip-scene">
              <div className={`flip-card-inner ${tab === 'register' ? 'is-flipped' : ''}`}>
                {/* FRONT FACE: Sign In */}
                <div
                  aria-hidden={tab !== 'login'}
                  className={`flip-face card-elevated rounded-2xl p-7 ${
                    tab !== 'login' ? 'pointer-events-none' : ''
                  }`}
                >
                  <div className="mb-5">
                    <h2 className="font-display text-xl font-extrabold text-slate-900">Welcome back</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Sign in with any QuoteDesk account to manage quotes and get your MCP link.
                    </p>
                  </div>

                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Work Email</label>
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-shimmer inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <Lock className="h-4 w-4" />
                      {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                  </form>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                    <span className="text-slate-500">New here?</span>
                    <button
                      type="button"
                      onClick={() => switchTab('register')}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                    >
                      Flip to Create Account
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* BACK FACE: Create Account */}
                <div
                  aria-hidden={tab !== 'register'}
                  className={`flip-face flip-face-back card-elevated rounded-2xl p-7 ${
                    tab !== 'register' ? 'pointer-events-none' : ''
                  }`}
                >
                  <div className="mb-4">
                    <h2 className="font-display text-xl font-extrabold text-slate-900">Create your workspace</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Every account gets its own instant Claude MCP link automatically.
                    </p>
                  </div>

                  <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">Your Name</label>
                        <input
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Dhanu Reddy"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">Company</label>
                        <input
                          type="text"
                          required
                          value={regCompany}
                          onChange={(e) => setRegCompany(e.target.value)}
                          placeholder="Apex Studio"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Work Email</label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-shimmer inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <UserPlus className="h-4 w-4" />
                      {loading ? 'Creating...' : 'Create Workspace'}
                    </button>
                  </form>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                    <span className="text-slate-500">Already registered?</span>
                    <button
                      type="button"
                      onClick={() => switchTab('login')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-800 hover:underline"
                    >
                      Flip to Sign In
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Reviewer / Quick Sample Workspace Option */}
            <div className="card-elevated flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <div>
                  <span className="font-semibold text-slate-800">Want to explore sample quotes?</span>
                  <span className="font-mono-code block text-[11px] text-slate-400">
                    demo@quotedesk.app / VolopayDemo2026!
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleOneClickDemo}
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
              >
                Enter Demo
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
