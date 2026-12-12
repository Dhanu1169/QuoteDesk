import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FileSignature, Lock, Plug, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { api, setStoredToken } from '../api';
import type { AuthSession } from '../types';

interface AuthPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('demo@quotedesk.app');
  const [password, setPassword] = useState('VolopayDemo2026!');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session =
        tab === 'login'
          ? await api.login(email, password)
          : await api.register({ email, password, name, companyName });
      setStoredToken(session.token);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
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
        {/* Left Hero Canvas */}
        <div className="hero-mesh relative flex flex-col justify-between px-8 py-12 text-slate-100 lg:col-span-7 lg:px-16 lg:py-16">
          <div className="animate-fade-up max-w-xl">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/30">
                  <FileSignature className="h-5 w-5" />
                </div>
                <span className="font-display text-xl font-extrabold tracking-tight text-white">QuoteDesk</span>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-400" />
                Zero AI Inside • $0 LLM Cost
              </span>
            </div>

            <h1 className="font-display mt-12 text-4xl leading-[1.12] font-extrabold tracking-tight text-white sm:text-5xl">
              Claude drafts the deal.
              <span className="block bg-gradient-to-r from-indigo-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                QuoteDesk gets it signed.
              </span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
              Live B2B proposals, interactive scope add-ons, and legal e-signatures — running on your customer&apos;s own
              Claude subscription via MCP.
            </p>

            {/* 3 Clean Step Pills */}
            <div className="mt-9 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm transition hover:border-indigo-400/40 hover:bg-white/[0.07]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono-code text-[11px] font-bold text-indigo-300">01</span>
                  <Plug className="h-4 w-4 text-indigo-300" />
                </div>
                <div className="text-xs font-bold text-white">Ask Claude</div>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">Paste call notes; MCP creates the quote.</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm transition hover:border-sky-400/40 hover:bg-white/[0.07]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono-code text-[11px] font-bold text-sky-300">02</span>
                  <SlidersHorizontal className="h-4 w-4 text-sky-300" />
                </div>
                <div className="text-xs font-bold text-white">Tune &amp; Publish</div>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">Edit prices, add-ons &amp; terms live.</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm transition hover:border-emerald-400/40 hover:bg-white/[0.07]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono-code text-[11px] font-bold text-emerald-300">03</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                </div>
                <div className="text-xs font-bold text-white">Client Signs</div>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">Interactive portal + e-signature.</p>
              </div>
            </div>
          </div>

          {/* Floating Visual Mini Preview */}
          <div className="animate-float mt-10 hidden max-w-md rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-md sm:block">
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

        {/* Right Auth Panel */}
        <div className="dot-grid flex items-center justify-center px-6 py-12 lg:col-span-5 lg:px-12">
          <div className="animate-fade-up w-full max-w-md space-y-5">
            {/* Reviewer Instant Access */}
            <div className="card-elevated flex items-center justify-between gap-3 rounded-2xl border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 to-white p-4">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  Demo Workspace Access
                </div>
                <div className="font-mono-code mt-0.5 truncate text-xs text-slate-600">
                  demo@quotedesk.app • VolopayDemo2026!
                </div>
              </div>
              <button
                type="button"
                onClick={handleOneClickDemo}
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-50"
              >
                Enter Demo
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Auth Form Card */}
            <div className="card-elevated rounded-2xl p-7">
              <div className="mb-6 flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 transition ${
                    tab === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setEmail('');
                    setPassword('');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 transition ${
                    tab === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Create Workspace
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {tab === 'register' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Your Name</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Studio / Company</label>
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Mercer Studio"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Work Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" />
                  {loading ? 'Signing in...' : tab === 'login' ? 'Sign In' : 'Create Workspace'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
