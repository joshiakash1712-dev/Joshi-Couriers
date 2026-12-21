import React, { useState, useRef } from 'react';
import { ChevronDown, MessageCircle, Phone } from 'lucide-react';
import {
  CORRIDOR_FACTS,
  CONFIRMED_POLICIES,
  OWNER_CONFIRMATION_POLICIES,
  getWhatsAppBookingUrl,
} from '../data/schedule';

type PrimaryTab = 'faq' | 'policies' | 'owner-terms';
type FaqCategory = 'all' | 'timing' | 'pricing' | 'parcels';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  categoryLabel: string;
  q: string;
  a: string;
}

interface FAQSectionProps {
  onOpenBooking: () => void;
}

const FAQS: FaqItem[] = [
  {
    id: 'delivery-timing-window',
    category: 'timing',
    categoryLabel: 'Timing',
    q: 'When are parcels picked up in Jalna and delivered in Partur?',
    a: 'Parcels collected today in Jalna are loaded directly into our Mahindra Maxximo corridor van, departing Jalna between 4:00 AM and 5:00 AM. The vehicle reaches Partur around 6:00 AM to 6:30 AM, with doorstep delivery scheduled for 6:30 AM to 8:30 AM (estimated completion by ~9:00 AM).',
  },
  {
    id: 'pickup-cutoff-time',
    category: 'timing',
    categoryLabel: 'Timing',
    q: 'What is the booking cutoff for next-morning delivery?',
    a: 'Book online or on WhatsApp during the day so Anant Joshi or Akash Joshi can collect your parcel for tomorrow morning dispatch. For evening collections in Jalna, confirm before 8:30 PM on +91 94040 40606.',
  },
  {
    id: 'route-coverage-stops',
    category: 'timing',
    categoryLabel: 'Timing',
    q: 'How does pickup and delivery work for Jalna, Partur, and intermediate villages?',
    a: 'Jalna and Partur city hubs have full doorstep and shop pickup/delivery. Intermediate NH-752I stops (Ramnagar, Sindhi Kalegaon, Chitali, Putali, Viregaon, Watur, and Watur Phata) operate as main-road and phata checkpoints along the 50 km route.',
  },
  {
    id: 'pricing-range-breakdown',
    category: 'pricing',
    categoryLabel: 'Pricing',
    q: 'How much does a parcel delivery cost and how is the fare calculated?',
    a: 'Standard single parcels or bundles up to 25 kg range from ₹70 to ₹130 across the corridor. Base rates start at ₹70 (Documents/General), ₹75 (Medicines/Packaged Food), ₹80 (Clothing/Retail), and ₹100 (Auto/Machinery), plus weight bracket add-ons from +₹0 to +₹60, capped at ₹130. Over-25 kg or multi-bundle loads are quoted on WhatsApp.',
  },
  {
    id: 'advance-payment-cod',
    category: 'pricing',
    categoryLabel: 'Pricing',
    q: 'Do you collect Cash on Delivery for goods, or only the courier charge?',
    a: 'No advance booking fee is required, and our driver collects only the Joshi Couriers delivery fee (via Cash or UPI on handover). We do not collect product or invoice Cash on Delivery (COD) amounts on behalf of sellers.',
  },
  {
    id: 'accepted-parcel-types',
    category: 'parcels',
    categoryLabel: 'Parcels',
    q: 'What is the 25 kg weight limit and what packaging is needed?',
    a: 'Our 25 kg limit applies per individual parcel or single liftable bundle so it can be handled cleanly hand-to-hand. Senders must seal and cushion goods securely before pickup. For heavier commercial crates or multi-bundle wholesale lots, message +91 94040 40606 for vehicle space.',
  },
  {
    id: 'fragile-and-restricted-items',
    category: 'parcels',
    categoryLabel: 'Parcels',
    q: 'Are medicines temperature-controlled, and what items are not accepted?',
    a: 'Sealed pharmacy boxes and medical supplies travel inside the dedicated van cabin at ambient temperature (not refrigerated or cold-chain). For safety and compliance, we do not accept flammable fuels, pressurized cylinders, hazardous chemicals, leaking unsealed liquids, or prohibited goods.',
  },
  {
    id: 'cancellation-and-delays',
    category: 'timing',
    categoryLabel: 'Timing',
    q: 'What if I need to cancel, or if weather delays morning arrival?',
    a: 'You can cancel or reschedule before the 8:30 PM cutoff at no penalty. If heavy rain, roadblocks, or recipient unavailability affect the 6:30 AM - 8:30 AM delivery round, our team calls both sender and receiver directly to coordinate delivery.',
  },
];

const FAQ_FILTERS: { id: FaqCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'timing', label: 'Timing' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'parcels', label: 'Parcels' },
];

