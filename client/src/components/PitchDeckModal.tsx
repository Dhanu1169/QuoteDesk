import React from 'react';
import { Award, DollarSign, ShieldCheck, TrendingUp, X } from 'lucide-react';

export const PitchDeckModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="animate-scale-in max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <TrendingUp className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Business Model &amp; Unit Economics</h2>
              <p className="text-xs text-slate-500">Runs on customer&apos;s Claude plan • 99.8% software gross margin</p>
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

        <div className="space-y-4 p-6 text-xs text-slate-700">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                AI Cost / User
              </div>
              <div className="font-display mt-1 text-2xl font-extrabold text-emerald-700">$0.00</div>
              <p className="mt-0.5 text-[11px] text-emerald-700/80">Zero LLM APIs inside</p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-indigo-800">
                <DollarSign className="h-3.5 w-3.5" />
                Pro Plan
              </div>
              <div className="font-display mt-1 text-2xl font-extrabold text-indigo-700">$29/mo</div>
              <p className="mt-0.5 text-[11px] text-indigo-700/80">~$0.04/mo infra cost</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-amber-800">
                <Award className="h-3.5 w-3.5" />
                Incumbents
              </div>
              <div className="font-display mt-1 text-2xl font-extrabold text-amber-700">$49–$65</div>
              <p className="mt-0.5 text-[11px] text-amber-700/80">PandaDoc / Proposify</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-2 font-bold text-slate-900">Why QuoteDesk (Not Just Claude)</h3>
            <ul className="space-y-1.5 text-slate-600">
              <li>• Hosts persistent live client portals (<code>/q/&lt;slug&gt;</code>) after Claude chat closes.</li>
              <li>• Clients toggle optional add-ons with live total updates &amp; legally e-sign.</li>
              <li>• Captures audit logs &amp; revision Q&amp;A synced back to Claude via MCP.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-2 font-bold text-slate-900">Growth Roadmap</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="font-bold text-slate-900">First 100 Users</div>
                <div className="text-indigo-700">$2.9k MRR</div>
                <div className="mt-0.5 text-[11px] text-slate-500">MCP directory + agency demos</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="font-bold text-slate-900">Year 1</div>
                <div className="text-indigo-700">$174k ARR</div>
                <div className="mt-0.5 text-[11px] text-slate-500">500 teams @ $29/mo</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="font-bold text-slate-900">Year 3</div>
                <div className="text-emerald-700">$2.16M ARR</div>
                <div className="mt-0.5 text-[11px] text-slate-500">4,500 teams + $79 Team tier</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
