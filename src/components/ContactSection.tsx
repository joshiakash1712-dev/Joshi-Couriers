import React from 'react';
import { ArrowRight, MessageCircle, Phone } from 'lucide-react';
import { CORRIDOR_FACTS, getWhatsAppBookingUrl } from '../data/schedule';

interface ContactSectionProps {
  onOpenBooking: () => void;
}

export const ContactSection: React.FC<ContactSectionProps> = ({ onOpenBooking }) => {
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="w-full scroll-mt-20 bg-[#F6F8FB] dark:bg-[#060B16] transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-sm font-medium text-[#0B3D91] dark:text-[#FBBF24]">
                Ready to dispatch
              </p>
              <h2
                id="contact-heading"
                className="font-display text-3xl sm:text-4xl font-bold text-[#0B1324] dark:text-white tracking-[-0.025em] mt-2 text-balance"
              >
                Send a parcel on tomorrow&apos;s morning run
              </h2>
              <p className="text-base text-slate-600 dark:text-slate-300 mt-4 leading-relaxed max-w-[54ch]">
                Speak directly with {CORRIDOR_FACTS.teamNames} for pickup availability, wholesale bundles, or evening shop collections. Confirm before {CORRIDOR_FACTS.bookingCutoff.toLowerCase().replace('before ', '')}.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenBooking}
                className="group hover-gleam min-h-[50px] px-7 py-3 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Book a Pickup</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
              </button>

              <a
                href={getWhatsAppBookingUrl(
                  'Hi Joshi Couriers, I want to send a parcel on the Jalna to Partur route.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                id="contact-section-whatsapp-btn"
                className="min-h-[50px] px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:border-emerald-600 text-[#0B1324] dark:text-white text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>WhatsApp</span>
              </a>

              <a
                href={CORRIDOR_FACTS.phoneHref}
                className="min-h-[50px] px-5 py-3 text-sm sm:text-base font-semibold text-[#0B3D91] dark:text-blue-400 hover:underline underline-offset-4 inline-flex items-center justify-center gap-2 whitespace-nowrap tabular-nums"
              >
                <Phone className="w-4 h-4" />
                <span>{CORRIDOR_FACTS.phoneDisplay}</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 text-sm">
            <div className="py-4 flex items-baseline justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Phone &amp; WhatsApp</span>
              <a
                href={CORRIDOR_FACTS.phoneHref}
                className="font-mono font-semibold text-[#0B1324] dark:text-white hover:text-[#0B3D91] dark:hover:text-[#FBBF24] tabular-nums text-right min-w-0"
              >
                {CORRIDOR_FACTS.phoneDisplay}
              </a>
            </div>
            <div className="py-4 flex items-baseline justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Operators</span>
              <span className="font-medium text-[#0B1324] dark:text-white text-right min-w-0">
                {CORRIDOR_FACTS.teamNames}
              </span>
            </div>
            <div className="py-4 flex items-baseline justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Pickup cutoff</span>
              <span className="font-mono font-medium text-[#0B1324] dark:text-white tabular-nums text-right min-w-0">
                {CORRIDOR_FACTS.bookingCutoff}
              </span>
            </div>
            <div className="py-4 flex items-baseline justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Delivery window</span>
              <span className="font-mono font-medium text-[#0B1324] dark:text-white tabular-nums text-right min-w-0">
                {CORRIDOR_FACTS.deliveryWindow}
              </span>
            </div>
            <div className="py-4 flex items-baseline justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Corridor</span>
              <span className="font-medium text-[#0B1324] dark:text-white text-right min-w-0">
                Jalna to Partur ({CORRIDOR_FACTS.highway}, {CORRIDOR_FACTS.distanceKm} km)
              </span>
            </div>
            <div className="py-4 flex items-baseline justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Support channels</span>
              <span className="text-slate-700 dark:text-slate-300 text-right min-w-0">
                Phone &amp; WhatsApp only
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
