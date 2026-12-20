import React, { useState } from 'react';
import { ArrowRight, ChevronDown, MessageCircle } from 'lucide-react';
import dispatchParcelsImage from '../assets/images/dispatch_parcels_trade_1797802633780.jpg';
import {
  CORRIDOR_FACTS,
  PARCEL_RULES_SUMMARY,
  getWhatsAppBookingUrl,
} from '../data/schedule';

interface ServicesSectionProps {
  onOpenBooking: () => void;
}

const SERVICE_CATEGORIES = [
  {
    num: '01',
    id: 'retail',
    title: 'Retail & Wholesale Bundles',
    marathiTitle: 'कापड व रिटेल पार्सल',
    desc: 'Textile bales, garment sacks, footwear cartons, and daily shop stock moving between Jalna wholesale markets and Partur.',
    scopeNote: 'Shop counter & market drop',
  },
  {
    num: '02',
    id: 'pharma',
    title: 'Medicines & Pharmacy Supplies',
    marathiTitle: 'औषधे व मेडिकल सप्लाय',
    desc: 'Sealed pharmacy boxes, prescriptions, and clinic supplies carried inside the enclosed vehicle cabin without hub sorting.',
    scopeNote: 'Ambient cabin carry only (non-cold-chain)',
  },
  {
    num: '03',
    id: 'parts',
    title: 'Machinery & Auto Spare Parts',
    marathiTitle: 'मशीनरी व ऑटो स्पेअर पार्ट्स',
    desc: 'Tractor components, motor pump spares, workshop hardware, and garage parts secured inside the covered corridor van.',
    scopeNote: 'Jalna MIDC & Old Jalna pickup',
  },
  {
    num: '04',
    id: 'commercial',
    title: 'Documents & Commercial Parcels',
    marathiTitle: 'कागदपत्रे व व्यावसायिक पार्सल',
    desc: 'Sealed invoices, legal envelopes, courier partner bags, and boxed general goods with direct hand-to-hand delivery.',
    scopeNote: 'Direct hand-to-hand delivery',
  },
] as const;

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onOpenBooking }) => {
  const [rulesOpen, setRulesOpen] = useState(false);

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="w-full scroll-mt-20 bg-[#F6F8FB] dark:bg-[#060B16] border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Editorial Column + Trade Dispatch Photography */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <div>
              <p className="text-sm font-medium text-[#0B3D91] dark:text-[#FBBF24]">
                What we carry
              </p>
              <h2
                id="services-heading"
                className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B1324] dark:text-white tracking-[-0.02em] mt-2 text-balance"
              >
                Built for shops, clinics, and everyday trade
              </h2>
              <p className="text-base text-slate-600 dark:text-slate-300 mt-4 leading-relaxed max-w-[46ch]">
                Every parcel rides directly in our enclosed {CORRIDOR_FACTS.vehicleModel} corridor van up to {CORRIDOR_FACTS.maxWeightKg} kg per piece, arriving in Partur between {CORRIDOR_FACTS.deliveryWindow}.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-900 aspect-[4/3]">
              <img
                src={dispatchParcelsImage}
                alt="Packed wholesale boxes, garment bundles, legal envelopes, and pharmacy cartons prepared for dawn dispatch"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover object-center"
              />
            </div>

            <button
              type="button"
              onClick={onOpenBooking}
              className="group inline-flex items-center gap-2 text-sm font-bold text-[#0B3D91] dark:text-[#FBBF24] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <span>Schedule a pickup for today</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
            </button>
          </div>

          {/* Right Numbered Editorial List (Zero Box Soup) */}
          <div className="lg:col-span-7">
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
              {SERVICE_CATEGORIES.map((service) => (
                <div
                  key={service.id}
                  id={`service-card-${service.id}`}
                  className="py-7 sm:py-8 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-start"
                >
                  <div className="sm:col-span-2">
                    <span className="font-mono text-sm font-semibold text-[#0B3D91] dark:text-[#FBBF24] tabular-nums">
                      {service.num}
                    </span>
                  </div>
                  <div className="sm:col-span-10 space-y-2">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#0B1324] dark:text-white leading-snug">
                        {service.title}
                      </h3>
                      <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        {service.marathiTitle}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[58ch]">
                      {service.desc}
                    </p>
                    <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 pt-1">
                      {service.scopeNote}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Clean Expandable Handling Rules & Prohibited Items */}
            <div className="mt-8 border-b border-slate-200 dark:border-slate-800 pb-2">
              <button
                type="button"
                aria-expanded={rulesOpen}
                aria-controls="parcel-rules-panel"
                onClick={() => setRulesOpen((prev) => !prev)}
                className="w-full min-h-[52px] py-3 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91] rounded-md"
              >
                <div>
                  <span className="font-display text-base font-bold text-[#0B1324] dark:text-white block">
                    Weight limits, packaging rules &amp; prohibited items
                  </span>
                  <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    25 kg max per parcel · Ambient cabin transport only · {PARCEL_RULES_SUMMARY.prohibitedItems.length} restricted categories
                  </span>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ${
                    rulesOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div
                id="parcel-rules-panel"
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  rulesOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="pt-4 pb-6 grid grid-cols-1 md:grid-cols-2 gap-8 text-sm">
                    <div className="space-y-4 text-slate-600 dark:text-slate-300 leading-relaxed">
                      <div>
                        <h4 className="font-semibold text-[#0B1324] dark:text-white mb-1">
                          25 kg per parcel or bundle
                        </h4>
                        <p>{PARCEL_RULES_SUMMARY.weightPolicy}</p>
                      </div>
                      <div>
                        <h4 className="font-semibold text-[#0B1324] dark:text-white mb-1">
                          Sender packaging duty
                        </h4>
                        <p>{PARCEL_RULES_SUMMARY.packagingRequirement}</p>
                      </div>
                      <div>
                        <h4 className="font-semibold text-[#0B1324] dark:text-white mb-1">
                          Ambient cabin transport
                        </h4>
                        <p>{PARCEL_RULES_SUMMARY.cabinHandlingNote}</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <h4 className="font-semibold text-red-700 dark:text-red-400 mb-2">
                          Items not accepted
                        </h4>
                        <ul className="space-y-2 text-slate-600 dark:text-slate-300">
                          {PARCEL_RULES_SUMMARY.prohibitedItems.map((item) => (
                            <li key={item} className="leading-snug flex items-start gap-2.5">
                              <span aria-hidden="true" className="text-red-500 mt-0.5">-</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href={getWhatsAppBookingUrl(
                          'Hello Joshi Couriers, I want to check acceptance or book a multi-bundle / heavy shipment.'
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 min-h-[44px]"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Ask on WhatsApp for over-25 kg loads</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
