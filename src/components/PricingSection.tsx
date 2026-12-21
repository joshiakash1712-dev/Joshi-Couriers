import React, { useState } from 'react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import {
  CORRIDOR_FACTS,
  COMMODITY_BASE_RATES,
  WEIGHT_BRACKET_RATES,
  computeStandardCorridorFare,
  getWhatsAppBookingUrl,
} from '../data/schedule';

interface PricingSectionProps {
  onOpenBooking: () => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onOpenBooking }) => {
  const [selectedCommodity, setSelectedCommodity] = useState<string>(
    COMMODITY_BASE_RATES[0].matchKey
  );
  const [selectedWeight, setSelectedWeight] = useState<string>(
    WEIGHT_BRACKET_RATES[0].matchKey
  );

  const selectedCommodityObj =
    COMMODITY_BASE_RATES.find((c) => c.matchKey === selectedCommodity) ||
    COMMODITY_BASE_RATES[0];
  const selectedWeightObj =
    WEIGHT_BRACKET_RATES.find((w) => w.matchKey === selectedWeight) ||
    WEIGHT_BRACKET_RATES[0];

  const calculatedFare = computeStandardCorridorFare(selectedCommodity, selectedWeight);
  const isCapped = selectedCommodityObj.baseFare + selectedWeightObj.addOn > 130;

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="w-full scroll-mt-20 bg-[#081226] text-white"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-white/12">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#FBBF24]">
              Flat corridor pricing
            </p>
            <h2
              id="pricing-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-[-0.02em] mt-2 text-balance"
            >
              {CORRIDOR_FACTS.fareRange} per parcel, across all {CORRIDOR_FACTS.stopsCount} stops
            </h2>
          </div>

          <p className="text-sm sm:text-base text-slate-300 max-w-md leading-relaxed">
            No advance fee and no per-kilometer surcharge. Settle the courier delivery fee on handover via Cash or UPI.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 pt-10 items-start">
          {/* Left: Clean Rate Ledger */}
          <div className="lg:col-span-7 space-y-10">
            <div>
              <h3 className="text-sm font-semibold text-blue-200 mb-4">
                Base rate by parcel category
              </h3>
              <div className="divide-y divide-white/10 border-y border-white/10">
                {COMMODITY_BASE_RATES.map((item) => (
                  <div
                    key={item.id}
                    className="py-4 flex items-baseline justify-between gap-3 sm:gap-6"
                  >
                    <div>
                      <p className="text-sm sm:text-base font-medium text-white">
                        {item.label}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                        {item.note}
                      </p>
                    </div>
                    <span className="font-mono text-base sm:text-lg font-semibold text-white tabular-nums shrink-0">
                      ₹{item.baseFare}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-blue-200 mb-4">
                Weight bracket adjustment (up to {CORRIDOR_FACTS.maxWeightKg} kg per piece)
              </h3>
              <div className="divide-y divide-white/10 border-y border-white/10">
                {WEIGHT_BRACKET_RATES.map((bracket) => (
                  <div
                    key={bracket.id}
                    className="py-3.5 flex items-baseline justify-between gap-3 sm:gap-6"
                  >
                    <div>
                      <p className="text-sm sm:text-base font-medium text-white">
                        {bracket.label}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                        {bracket.note}
                      </p>
                    </div>
                    <span className="font-mono text-sm sm:text-base font-semibold text-[#FBBF24] tabular-nums shrink-0">
                      {bracket.addOn === 0 ? 'Base' : `+₹${bracket.addOn}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed max-w-[60ch]">
              {CORRIDOR_FACTS.paymentTermClarification}
            </p>
          </div>

          {/* Right: Sleek Interactive Fare Calculator */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 rounded-xl bg-[#0D1A35] border border-white/12 p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-white">
                Estimate your courier fee
              </h3>
              <p className="text-sm text-slate-300 mt-1">
                Standard single parcel or liftable bundle up to {CORRIDOR_FACTS.maxWeightKg} kg.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="calc-commodity"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Parcel category
                </label>
                <select
                  id="calc-commodity"
                  value={selectedCommodity}
                  onChange={(e) => setSelectedCommodity(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-lg border border-white/18 bg-[#081226] text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#FBBF24]"
                >
                  {COMMODITY_BASE_RATES.map((item) => (
                    <option key={item.id} value={item.matchKey}>
                      {item.label} (₹{item.baseFare})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="calc-weight"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Estimated weight
                </label>
                <select
                  id="calc-weight"
                  value={selectedWeight}
                  onChange={(e) => setSelectedWeight(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 text-sm rounded-lg border border-white/18 bg-[#081226] text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#FBBF24]"
                >
                  {WEIGHT_BRACKET_RATES.map((bracket) => (
                    <option key={bracket.id} value={bracket.matchKey}>
                      {bracket.label} ({bracket.addOn === 0 ? '+₹0' : `+₹${bracket.addOn}`})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-5 border-t border-white/12 space-y-2.5">
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Base rate</span>
                <span className="font-mono tabular-nums">₹{selectedCommodityObj.baseFare}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Weight adjustment</span>
                <span className="font-mono tabular-nums">+₹{selectedWeightObj.addOn}</span>
              </div>
              {isCapped && (
                <div className="flex items-center justify-between text-xs text-emerald-400">
                  <span>Standard single-parcel cap</span>
                  <span className="font-mono tabular-nums">Max ₹130</span>
                </div>
              )}
              <div className="pt-4 border-t border-white/12 flex items-baseline justify-between">
                <span className="text-sm font-medium text-slate-200">Estimated fee</span>
                <span
                  id="calculated-fare-display"
                  className="font-display text-4xl font-bold text-[#FBBF24] tabular-nums tracking-tight"
                >
                  ₹{calculatedFare}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={onOpenBooking}
                className="group hover-gleam w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Book a Pickup</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
              </button>

              <a
                href={getWhatsAppBookingUrl(
                  'Hello Joshi Couriers, I want a custom quote for a parcel over 25 kg or multiple wholesale bundles.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white transition-colors text-center leading-snug"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Custom quote for over 25 kg / multi-bundle</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
