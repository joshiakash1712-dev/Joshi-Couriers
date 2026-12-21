import React, { useState, useEffect } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  Copy,
  Check,
  MapPin,
  Calendar,
  Trash2,
  Package,
  Clock,
  ArrowRight,
  CreditCard,
  Loader2,
} from 'lucide-react';
import { ParcelItem, ParcelStatus } from '../../types';
import { getParcelStatusMeta, normalizeToBusinessStatus } from '../../utils/parcelStatus';
import {
  formatCurrency,
  formatDateTime,
  formatShortDate,
  getReceiverWhatsAppUrl,
  getSenderWhatsAppUrl,
  getStatusTextClass,
} from './adminUtils';

interface ParcelDetailDrawerProps {
  parcel: ParcelItem | null;
  isVerifiedAdmin: boolean;
  onClose: () => void;
  onStatusChange: (parcelId: string, nextStatus: ParcelStatus) => Promise<void>;
  onPaymentToggle: (parcel: ParcelItem) => Promise<void>;
  onScheduleCollection: (parcelId: string, collectionDate: string) => Promise<void>;
  onDeleteParcel: (parcelId: string) => Promise<void>;
  onApproveParcel?: (parcelId: string, collectionDate: string, fare: number) => Promise<void>;
}

export const ParcelDetailDrawer: React.FC<ParcelDetailDrawerProps> = ({
  parcel,
  isVerifiedAdmin,
  onClose,
  onStatusChange,
  onPaymentToggle,
  onScheduleCollection,
  onDeleteParcel,
  onApproveParcel,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [approveFare, setApproveFare] = useState('');
  const [approveBusy, setApproveBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (parcel) {
      setScheduleDate(
        parcel.collectionDate ||
          parcel.scheduledDeliveryDate ||
          new Date().toISOString().split('T')[0]
      );
      setApproveFare(String(parcel.fare || 0));
      setConfirmDelete(false);
    }
  }, [parcel?.id]);

  if (!parcel) return null;

  const statusMeta = getParcelStatusMeta(parcel.status);
  const canonical = normalizeToBusinessStatus(parcel.status);
  const isPaid = parcel.paymentStatus === 'collected';

  const handleCopyId = () => {
    navigator.clipboard.writeText(parcel.id).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleStatusSelect = async (next: ParcelStatus) => {
    setStatusBusy(true);
    try {
      await onStatusChange(parcel.id, next);
    } finally {
      setStatusBusy(false);
    }
  };

  const handleTogglePay = async () => {
    setPaymentBusy(true);
    try {
      await onPaymentToggle(parcel);
    } finally {
      setPaymentBusy(false);
    }
  };

  const handleSaveSchedule = async () => {
    if (!scheduleDate) return;
    setScheduleBusy(true);
    try {
      await onScheduleCollection(parcel.id, scheduleDate);
    } finally {
      setScheduleBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!onApproveParcel) return;
    const fareNum = Number(approveFare);
    if (!Number.isFinite(fareNum) || fareNum < 0) return;
    setApproveBusy(true);
    try {
      await onApproveParcel(parcel.id, scheduleDate, fareNum);
    } finally {
      setApproveBusy(false);
    }
  };

  const handleDelete = async () => {
    setDeleteBusy(true);
    try {
      await onDeleteParcel(parcel.id);
      onClose();
    } finally {
      setDeleteBusy(false);
    }
  };

  const sortedHistory = [...(parcel.history || [])].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end bg-[#040812]/65 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Parcel ${parcel.id} details`}
    >
      <div className="w-full max-w-lg h-full bg-white dark:bg-[#0B1221] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#081226] text-white border-b border-white/10 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-300 mb-1">
              <span className="font-mono text-[#FBBF24] font-bold">{parcel.id}</span>
              <button
                type="button"
                onClick={handleCopyId}
                className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Copy tracking ID"
              >
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <span aria-hidden="true">·</span>
              <span>{formatShortDate(parcel.createdAt)}</span>
            </div>
            <h3 className="font-display text-lg font-bold tracking-tight flex items-center gap-2 text-white">
              <span className="truncate">{parcel.fromCity}</span>
              <ArrowRight className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <span className="truncate">{parcel.toCity}</span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close parcel details"
            className="w-11 h-11 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-200 dark:divide-slate-800">
          {/* Status & Payment Controls */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="drawer-status-select"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
                >
                  Shipment Status
                </label>
                <div className="relative">
                  <select
                    id="drawer-status-select"
                    value={canonical}
                    disabled={statusBusy}
                    onChange={(e) => handleStatusSelect(e.target.value as ParcelStatus)}
                    className={`w-full min-h-[40px] px-3 pr-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0B3D91] dark:focus:ring-[#FBBF24] disabled:opacity-60 ${getStatusTextClass(canonical)}`}
                  >
                    <option value="pending_approval">Pending Approval</option>
                    <option value="ordered">Waiting for Pickup</option>
                    <option value="picked">Picked Up</option>
                    <option value="shipped">Delivered</option>
                  </select>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {statusMeta.description}
                </p>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Courier Payment
                </span>
                <button
                  type="button"
                  onClick={handleTogglePay}
                  disabled={paymentBusy}
                  className={`w-full min-h-[40px] px-3 rounded-lg border text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                    isPaid
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-[#9A5200] dark:text-[#FBBF24]'
                  }`}
                >
                  <span className="tabular-nums font-mono">{formatCurrency(parcel.fare)}</span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    {paymentBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="w-3.5 h-3.5" />
                    )}
                    {isPaid ? 'Collected' : 'Mark Paid'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {parcel.paymentMode === 'upi_on_delivery'
                    ? 'UPI on delivery'
                    : 'Cash on delivery'}
                </p>
              </div>
            </div>

            {/* Quick Approve bar for pending items */}
            {isVerifiedAdmin && canonical === 'pending_approval' && onApproveParcel && (
              <div className="p-3.5 rounded-lg bg-[#F6F8FB] dark:bg-[#081226] border border-slate-200 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-semibold text-[#0B1324] dark:text-slate-100">
                  Approve for morning pickup
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
                      Final Fare (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={approveFare}
                      onChange={(e) => setApproveFare(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-mono text-[#0B1324] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
                      Collection Date
                    </label>
                    <input
                      type="date"
                      value={scheduleDate}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-mono text-[#0B1324] dark:text-white"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={approveBusy}
                  className="w-full min-h-[40px] px-4 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {approveBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Approve &amp; Schedule Pickup</span>
                </button>
              </div>
            )}
          </div>

          {/* Parties */}
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Sender</p>
              <p className="text-sm font-bold text-[#0B1324] dark:text-white">{parcel.senderName}</p>
              {parcel.senderBusiness && (
                <p className="text-xs text-slate-600 dark:text-slate-300">{parcel.senderBusiness}</p>
              )}
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                {parcel.senderPhone}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5 pt-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>{parcel.pickupAddress}</span>
              </p>
              <div className="flex items-center gap-2 pt-2">
                <a
                  href={`tel:${parcel.senderPhone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0B1324] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0C1426] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-[#0B3D91] dark:text-sky-300" />
                  <span>Call</span>
                </a>
                <a
                  href={getSenderWhatsAppUrl(parcel)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-emerald-200 dark:border-emerald-800/70 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Receiver</p>
              <p className="text-sm font-bold text-[#0B1324] dark:text-white">
                {parcel.receiverName}
              </p>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                {parcel.receiverPhone || 'Not provided'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5 pt-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>{parcel.deliveryAddress}</span>
              </p>
              {parcel.receiverPhone && (
                <div className="flex items-center gap-2 pt-2">
                  <a
                    href={`tel:${parcel.receiverPhone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0B1324] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#0C1426] transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#0B3D91] dark:text-sky-300" />
                    <span>Call</span>
                  </a>
                  <a
                    href={getReceiverWhatsAppUrl(parcel)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-emerald-200 dark:border-emerald-800/70 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Shipment Specs & Reschedule */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Parcel Type</span>
                <span className="font-semibold text-[#0B1324] dark:text-white inline-flex items-center gap-1 mt-0.5">
                  <Package className="w-3.5 h-3.5 text-slate-400" />
                  {parcel.parcelType}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Weight Tier</span>
                <span className="font-semibold text-[#0B1324] dark:text-white font-mono mt-0.5 block">
                  {parcel.weightCategory}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Delivery Window</span>
                <span className="font-semibold text-[#0B1324] dark:text-white inline-flex items-center gap-1 mt-0.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {parcel.deliverySlot || '6:30 - 8:30 AM'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Collection Status</span>
                <span className="font-semibold text-[#0B1324] dark:text-white capitalize mt-0.5 block">
                  {parcel.collectionStatus || 'pending'}
                </span>
              </div>
            </div>

            {parcel.notes && (
              <div className="p-3 rounded-lg bg-[#F6F8FB] dark:bg-[#081226] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-[#0B1324] dark:text-white">Notes: </span>
                {parcel.notes}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-end gap-2">
              <div className="flex-1">
                <label
                  htmlFor="drawer-schedule-date"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Scheduled Pickup Date</span>
                </label>
                <input
                  id="drawer-schedule-date"
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full min-h-[40px] sm:min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-mono text-[#0B1324] dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveSchedule}
                disabled={scheduleBusy || !scheduleDate}
                className="min-h-[42px] sm:min-h-[38px] px-4 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {scheduleBusy ? 'Saving...' : 'Update Date'}
              </button>
            </div>
          </div>

          {/* Activity History */}
          <div className="p-4 sm:p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
              Tracking History
            </h4>
            {sortedHistory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No history updates recorded yet.
              </p>
            ) : (
              <ol className="space-y-3">
                {sortedHistory.map((item, idx) => (
                  <li key={`${item.timestamp}-${idx}`} className="flex gap-3 text-xs">
                    <div className="flex flex-col items-center pt-1">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          idx === 0 ? 'bg-[#0B3D91] dark:bg-[#FBBF24]' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                      {idx < sortedHistory.length - 1 && (
                        <span className="w-px flex-1 bg-slate-200 dark:bg-slate-800 mt-1" />
                      )}
                    </div>
                    <div className="pb-2 min-w-0">
                      <p className="font-semibold text-[#0B1324] dark:text-slate-100">
                        {getParcelStatusMeta(item.status).label}
                        {item.location ? ` · ${item.location}` : ''}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">{item.note}</p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-500 mt-0.5">
                        {formatDateTime(item.timestamp)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer Delete (Admin only) */}
        {isVerifiedAdmin && (
          <div className="px-4 sm:px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#060B16] shrink-0">
            {confirmDelete ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-red-700 dark:text-red-400">
                  Permanently delete {parcel.id}?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={handleDelete}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {deleteBusy ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete consignment permanently</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
