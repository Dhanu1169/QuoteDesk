import React, { useState } from 'react';
import { Check, Copy, Plug, RefreshCw, Sparkles, Terminal, X } from 'lucide-react';
import type { McpUrls } from '../types';

interface ConnectClaudeModalProps {
  mcpUrls: McpUrls;
  onRotateKey: () => Promise<void>;
  onClose: () => void;
}

const SAMPLE_PROMPTS = [
  {
    label: 'Create Quote from Call Notes',
    prompt:
      'Use QuoteDesk to create a proposal for NovaPay (Sara Chen, sara@novapay.io). Scope: Vendor Onboarding Portal ($3,200) and NetSuite CSV Sync ($1,800), plus optional Priority Slack Support ($450/mo, qty 3, pre-selected). 10% discount, 3-week timeline, publish immediately.',
  },
  {
    label: 'Check Live Client Signatures',
    prompt: 'List all QuoteDesk quotes and summarize which ones are signed or have client questions.',
  },
];

export const ConnectClaudeModal: React.FC<ConnectClaudeModalProps> = ({
  mcpUrls,
  onRotateKey,
  onClose,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);

  const copyText = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const desktopConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        quotedesk: {
          command: 'npx',
          args: ['-y', 'mcp-remote', mcpUrls.workspace],
        },
      },
    },
    null,
    2,
  );

  const handleRotate = async () => {
    setRotating(true);
    try {
      await onRotateKey();
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="animate-scale-in max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Plug className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Connect to Claude (MCP)</h2>
              <p className="text-xs text-slate-500">Customer&apos;s Claude runs the AI. Zero cost to QuoteDesk.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                Remote MCP URL (Streamable HTTP)
              </span>
              <button
                type="button"
                onClick={handleRotate}
                disabled={rotating}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${rotating ? 'animate-spin' : ''}`} />
                Rotate Key
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={mcpUrls.workspace}
                className="font-mono-code w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={() => copyText('workspace', mcpUrls.workspace)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                {copiedKey === 'workspace' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'workspace' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-600">
              <span>Quick demo URL:</span>
              <button
                type="button"
                onClick={() => copyText('default', mcpUrls.demoDefault)}
                className="font-mono-code font-semibold text-indigo-700 hover:underline"
              >
                {mcpUrls.demoDefault}
              </button>
              {copiedKey === 'default' && <span className="font-semibold text-emerald-600">Copied</span>}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              3-Step Claude Setup
            </h3>
            <ol className="space-y-1.5 text-xs leading-relaxed text-slate-700">
              <li>
                <strong>1.</strong> Open <strong>Claude</strong> &rarr; <strong>Settings</strong> &rarr;{' '}
                <strong>Connectors</strong> &rarr; <strong>Add custom connector</strong>.
              </li>
              <li>
                <strong>2.</strong> Name it <code className="font-mono-code rounded bg-slate-100 px-1">QuoteDesk</code>,
                paste the URL above, leave Auth as <strong>None</strong>, click <strong>Add</strong>.
              </li>
              <li>
                <strong>3.</strong> Paste a prompt below in Claude to generate a live quote.
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Test Prompts
            </div>
            {SAMPLE_PROMPTS.map((item, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => copyText(`prompt-${idx}`, item.prompt)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {copiedKey === `prompt-${idx}` ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Copy
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">{item.prompt}</p>
              </div>
            ))}
          </div>

          <details className="rounded-xl border border-slate-200 p-3.5">
            <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <Terminal className="h-3.5 w-3.5" />
              Claude Desktop JSON Bridge (Optional)
            </summary>
            <div className="mt-3 space-y-2">
              <pre className="font-mono-code overflow-x-auto rounded-lg bg-slate-900 p-3 text-[11px] text-sky-300">
                {desktopConfigSnippet}
              </pre>
              <button
                type="button"
                onClick={() => copyText('json', desktopConfigSnippet)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <Copy className="h-3 w-3" />
                {copiedKey === 'json' ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
};
