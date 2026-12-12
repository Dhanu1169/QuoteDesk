import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileEdit,
  FileSignature,
  LogOut,
  MessageSquare,
  Plug,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { api, setStoredToken } from '../api';
import { ConnectClaudeModal } from '../components/ConnectClaudeModal';
import { PitchDeckModal } from '../components/PitchDeckModal';
import { StatusBadge } from '../components/StatusBadge';
import { formatMoney, type AuthSession, type QuoteDetail, type QuoteStatus } from '../types';

interface DashboardPageProps {
  session: AuthSession;
  onSessionUpdate: (session: AuthSession) => void;
  onLogout: () => void;
}

const FILTER_TABS: Array<{ key: 'ALL' | QuoteStatus; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'DRAFT', label: 'Drafts' },
  { key: 'SENT', label: 'Live' },
  { key: 'REVISION_REQUESTED', label: 'Revisions' },
  { key: 'APPROVED', label: 'Signed' },
  { key: 'DECLINED', label: 'Declined' },
];

const STATUS_STRIPE: Record<QuoteStatus, string> = {
  DRAFT: 'border-l-slate-300',
  SENT: 'border-l-indigo-500',
  REVISION_REQUESTED: 'border-l-amber-500',
  APPROVED: 'border-l-emerald-500',
  DECLINED: 'border-l-rose-400',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({ session, onSessionUpdate, onLogout }) => {
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState<QuoteDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | QuoteStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [showPitchModal, setShowPitchModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [creatingBlank, setCreatingBlank] = useState(false);

  const loadQuotes = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await api.listQuotes();
      setQuotes(res.quotes);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadQuotes();
    const timer = setInterval(() => {
      void loadQuotes(true);
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const filteredQuotes = useMemo(() => {
    return quotes.filter((q) => {
      if (statusFilter !== 'ALL' && q.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const needle = searchQuery.toLowerCase();
        return (
          q.title.toLowerCase().includes(needle) ||
          q.clientCompany.toLowerCase().includes(needle) ||
          q.clientName.toLowerCase().includes(needle) ||
          q.quoteNumber.toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [quotes, statusFilter, searchQuery]);

  const metrics = useMemo(() => {
    let pendingCount = 0;
    let approvedCount = 0;
    let draftCount = 0;
    let totalViews = 0;
    let approvedValue = 0;
    let liveValue = 0;

    for (const q of quotes) {
      totalViews += q.viewCount;
      if (q.status === 'APPROVED') {
        approvedCount++;
        approvedValue += q.lockedTotal ?? q.totals.total;
      } else if (q.status === 'SENT' || q.status === 'REVISION_REQUESTED') {
        pendingCount++;
        liveValue += q.totals.total;
      } else if (q.status === 'DRAFT') {
        draftCount++;
      }
    }
    return { pendingCount, approvedCount, draftCount, totalViews, approvedValue, liveValue };
  }, [quotes]);

  const copyToClipboard = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleCreateBlankQuote = async () => {
    setCreatingBlank(true);
    try {
      const res = await api.createQuote({
        title: 'New Client Proposal',
        summary: 'Project goals, core deliverables, and schedule.',
        clientName: 'Client Contact',
        clientEmail: 'client@company.com',
        clientCompany: 'Acme Corp',
        currency: 'USD',
        discountPercent: 0,
        taxPercent: 0,
        validUntil: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString().slice(0, 10),
        timeline: '3 weeks from signature',
        terms: '50% kickoff deposit upon e-signature approval, 50% on final delivery.',
        internalNotes: '',
        status: 'DRAFT',
        lineItems: [
          {
            category: 'Core Build',
            title: 'Phase 1 Deliverable',
            description: 'Initial architecture, build, and deployment.',
            quantity: 1,
            unitPrice: 1500,
            isOptional: false,
            selectedByDefault: true,
          },
        ],
      });
      navigate(`/quotes/${res.quote.id}`);
    } finally {
      setCreatingBlank(false);
    }
  };

  const handleRotateKey = async () => {
    const updated = await api.rotateMcpKey();
    setStoredToken(updated.token);
    onSessionUpdate(updated);
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setStoredToken(null);
    onLogout();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="brand-accent-bar fixed inset-x-0 top-0 z-40" />

      {/* Glass Header */}
      <header className="glass-header sticky top-[3px] z-30 border-b border-slate-200/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
              <FileSignature className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-extrabold text-slate-900">QuoteDesk</span>
                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-flex">
                  <ShieldCheck className="h-3 w-3" />
                  Zero AI Inside
                </span>
              </div>
              <p className="text-[11px] text-slate-500">{session.user.companyName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPitchModal(true)}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 md:inline-flex"
            >
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
              Unit Economics
            </button>
            <button
              type="button"
              onClick={() => setShowMcpModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <Plug className="h-3.5 w-3.5" />
              Connect Claude
            </button>
            <button
              type="button"
              onClick={handleCreateBlankQuote}
              disabled={creatingBlank}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New Quote
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-6">
        {/* Compact MCP Bridge Strip */}
        <div className="hero-mesh flex flex-col justify-between gap-3 rounded-2xl border border-indigo-500/25 px-5 py-3.5 text-white shadow-lg shadow-slate-900/10 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <span className="pulse-dot h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
            <div>
              <span className="text-xs font-bold tracking-wide text-white">Claude MCP Bridge Ready</span>
              <span className="ml-2 hidden text-xs text-slate-300 sm:inline">
                Paste in Claude Connectors to draft quotes directly here.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <code className="font-mono-code max-w-[240px] truncate rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-[11px] text-sky-200 sm:max-w-xs">
              {session.mcpUrls.workspace}
            </code>
            <button
              type="button"
              onClick={() => copyToClipboard('banner-mcp', session.mcpUrls.workspace)}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-indigo-50"
            >
              {copiedId === 'banner-mcp' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedId === 'banner-mcp' ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={() => setShowMcpModal(true)}
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Setup
            </button>
          </div>
        </div>

        {/* Clean 4-Card KPI Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card-elevated card-elevated-hover animate-fade-up stagger-1 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Live Pipeline</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Clock className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="font-display tabular-nums mt-2 text-2xl font-extrabold text-slate-900">
              {formatMoney(metrics.liveValue)}
            </div>
            <div className="mt-1 text-[11px] font-medium text-indigo-600">{metrics.pendingCount} active link(s)</div>
          </div>

          <div className="card-elevated card-elevated-hover animate-fade-up stagger-2 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Approved Revenue</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="font-display tabular-nums mt-2 text-2xl font-extrabold text-emerald-700">
              {formatMoney(metrics.approvedValue)}
            </div>
            <div className="mt-1 text-[11px] font-medium text-emerald-600">{metrics.approvedCount} signed deal(s)</div>
          </div>

          <div className="card-elevated card-elevated-hover animate-fade-up stagger-3 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Drafts to Review</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <FileEdit className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="font-display tabular-nums mt-2 text-2xl font-extrabold text-slate-900">
              {metrics.draftCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Ready for human check</div>
          </div>

          <div className="card-elevated card-elevated-hover animate-fade-up stagger-4 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Client Views</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <Eye className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="font-display tabular-nums mt-2 text-2xl font-extrabold text-slate-900">
              {metrics.totalViews}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Tracked live portals</div>
          </div>
        </div>

        {/* Clean Filter & Search Toolbar */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
            {FILTER_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatusFilter(t.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === t.key ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search quotes..."
                className="w-52 rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => loadQuotes(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>

        {/* Quotes Feed */}
        {loading ? (
          <div className="card-elevated rounded-2xl p-12 text-center text-sm text-slate-500">Loading quotes...</div>
        ) : filteredQuotes.length === 0 ? (
          <div className="card-elevated rounded-2xl border-dashed p-12 text-center">
            <p className="text-sm font-semibold text-slate-700">No quotes found</p>
            <p className="mt-1 text-xs text-slate-500">Ask Claude via MCP or click New Quote.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredQuotes.map((q) => {
              const publicUrl = `${window.location.origin}/q/${q.slug}`;
              const displayTotal = q.lockedTotal ?? q.totals.total;
              return (
                <div
                  key={q.id}
                  className={`card-elevated card-elevated-hover animate-fade-up flex flex-col justify-between gap-4 rounded-2xl border-l-4 p-5 lg:flex-row lg:items-center ${
                    STATUS_STRIPE[q.status]
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-[11px] font-semibold text-slate-500">{q.quoteNumber}</span>
                      <StatusBadge status={q.status} />
                      <span className="text-[11px] font-medium text-slate-400">
                        {q.source === 'CLAUDE_MCP' ? '• Via Claude MCP' : '• Manual'}
                      </span>
                    </div>

                    <Link
                      to={`/quotes/${q.id}`}
                      className="font-display block truncate text-base font-bold text-slate-900 transition hover:text-indigo-600"
                    >
                      {q.title}
                    </Link>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {q.clientCompany} <span className="font-normal text-slate-400">({q.clientName})</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                        {q.viewCount}
                      </span>
                      {q.comments.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <MessageSquare className="h-3.5 w-3.5" />
                          {q.comments.length}
                        </span>
                      )}
                      {q.signedAt && (
                        <span className="font-medium text-emerald-700">
                          Signed by {q.signedByName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 lg:justify-end lg:border-t-0 lg:pt-0">
                    <div className="text-left lg:text-right">
                      <div className="font-display tabular-nums text-xl font-extrabold text-slate-900">
                        {formatMoney(displayTotal, q.currency)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {q.items.filter((i) => !i.isOptional).length} core •{' '}
                        {q.items.filter((i) => i.isOptional).length} add-on
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyToClipboard(q.id, publicUrl)}
                        title="Copy live client link"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        {copiedId === q.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === q.id ? 'Copied' : 'Link'}
                      </button>

                      <a
                        href={`/q/${q.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Client View
                      </a>

                      <Link
                        to={`/quotes/${q.id}`}
                        className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
                      >
                        Edit
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {showMcpModal && (
        <ConnectClaudeModal
          mcpUrls={session.mcpUrls}
          onRotateKey={handleRotateKey}
          onClose={() => setShowMcpModal(false)}
        />
      )}

      {showPitchModal && <PitchDeckModal onClose={() => setShowPitchModal(false)} />}
    </div>
  );
};