export const FAQSection: React.FC<FAQSectionProps> = () => {
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('faq');
  const [activeCategory, setActiveCategory] = useState<FaqCategory>('all');
  const [openIds, setOpenIds] = useState<string[]>([FAQS[0].id]);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const visibleFaqs =
    activeCategory === 'all'
      ? FAQS
      : FAQS.filter((item) => item.category === activeCategory);

  const handleToggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePrimaryTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const tabs: PrimaryTab[] = ['faq', 'policies', 'owner-terms'];
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    else return;
    e.preventDefault();
    setPrimaryTab(tabs[nextIdx]);
    tabRefs.current[nextIdx]?.focus();
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-section-heading"
      className="w-full scroll-mt-20 bg-white dark:bg-[#0B1221] border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200"
    >
      <span id="policies" className="sr-only" aria-hidden="true" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200 dark:border-slate-800/80">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-[#0B3D91] dark:text-[#FBBF24]">
              Answers &amp; terms
            </p>
            <h2
              id="faq-section-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B1324] dark:text-white tracking-[-0.02em] mt-2 text-balance"
            >
              Frequently asked questions &amp; policies
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Questions and service policies"
            className="w-full lg:w-auto flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg self-start lg:self-end shrink-0"
          >
            {(
              [
                { id: 'faq', label: 'FAQs' },
                { id: 'policies', label: 'Service policies' },
                { id: 'owner-terms', label: 'Owner-confirmed terms' },
              ] as const
            ).map((tab, idx) => {
              const active = primaryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setPrimaryTab(tab.id)}
                  onKeyDown={(e) => handlePrimaryTabKeyDown(e, idx)}
                  className={`min-h-[44px] sm:min-h-[38px] px-3.5 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#17233D] text-[#0B1324] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1324] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab 1: FAQs */}
        {primaryTab === 'faq' && (
          <div className="pt-6">
            <div className="flex flex-wrap items-center gap-2 pb-4">
              {FAQ_FILTERS.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#0B3D91] dark:border-[#FBBF24] text-[#0B1324] dark:text-white font-semibold'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-[#0B1324] dark:hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border-b border-slate-200 dark:border-slate-800/80">
              {visibleFaqs.map((faq, idx) => {
                const isOpen = openIds.includes(faq.id);
                const panelId = `faq-panel-${faq.id}`;
                const buttonId = `faq-btn-${faq.id}`;

                return (
                  <div key={faq.id}>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => handleToggleItem(faq.id)}
                      className="w-full min-h-[60px] py-5 flex items-start sm:items-center justify-between gap-3 sm:gap-6 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91] rounded-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 min-w-0">
                        <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                          0{idx + 1}
                        </span>
                        <span className="font-display text-base sm:text-lg font-semibold text-[#0B1324] dark:text-white leading-snug">
                          {faq.q}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-slate-400 shrink-0 mt-1 sm:mt-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#0B3D91] dark:text-[#FBBF24]' : ''
                        }`}
                      />
                    </button>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      aria-hidden={!isOpen}
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="sm:pl-8 pb-6 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[68ch]">
                          {faq.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Confirmed Service Policies */}
        {primaryTab === 'policies' && (
          <div className="pt-8 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
            {CONFIRMED_POLICIES.map((policy, idx) => (
              <div
                key={policy.id}
                className="pb-6 border-b border-slate-200 dark:border-slate-800/80 space-y-2"
              >
                <span className="font-mono text-xs text-[#0B3D91] dark:text-[#FBBF24] tabular-nums">
                  0{idx + 1}
                </span>
                <h3 className="font-display text-lg font-bold text-[#0B1324] dark:text-white">
                  {policy.title}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {policy.summary}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Owner-Confirmed Terms */}
        {primaryTab === 'owner-terms' && (
          <div className="pt-8 space-y-8">
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-[65ch] leading-relaxed">
              The items below are confirmed directly with {CORRIDOR_FACTS.teamNames} on{' '}
              <a
                href={CORRIDOR_FACTS.phoneHref}
                className="font-semibold text-[#0B1324] dark:text-white hover:underline tabular-nums"
              >
                {CORRIDOR_FACTS.phoneDisplay}
              </a>{' '}
              or WhatsApp before dispatch rather than assumed automatically online.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
              {OWNER_CONFIRMATION_POLICIES.map((item, idx) => (
                <div
                  key={item.id}
                  className="pb-6 border-b border-slate-200 dark:border-slate-800/80 space-y-2"
                >
                  <span className="font-mono text-xs text-[#9A5200] dark:text-[#FBBF24] tabular-nums">
                    0{idx + 1}
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#0B1324] dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-6 text-sm font-semibold">
              <a
                href={getWhatsAppBookingUrl(
                  'Hello Joshi Couriers, I would like to confirm commercial terms before booking.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Confirm on WhatsApp</span>
              </a>
              <a
                href={CORRIDOR_FACTS.phoneHref}
                className="inline-flex items-center gap-2 text-[#0B3D91] dark:text-blue-400 hover:underline underline-offset-4 min-h-[44px] tabular-nums"
              >
                <Phone className="w-4 h-4" />
                <span>Call {CORRIDOR_FACTS.phoneDisplay}</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
