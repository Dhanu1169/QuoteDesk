import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  History,
  Lock,
  MessageSquare,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import { StatusBadge } from '../components/StatusBadge';
import { formatMoney, type CurrencyCode, type QuoteDetail, type QuoteStatus } from '../types';

interface EditableItem {
  id?: string;
  category: string;
  title: string;
  description: string;
  quantity: number;
  unitPrice: number;
  isOptional: boolean;
  selectedByDefault: boolean;
  clientSelected: boolean;
}

export const QuoteEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [quote, setQuote] = useState<QuoteDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [validUntil, setValidUntil] = useState('');
  const [timeline, setTimeline] = useState('');
  const [terms, setTerms] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [status, setStatus] = useState<QuoteStatus>('DRAFT');
  const [items, setItems] = useState<EditableItem[]>([]);

  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const hydrateForm = (q: QuoteDetail) => {
    setQuote(q);
    setTitle(q.title);
    setSummary(q.summary);
    setClientName(q.clientName);
    setClientEmail(q.clientEmail);
    setClientCompany(q.clientCompany);
    setCurrency(q.currency);
    setDiscountPercent(q.discountPercent);
    setTaxPercent(q.taxPercent);
    setValidUntil(q.validUntil || '');
    setTimeline(q.timeline);
    setTerms(q.terms);
    setInternalNotes(q.internalNotes || '');
    setStatus(q.status);
    setItems(
      q.items.map((it) => ({
        id: it.id,
        category: it.category,
        title: it.title,
        description: it.description,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        isOptional: it.isOptional,
        selectedByDefault: it.selectedByDefault,
        clientSelected: it.clientSelected,
      })),
    );
  };

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getQuote(id)
      .then((res) => hydrateForm(res.quote))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load quote'))
      .finally(() => setLoading(false));
  }, [id]);

  const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

  const liveTotals = useMemo(() => {
    let requiredSubtotal = 0;
    let optionalSelectedSubtotal = 0;
    for (const item of items) {
      const line = round2(Number(item.quantity || 0) * Number(item.unitPrice || 0));
      if (!item.isOptional) {
        requiredSubtotal += line;
      } else if (item.clientSelected) {
        optionalSelectedSubtotal += line;
      }
    }
    requiredSubtotal = round2(requiredSubtotal);
    optionalSelectedSubtotal = round2(optionalSelectedSubtotal);
    const subtotal = round2(requiredSubtotal + optionalSelectedSubtotal);
    const disc = round2(subtotal * (Math.max(0, Math.min(100, Number(discountPercent || 0))) / 100));
    const afterDisc = round2(Math.max(0, subtotal - disc));
    const tax = round2(afterDisc * (Math.max(0, Math.min(100, Number(taxPercent || 0))) / 100));
    return {
      requiredSubtotal,
      optionalSelectedSubtotal,
      subtotal,
      discountAmount: disc,
      taxAmount: tax,
      total: round2(afterDisc + tax),
    };
  }, [items, discountPercent, taxPercent]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleSave = async (overrideStatus?: QuoteStatus): Promise<boolean> => {
    if (!quote) return false;
    if (items.length === 0) {
      setError('A quote must have at least one line item.');
      return false;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await api.updateQuote(quote.id, {
        title,
        summary,
        clientName,
        clientEmail,
        clientCompany,
        currency,
        discountPercent: Number(discountPercent || 0),
        taxPercent: Number(taxPercent || 0),
        validUntil: validUntil || null,
        timeline,
        terms,
        internalNotes,
        status: overrideStatus ?? status,
        lineItems: items.map((it) => ({
          ...it,
          quantity: Number(it.quantity || 1),
          unitPrice: Number(it.unitPrice || 0),
        })),
      });
      hydrateForm(res.quote);
      showToast('Changes saved.');
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quote');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!quote) return;
    setPublishing(true);
    try {
      const ok = await handleSave('SENT');
      if (ok) {
        const liveUrl = `${window.location.origin}/q/${quote.slug}`;
        await navigator.clipboard.writeText(liveUrl).catch(() => {});
        showToast('Quote is LIVE! Client approval link copied.');
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async () => {
    if (!quote) return;
    if (!window.confirm(`Delete ${quote.quoteNumber} ("${quote.title}")?`)) return;
    await api.deleteQuote(quote.id);
    navigate('/');
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await api.addFounderComment(quote.id, replyText.trim());
      hydrateForm(res.quote);
      setReplyText('');
      showToast('Reply sent to client portal.');
    } finally {
      setSendingReply(false);
    }
  };

  const addLineItem = (optional: boolean) => {
    setItems((prev) => [
      ...prev,
      {
        category: optional ? 'Optional Add-On' : 'Deliverable',
        title: optional ? 'New Optional Add-On' : 'New Deliverable',
        description: '',
        quantity: 1,
        unitPrice: 500,
        isOptional: optional,
        selectedByDefault: true,
        clientSelected: true,
      },
    ]);
  };

  const updateItem = (idx: number, patch: Partial<EditableItem>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, ...patch };
        if (patch.isOptional === false) {
          next.clientSelected = true;
          next.selectedByDefault = true;
        }
        return next;
      }),
    );
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading editor...
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-700">
        <p className="text-sm font-semibold">{error || 'Quote not found'}</p>
        <Link to="/" className="text-xs font-semibold text-indigo-600 hover:underline">
          &larr; Back to Dashboard
        </Link>
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/q/${quote.slug}`;

  return (
    <div className="min-h-screen bg-slate-50 pb-20 text-slate-900">
      <div className="brand-accent-bar fixed inset-x-0 top-0 z-40" />

      {/* Header */}
      <header className="glass-header sticky top-[3px] z-30 border-b border-slate-200/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-code text-[11px] font-bold text-slate-500">{quote.quoteNumber}</span>
                <StatusBadge status={status} />
              </div>
              <p className="max-w-sm truncate text-sm font-bold text-slate-900 sm:max-w-md">{title || quote.title}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-code tabular-nums hidden rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-800 sm:inline-block">
              {formatMoney(liveTotals.total, currency)}
            </span>

            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(publicUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>

            <a
              href={`/q/${quote.slug}?preview=1`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Preview
            </a>

            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save'}
            </button>

            {status !== 'APPROVED' && (
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing || saving}
                className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {status === 'DRAFT' ? 'Publish Live' : 'Publish & Copy'}
              </button>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div className="animate-scale-in fixed right-5 bottom-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {error && (
        <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        </div>
      )}

      <div className="mx-auto mt-6 grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-12">
        {/* Main Editor Column */}
        <div className="space-y-6 lg:col-span-8">
          <section className="card-elevated rounded-2xl p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">Proposal &amp; Client</h2>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as QuoteStatus)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="DRAFT">Draft</option>
                <option value="SENT">Live (Sent)</option>
                <option value="REVISION_REQUESTED">Revision Requested</option>
                <option value="APPROVED">Approved</option>
                <option value="DECLINED">Declined</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Client Name</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Company</label>
                <input
                  type="text"
                  value={clientCompany}
                  onChange={(e) => setClientCompany(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Client Email</label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Valid Until</label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Executive Summary</label>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm leading-relaxed transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Timeline</label>
                <input
                  type="text"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Line Items */}
          <section className="card-elevated rounded-2xl p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">Scope &amp; Pricing</h2>
                <p className="text-xs text-slate-500">Edit deliverables or configure optional client add-ons.</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => addLineItem(false)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Core Item
                </button>
                <button
                  type="button"
                  onClick={() => addLineItem(true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Optional Add-On
                </button>
              </div>
            </div>

            <div className="space-y-3.5">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl border p-4 transition ${
                    item.isOptional
                      ? 'border-indigo-200/90 bg-indigo-50/35'
                      : 'border-slate-200/90 bg-slate-50/60'
                  }`}
                >
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-500">Category</label>
                      <input
                        type="text"
                        value={item.category}
                        onChange={(e) => updateItem(idx, { category: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-500">Item Title</label>
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateItem(idx, { title: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-500">Qty</label>
                      <input
                        type="number"
                        min={0.1}
                        step="any"
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                        className="tabular-nums w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-500">Unit Price</label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.unitPrice}
                        onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })}
                        className="tabular-nums w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-12">
                      <textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) => updateItem(idx, { description: e.target.value })}
                        placeholder="Scope description..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={item.isOptional}
                          onChange={(e) => updateItem(idx, { isOptional: e.target.checked })}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                        Optional add-on
                      </label>
                      {item.isOptional && (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
                          <input
                            type="checkbox"
                            checked={item.clientSelected}
                            onChange={(e) =>
                              updateItem(idx, {
                                clientSelected: e.target.checked,
                                selectedByDefault: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                          Pre-selected
                        </label>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono-code tabular-nums text-xs font-bold text-slate-900">
                        {formatMoney(round2(Number(item.quantity || 0) * Number(item.unitPrice || 0)), currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        disabled={items.length <= 1}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        title="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Terms & Private Notes */}
          <section className="card-elevated rounded-2xl p-6">
            <h2 className="font-display mb-4 text-base font-bold text-slate-900">Terms &amp; Private Notes</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">Client Terms</label>
                <textarea
                  rows={3}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm leading-relaxed focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                  Internal Notes (never shown to client)
                </label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6 lg:col-span-4">
          <section className="card-elevated rounded-2xl p-5">
            <h3 className="font-display mb-3 text-sm font-bold text-slate-900">Pricing Summary</h3>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  className="tabular-nums w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Tax %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(Number(e.target.value))}
                  className="tabular-nums w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Core Scope</span>
                <span className="font-mono-code tabular-nums font-medium">
                  {formatMoney(liveTotals.requiredSubtotal, currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Selected Add-Ons</span>
                <span className="font-mono-code tabular-nums font-medium">
                  {formatMoney(liveTotals.optionalSelectedSubtotal, currency)}
                </span>
              </div>
              {liveTotals.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({discountPercent}%)</span>
                  <span className="font-mono-code tabular-nums font-medium">
                    -{formatMoney(liveTotals.discountAmount, currency)}
                  </span>
                </div>
              )}
              {liveTotals.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({taxPercent}%)</span>
                  <span className="font-mono-code tabular-nums font-medium">
                    {formatMoney(liveTotals.taxAmount, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2.5 text-base font-extrabold text-slate-900">
                <span>Total</span>
                <span className="font-mono-code tabular-nums">{formatMoney(liveTotals.total, currency)}</span>
              </div>
            </div>

            {quote.signedAt && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p className="font-bold">Signed by {quote.signedByName}</p>
                <p className="mt-0.5 text-[11px] text-emerald-700">
                  {quote.signedByTitle} • Locked {formatMoney(quote.lockedTotal ?? liveTotals.total, currency)}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleDelete}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Quote
            </button>
          </section>

          <section className="card-elevated rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Client Thread ({quote.comments.length})
              </h3>
            </div>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {quote.comments.length === 0 ? (
                <p className="text-xs text-slate-400">No messages yet.</p>
              ) : (
                quote.comments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl p-3 text-xs ${
                      c.authorRole === 'CLIENT'
                        ? 'border border-amber-200 bg-amber-50/70'
                        : 'border border-indigo-200 bg-indigo-50/70'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between font-semibold">
                      <span className="text-slate-800">{c.authorName}</span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="leading-relaxed text-slate-700">{c.body}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendReply} className="mt-3 flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Reply to client..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </section>

          <section className="card-elevated rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-slate-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">Audit Log</h3>
            </div>
            <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
              {quote.auditLogs.map((log) => (
                <div key={log.id} className="border-l-2 border-indigo-200 pl-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{log.action}</span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    <strong>{log.actor}:</strong> {log.details}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
