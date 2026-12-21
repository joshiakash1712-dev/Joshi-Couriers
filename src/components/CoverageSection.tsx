import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  Check,
} from 'lucide-react';
import { ROUTE_LOCATIONS, RouteLocation } from '../data/locations';
import { CORRIDOR_FACTS } from '../data/schedule';

interface CoverageSectionProps {
  onOpenBooking: (fromId?: string, toId?: string) => void;
}

export const CoverageSection: React.FC<CoverageSectionProps> = ({ onOpenBooking }) => {
  const [pickupId, setPickupId] = useState<string>('jalna');
  const [destinationId, setDestinationId] = useState<string>('partur');
  const [filterTaluka, setFilterTaluka] = useState<'all' | 'Jalna' | 'Partur'>('all');

  const pickupStop =
    ROUTE_LOCATIONS.find((l) => l.id === pickupId) || ROUTE_LOCATIONS[0];
  const destinationStop =
    ROUTE_LOCATIONS.find((l) => l.id === destinationId) ||
    ROUTE_LOCATIONS[ROUTE_LOCATIONS.length - 1];

  const routeDistanceKm = Math.abs(destinationStop.distanceKm - pickupStop.distanceKm);

  const filteredLocations =
    filterTaluka === 'all'
      ? ROUTE_LOCATIONS
      : ROUTE_LOCATIONS.filter((l) => l.taluka === filterTaluka);

  const handleStopSelection = (loc: RouteLocation) => {
    if (loc.id === destinationId) {
      setDestinationId(pickupId);
      setPickupId(loc.id);
      return;
    }
    setPickupId(loc.id);
    if (loc.id === 'partur' && destinationId === 'partur') {
      setDestinationId('jalna');
    }
  };

  const handleSwapRoute = () => {
    setPickupId(destinationId);
    setDestinationId(pickupId);
  };

  const startPercent =
    (Math.min(pickupStop.distanceKm, destinationStop.distanceKm) /
      CORRIDOR_FACTS.distanceKm) *
    100;
  const endPercent =
    (Math.max(pickupStop.distanceKm, destinationStop.distanceKm) /
      CORRIDOR_FACTS.distanceKm) *
    100;

  return (
    <section
      id="delivery-routes"
      aria-labelledby="coverage-heading"
      className="w-full scroll-mt-20 bg-white dark:bg-[#0B1221] border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200"
    >
      <span id="coverage" className="sr-only" aria-hidden="true" />

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
        {/* Header + Segmented Taluka Filter */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-slate-200 dark:border-slate-800/80">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#0B3D91] dark:text-[#FBBF24]">
              {CORRIDOR_FACTS.highway} · {CORRIDOR_FACTS.distanceKm} km corridor
            </p>
            <h2
              id="coverage-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B1324] dark:text-white tracking-[-0.02em] mt-2 text-balance"
            >
              {ROUTE_LOCATIONS.length} daily stops from Jalna to Partur
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-300 mt-3 leading-relaxed max-w-[60ch]">
              Full doorstep pickup and delivery inside Jalna and Partur city hubs, plus 7 main-road and phata checkpoints along {CORRIDOR_FACTS.highway}.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter corridor stops by Taluka"
            className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg self-start lg:self-end shrink-0 max-w-full overflow-x-auto no-scrollbar"
          >
            {(['all', 'Jalna', 'Partur'] as const).map((taluka) => {
              const active = filterTaluka === taluka;
              return (
                <button
                  key={taluka}
                  type="button"
                  onClick={() => setFilterTaluka(taluka)}
                  className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#17233D] text-[#0B1324] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1324] dark:hover:text-white'
                  }`}
                >
                  {taluka === 'all' ? `All ${ROUTE_LOCATIONS.length} Stops` : `${taluka} Taluka`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Proportional Highway Diagram */}
        <div className="hidden lg:block py-10 border-b border-slate-200 dark:border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-4">
            <span>Proportional {CORRIDOR_FACTS.highway} distance line (click any stop to set pickup)</span>
            <span className="font-mono tabular-nums">
              {CORRIDOR_FACTS.originCoordsLabel} to {CORRIDOR_FACTS.destinationCoordsLabel}
            </span>
          </div>

          <div className="relative h-40 px-12 select-none">
            <div className="absolute left-12 right-12 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="absolute top-0 bottom-0 rounded-full bg-[#0B3D91] dark:bg-[#FBBF24] transition-all duration-300"
                style={{
                  left: `${startPercent}%`,
                  width: `${Math.max(endPercent - startPercent, 1.5)}%`,
                }}
              />

              {ROUTE_LOCATIONS.map((loc, idx) => {
                const leftPct = (loc.distanceKm / CORRIDOR_FACTS.distanceKm) * 100;
                const isPickup = loc.id === pickupId;
                const isDestination = loc.id === destinationId;
                const inRange =
                  loc.distanceKm >= Math.min(pickupStop.distanceKm, destinationStop.distanceKm) &&
                  loc.distanceKm <= Math.max(pickupStop.distanceKm, destinationStop.distanceKm);
                const isTopLabel = idx % 2 === 1;
                const alignClass =
                  idx === 0
                    ? '-translate-x-2 text-left items-start'
                    : idx === ROUTE_LOCATIONS.length - 1
                    ? '-translate-x-[calc(100%-8px)] text-right items-end'
                    : '-translate-x-1/2 text-center items-center';

                return (
                  <div
                    key={loc.id}
                    style={{ left: `${leftPct}%` }}
                    className="absolute top-1/2 -translate-y-1/2 z-10"
                  >
                    <button
                      type="button"
                      onClick={() => handleStopSelection(loc)}
                      title={`${loc.name} (${loc.distanceKm} km from Jalna)`}
                      aria-label={`Select ${loc.name}, ${loc.distanceKm} km from Jalna`}
                      className={`relative -translate-x-1/2 block rounded-full transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91] ${
                        isPickup
                          ? 'w-4 h-4 bg-[#0B3D91] dark:bg-blue-400 ring-4 ring-[#0B3D91]/20 dark:ring-blue-400/20'
                          : isDestination
                          ? 'w-4 h-4 bg-[#FBBF24] ring-4 ring-[#FBBF24]/25'
                          : inRange
                          ? 'w-3 h-3 bg-white dark:bg-[#0B1221] border-2 border-[#0B3D91] dark:border-[#FBBF24] hover:scale-125'
                          : 'w-2.5 h-2.5 bg-slate-400 dark:bg-slate-600 hover:scale-125'
                      }`}
                    />

                    <span
                      aria-hidden="true"
                      className={`absolute left-0 -translate-x-1/2 w-px ${
                        isTopLabel ? 'bottom-full h-5' : 'top-full h-5'
                      } ${
                        isPickup
                          ? 'bg-[#0B3D91] dark:bg-blue-400'
                          : isDestination
                          ? 'bg-[#FBBF24]'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => handleStopSelection(loc)}
                      className={`absolute left-0 flex flex-col ${alignClass} ${
                        isTopLabel ? 'bottom-7' : 'top-7'
                      } whitespace-nowrap px-1.5 py-0.5 cursor-pointer transition-colors ${
                        isPickup
                          ? 'text-[#0B3D91] dark:text-blue-300'
                          : isDestination
                          ? 'text-[#9A5200] dark:text-[#FBBF24]'
                          : 'text-slate-700 dark:text-slate-300 hover:text-[#0B1324] dark:hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-bold leading-tight">{loc.name}</span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums leading-tight mt-0.5">
                        {loc.distanceKm} km
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inline Route Selector */}
        <div className="py-8 border-b border-slate-200 dark:border-slate-800/80">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-4">
              <label
                htmlFor="coverage-pickup-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Pickup from
              </label>
              <select
                id="coverage-pickup-select"
                value={pickupId}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next === destinationId) setDestinationId(pickupId);
                  setPickupId(next);
                }}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#060B16] text-[#0B1324] dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0B3D91]"
              >
                {ROUTE_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.distanceKm} km) - {loc.serviceScope === 'doorstep' ? 'Doorstep hub' : 'Checkpoint'}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={handleSwapRoute}
                aria-label="Swap pickup and destination locations"
                title="Swap locations"
                className="w-full md:w-auto min-h-[44px] sm:min-h-[46px] min-w-[46px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#060B16] hover:border-[#0B3D91] dark:hover:border-[#FBBF24] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4 rotate-90 md:rotate-0 shrink-0" />
                <span className="md:hidden text-xs font-semibold ml-1.5">Swap route</span>
              </button>
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="coverage-destination-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Deliver to
              </label>
              <select
                id="coverage-destination-select"
                value={destinationId}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next === pickupId) setPickupId(destinationId);
                  setDestinationId(next);
                }}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#060B16] text-[#0B1324] dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0B3D91]"
              >
                {ROUTE_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.distanceKm} km) - {loc.serviceScope === 'doorstep' ? 'Doorstep hub' : 'Checkpoint'}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <button
                type="button"
                onClick={() => onOpenBooking(pickupStop.id, destinationStop.id)}
                className="group hover-gleam w-full min-h-[46px] px-5 py-2.5 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Book this route</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <span>
              <strong className="font-semibold text-[#0B1324] dark:text-white">{pickupStop.name}</strong>
              {' '}to{' '}
              <strong className="font-semibold text-[#0B1324] dark:text-white">{destinationStop.name}</strong>
              {' · '}
              {pickupStop.serviceScope === 'doorstep' ? 'Doorstep pickup' : 'Highway checkpoint'} to{' '}
              {destinationStop.serviceScope === 'doorstep' ? 'doorstep delivery' : 'highway checkpoint'}
            </span>
            <span className="font-mono font-semibold text-[#0B1324] dark:text-white tabular-nums">
              ~{routeDistanceKm} km on {CORRIDOR_FACTS.highway}
            </span>
          </div>
        </div>

        {/* Clean Hairline Stop Directory Ledger */}
        <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
          {filteredLocations.map((loc) => {
            const isPickup = pickupId === loc.id;
            const isDestination = destinationId === loc.id;
            const isHub = loc.serviceScope === 'doorstep';

            return (
              <div
                key={loc.id}
                id={`loc-card-${loc.id}`}
                className={`py-4 sm:py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center transition-colors ${
                  isPickup
                    ? 'bg-blue-50/70 dark:bg-blue-950/20 mx-0 px-3 sm:-mx-3 sm:px-3 rounded-lg'
                    : isDestination
                    ? 'bg-amber-50/70 dark:bg-amber-950/15 mx-0 px-3 sm:-mx-3 sm:px-3 rounded-lg'
                    : ''
                }`}
              >
                <div className="md:col-span-3 flex items-baseline gap-2.5">
                  <span className="font-display text-base font-bold text-[#0B1324] dark:text-white">
                    {loc.name}
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {loc.marathiName}
                  </span>
                </div>

                <div className="md:col-span-2 font-mono text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                  {loc.distanceKm} km · {loc.pincode}
                </div>

                <div className="md:col-span-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                  {isHub ? 'Doorstep city hub' : 'Highway checkpoint'}
                </div>

                <div className="md:col-span-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400 sm:truncate">
                  {loc.popularLandmarks?.slice(0, 2).join(' · ') || loc.serviceSummary}
                </div>

                <div className="md:col-span-2 flex items-center md:justify-end gap-4 text-xs sm:text-sm font-semibold">
                  <button
                    type="button"
                    onClick={() => handleStopSelection(loc)}
                    className={`min-h-[44px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      isPickup
                        ? 'text-[#0B3D91] dark:text-blue-400'
                        : isDestination
                        ? 'text-[#9A5200] dark:text-[#FBBF24]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1324] dark:hover:text-white'
                    }`}
                  >
                    {isPickup && <Check className="w-3.5 h-3.5" />}
                    <span>{isPickup ? 'Pickup' : isDestination ? 'Drop' : 'Select'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenBooking(loc.id, loc.id === 'partur' ? 'jalna' : 'partur')
                    }
                    className="min-h-[44px] inline-flex items-center gap-1 text-[#0B3D91] dark:text-[#FBBF24] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    <span>Book</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
