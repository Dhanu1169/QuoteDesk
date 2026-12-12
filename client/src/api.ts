import type { AuthSession, CurrencyCode, QuoteDetail, QuoteStatus } from './types';

const TOKEN_STORAGE_KEY = 'quotedesk_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () => request<{ status: string; aiInside: boolean; mcpEndpoint: string }>('/api/health'),

  login: (email: string, password: string) =>
    request<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { email: string; name: string; companyName: string; password: string }) =>
    request<AuthSession>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    request<AuthSession>('/api/auth/demo', {
      method: 'POST',
    }),

  me: () => request<AuthSession>('/api/auth/me'),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  rotateMcpKey: () => request<AuthSession>('/api/auth/rotate-mcp-key', { method: 'POST' }),

  listQuotes: (status?: string) =>
    request<{ quotes: QuoteDetail[] }>(
      status && status !== 'ALL' ? `/api/quotes?status=${encodeURIComponent(status)}` : '/api/quotes',
    ),

  getQuote: (id: string) => request<{ quote: QuoteDetail }>(`/api/quotes/${encodeURIComponent(id)}`),

  createQuote: (payload: {
    title: string;
    summary: string;
    clientName: string;
    clientEmail: string;
    clientCompany: string;
    currency: CurrencyCode;
    discountPercent: number;
    taxPercent: number;
    validUntil: string | null;
    timeline: string;
    terms: string;
    internalNotes: string;
    status: QuoteStatus;
    lineItems: Array<{
      category: string;
      title: string;
      description: string;
      quantity: number;
      unitPrice: number;
      isOptional: boolean;
      selectedByDefault: boolean;
    }>;
  }) =>
    request<{ quote: QuoteDetail }>('/api/quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateQuote: (id: string, payload: Record<string, unknown>) =>
    request<{ quote: QuoteDetail }>(`/api/quotes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  publishQuote: (id: string) =>
    request<{ quote: QuoteDetail; liveUrl: string }>(`/api/quotes/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
    }),

  addFounderComment: (id: string, body: string) =>
    request<{ quote: QuoteDetail }>(`/api/quotes/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),

  deleteQuote: (id: string) =>
    request<{ ok: boolean }>(`/api/quotes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getPublicQuote: (slug: string, preview = false) =>
    request<{ quote: QuoteDetail }>(
      `/api/public/quotes/${encodeURIComponent(slug)}${preview ? '?preview=1' : ''}`,
    ),

  togglePublicAddon: (slug: string, itemId: string, selected: boolean) =>
    request<{ quote: QuoteDetail }>(`/api/public/quotes/${encodeURIComponent(slug)}/toggle-addon`, {
      method: 'POST',
      body: JSON.stringify({ itemId, selected }),
    }),

  addPublicComment: (slug: string, authorName: string, body: string) =>
    request<{ quote: QuoteDetail }>(`/api/public/quotes/${encodeURIComponent(slug)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ authorName, body }),
    }),

  approvePublicQuote: (
    slug: string,
    payload: {
      signedByName: string;
      signedByTitle: string;
      signedByEmail: string;
      signatureData: string;
      signatureType: 'DRAW' | 'TYPE';
      selectedOptionalItemIds: string[];
    },
  ) =>
    request<{ quote: QuoteDetail }>(`/api/public/quotes/${encodeURIComponent(slug)}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  declinePublicQuote: (slug: string, authorName: string, reason: string) =>
    request<{ quote: QuoteDetail }>(`/api/public/quotes/${encodeURIComponent(slug)}/decline`, {
      method: 'POST',
      body: JSON.stringify({ authorName, reason }),
    }),
};
