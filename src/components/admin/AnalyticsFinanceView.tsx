import React, { useMemo, useState } from 'react';
import {
  Download,
  Plus,
  RefreshCw,
  Search,
  Loader2,
  CheckCircle2,
  Edit3,
  X,
} from 'lucide-react';
import {
  AnalyticsSummary,
  DailyCollectionReport,
  FinancialTransaction,
  MonthlyReport,
  NewFinancialTransactionInput,
  ReceiverReport,
  VendorReport,
} from '../../types';
import { downloadCsv, formatCurrency, formatShortDate, getTodayIso } from './adminUtils';

/* ======================== ANALYTICS VIEW ======================== */

interface AnalyticsViewProps {
  analytics: AnalyticsSummary;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ analytics }) => {
  const collectionPct =
    analytics.totalRevenue > 0
      ? Math.round((analytics.revenueCollected / analytics.totalRevenue) * 100)
      : 0;

  const routesSorted = useMemo(
    () => [...analytics.routeBreakdown].sort((a, b) => b.revenue - a.revenue),
    [analytics.routeBreakdown]
  );
  const maxRouteRev = routesSorted[0]?.revenue || 1;

  const catsSorted = useMemo(
    () => [...analytics.categoryBreakdown].sort((a, b) => b.count - a.count),
    [analytics.categoryBreakdown]
  );

  const exportAnalytics = () => {
    downloadCsv(
      `joshi-couriers-route-analytics-${getTodayIso()}.csv`,
      ['Route', 'Parcels', 'Revenue (INR)'],
      routesSorted.map((r) => [r.route, r.count, r.revenue])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Analytics &amp; KPIs
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Live revenue collection, route performance, and parcel category breakdown
          </p>
        </div>
        <button
          type="button"
          onClick={exportAnalytics}
          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Routes CSV</span>
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Fare</p>
          <p className="font-display tabular-nums text-2xl font-bold text-[#0B1324] dark:text-white mt-1.5">
            {formatCurrency(Math.round(analytics.averageFare || 0))}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            across {analytics.totalParcels} parcels
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Collection Rate</p>
          <p className="font-display tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1.5">
            {collectionPct}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {formatCurrency(analytics.revenueCollected)} received
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding Revenue</p>
          <p className="font-display tabular-nums text-2xl font-bold text-[#9A5200] dark:text-[#FBBF24] mt-1.5">
            {formatCurrency(analytics.revenuePending)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            to collect via COD / UPI
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">On-Time Rate</p>
          <p className="font-display tabular-nums text-2xl font-bold text-[#0B3D91] dark:text-sky-300 mt-1.5">
            {analytics.onTimeRatePercent}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            6:30 to 8:30 AM window
          </p>
        </div>
      </div>

      {/* Collection Progress Strip */}
      <div className="p-5 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
            Revenue Collection Split
          </h2>
          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {formatCurrency(analytics.revenueCollected)} / {formatCurrency(analytics.totalRevenue)}
          </span>
        </div>
        <div className="h-3 rounded-full bg-slate-100 dark:bg-[#081226] overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
            style={{ width: `${collectionPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>Collected: {formatCurrency(analytics.revenueCollected)}</span>
          <span>Pending: {formatCurrency(analytics.revenuePending)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Route Revenue */}
        <section className="p-5 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
            Revenue by Corridor Route
          </h2>
          {routesSorted.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No route data yet.</p>
          ) : (
            <div className="space-y-3.5">
              {routesSorted.map((r) => {
                const pct = Math.max(4, Math.round((r.revenue / maxRouteRev) * 100));
                return (
                  <div key={r.route} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#0B1324] dark:text-slate-200 truncate">
                        {r.route}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        {r.count} parcels · {formatCurrency(r.revenue)}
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

        {/* Category Breakdown */}
        <section className="p-5 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
            Shipment Mix by Category
          </h2>
          {catsSorted.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No category data yet.</p>
          ) : (
            <div className="space-y-3.5">
              {catsSorted.map((c) => (
                <div key={c.category} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#0B1324] dark:text-slate-200 truncate">
                      {c.category}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                      {c.count} ({Math.round(c.percentage)}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-[#081226] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-600 dark:bg-sky-400"
                      style={{ width: `${Math.max(4, Math.round(c.percentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

/* ======================== FINANCIAL LEDGER VIEW ======================== */

interface FinancialLedgerViewProps {
  transactions: FinancialTransaction[];
  dailyReport: DailyCollectionReport | null;
  monthlyReport: MonthlyReport | null;
  vendorReport: VendorReport[];
  reportDate: string;
  reportMonth: string;
  loading: boolean;
  error: string | null;
  onReportDateChange: (date: string) => void;
  onReportMonthChange: (month: string) => void;
  onRefresh: () => void;
  onCreateTransaction: (input: NewFinancialTransactionInput) => Promise<void>;
  onUpdateTransaction: (
    id: string,
    updates: Partial<NewFinancialTransactionInput>,
    reason?: string
  ) => Promise<void>;
  onLookupReceiver: (phone: string) => Promise<ReceiverReport>;
}

type FinanceSubTab = 'transactions' | 'daily' | 'monthly' | 'vendors' | 'receiver';

export const FinancialLedgerView: React.FC<FinancialLedgerViewProps> = ({
  transactions,
  dailyReport,
  monthlyReport,
  vendorReport,
  reportDate,
  reportMonth,
  loading,
  error,
  onReportDateChange,
  onReportMonthChange,
  onRefresh,
  onCreateTransaction,
  onUpdateTransaction,
  onLookupReceiver,
}) => {
  const [subTab, setSubTab] = useState<FinanceSubTab>('transactions');
  const [txSearch, setTxSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [savingTx, setSavingTx] = useState(false);
  const [newTx, setNewTx] = useState<NewFinancialTransactionInput>({
    trackingId: '',
    senderName: '',
    senderBusiness: '',
    receiverName: '',
    receiverPhone: '',
    charge: 0,
    amountReceived: 0,
    paymentStatus: 'unpaid',
    paymentMethod: 'cash',
  });

  const [editingTx, setEditingTx] = useState<FinancialTransaction | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editMethod, setEditMethod] = useState<'cash' | 'upi'>('cash');
  const [editReason, setEditReason] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverResult, setReceiverResult] = useState<ReceiverReport | null>(null);
  const [receiverLoading, setReceiverLoading] = useState(false);
  const [receiverErr, setReceiverErr] = useState<string | null>(null);

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((t) =>
      [t.trackingId, t.senderName, t.senderBusiness, t.receiverName, t.receiverPhone]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [transactions, txSearch]);

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTx.trackingId.trim() || !newTx.senderName.trim() || !newTx.receiverName.trim()) return;
    setSavingTx(true);
    try {
      const charge = Number(newTx.charge) || 0;
      const received = Number(newTx.amountReceived) || 0;
      const derivedStatus: 'unpaid' | 'partially_paid' | 'paid' =
        received >= charge && charge > 0 ? 'paid' : received > 0 ? 'partially_paid' : 'unpaid';
      await onCreateTransaction({
        ...newTx,
        charge,
        amountReceived: received,
        paymentStatus: derivedStatus,
      });
      setShowAddForm(false);
      setNewTx({
        trackingId: '',
        senderName: '',
        senderBusiness: '',
        receiverName: '',
        receiverPhone: '',
        charge: 0,
        amountReceived: 0,
        paymentStatus: 'unpaid',
        paymentMethod: 'cash',
      });
    } finally {
      setSavingTx(false);
    }
  };

  const handleSaveSettlement = async () => {
    if (!editingTx) return;
    setEditBusy(true);
    try {
      const amount = Number(editAmount) || 0;
      const status: 'unpaid' | 'partially_paid' | 'paid' =
        amount >= editingTx.charge && editingTx.charge > 0
          ? 'paid'
          : amount > 0
          ? 'partially_paid'
          : 'unpaid';
      await onUpdateTransaction(
        editingTx.id,
        {
          amountReceived: amount,
          paymentStatus: status,
          paymentMethod: editMethod,
        },
        editReason || 'Payment updated in Admin Ledger'
      );
      setEditingTx(null);
      setEditReason('');
    } finally {
      setEditBusy(false);
    }
  };

  const handleSearchReceiver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiverPhone.trim()) return;
    setReceiverLoading(true);
    setReceiverErr(null);
    try {
      const report = await onLookupReceiver(receiverPhone.trim());
      setReceiverResult(report);
    } catch (err) {
      setReceiverErr(err instanceof Error ? err.message : 'Could not fetch receiver statement.');
      setReceiverResult(null);
    } finally {
      setReceiverLoading(false);
    }
  };

  const exportTransactionsCsv = () => {
    downloadCsv(
      `joshi-couriers-ledger-${getTodayIso()}.csv`,
      [
        'Tracking ID',
        'Sender',
        'Business',
        'Receiver',
        'Receiver Phone',
        'Charge',
        'Received',
        'Outstanding',
        'Payment Status',
        'Method',
        'Created At',
      ],
      filteredTx.map((t) => [
        t.trackingId,
        t.senderName,
        t.senderBusiness || '',
        t.receiverName,
        t.receiverPhone,
        t.charge,
        t.amountReceived,
        t.outstanding,
        t.paymentStatus,
        t.paymentMethod || '',
        t.createdAt,
      ])
    );
  };

  const subTabs: Array<{ id: FinanceSubTab; label: string }> = [
    { id: 'transactions', label: `Transactions (${transactions.length})` },
    { id: 'daily', label: 'Daily Report' },
    { id: 'monthly', label: 'Monthly Report' },
    { id: 'vendors', label: `Vendors (${vendorReport.length})` },
    { id: 'receiver', label: 'Receiver Lookup' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Financial Ledger &amp; Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track charges, record settlements, inspect vendor totals, and look up receiver dues
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportTransactionsCsv}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('transactions');
              setShowAddForm((v) => !v);
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Entry</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[38px] sm:min-h-0 ${
              subTab === t.id
                ? 'bg-[#0B3D91] text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1324] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Add Transaction Form */}
      {showAddForm && subTab === 'transactions' && (
        <form
          onSubmit={handleSubmitNew}
          className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
              Log Financial Transaction
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input
              required
              placeholder="Tracking ID (e.g. JC-12345)"
              value={newTx.trackingId}
              onChange={(e) => setNewTx((p) => ({ ...p, trackingId: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white font-mono"
            />
            <input
              required
              placeholder="Sender name"
              value={newTx.senderName}
              onChange={(e) => setNewTx((p) => ({ ...p, senderName: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
            <input
              placeholder="Business / shop (optional)"
              value={newTx.senderBusiness}
              onChange={(e) => setNewTx((p) => ({ ...p, senderBusiness: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
            <input
              required
              placeholder="Receiver name"
              value={newTx.receiverName}
              onChange={(e) => setNewTx((p) => ({ ...p, receiverName: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
            <input
              required
              placeholder="Receiver phone"
              value={newTx.receiverPhone}
              onChange={(e) => setNewTx((p) => ({ ...p, receiverPhone: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white font-mono"
            />
            <input
              required
              type="number"
              min={0}
              placeholder="Total charge (INR)"
              value={newTx.charge || ''}
              onChange={(e) => setNewTx((p) => ({ ...p, charge: Number(e.target.value) }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white font-mono"
            />
            <input
              type="number"
              min={0}
              placeholder="Amount received (INR)"
              value={newTx.amountReceived || ''}
              onChange={(e) => setNewTx((p) => ({ ...p, amountReceived: Number(e.target.value) }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white font-mono"
            />
            <select
              value={newTx.paymentMethod || 'cash'}
              onChange={(e) =>
                setNewTx((p) => ({ ...p, paymentMethod: e.target.value as 'cash' | 'upi' }))
              }
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingTx}
              className="px-4 py-2 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {savingTx && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Entry</span>
            </button>
          </div>
        </form>
      )}

      {/* Transactions Table */}
      {subTab === 'transactions' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
              placeholder="Search ledger by ID, sender, business, receiver, or phone..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs text-[#0B1324] dark:text-white"
            />
          </div>

          <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-semibold">Tracking ID</th>
                    <th className="py-2.5 px-3 font-semibold">Sender / Receiver</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Charge</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Received</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Due</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredTx.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        No financial transactions found.
                      </td>
                    </tr>
                  ) : (
                    filteredTx.map((t) => (
                      <tr key={t.id} className="hover:bg-[#F6F8FB] dark:hover:bg-[#081226]">
                        <td className="py-2.5 px-4 font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24] whitespace-nowrap">
                          {t.trackingId}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[#0B1324] dark:text-slate-100">
                            {t.senderBusiness || t.senderName} to {t.receiverName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {t.receiverPhone}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0B1324] dark:text-white">
                          {formatCurrency(t.charge)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(t.amountReceived)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#9A5200] dark:text-[#FBBF24]">
                          {formatCurrency(t.outstanding)}
                        </td>
                        <td className="py-2.5 px-3 capitalize font-semibold whitespace-nowrap">
                          <span
                            className={
                              t.paymentStatus === 'paid'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : t.paymentStatus === 'partially_paid'
                                ? 'text-[#0B3D91] dark:text-sky-300'
                                : 'text-[#9A5200] dark:text-[#FBBF24]'
                            }
                          >
                            {t.paymentStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTx(t);
                              setEditAmount(String(t.amountReceived ?? 0));
                              setEditMethod(t.paymentMethod || 'cash');
                              setEditReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0B1324] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Settle</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Settlement Editor Dialog */}
      {editingTx && (
        <div
          className="fixed inset-0 z-[80] bg-[#040812]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTx(null);
          }}
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl bg-white dark:bg-[#0B1221] border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B1324] dark:text-white">
                  Update Payment · {editingTx.trackingId}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Total charge: <span className="font-mono font-bold">{formatCurrency(editingTx.charge)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                aria-label="Close payment editor"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Total Amount Received (INR)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="flex-1 min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] font-mono text-[#0B1324] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setEditAmount(String(editingTx.charge))}
                    className="px-3 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold text-[#0B3D91] dark:text-[#FBBF24] cursor-pointer whitespace-nowrap"
                  >
                    Mark Full
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Payment Method
                </label>
                <select
                  value={editMethod}
                  onChange={(e) => setEditMethod(e.target.value as 'cash' | 'upi')}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Correction / Settlement Note
                </label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Optional reference or UPI note"
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={editBusy}
                onClick={handleSaveSettlement}
                className="px-4 py-2 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {editBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Save Payment</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Report */}
      {subTab === 'daily' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Report Date:
            </label>
            <input
              type="date"
              value={reportDate}
              onChange={(e) => onReportDateChange(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-mono text-[#0B1324] dark:text-white"
            />
          </div>
          {dailyReport ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Parcels Delivered</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#0B1324] dark:text-white mt-1">
                  {dailyReport.parcelsDelivered}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Expected Revenue</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#0B1324] dark:text-white mt-1">
                  {formatCurrency(dailyReport.totalExpected)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Collected</p>
                <p className="font-display tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
                  {formatCurrency(dailyReport.totalCollected)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Unpaid Balance</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#9A5200] dark:text-[#FBBF24] mt-1">
                  {formatCurrency(dailyReport.totalUnpaid)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Cash Collected</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#0B1324] dark:text-white mt-1">
                  {formatCurrency(dailyReport.cashCollections)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">UPI Collected</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#0B3D91] dark:text-sky-300 mt-1">
                  {formatCurrency(dailyReport.upiCollections)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">No daily report available.</p>
          )}
        </div>
      )}

      {/* Monthly Report */}
      {subTab === 'monthly' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Month:
            </label>
            <input
              type="month"
              value={reportMonth}
              onChange={(e) => onReportMonthChange(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-mono text-[#0B1324] dark:text-white"
            />
          </div>
          {monthlyReport ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Total Bookings</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#0B1324] dark:text-white mt-1">
                  {monthlyReport.totalBookings}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Delivered</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#0B3D91] dark:text-sky-300 mt-1">
                  {monthlyReport.deliveredParcels}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Received</p>
                <p className="font-display tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
                  {formatCurrency(monthlyReport.totalReceived)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding</p>
                <p className="font-display tabular-nums text-2xl font-bold text-[#9A5200] dark:text-[#FBBF24] mt-1">
                  {formatCurrency(monthlyReport.totalOutstanding ?? monthlyReport.pendingReceiverPayments ?? 0)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">No monthly report available.</p>
          )}
        </div>
      )}

      {/* Vendor Summary */}
      {subTab === 'vendors' && (
        <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-semibold">Business / Vendor</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Parcels</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Delivered</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Charges Generated</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Unique Receivers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {vendorReport.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No vendor volume recorded yet.
                    </td>
                  </tr>
                ) : (
                  vendorReport.map((v) => (
                    <tr key={v.businessName}>
                      <td className="py-2.5 px-4 font-semibold text-[#0B1324] dark:text-white">
                        {v.businessName}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {v.totalParcels}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {v.deliveredParcels}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#0B1324] dark:text-white">
                        {formatCurrency(v.totalChargesGenerated)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {v.receivers.length}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receiver Lookup */}
      {subTab === 'receiver' && (
        <div className="space-y-4">
          <form onSubmit={handleSearchReceiver} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="Enter receiver 10-digit phone number..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-mono text-[#0B1324] dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={receiverLoading}
              className="min-h-[40px] px-4 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {receiverLoading ? 'Searching...' : 'Look Up Statement'}
            </button>
          </form>

          {receiverErr && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
              {receiverErr}
            </div>
          )}

          {receiverResult && (
            <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
                    {receiverResult.receiverName || 'Receiver'} ·{' '}
                    <span className="font-mono">{receiverResult.receiverPhone}</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {receiverResult.shipments.length} ledger shipments
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                  <span>Charges: <strong>{formatCurrency(receiverResult.totalCharges)}</strong></span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Paid: <strong>{formatCurrency(receiverResult.totalReceived)}</strong>
                  </span>
                  <span className="text-[#9A5200] dark:text-[#FBBF24]">
                    Due: <strong>{formatCurrency(receiverResult.totalOutstanding)}</strong>
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226] text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-4 font-semibold">Tracking ID</th>
                      <th className="py-2 px-3 font-semibold">Sender</th>
                      <th className="py-2 px-3 font-semibold">Date</th>
                      <th className="py-2 px-3 font-semibold text-right">Charge</th>
                      <th className="py-2 px-4 font-semibold text-right">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {receiverResult.shipments.map((s) => (
                      <tr key={s.trackingId}>
                        <td className="py-2 px-4 font-mono font-bold text-[#0B3D91] dark:text-[#FBBF24]">
                          {s.trackingId}
                        </td>
                        <td className="py-2 px-3 text-[#0B1324] dark:text-slate-200">
                          {s.senderBusiness || s.senderName}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-400">
                          {formatShortDate(s.createdAt)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(s.charge)}
                        </td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-[#9A5200] dark:text-[#FBBF24]">
                          {formatCurrency(s.outstanding)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
