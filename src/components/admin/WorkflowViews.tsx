import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Calendar,
  Phone,
  MessageCircle,
  Printer,
  Copy,
  Check,
  Download,
  RefreshCw,
  Loader2,
  MapPin,
} from 'lucide-react';
import { ParcelItem } from '../../types';
import { getParcelStatusMeta, normalizeToBusinessStatus } from '../../utils/parcelStatus';
import {
  exportParcelsCsv,
  formatCurrency,
  formatShortDate,
  getReceiverWhatsAppUrl,
  getSenderWhatsAppUrl,
  getStatusTextClass,
} from './adminUtils';

/* ======================== PICKUP APPROVAL VIEW ======================== */

interface ApprovalViewProps {
  pendingParcels: ParcelItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onApprove: (parcelId: string, collectionDate: string, fare: number) => Promise<void>;
  onReject: (parcelId: string, reason: string) => Promise<void>;
  onOpenParcel: (parcel: ParcelItem) => void;
}

export const ApprovalView: React.FC<ApprovalViewProps> = ({
  pendingParcels,
  loading,
  error,
  onRefresh,
  onApprove,
  onReject,
  onOpenParcel,
}) => {
  const [edits, setEdits] = useState<Record<string, { fare: string; collectionDate: string }>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const getEdit = (p: ParcelItem) =>
    edits[p.id] || {
      fare: String(p.fare || 0),
      collectionDate:
        p.collectionDate ||
        p.scheduledDeliveryDate ||
        new Date().toISOString().split('T')[0],
    };

  const setField = (id: string, field: 'fare' | 'collectionDate', value: string, p: ParcelItem) => {
    setEdits((prev) => ({
      ...prev,
      [id]: { ...getEdit(p), [field]: value },
    }));
  };

  const handleApprove = async (p: ParcelItem) => {
    const edit = getEdit(p);
    const fareNum = Number(edit.fare);
    if (!Number.isFinite(fareNum) || fareNum < 0) return;
    setBusyId(p.id);
    try {
      await onApprove(p.id, edit.collectionDate, fareNum);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    if (!rejectReason.trim()) return;
    setBusyId(id);
    try {
      await onReject(id, rejectReason.trim());
      setRejectingId(null);
      setRejectReason('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Pickup Approval Queue
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            {pendingParcels.length} pending booking{pendingParcels.length === 1 ? '' : 's'} awaiting fare and date confirmation
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && pendingParcels.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading pending bookings...
        </div>
      ) : pendingParcels.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <p className="font-display text-base font-bold text-[#0B1324] dark:text-white">
            Approval queue is clear
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            New customer booking requests will show up here for confirmation before pickup.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pendingParcels.map((p) => {
            const edit = getEdit(p);
            const busy = busyId === p.id;
            return (
              <div
                key={p.id}
                className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenParcel(p)}
                        className="font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24] hover:underline cursor-pointer"
                      >
                        {p.id}
                      </button>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-semibold text-[#0B1324] dark:text-white">
                        {p.fromCity} to {p.toCity}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {p.parcelType} ({p.weightCategory})
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Sender: <strong>{p.senderName}</strong> (<span className="font-mono">{p.senderPhone}</span>)
                      {' · '}Receiver: <strong>{p.receiverName}</strong>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>Pickup: {p.pickupAddress}</span>
                    </p>
                    {p.notes && (
                      <p className="text-xs text-[#9A5200] dark:text-[#FBBF24]">
                        Note: {p.notes}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:items-end gap-2.5 shrink-0">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Fare (INR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={edit.fare}
                        onChange={(e) => setField(p.id, 'fare', e.target.value, p)}
                        className="w-full sm:w-28 min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-mono text-[#0B1324] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Collection Date
                      </label>
                      <input
                        type="date"
                        value={edit.collectionDate}
                        onChange={(e) => setField(p.id, 'collectionDate', e.target.value, p)}
                        className="w-full sm:w-40 min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-mono text-[#0B1324] dark:text-white"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleApprove(p)}
                      className="min-h-[44px] sm:min-h-[40px] px-4 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejectingId(rejectingId === p.id ? null : p.id);
                        setRejectReason('');
                      }}
                      className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-lg border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                {rejectingId === p.id && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Reason for rejecting this pickup request..."
                      className="flex-1 min-h-[38px] px-3 rounded-lg border border-red-300 dark:border-red-800 bg-[#F6F8FB] dark:bg-[#081226] text-xs text-[#0B1324] dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={busy || !rejectReason.trim()}
                      onClick={() => handleReject(p.id)}
                      className="min-h-[38px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Confirm Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ======================== TODAY'S PICKUP VIEW ======================== */

interface DailyPickupViewProps {
  pickupDate: string;
  onDateChange: (date: string) => void;
  parcels: ParcelItem[];
  loading: boolean;
  error: string | null;
  collectorName: string;
  onRefresh: () => void;
  onMarkCollected: (parcelId: string, collectedBy: string, note: string) => Promise<void>;
  onMarkFailed: (parcelId: string, reason: string, rescheduleDate?: string) => Promise<void>;
  onSchedule: (parcelId: string, collectionDate: string) => Promise<void>;
  onOpenParcel: (parcel: ParcelItem) => void;
}

export const DailyPickupView: React.FC<DailyPickupViewProps> = ({
  pickupDate,
  onDateChange,
  parcels,
  loading,
  error,
  collectorName,
  onRefresh,
  onMarkCollected,
  onMarkFailed,
  onSchedule,
  onOpenParcel,
}) => {
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [failingId, setFailingId] = useState<string | null>(null);
  const [failReason, setFailReason] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');

  const stats = useMemo(() => {
    const collected = parcels.filter((p) => p.collectionStatus === 'collected').length;
    const failed = parcels.filter((p) => p.collectionStatus === 'failed').length;
    const remaining = parcels.length - collected - failed;
    return { total: parcels.length, collected, failed, remaining };
  }, [parcels]);

  const handleCollect = async (id: string) => {
    setBusyId(id);
    try {
      await onMarkCollected(id, collectorName, note);
      setNote('');
    } finally {
      setBusyId(null);
    }
  };

  const handleFail = async (id: string) => {
    if (!failReason.trim()) return;
    setBusyId(id);
    try {
      await onMarkFailed(id, failReason.trim(), rescheduleDate || undefined);
      setFailingId(null);
      setFailReason('');
      setRescheduleDate('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Daily Pickup List
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track scheduled stops and record doorstep collections for {formatShortDate(pickupDate)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={pickupDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="w-full sm:w-auto min-h-[40px] pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-mono text-[#0B1324] dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => exportParcelsCsv(parcels, `daily-pickup-${pickupDate}`)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Scheduled</p>
          <p className="font-display tabular-nums text-xl font-bold text-[#0B1324] dark:text-white mt-0.5">
            {stats.total}
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Collected</p>
          <p className="font-display tabular-nums text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
            {stats.collected}
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Remaining</p>
          <p className="font-display tabular-nums text-xl font-bold text-[#0B3D91] dark:text-sky-300 mt-0.5">
            {stats.remaining}
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Failed</p>
          <p className="font-display tabular-nums text-xl font-bold text-red-700 dark:text-red-400 mt-0.5">
            {stats.failed}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {parcels.length > 0 && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional collection note applied when marking picked up..."
            className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs text-[#0B1324] dark:text-white"
          />
        </div>
      )}

      {parcels.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500 dark:text-slate-400">
          No pickups scheduled for {formatShortDate(pickupDate)}. Try selecting another date.
        </div>
      ) : (
        <div className="space-y-3">
          {parcels.map((p) => {
            const busy = busyId === p.id;
            const collected = p.collectionStatus === 'collected';
            return (
              <div
                key={p.id}
                className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-4 space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenParcel(p)}
                        className="font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24] hover:underline cursor-pointer"
                      >
                        {p.id}
                      </button>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className={`font-semibold ${getStatusTextClass(p.status)}`}>
                        {getParcelStatusMeta(p.status).label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono font-semibold text-[#0B1324] dark:text-white">
                        {formatCurrency(p.fare)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#0B1324] dark:text-white">
                      {p.senderName} · {p.fromCity} to {p.toCity}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {p.pickupAddress}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`tel:${p.senderPhone}`}
                      className="min-h-[42px] sm:min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0B1324] dark:text-slate-200 inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call</span>
                    </a>
                    <a
                      href={getSenderWhatsAppUrl(p)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] sm:min-h-[36px] px-3 rounded-lg border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    {!collected ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCollect(p.id)}
                          className="min-h-[42px] sm:min-h-[36px] px-3.5 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>Mark Collected</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFailingId(failingId === p.id ? null : p.id);
                            setFailReason('');
                            setRescheduleDate('');
                          }}
                          className="min-h-[42px] sm:min-h-[36px] px-3 rounded-lg border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          Failed / Move
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 px-2">
                        Collected
                      </span>
                    )}
                  </div>
                </div>

                {failingId === p.id && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={failReason}
                      onChange={(e) => setFailReason(e.target.value)}
                      placeholder="Reason (e.g. Shop closed, phone off)"
                      className="sm:col-span-1 min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs text-[#0B1324] dark:text-white"
                    />
                    <input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-mono text-[#0B1324] dark:text-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy || !failReason.trim()}
                        onClick={() => handleFail(p.id)}
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Record Failed
                      </button>
                      {rescheduleDate && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusyId(p.id);
                            try {
                              await onSchedule(p.id, rescheduleDate);
                              setFailingId(null);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-lg bg-[#0B3D91] text-white text-xs font-bold cursor-pointer"
                        >
                          Move Only
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ======================== DRIVER TRIP SHEET VIEW ======================== */

interface TripSheetViewProps {
  parcels: ParcelItem[];
  onCopyManifest: () => void;
  copiedManifest: boolean;
}

export const TripSheetView: React.FC<TripSheetViewProps> = ({
  parcels,
  onCopyManifest,
  copiedManifest,
}) => {
  const [includeDelivered, setIncludeDelivered] = useState(false);

  const sheetParcels = useMemo(
    () =>
      includeDelivered
        ? parcels
        : parcels.filter((p) => normalizeToBusinessStatus(p.status) !== 'shipped'),
    [parcels, includeDelivered]
  );

  const totalCOD = useMemo(
    () =>
      sheetParcels
        .filter((p) => p.paymentStatus !== 'collected')
        .reduce((sum, p) => sum + (Number(p.fare) || 0), 0),
    [sheetParcels]
  );

  const totalFare = useMemo(
    () => sheetParcels.reduce((sum, p) => sum + (Number(p.fare) || 0), 0),
    [sheetParcels]
  );

  const groupedByDestination = useMemo(() => {
    const map = new Map<string, ParcelItem[]>();
    sheetParcels.forEach((p) => {
      const list = map.get(p.toCity) || [];
      list.push(p);
      map.set(p.toCity, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [sheetParcels]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 jc-no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Driver Trip Sheet
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Printable morning dispatch sheet grouped by drop town for Mahindra Maxximo MH21 V 6370
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 mr-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDelivered}
              onChange={(e) => setIncludeDelivered(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600"
            />
            <span>Include delivered</span>
          </label>
          <button
            type="button"
            onClick={onCopyManifest}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedManifest ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#0B3D91] dark:text-[#FBBF24]" />
                <span>Copy for WhatsApp</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => exportParcelsCsv(sheetParcels, 'driver-trip-sheet')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print Sheet</span>
          </button>
        </div>
      </div>

      {/* Printable Manifest Paper Container */}
      <div
        id="jc-print-sheet"
        className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1324] dark:text-white">
              Joshi Couriers - Jalna to Partur Dispatch Manifest
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Vehicle: <strong className="font-mono">MH21 V 6370</strong> · Team: Anant Joshi &amp; Akash Joshi (+91 94040 40606) · Window: 6:30 to 8:30 AM
            </p>
          </div>
          <div className="text-left sm:text-right text-xs">
            <p className="font-mono font-bold text-[#0B1324] dark:text-white">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>
            <p className="text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
              {sheetParcels.length} stops · Collect {formatCurrency(totalCOD)} (of {formatCurrency(totalFare)})
            </p>
          </div>
        </div>

        {groupedByDestination.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
            No parcels on this trip sheet. Toggle &quot;Include delivered&quot; to inspect completed runs.
          </p>
        ) : (
          <div className="space-y-5">
            {groupedByDestination.map(([city, items]) => (
              <div key={city} className="space-y-2">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-200 dark:border-slate-800">
                  <span className="font-display font-bold text-[#0B1324] dark:text-white">
                    Drop Town: {city}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {items.length} parcel{items.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800/70">
                        <th className="py-1.5 pr-3 font-medium">ID</th>
                        <th className="py-1.5 px-2 font-medium">Receiver &amp; Phone</th>
                        <th className="py-1.5 px-2 font-medium">Drop Address</th>
                        <th className="py-1.5 px-2 font-medium">Item</th>
                        <th className="py-1.5 px-2 font-medium text-right">Amount</th>
                        <th className="py-1.5 pl-2 font-medium text-right">Signature</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {items.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 pr-3 font-mono font-bold text-[#0B1324] dark:text-white whitespace-nowrap align-top">
                            {p.id}
                          </td>
                          <td className="py-2 px-2 align-top">
                            <div className="font-semibold text-[#0B1324] dark:text-slate-100">
                              {p.receiverName}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              {p.receiverPhone || '-'}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-slate-600 dark:text-slate-300 align-top max-w-[260px]">
                            {p.deliveryAddress}
                            {p.notes && (
                              <div className="text-[11px] text-[#9A5200] dark:text-[#FBBF24] mt-0.5">
                                Note: {p.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap align-top">
                            {p.parcelType} ({p.weightCategory})
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap align-top">
                            <div className="font-bold text-[#0B1324] dark:text-white">
                              {formatCurrency(p.fare)}
                            </div>
                            <div
                              className={`text-[10px] font-sans font-semibold ${
                                p.paymentStatus === 'collected'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-[#9A5200] dark:text-[#FBBF24]'
                              }`}
                            >
                              {p.paymentStatus === 'collected' ? 'PAID' : 'COLLECT'}
                            </div>
                          </td>
                          <td className="py-2 pl-2 text-right align-bottom">
                            <div className="inline-block w-20 border-b border-slate-300 dark:border-slate-700" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
