import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  CheckSquare,
  Truck,
  CheckCircle2,
  MessageCircle,
  Plus,
  CreditCard,
  Loader2,
  ChevronRight,
} from 'lucide-react';
import { ParcelItem, ParcelStatus } from '../../types';
import { getParcelStatusMeta, normalizeToBusinessStatus } from '../../utils/parcelStatus';
import {
  exportParcelsCsv,
  formatCurrency,
  formatShortDate,
  getReceiverWhatsAppUrl,
  getStatusTextClass,
} from './adminUtils';

interface ManifestViewProps {
  parcels: ParcelItem[];
  onOpenParcel: (parcel: ParcelItem) => void;
  onStatusChange: (parcelId: string, nextStatus: ParcelStatus) => Promise<void>;
  onPaymentToggle: (parcel: ParcelItem) => Promise<void>;
  onBulkApprove: (ids: string[]) => Promise<void>;
  onBulkMarkPicked: (ids: string[]) => Promise<void>;
  onBulkMarkDelivered: (ids: string[]) => Promise<void>;
  onOpenBooking: () => void;
}

type StatusFilter = 'all' | 'pending_approval' | 'ordered' | 'picked' | 'shipped';

export const ManifestView: React.FC<ManifestViewProps> = ({
  parcels,
  onOpenParcel,
  onStatusChange,
  onPaymentToggle,
  onBulkApprove,
  onBulkMarkPicked,
  onBulkMarkDelivered,
  onOpenBooking,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [routeFilter, setRouteFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'pending' | 'collected'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'fare_desc' | 'fare_asc'>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const counts = useMemo(() => {
    const c = { all: parcels.length, pending_approval: 0, ordered: 0, picked: 0, shipped: 0 };
    parcels.forEach((p) => {
      const k = normalizeToBusinessStatus(p.status);
      c[k] += 1;
    });
    return c;
  }, [parcels]);

  const routeOptions = useMemo(() => {
    const set = new Set<string>();
    parcels.forEach((p) => set.add(`${p.fromCity} to ${p.toCity}`));
    return Array.from(set).sort();
  }, [parcels]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parcels
      .filter((p) => {
        if (statusFilter !== 'all' && normalizeToBusinessStatus(p.status) !== statusFilter) {
          return false;
        }
        if (routeFilter !== 'all' && `${p.fromCity} to ${p.toCity}` !== routeFilter) {
          return false;
        }
        if (paymentFilter !== 'all' && p.paymentStatus !== paymentFilter) {
          return false;
        }
        if (q) {
          const hay = [
            p.id,
            p.fromCity,
            p.toCity,
            p.senderName,
            p.senderPhone,
            p.senderBusiness,
            p.pickupAddress,
            p.receiverName,
            p.receiverPhone,
            p.deliveryAddress,
            p.parcelType,
            p.notes,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        if (sortBy === 'fare_desc') return (Number(b.fare) || 0) - (Number(a.fare) || 0);
        return (Number(a.fare) || 0) - (Number(b.fare) || 0);
      });
  }, [parcels, statusFilter, routeFilter, paymentFilter, search, sortBy]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((p) => selectedIds.includes(p.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((p) => p.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const runBulk = async (action: 'approve' | 'picked' | 'delivered') => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      if (action === 'approve') await onBulkApprove(selectedIds);
      if (action === 'picked') await onBulkMarkPicked(selectedIds);
      if (action === 'delivered') await onBulkMarkDelivered(selectedIds);
      setSelectedIds([]);
    } finally {
      setBulkBusy(false);
    }
  };

  const selectedParcels = filtered.filter((p) => selectedIds.includes(p.id));

  const statusTabs: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'pending_approval', label: 'Pending', count: counts.pending_approval },
    { id: 'ordered', label: 'Waiting', count: counts.ordered },
    { id: 'picked', label: 'Picked', count: counts.picked },
    { id: 'shipped', label: 'Delivered', count: counts.shipped },
  ];

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setRouteFilter('all');
    setPaymentFilter('all');
  };

  const filteredFareSum = useMemo(
    () => filtered.reduce((sum, p) => sum + (Number(p.fare) || 0), 0),
    [filtered]
  );

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Parcel Manifest
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            Showing {filtered.length} of {parcels.length} consignments · {formatCurrency(filteredFareSum)} total value
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportParcelsCsv(filtered, 'filtered-manifest')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenBooking}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Booking</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
        {/* Segmented status filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F6F8FB] dark:bg-[#081226] overflow-x-auto no-scrollbar max-w-full">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setSelectedIds([]);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer tabular-nums min-h-[38px] sm:min-h-0 ${
                    active
                      ? 'bg-white dark:bg-[#0B3D91] text-[#0B1324] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1324] dark:hover:text-white'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <select
              aria-label="Filter by route"
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
              className="min-h-[40px] sm:min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-medium text-[#0B1324] dark:text-slate-200 w-full sm:w-auto"
            >
              <option value="all">All routes</option>
              {routeOptions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by payment"
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(e.target.value as 'all' | 'pending' | 'collected')
              }
              className="min-h-[40px] sm:min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-medium text-[#0B1324] dark:text-slate-200 w-full sm:w-auto"
            >
              <option value="all">All payments</option>
              <option value="pending">COD Unpaid</option>
              <option value="collected">Paid / Collected</option>
            </select>

            <select
              aria-label="Sort parcels"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'oldest' | 'fare_desc' | 'fare_asc')
              }
              className="col-span-2 sm:col-span-1 min-h-[40px] sm:min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-medium text-[#0B1324] dark:text-slate-200 w-full sm:w-auto"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="fare_desc">Highest fare</option>
              <option value="fare_asc">Lowest fare</option>
            </select>
          </div>
        </div>

        {/* Search row */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by tracking ID, sender, receiver, phone, village, shop, or notes..."
            className="w-full min-h-[40px] pl-9 pr-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs sm:text-sm text-[#0B1324] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24]"
          />
          {(search || statusFilter !== 'all' || routeFilter !== 'all' || paymentFilter !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#0B3D91] dark:text-[#FBBF24] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="px-4 py-2.5 rounded-xl bg-[#081226] text-white flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold tabular-nums">
            {selectedIds.length} consignment{selectedIds.length > 1 ? 's' : ''} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulk('approve')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {bulkBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckSquare className="w-3.5 h-3.5 text-[#FBBF24]" />}
              <span>Approve</span>
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulk('picked')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Truck className="w-3.5 h-3.5 text-sky-300" />
              <span>Mark Picked</span>
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulk('delivered')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Mark Delivered</span>
            </button>
            <button
              type="button"
              onClick={() => exportParcelsCsv(selectedParcels, 'selected-manifest')}
              className="px-3 py-1.5 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Desktop Data Table */}
      <div className="hidden md:block rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible parcels"
                    className="rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3 font-semibold">Tracking ID</th>
                <th className="py-2.5 px-3 font-semibold">Route</th>
                <th className="py-2.5 px-3 font-semibold">Sender</th>
                <th className="py-2.5 px-3 font-semibold">Receiver</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Fare / Pay</th>
                <th className="py-2.5 pl-2 pr-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-slate-500 dark:text-slate-400"
                  >
                    No parcels match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const canonical = normalizeToBusinessStatus(p.status);
                  const isSelected = selectedIds.includes(p.id);
                  const isPaid = p.paymentStatus === 'collected';
                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-[#F6F8FB] dark:hover:bg-[#081226]/90 transition-colors ${
                        isSelected ? 'bg-blue-50/50 dark:bg-[#0B3D91]/15' : ''
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(p.id)}
                          aria-label={`Select parcel ${p.id}`}
                          className="rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenParcel(p)}
                          className="font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24] hover:underline cursor-pointer"
                        >
                          {p.id}
                        </button>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {formatShortDate(p.createdAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-semibold text-[#0B1324] dark:text-slate-100">
                          {p.fromCity} to {p.toCity}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {p.parcelType} · {p.weightCategory}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[170px]">
                        <div className="font-medium text-[#0B1324] dark:text-slate-100 truncate">
                          {p.senderName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {p.senderPhone}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[170px]">
                        <div className="font-medium text-[#0B1324] dark:text-slate-100 truncate">
                          {p.receiverName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {p.receiverPhone || 'No phone'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${p.id}`}
                          value={canonical}
                          onChange={(e) =>
                            onStatusChange(p.id, e.target.value as ParcelStatus)
                          }
                          className={`min-h-[32px] px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081226] text-xs font-semibold cursor-pointer ${getStatusTextClass(canonical)}`}
                        >
                          <option value="pending_approval">Pending</option>
                          <option value="ordered">Waiting</option>
                          <option value="picked">Picked</option>
                          <option value="shipped">Delivered</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-bold text-[#0B1324] dark:text-white">
                          {formatCurrency(p.fare)}
                        </div>
                        <button
                          type="button"
                          onClick={() => onPaymentToggle(p)}
                          className={`text-[11px] font-semibold hover:underline cursor-pointer ${
                            isPaid
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#9A5200] dark:text-[#FBBF24]'
                          }`}
                        >
                          {isPaid ? 'Paid' : 'Mark Paid'}
                        </button>
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {p.receiverPhone && (
                            <a
                              href={getReceiverWhatsAppUrl(p)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send WhatsApp update to receiver"
                              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenParcel(p)}
                            className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0B1324] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Compact Rows */}
      <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
            No parcels match your current filters.
          </div>
        ) : (
          filtered.map((p) => {
            const meta = getParcelStatusMeta(p.status);
            const isPaid = p.paymentStatus === 'collected';
            return (
              <div key={p.id} className="p-3.5 space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenParcel(p)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24]">
                        {p.id}
                      </span>
                      <span className={`font-semibold ${getStatusTextClass(p.status)}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#0B1324] dark:text-white mt-0.5 truncate">
                      {p.fromCity} to {p.toCity}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {p.senderName} to {p.receiverName}
                    </p>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-1.5">
                    <div>
                      <p className="font-mono tabular-nums text-sm font-bold text-[#0B1324] dark:text-white">
                        {formatCurrency(p.fare)}
                      </p>
                      <p
                        className={`text-[11px] font-semibold ${
                          isPaid
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-[#9A5200] dark:text-[#FBBF24]'
                        }`}
                      >
                        {isPaid ? 'Paid' : 'COD Due'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onPaymentToggle(p)}
                    className="flex-1 min-h-[42px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0B1324] dark:text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>{isPaid ? 'Mark Pending' : 'Mark Paid'}</span>
                  </button>
                  {p.receiverPhone && (
                    <a
                      href={getReceiverWhatsAppUrl(p)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[42px] px-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
