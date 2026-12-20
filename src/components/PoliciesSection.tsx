import React from 'react';
import { FileCheck2, Phone, MessageCircle, ShieldCheck, AlertTriangle } from 'lucide-react';
import {
  CONFIRMED_POLICIES,
  OWNER_CONFIRMATION_POLICIES,
  CORRIDOR_FACTS,
  getWhatsAppBookingUrl,
} from '../data/schedule';

export const PoliciesSection: React.FC = () => {
  return (
    <section
      id="policies"
      aria-labelledby="policies-heading"
      className="w-full scroll-mt-24 bg-white dark:bg-[#0D1629] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/90 shadow-lg p-5 sm:p-7 lg:p-8 transition-colors duration-200"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#0038BD] dark:text-blue-400">
            <FileCheck2 className="w-3.5 h-3.5 text-[#EF8E01]" />
            <span>Service Policies &amp; Customer Terms</span>
          </div>
          <h2
            id="policies-heading"
            className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-1 text-balance"
          >
            Booking, Delivery &amp; Handling Policies
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed max-w-[65ch]">
            Standard operational policies are separated below from commercial terms that require direct confirmation with the owner before dispatch.
          </p>
        </div>

        <a
          href={CORRIDOR_FACTS.phoneHref}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm font-bold text-[#0038BD] dark:text-blue-300 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0 transition-colors"
        >
          <Phone className="w-4 h-4 text-[#EF8E01]" />
          <span className="tabular-nums">Owner Desk: {CORRIDOR_FACTS.phoneDisplay}</span>
        </a>
      </div>

      {/* Part 1: Confirmed Service Policies */}
      <div className="mt-6">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            1. Confirmed Service Policies
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
          {CONFIRMED_POLICIES.map((policy) => (
            <div
              key={policy.id}
              className="pb-5 border-b border-slate-200/70 dark:border-slate-800/80 space-y-1.5"
            >
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                {policy.title}
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {policy.summary}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Part 2: Policies Requiring Owner Confirmation */}
      <div className="mt-7 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/90 dark:border-amber-800/50 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-amber-200/80 dark:border-amber-800/50">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#EF8E01] shrink-0" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-950 dark:text-amber-200">
                2. Terms Requiring Direct Owner Confirmation ({CORRIDOR_FACTS.phoneDisplay})
              </h3>
            </div>
            <p className="text-sm text-amber-900/90 dark:text-amber-200/90 mt-1">
              These specific cases are confirmed directly with {CORRIDOR_FACTS.teamNames} over phone or WhatsApp rather than assumed automatically online.
            </p>
          </div>

          <a
            href={getWhatsAppBookingUrl(
              'Hello Joshi Couriers, I would like to confirm commercial terms (value cover, bulk rate, or post-pickup handling) before booking.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors self-start sm:self-auto"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Confirm on WhatsApp</span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5 mt-5">
          {OWNER_CONFIRMATION_POLICIES.map((item) => (
            <div key={item.id} className="space-y-1.5">
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                {item.title}
              </h4>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {item.summary}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
