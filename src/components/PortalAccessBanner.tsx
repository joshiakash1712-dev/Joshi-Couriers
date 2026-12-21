import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Package, UserCheck } from 'lucide-react';
import handoverImage from '../assets/images/handover_market_morning_1797802634221.jpg';
import { useAuthParcel } from '../context/AuthParcelContext';
import { CORRIDOR_FACTS } from '../data/schedule';
import { normalizeToBusinessStatus } from '../utils/parcelStatus';

interface PortalAccessBannerProps {
  onOpenCustomerParcels: () => void;
  onOpenAuth: () => void;
  onOpenBooking: () => void;
}

const SYNTHETIC_SAMPLE_SHIPMENTS = [
  {
    id: 'SAMPLE-101',
    route: 'Jalna to Partur',
    type: 'Sample Textile Bundle (5 to 15 kg)',
    status: 'Delivered (Sample)',
    fee: '₹125 Cash',
  },
  {
    id: 'SAMPLE-102',
    route: 'Jalna to Watur Phata',
    type: 'Sample Pharmacy Box (1 to 3 kg)',
    status: 'Picked (Sample)',
    fee: '₹90 UPI',
  },
] as const;

export const PortalAccessBanner: React.FC<PortalAccessBannerProps> = ({
  onOpenCustomerParcels,
  onOpenAuth,
  onOpenBooking,
}) => {
  const { currentUser, userParcels } = useAuthParcel();
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  const totalSent = userParcels.length;
  const deliveredCount = userParcels.filter(
    (p) => normalizeToBusinessStatus(p.status) === 'shipped'
  ).length;
  const pendingOrWaitingCount = userParcels.filter((p) => {
    const s = normalizeToBusinessStatus(p.status);
    return s === 'pending_approval' || s === 'ordered';
  }).length;
  const pickedCount = userParcels.filter(
    (p) => normalizeToBusinessStatus(p.status) === 'picked'
  ).length;
  const latestParcel = userParcels[0];

  return (
    <section
      id="business"
      aria-labelledby="account-heading"
      className="w-full scroll-mt-20 bg-[#F6F8FB] dark:bg-[#060B16] border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200"
    >
      <span id="why-joshi" className="sr-only" aria-hidden="true" />

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left: Authentic Direct Handover Photography & Team Accountability */}
          <div className="lg:col-span-6 space-y-5">
            <div className="overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-900 aspect-[4/3]">
              <img
                src={handoverImage}
                alt="Joshi Couriers operator handing a morning parcel directly to a local shopkeeper opening for the day"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover object-center"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-[#0B1324] dark:text-white">
                {CORRIDOR_FACTS.teamNames}
              </span>
              <span>
                {CORRIDOR_FACTS.teamSummary} · {CORRIDOR_FACTS.vehicleModel}
              </span>
            </div>
          </div>

          {/* Right: Direct Accountability + Merchant Parcel Account */}
          <div className="lg:col-span-6 space-y-8">
            <div>
              <p className="text-sm font-medium text-[#0B3D91] dark:text-[#FBBF24]">
                Direct custody &amp; repeat sender accounts
              </p>
              <h2
                id="account-heading"
                className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B1324] dark:text-white tracking-[-0.02em] mt-2 text-balance"
              >
                {currentUser
                  ? 'Your merchant parcel ledger'
                  : 'Run by two people, accountable on every parcel'}
              </h2>
              <p className="text-base text-slate-600 dark:text-slate-300 mt-4 leading-relaxed max-w-[54ch]">
                {currentUser
                  ? 'Check status updates across Pending, Waiting, Picked, and Delivered, review past Jalna to Partur runs, and re-book frequent deliveries.'
                  : 'Every parcel stays in one vehicle from Jalna pickup to Partur handover without call-center transfers. Regular shops can sign in to keep sender details and review parcel history.'}
              </p>
            </div>

            {/* Signed-In Real Metrics */}
            {currentUser ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 py-5 border-y border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Total parcels</p>
                    <p className="font-display text-2xl font-bold text-[#0B1324] dark:text-white tabular-nums mt-1">
                      {totalSent}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Pending / Waiting</p>
                    <p className="font-display text-2xl font-bold text-[#9A5200] dark:text-[#FBBF24] tabular-nums mt-1">
                      {pendingOrWaitingCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Picked</p>
                    <p className="font-display text-2xl font-bold text-[#0B3D91] dark:text-blue-400 tabular-nums mt-1">
                      {pickedCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Delivered</p>
                    <p className="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                      {deliveredCount}
                    </p>
                  </div>
                </div>

                {latestParcel && (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Latest booking:{' '}
                    <span className="font-mono font-semibold text-[#0B1324] dark:text-white">
                      {latestParcel.id}
                    </span>{' '}
                    ({latestParcel.fromCity} to {latestParcel.toCity})
                  </p>
                )}

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={onOpenCustomerParcels}
                    className="group w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Package className="w-4 h-4" />
                    <span>Open My Parcels</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenBooking}
                    className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Book a Pickup</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 py-5 border-y border-slate-200 dark:border-slate-800 text-sm">
                  <div>
                    <p className="font-semibold text-[#0B1324] dark:text-white">No advance fee</p>
                    <p className="text-slate-600 dark:text-slate-400 mt-1">Pay courier charge on delivery via Cash or UPI.</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0B1324] dark:text-white">Single-van transit</p>
                    <p className="text-slate-600 dark:text-slate-400 mt-1">Zero hub sorting across the {CORRIDOR_FACTS.distanceKm} km run.</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0B1324] dark:text-white">4 clear statuses</p>
                    <p className="text-slate-600 dark:text-slate-400 mt-1">Pending, Waiting, Picked, and Delivered.</p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-x-6 gap-y-3">
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Sign In to My Parcels</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSamplePreview((prev) => !prev)}
                    className="min-h-[44px] text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-[#0B1324] dark:hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {showSamplePreview ? (
                      <>
                        <EyeOff className="w-4 h-4" />
                        <span>Hide sample ledger</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>Preview sample ledger</span>
                      </>
                    )}
                  </button>
                </div>

                {showSamplePreview && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                      Sample illustration only. No live customer or business data is displayed before sign-in.
                    </p>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 text-sm">
                      {SYNTHETIC_SAMPLE_SHIPMENTS.map((sample) => (
                        <div key={sample.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-semibold text-[#0B3D91] dark:text-blue-400 mr-2.5">
                              {sample.id}
                            </span>
                            <span className="font-medium text-[#0B1324] dark:text-white">
                              {sample.route}
                            </span>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {sample.type}
                            </p>
                          </div>
                          <div className="sm:text-right text-xs flex sm:block items-center justify-between gap-2">
                            <p className="font-medium text-slate-700 dark:text-slate-300">{sample.status}</p>
                            <p className="font-mono text-emerald-700 dark:text-emerald-400 sm:mt-0.5">{sample.fee}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
