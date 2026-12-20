import React from 'react';
import {
  Smartphone,
  PackageCheck,
  Truck,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { CORRIDOR_FACTS } from '../data/schedule';

interface HowItWorksProps {
  onOpenBooking: () => void;
}

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Book',
    summary: 'Submit pickup details online or via WhatsApp with zero advance deposit.',
    meta: `Online or ${CORRIDOR_FACTS.phoneDisplay}`,
    icon: Smartphone,
  },
  {
    num: '02',
    title: 'Pickup',
    summary: 'Same-day collection from Jalna shops, homes, or highway phata checkpoints.',
    meta: `Confirm pickups ${CORRIDOR_FACTS.bookingCutoff.toLowerCase()}`,
    icon: PackageCheck,
  },
  {
    num: '03',
    title: 'Dispatch',
    summary: `Direct morning departure in ${CORRIDOR_FACTS.vehicleModel} corridor van.`,
    meta: `${CORRIDOR_FACTS.dispatchWindow} (${CORRIDOR_FACTS.highway})`,
    icon: Truck,
  },
  {
    num: '04',
    title: 'Delivery',
    summary: 'Morning doorstep or highway checkpoint drop as Partur markets open.',
    meta: `Window ${CORRIDOR_FACTS.deliveryWindow}`,
    icon: MapPin,
  },
  {
    num: '05',
    title: 'Handover',
    summary: 'Hand-to-hand parcel delivery with courier fee settled via Cash or UPI.',
    meta: `Standard fare ${CORRIDOR_FACTS.fareRange}`,
    icon: CheckCircle2,
  },
] as const;

export const HowItWorks: React.FC<HowItWorksProps> = ({ onOpenBooking }) => {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="w-full scroll-mt-24 py-4 sm:py-6"
    >
      {/* Open Header Row (Breaks box-in-box visual monotony) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#0038BD] dark:text-blue-400">
            How It Works
          </span>
          <h2
            id="how-it-works-heading"
            className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-1 text-balance"
          >
            Five Clear Steps From Pickup to Handover
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-[65ch]">
            No multi-city sorting hubs. Your parcel stays inside one vehicle from collection to delivery.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0D1629] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
          <Clock className="w-4 h-4 text-[#EF8E01]" />
          <span className="tabular-nums">Delivery Window: {CORRIDOR_FACTS.deliveryWindow}</span>
        </div>
      </div>

      {/* 5-Column Open Numbered Grid with Top Hairline Accent */}
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mt-6">
        {WORKFLOW_STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <li
              key={step.num}
              id={`step-card-${step.num}`}
              className="pt-4 border-t-2 border-slate-200 dark:border-slate-800 hover:border-[#0038BD] dark:hover:border-blue-500 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-mono font-bold text-[#0038BD] dark:text-blue-400 tabular-nums">
                    STEP {step.num}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-[#EF8E01] shrink-0">
                    <Icon className="w-4 h-4" strokeWidth={2.2} />
                  </div>
                </div>

                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1.5">
                  {step.title}
                </h3>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.summary}
                </p>
              </div>

              <div className="mt-4 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                {step.meta}
              </div>
            </li>
          );
        })}
      </ol>

      {/* Bottom Action Bar */}
      <div className="mt-8 pt-5 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Need late-evening shop pickup in Jalna? Confirm on{' '}
          <a
            href={CORRIDOR_FACTS.phoneHref}
            className="font-bold text-slate-900 dark:text-white hover:underline tabular-nums"
          >
            {CORRIDOR_FACTS.phoneDisplay}
          </a>{' '}
          {CORRIDOR_FACTS.bookingCutoff.toLowerCase()}.
        </p>

        <button
          type="button"
          onClick={onOpenBooking}
          className="group hover-gleam min-h-[44px] px-5 py-2.5 rounded-xl bg-[#EF8E01] hover:bg-[#d88001] text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Book a Pickup</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </button>
      </div>
    </section>
  );
};
