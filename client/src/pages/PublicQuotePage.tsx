import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileSignature,
  MessageSquare,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import { SignaturePad } from '../components/SignaturePad';
import { StatusBadge } from '../components/StatusBadge';
import { formatMoney, type QuoteDetail } from '../types';

export const PublicQuotePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';

  const [quote, setQuote] = useState<QuoteDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [signedByName, setSignedByName] = useState('');
  const [signedByTitle, setSignedByTitle] = useState('');
  const [signedByEmail, setSignedByEmail] = useState('');
  const [signature, setSignature] = useState<{ type: 'DRAW' | 'TYPE'; data: string }>({
    type: 'DRAW',
    data: '',
  });
  const [submittingSign, setSubmittingSign] = useState(false);
  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [declineReason, setDeclineReason] = useState('');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    api
      .getPublicQuote(slug, isPreview)
      .then((res) => {
        setQuote(res.quote);
        setSignedByName(res.quote.clientName || '');
        setSignedByEmail(res.quote.clientEmail || '');
        setCommentAuthor(res.quote.clientName || '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Quote link not found'))
      .finally(() => setLoading(false));
  }, [slug, isPreview]);

  const handleToggleAddon = async (itemId: string, nextSelected: boolean) => {
    if (!slug || !quote || quote.status === 'APPROVED' || quote.status === 'DECLINED') return;
    setTogglingId(itemId);
    setError(null);
    try {
      const res = await api.togglePublicAddon(slug, itemId, nextSelected);
      setQuote(res.quote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update optional add-on');
    } finally {
      setTogglingId(null);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !commentBody.trim()) return;
    setPostingComment(true);
    setError(null);
    try {
      const res = await api.addPublicComment(slug, commentAuthor.trim() || 'Client', commentBody.trim());
      setQuote(res.quote);
      setCommentBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post message');
    } finally {
      setPostingComment(false);
    }
  };

  const handleApproveAndSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !quote) return;
    if (!signature.data.trim()) {
      setError('Please draw or type your signature before approving.');
      return;
    }
    setError(null);
    setSubmittingSign(true);
    try {
      const selectedOptionalItemIds = quote.items
        .filter((i) => i.isOptional && i.clientSelected)
        .map((i) => i.id);
      const res = await api.approvePublicQuote(slug, {
        signedByName,
        signedByTitle,
        signedByEmail,
        signatureData: signature.data,
        signatureType: signature.type,
        selectedOptionalItemIds,
      });
      setQuote(res.quote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete signature');
    } finally {
      setSubmittingSign(false);
    }
  };

  const handleDecline = async () => {
    if (!slug || !quote) return;
    setSubmittingSign(true);
    try {
      const res = await api.declinePublicQuote(slug, signedByName || quote.clientName, declineReason);
      setQuote(res.quote);
      setShowDeclineBox(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not decline quote');
    } finally {
      setSubmittingSign(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading proposal...
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <FileSignature className="h-10 w-10 text-slate-400" />
        <h1 className="mt-3 text-lg font-bold text-slate-900">Quote Not Found</h1>
        <p className="mt-1 text-sm text-slate-500">{error || 'This link may be invalid or removed.'}</p>
      </div>
    );
  }

  const coreItems = quote.items.filter((i) => !i.isOptional);
  const optionalItems = quote.items.filter((i) => i.isOptional);
  const locked = quote.status === 'APPROVED' || quote.status === 'DECLINED';
  const finalAmount = quote.lockedTotal ?? quote.totals.total;

  return (
    <div className="dot-grid min-h-screen bg-slate-100/80 pb-20 text-slate-900">
      <div className="brand-accent-bar no-print fixed inset-x-0 top-0 z-40" />

      {/* Top Nav */}
      <div className="no-print glass-header sticky top-[3px] z-30 border-b border-slate-200/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <FileSignature className="h-4 w-4" />
            </div>
            <div>
              <span className="font-display text-sm font-bold text-slate-900">
                {quote.founderCompany || 'QuoteDesk'}
              </span>
              <span className="font-mono-code ml-2 text-xs text-slate-400">{quote.quoteNumber}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <StatusBadge status={quote.status} />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
          </div>
        </div>
      </div>

      <main className="animate-fade-up mx-auto mt-7 max-w-5xl space-y-6 px-4 sm:px-6">
        {quote.status === 'APPROVED' && (
          <div className="animate-scale-in card-elevated rounded-2xl border-emerald-300 bg-gradient-to-r from-emerald-50 to-white p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-emerald-950">
                    Proposal Approved &amp; Signed
                  </h2>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    <strong>{quote.signedByName}</strong> ({quote.signedByTitle}) •{' '}
                    {quote.signedAt ? new Date(quote.signedAt).toLocaleString() : ''} • Locked{' '}
                    <strong className="tabular-nums">{formatMoney(finalAmount, quote.currency)}</strong>
                  </p>
                </div>
              </div>
              {quote.signatureData && (
                <div className="rounded-xl border border-emerald-200 bg-white px-4 py-2 text-center shadow-2xs">
                  {quote.signatureType === 'DRAW' && quote.signatureData.startsWith('data:image') ? (
                    <img src={quote.signatureData} alt="Client Signature" className="mx-auto h-12 object-contain" />
                  ) : (
                    <span className="font-signature text-2xl text-slate-900">{quote.signatureData}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {quote.status === 'DECLINED' && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
            This proposal was declined. Contact {quote.founderName || quote.founderCompany} for updates.
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        {/* Proposal Document */}
        <div className="card-elevated overflow-hidden rounded-3xl">
          <div className="hero-mesh p-7 text-white sm:p-10">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Prepared for {quote.clientCompany}
                </p>
                <h1 className="font-display mt-2 text-2xl leading-tight font-extrabold sm:text-3xl">{quote.title}</h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">{quote.summary}</p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-4 text-right backdrop-blur-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">Total Investment</div>
                <div className="font-display tabular-nums mt-1 text-3xl font-extrabold text-white">
                  {formatMoney(finalAmount, quote.currency)}
                </div>
                {quote.validUntil && (
                  <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-300">
                    <Calendar className="h-3 w-3" />
                    Valid until {quote.validUntil}
                    {(() => {
                      const days = Math.ceil((new Date(quote.validUntil).getTime() - Date.now()) / 86400000);
                      return Number.isFinite(days) && days >= 0 ? ` (${days}d left)` : '';
                    })()}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-4 text-xs text-slate-300">
              <span>
                Attention: <strong className="text-white">{quote.clientName}</strong>
              </span>
              {quote.timeline && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-indigo-300" />
                  <strong className="text-white">{quote.timeline}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-8 bg-white p-6 sm:p-10 lg:grid-cols-12">
            {/* Scope & Interactive Add-Ons */}
            <div className="space-y-8 lg:col-span-7">
              <div>
                <h2 className="font-display mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Core Deliverables
                </h2>
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                  {coreItems.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-4 p-4">
                      <div>
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                          {item.category}
                        </span>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900">{item.title}</h3>
                        {item.description && (
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.description}</p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-400">
                          Qty {item.quantity} &times; {formatMoney(item.unitPrice, quote.currency)}
                        </p>
                      </div>
                      <div className="font-mono-code tabular-nums shrink-0 text-sm font-bold text-slate-900">
                        {formatMoney(item.lineTotal, quote.currency)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {optionalItems.length > 0 && (
                <div>
                  <h2 className="font-display mb-3 text-xs font-bold uppercase tracking-wider text-indigo-700">
                    Optional Add-Ons {!locked && '— Click to Customize'}
                  </h2>
                  <div className="space-y-3">
                    {optionalItems.map((item) => (
                      <label
                        key={item.id}
                        className={`flex cursor-pointer items-start justify-between gap-4 rounded-2xl border p-4 transition-all ${
                          item.clientSelected
                            ? 'border-indigo-400 bg-indigo-50/50 shadow-xs'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        } ${locked ? 'cursor-default opacity-85' : ''}`}
                      >
                        <div className="flex items-start gap-3.5">
                          <input
                            type="checkbox"
                            disabled={locked || togglingId === item.id}
                            checked={item.clientSelected}
                            onChange={(e) => handleToggleAddon(item.id, e.target.checked)}
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            data-checked={item.clientSelected ? 'true' : 'false'}
                            className="toggle-pill mt-0.5"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                              {item.clientSelected && (
                                <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                  Included
                                </span>
                              )}
                            </div>
                            {item.description && (
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.description}</p>
                            )}
                            <p className="mt-1 text-[11px] text-slate-400">
                              Qty {item.quantity} &times; {formatMoney(item.unitPrice, quote.currency)}
                            </p>
                          </div>
                        </div>
                        <div className="font-mono-code tabular-nums shrink-0 text-sm font-bold text-slate-900">
                          +{formatMoney(item.lineTotal, quote.currency)}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {quote.terms && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Terms &amp; Schedule</h3>
                  <p className="mt-1.5 text-xs leading-relaxed whitespace-pre-line text-slate-600">{quote.terms}</p>
                </div>
              )}

              {/* Questions Thread */}
              <div className="no-print rounded-2xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">Questions &amp; Revisions</h3>
                </div>
                <div className="space-y-2.5">
                  {quote.comments.length === 0 ? (
                    <p className="text-xs text-slate-400">No messages yet. Ask anything below.</p>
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
                        <div className="mb-1 flex justify-between font-semibold">
                          <span>
                            {c.authorName} • {c.authorRole === 'CLIENT' ? 'Client' : quote.founderCompany || 'Provider'}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(c.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="leading-relaxed text-slate-700">{c.body}</p>
                      </div>
                    ))
                  )}
                </div>

                {!locked && (
                  <form onSubmit={handlePostComment} className="mt-3 space-y-2">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        value={commentAuthor}
                        onChange={(e) => setCommentAuthor(e.target.value)}
                        placeholder="Your name"
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        placeholder="Ask a question or request a revision..."
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:col-span-2"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={postingComment}
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      {postingComment ? 'Posting...' : 'Send Message'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Right Investment & E-Signature Card */}
            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-5">
                <h3 className="font-display mb-3 text-sm font-bold text-slate-900">Investment Summary</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Core Scope</span>
                    <span className="font-mono-code tabular-nums font-semibold">
                      {formatMoney(quote.totals.requiredSubtotal, quote.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Selected Add-Ons</span>
                    <span className="font-mono-code tabular-nums font-semibold">
                      {formatMoney(quote.totals.optionalSelectedSubtotal, quote.currency)}
                    </span>
                  </div>
                  {quote.totals.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount ({quote.discountPercent}%)</span>
                      <span className="font-mono-code tabular-nums font-semibold">
                        -{formatMoney(quote.totals.discountAmount, quote.currency)}
                      </span>
                    </div>
                  )}
                  {quote.totals.taxAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Tax ({quote.taxPercent}%)</span>
                      <span className="font-mono-code tabular-nums font-semibold">
                        {formatMoney(quote.totals.taxAmount, quote.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-900">
                    <span>Total Due</span>
                    <span className="font-mono-code tabular-nums">{formatMoney(finalAmount, quote.currency)}</span>
                  </div>
                </div>
              </div>

              {!locked && (
                <form
                  onSubmit={handleApproveAndSign}
                  className="no-print space-y-4 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <ShieldCheck className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900">Approve &amp; E-Sign</h3>
                      <p className="text-[11px] text-slate-500">Locks selected add-ons &amp; timestamps acceptance.</p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                      <input
                        type="text"
                        required
                        value={signedByName}
                        onChange={(e) => setSignedByName(e.target.value)}
                        placeholder="Jane Doe"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Title / Role</label>
                      <input
                        type="text"
                        required
                        value={signedByTitle}
                        onChange={(e) => setSignedByTitle(e.target.value)}
                        placeholder="VP Operations"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Work Email</label>
                    <input
                      type="email"
                      required
                      value={signedByEmail}
                      onChange={(e) => setSignedByEmail(e.target.value)}
                      placeholder="jane@company.com"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Signature</label>
                    <SignaturePad signerName={signedByName} onChange={setSignature} />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingSign}
                    className="btn-shimmer inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {submittingSign
                      ? 'Signing...'
                      : `Approve & Sign — ${formatMoney(finalAmount, quote.currency)}`}
                  </button>

                  {!showDeclineBox ? (
                    <button
                      type="button"
                      onClick={() => setShowDeclineBox(true)}
                      className="block w-full text-center text-xs font-medium text-slate-400 transition hover:text-rose-600"
                    >
                      Decline proposal
                    </button>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                      <input
                        type="text"
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        placeholder="Optional reason..."
                        className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleDecline}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Confirm Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowDeclineBox(false)}
                          className="rounded-lg px-2.5 py-1.5 text-xs text-slate-600 hover:bg-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
