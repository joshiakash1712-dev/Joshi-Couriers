import React from 'react';
import { Clock, Handshake, ShieldCheck, CheckCircle } from 'lucide-react';
import { CORRIDOR_FACTS } from '../data/schedule';

export const BusinessFeatures: React.FC = () => {
  return (
    <section
      id="why-joshi"
      aria-labelledby="why-joshi-heading"
      className="w-full py-2 sm:py-4 scroll-mt-24"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#0038BD] dark:text-blue-400">
            Why Joshi Couriers
          </span>
          <h2
            id="why-joshi-heading"
            className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-1 text-balance"
          >
            Direct Accountability on Every Morning Run
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium">
          {CORRIDOR_FACTS.teamNames} ({CORRIDOR_FACTS.teamSummary})
        </p>
      </div>

      {/* 3 Open Hairline Columns (Varying visual texture from heavy white cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 mt-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-[#0038BD] dark:text-blue-400 flex items-center justify-center border border-blue-500/20">
              <Clock className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <span className="text-xs font-bold text-[#0038BD] dark:text-blue-400 tabular-nums">
              {CORRIDOR_FACTS.deliveryWindow}
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Early-Morning Delivery Window
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Daily Jalna departure ({CORRIDOR_FACTS.dispatchWindow}) reaches Partur around{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {CORRIDOR_FACTS.arrivalWindow}
            </strong>
            , completing morning drops as markets open ({CORRIDOR_FACTS.estimatedCompletion.toLowerCase()}).
          </p>

          <div className="pt-2 flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">
            <CheckCircle className="w-4 h-4 text-[#0038BD] dark:text-blue-400 shrink-0" />
            <span>Predictable morning market arrival</span>
          </div>
        </div>

        <div className="space-y-3 md:border-l md:border-slate-200/80 dark:md:border-slate-800 md:pl-7">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <Handshake className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              Single-Vehicle Transit
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Zero Central Warehouse Sorting
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Built for cloth shops, auto spare dealers, clinics, and pharmacies. Parcels stay inside one vehicle from collection to handover without intermediate transshipment.
          </p>

          <div className="pt-2 flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">
            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Less handling across the {CORRIDOR_FACTS.distanceKm} km route</span>
          </div>
        </div>

        <div className="space-y-3 md:border-l md:border-slate-200/80 dark:md:border-slate-800 md:pl-7">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-[#EF8E01] flex items-center justify-center border border-amber-500/20">
              <ShieldCheck className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
              Father &amp; Son Operated
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Direct Operator Responsibility
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Run directly by {CORRIDOR_FACTS.teamNames} in {CORRIDOR_FACTS.vehicleModel}. No advance booking fee required.
          </p>

          <div className="pt-2 flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">
            <CheckCircle className="w-4 h-4 text-[#EF8E01] shrink-0" />
            <span>Pay courier fee via Cash or UPI on delivery</span>
          </div>
        </div>
      </div>
    </section>
  );
};
