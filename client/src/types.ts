export type QuoteStatus = 'DRAFT' | 'SENT' | 'REVISION_REQUESTED' | 'APPROVED' | 'DECLINED';
export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export interface User {
  id: string;
  email: string;
  name: string;
  companyName: string;
  mcpKey: string;
  createdAt: string;
}

export interface McpUrls {
  workspace: string;
  demoDefault: string;
  legacySse: string;
}

export interface AuthSession {
  user: User;
  token: string;
  mcpUrls: McpUrls;
}

export interface QuoteItem {
  id: string;
  quoteId: string;
  position: number;
  category: string;
  title: string;
  description: string;
  quantity: number;
  unitPrice: number;
  isOptional: boolean;
  selectedByDefault: boolean;
  clientSelected: boolean;
  lineTotal: number;
  createdAt: string;
}

export interface QuoteComment {
  id: string;
  quoteId: string;
  authorRole: 'CLIENT' | 'FOUNDER';
  authorName: string;
  body: string;
  createdAt: string;
}

export interface QuoteAuditLog {
  id: string;
  quoteId: string;
  actor: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface QuoteTotals {
  requiredSubtotal: number;
  optionalSelectedSubtotal: number;
  optionalAvailableSubtotal: number;
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  taxAmount: number;
  total: number;
}

export interface QuoteDetail {
  id: string;
  slug: string;
  quoteNumber: string;
  title: string;
  summary: string;
  clientName: string;
  clientEmail: string;
  clientCompany: string;
  founderName?: string;
  founderCompany?: string;
  currency: CurrencyCode;
  discountPercent: number;
  taxPercent: number;
  validUntil: string | null;
  timeline: string;
  terms: string;
  internalNotes?: string;
  status: QuoteStatus;
  source: string;
  viewCount: number;
  lastViewedAt: string | null;
  signedByName: string | null;
  signedByTitle: string | null;
  signedByEmail: string | null;
  signatureData: string | null;
  signatureType: 'DRAW' | 'TYPE' | null;
  signedAt: string | null;
  lockedTotal: number | null;
  createdAt: string;
  updatedAt: string;
  items: QuoteItem[];
  comments: QuoteComment[];
  auditLogs: QuoteAuditLog[];
  totals: QuoteTotals;
}

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  const symbols: Record<CurrencyCode, string> = {
    USD: '$',
    INR: '₹',
    EUR: '€',
    GBP: '£',
  };
  return `${symbols[currency] || '$'}${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
