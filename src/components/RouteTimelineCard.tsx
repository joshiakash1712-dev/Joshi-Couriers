import React from 'react';
import {
  CORRIDOR_FACTS,
  DAILY_CORRIDOR_STAGES,
  formatIstDateLabel,
} from '../data/schedule';

export const RouteTimelineCard: React.FC = () => {
  const pickupDateLabel = formatIstDateLabel(0);
  const deliveryDateLabel = formatIstDateLabel(1);

  return (
    <section
      id="daily-schedule"
      aria-labelledby="route-schedule-heading"
      className="w-full bg-white dark:bg-[#0B1221] border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200"
    >
      <span id="how-it-works" className="sr-only" aria-hidden="true" />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-slate-200 dark:border-slate-800/80">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#0B3D91] dark:text-[#FBBF24]">
              How each daily run works
            </p>
            <h2
              id="route-schedule-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B1324] dark:text-white tracking-[-0.02em] mt-2 text-balance"
            >
              One vehicle, straight through to morning handover
            </h2>
          </div>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-md leading-relaxed">
            Timetable for pickups confirmed today ({pickupDateLabel}) for next-morning delivery ({deliveryDateLabel}). No central warehouse sorting.
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 pt-10">
          {DAILY_CORRIDOR_STAGES.map((stage, idx) => {
            const dateText = stage.dateRole === 'today' ? pickupDateLabel : deliveryDateLabel;
            const isFinal = idx === DAILY_CORRIDOR_STAGES.length - 1;

            return (
              <li
                key={stage.id}
                className="flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <span className="font-mono text-sm font-semibold text-[#0B3D91] dark:text-[#FBBF24] tabular-nums">
                      {stage.stepNumber}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {stage.dateRole === 'today' ? 'Today' : 'Next morning'} · {dateText}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#0B1324] dark:text-white mt-4 leading-snug">
                    {stage.title}
                  </h3>

                  <p
                    className={`font-mono text-xs sm:text-sm font-semibold mt-1.5 tabular-nums ${
                      isFinal
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#9A5200] dark:text-[#FBBF24]'
                    }`}
                  >
                    {stage.timeWindow}
                  </p>

                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                    {stage.detail}
                  </p>
                </div>

                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {stage.locationLabel}
                </p>
              </li>
            );
          })}
        </ol>

        <div className="mt-10 pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
          <span>
            Bookings close {CORRIDOR_FACTS.bookingCutoff.toLowerCase()} for tomorrow&apos;s {CORRIDOR_FACTS.dispatchWindow} run.
          </span>
          <a
            href={CORRIDOR_FACTS.phoneHref}
            className="font-medium text-[#0B1324] dark:text-white hover:text-[#0B3D91] dark:hover:text-[#FBBF24] transition-colors whitespace-nowrap tabular-nums"
          >
            Late pickup desk: {CORRIDOR_FACTS.phoneDisplay}
          </a>
        </div>
      </div>
    </section>
  );
};
