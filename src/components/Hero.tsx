import React, { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { gsap, useGSAP } from '../lib/gsap';
import heroCorridorImage from '../assets/images/hero_maxximo_final_1797803683036.jpg';
import { CORRIDOR_FACTS } from '../data/schedule';

interface HeroProps {
  onOpenBooking: () => void;
}

const HERO_FACTS = [
  {
    label: 'Booking cutoff',
    value: CORRIDOR_FACTS.bookingCutoff,
    note: 'Same-day Jalna pickup',
  },
  {
    label: 'Morning departure',
    value: CORRIDOR_FACTS.dispatchWindow,
    note: `Direct ${CORRIDOR_FACTS.highway} run`,
  },
  {
    label: 'Delivery window',
    value: CORRIDOR_FACTS.deliveryWindow,
    note: `Est. done ${CORRIDOR_FACTS.estimatedCompletion.toLowerCase()}`,
  },
  {
    label: 'Standard fare',
    value: CORRIDOR_FACTS.fareRange,
    note: `Up to ${CORRIDOR_FACTS.maxWeightKg} kg · Cash / UPI`,
  },
];

export const Hero: React.FC<HeroProps> = ({ onOpenBooking }) => {
  const heroRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.jc-hero-rise', {
          y: 16,
          stagger: 0.07,
          duration: 0.55,
          ease: 'power3.out',
          clearProps: 'transform',
        });
      });
    },
    { scope: heroRef }
  );

  return (
    <section
      id="home"
      ref={heroRef}
      className="relative w-full overflow-hidden bg-[#060B16] text-white"
    >
      {/* Full-bleed dawn corridor photograph: background is softly dimmed in-image while the van stays sharp and vivid */}
      <div className="absolute inset-0 bg-[#040812]" aria-hidden="true">
        <img
          src={heroCorridorImage}
          alt="Joshi Couriers white Mahindra Maxximo minivan driving from Jalna to Partur at sunrise"
          referrerPolicy="no-referrer"
          loading="eager"
          className="w-full h-full object-cover object-[70%_62%] opacity-100"
        />
        {/* Left-edge text contrast scrim that clears completely before the van */}
        <div className="hidden lg:block absolute inset-0 bg-[linear-gradient(to_right,rgba(4,8,18,0.92)_0%,rgba(4,8,18,0.78)_35%,rgba(4,8,18,0.22)_50%,rgba(4,8,18,0)_60%)]" />
        {/* Mobile/tablet scrim keeping copy sharp while leaving the van crisp */}
        <div className="lg:hidden absolute inset-0 bg-[linear-gradient(to_bottom,rgba(4,8,18,0.88)_0%,rgba(4,8,18,0.62)_52%,rgba(4,8,18,0.12)_76%,rgba(4,8,18,0.82)_100%)]" />
        {/* Subtle bottom fade only behind the 4-column schedule strip */}
        <div className="hidden lg:block absolute inset-0 bg-[linear-gradient(to_top,rgba(4,8,18,0.84)_0%,rgba(4,8,18,0.38)_15%,rgba(4,8,18,0)_26%)]" />
        {/* Light top edge scrim for seamless transition from sticky header */}
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#040812]/40 to-transparent" />
      </div>

      {/* Primary Hero Content */}
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 pt-16 sm:pt-24 lg:pt-28 pb-12 sm:pb-16 lg:pb-20">
        <div className="max-w-2xl">
          <p className="jc-hero-rise text-sm font-semibold text-sky-200 tracking-wide mb-5">
            Direct Jalna to Partur courier · {CORRIDOR_FACTS.highway} · {CORRIDOR_FACTS.distanceKm} km · {CORRIDOR_FACTS.stopsCount} stops
          </p>

          <h1 className="jc-hero-rise font-display text-[clamp(2.45rem,5.4vw,4.3rem)] font-extrabold tracking-[-0.03em] leading-[1.05] text-white text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
            Jalna to Partur.
            <br />
            <span className="text-[#FCD34D]">Delivered before markets open.</span>
          </h1>

          <p className="jc-hero-rise mt-6 text-base sm:text-lg text-slate-100 leading-relaxed max-w-[56ch]">
            Confirm bookings in Jalna{' '}
            <strong className="font-bold text-white">
              {CORRIDOR_FACTS.bookingCutoff.toLowerCase()}
            </strong>{' '}
            for next-morning handover between{' '}
            <strong className="font-bold text-white tabular-nums">
              {CORRIDOR_FACTS.deliveryWindow}
            </strong>
            . Built for retail shops, pharmacies, auto spares, and parcels up to{' '}
            {CORRIDOR_FACTS.maxWeightKg} kg per piece.
          </p>

          <div className="jc-hero-rise mt-9 space-y-3.5">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <button
                type="button"
                onClick={onOpenBooking}
                id="hero-book-pickup-btn"
                className="group hover-gleam min-h-[56px] sm:min-h-[58px] px-8 sm:px-9 py-3.5 rounded-xl bg-[#EF8E01] hover:bg-[#D88001] active:scale-[0.98] text-[#050A14] font-extrabold text-base sm:text-lg shadow-[0_10px_28px_rgba(239,142,1,0.28)] hover:shadow-[0_14px_34px_rgba(239,142,1,0.38)] inline-flex items-center justify-center gap-2.5 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#040812] focus-visible:ring-[#EF8E01]"
              >
                <span>Book a Pickup Now</span>
                <ArrowRight className="w-5 h-5 stroke-[2.75] transition-transform duration-150 group-hover:translate-x-1" />
              </button>

              <a
                href="#pricing"
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-white hover:text-[#FCD34D] underline decoration-white/60 underline-offset-4 hover:decoration-[#FCD34D] transition-colors whitespace-nowrap"
              >
                <span>Check rates &amp; stops</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <p className="text-xs sm:text-sm font-medium text-slate-200">
              No advance fee · Pay courier charge on delivery via Cash or UPI
            </p>
          </div>
        </div>

        {/* Full-Width Hairline Operational Facts Strip */}
        <div className="jc-hero-rise mt-14 sm:mt-24 lg:mt-28 pt-7 border-t border-white/25 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
          {HERO_FACTS.map((fact) => (
            <div key={fact.label} className="space-y-1 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
              <p className="text-xs font-semibold text-slate-100">{fact.label}</p>
              <p className="font-display text-lg sm:text-xl font-bold text-white tabular-nums tracking-tight">
                {fact.value}
              </p>
              <p className="text-xs font-medium text-slate-200">{fact.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
