import React, { useMemo } from 'react';
import {
  ArrowRight,
  Clock,
  CheckCircle2,
  Truck,
  Plus,
  Download,
  Copy,
  FileText,
} from 'lucide-react';
import { AnalyticsSummary, ParcelItem } from '../../types';
import { getParcelStatusMeta, normalizeToBusinessStatus } from '../../utils/parcelStatus';
import {
  exportParcelsCsv,
  formatCurrency,
  formatShortDate,
  getStatusTextClass,
} from './adminUtils';

interface OverviewViewProps {
  parcels: ParcelItem[];
  analytics: AnalyticsSummary;
  pendingApprovalCount: number;
  dailyPickupCount: number;
  isVerifiedAdmin: boolean;
  onNavigate: (tab: string) => void;
  onOpenParcel: (parcel: ParcelItem) => void;
  onOpenBooking: () => void;
  onCopyManifest: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  parcels,
  analytics,
  pendingApprovalCount,
  dailyPickupCount,
  isVerifiedAdmin,
  onNavigate,
  onOpenParcel,
  onOpenBooking,
  onCopyManifest,
}) => {
  const pendingCOD = useMemo(
    () =>
      parcels
        .filter((p) => p.paymentStatus !== 'collected')
        .reduce((sum, p) => sum + (Number(p.fare) || 0), 0),
    [parcels]
  );

  const unpaidCount = useMemo(
    () => parcels.filter((p) => p.paymentStatus !== 'collected').length,
    [parcels]
  );

  const recentParcels = useMemo(
    () =>
      [...parcels]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 7),
    [parcels]
  );

  const urgentPending = useMemo(
    () =>
      parcels
        .filter((p) => normalizeToBusinessStatus(p.status) === 'pending_approval')
        .slice(0, 4),
    [parcels]
  );

  const topRoutes = useMemo(
    () => [...analytics.routeBreakdown].sort((a, b) => b.count - a.count).slice(0, 5),
    [analytics.routeBreakdown]
  );

  const maxRouteCount = topRoutes[0]?.count || 1;
  const collectionRate =
    analytics.totalRevenue > 0
      ? Math.round((analytics.revenueCollected / analytics.totalRevenue) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Operations Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Jalna to Partur corridor · Vehicle MH21 V 6370 · Morning run 6:30 to 8:30 AM
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyManifest}
            className="min-h-[42px] sm:min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-[#0B3D91] dark:text-[#FBBF24]" />
            <span>Copy Manifest</span>
          </button>
          <button
            type="button"
            onClick={() => exportParcelsCsv(parcels, 'all-parcels')}
            className="min-h-[42px] sm:min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenBooking}
            className="min-h-[42px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Booking</span>
          </button>
        </div>
      </div>

      {/* 4 Flat Hairline KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Freight Revenue
          </p>
          <p className="font-display tabular-nums text-2xl font-bold text-[#0B1324] dark:text-white mt-1.5">
            {formatCurrency(analytics.totalRevenue)}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
            {formatCurrency(analytics.revenueCollected)} collected · {collectionRate}%
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending COD Balance
          </p>
          <p
            className={`font-display tabular-nums text-2xl font-bold mt-1.5 ${
              pendingCOD > 0
                ? 'text-[#9A5200] dark:text-[#FBBF24]'
                : 'text-[#0B1324] dark:text-white'
            }`}
          >
            {formatCurrency(pendingCOD)}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
            {unpaidCount} consignments unpaid
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active In-Corridor
          </p>
          <p className="font-display tabular-nums text-2xl font-bold text-[#0B3D91] dark:text-sky-300 mt-1.5">
            {analytics.activeParcels}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
            {analytics.deliveredParcels} delivered · {analytics.totalParcels} total
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Awaiting Action
          </p>
          <p className="font-display tabular-nums text-2xl font-bold text-[#0B1324] dark:text-white mt-1.5">
            {pendingApprovalCount}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
            {dailyPickupCount} scheduled today
          </p>
        </div>
      </div>

      {/* Attention Queue & Route Load */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Urgent Queue */}
        <section className="xl:col-span-3 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
                Pending Approvals &amp; Daily Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Confirm fares and pickup dates before morning dispatch
              </p>
            </div>
            {isVerifiedAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('pickup-approval')}
                className="text-xs font-semibold text-[#0B3D91] dark:text-[#FBBF24] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>Open Queue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {urgentPending.length === 0 ? (
            <div className="p-6 text-center space-y-1.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <p className="text-sm font-semibold text-[#0B1324] dark:text-white">
                All bookings reviewed
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                There are no pending approval requests waiting right now.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {urgentPending.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenParcel(p)}
                  className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-[#F6F8FB] dark:hover:bg-[#081226] text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24]">
                        {p.id}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="font-semibold text-[#0B1324] dark:text-white truncate">
                        {p.senderName}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {p.fromCity} to {p.toCity} · {p.parcelType} ({p.weightCategory})
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-xs font-bold text-[#0B1324] dark:text-white">
                      {formatCurrency(p.fare)}
                    </p>
                    <p className="text-[11px] font-semibold text-[#9A5200] dark:text-[#FBBF24]">
                      Review
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Quick Jump Strip */}
          <div className="mt-auto px-3 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226]/60 grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('daily-pickup')}
              className="flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-[#0B1324] dark:text-slate-100 cursor-pointer whitespace-nowrap transition-colors min-h-[40px] sm:min-h-0"
            >
              <Clock className="w-3.5 h-3.5 text-[#0B3D91] dark:text-sky-300 hidden sm:inline shrink-0" />
              <span className="sm:hidden">Pickups</span>
              <span className="hidden sm:inline">Today&apos;s Pickup</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tripsheet')}
              className="flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-[#0B1324] dark:text-slate-100 cursor-pointer whitespace-nowrap transition-colors min-h-[40px] sm:min-h-0"
            >
              <FileText className="w-3.5 h-3.5 text-[#0B3D91] dark:text-sky-300 hidden sm:inline shrink-0" />
              <span>Trip Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('manifest')}
              className="flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-[#0B1324] dark:text-slate-100 cursor-pointer whitespace-nowrap transition-colors min-h-[40px] sm:min-h-0"
            >
              <Truck className="w-3.5 h-3.5 text-[#0B3D91] dark:text-sky-300 hidden sm:inline shrink-0" />
              <span>Full Manifest</span>
            </button>
          </div>
        </section>

        {/* Top Routes Breakdown */}
        <section className="xl:col-span-2 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
              Corridor Route Share
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-[#0B3D91] dark:text-[#FBBF24] hover:underline cursor-pointer"
            >
              Analytics
            </button>
          </div>
          {topRoutes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Route volume will appear as parcels are booked.
            </p>
          ) : (
            <div className="space-y-3.5">
              {topRoutes.map((route) => {
                const pct = Math.max(4, Math.round((route.count / maxRouteCount) * 100));
                return (
                  <div key={route.route} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#0B1324] dark:text-slate-200 truncate">
                        {route.route}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        {route.count} · {formatCurrency(route.revenue)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-[#081226] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0B3D91] dark:bg-[#EF8E01]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Bookings Table */}
      <section className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
            Recent Consignments
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('manifest')}
            className="text-xs font-semibold text-[#0B3D91] dark:text-[#FBBF24] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>View all {parcels.length}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-semibold">Tracking ID</th>
                <th className="py-2.5 px-4 font-semibold">Route</th>
                <th className="py-2.5 px-4 font-semibold">Sender / Receiver</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold">Booked</th>
                <th className="py-2.5 px-4 font-semibold text-right">Fare</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentParcels.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-slate-500 dark:text-slate-400"
                  >
                    No consignments yet. Create the first pickup booking to get started.
                  </td>
                </tr>
              ) : (
                recentParcels.map((p) => {
                  const meta = getParcelStatusMeta(p.status);
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenParcel(p)}
                      className="hover:bg-[#F6F8FB] dark:hover:bg-[#081226] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24] whitespace-nowrap">
                        {p.id}
                      </td>
                      <td className="py-2.5 px-4 text-[#0B1324] dark:text-slate-200 whitespace-nowrap">
                        {p.fromCity} to {p.toCity}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 max-w-[240px] truncate">
                        {p.senderName} to {p.receiverName}
                      </td>
                      <td className={`py-2.5 px-4 font-semibold whitespace-nowrap ${getStatusTextClass(p.status)}`}>
                        {meta.label}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatShortDate(p.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-right text-[#0B1324] dark:text-white whitespace-nowrap">
                        {formatCurrency(p.fare)}
                        <span className="font-sans font-normal text-[11px] text-slate-500 dark:text-slate-400 ml-1.5">
                          {p.paymentStatus === 'collected' ? 'Paid' : 'Due'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
