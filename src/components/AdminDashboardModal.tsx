import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  LayoutDashboard,
  Truck,
  CheckSquare,
  CalendarClock,
  FileText,
  BarChart3,
  Wallet,
  Users,
  BookUser,
  Tag,
  Menu,
  RefreshCw,
  Copy,
  Check,
  Plus,
  Lock,
  ArrowLeft,
  Package,
} from 'lucide-react';
import { useAuthParcel } from '../context/AuthParcelContext';
import { useToast } from '../hooks/useToast';
import { useBodyScrollLock, useModalScrollForwarding } from '../hooks/useBodyScrollLock';
import {
  BusinessCategory,
  DailyCollectionReport,
  FinancialTransaction,
  MonthlyReport,
  NewBusinessCategoryInput,
  NewFinancialTransactionInput,
  NewSavedReceiverInput,
  ParcelItem,
  ParcelStatus,
  SavedReceiver,
  UserProfile,
  UserRole,
  VendorReport,
} from '../types';
import { getParcelStatusMeta, normalizeToBusinessStatus } from '../utils/parcelStatus';
import {
  apiApproveParcel,
  apiCreateBusinessCategory,
  apiCreateFinancialTransaction,
  apiCreateSavedReceiver,
  apiDeleteBusinessCategory,
  apiDeleteSavedReceiver,
  apiGetDailyCollectionReport,
  apiGetDailyPickupList,
  apiGetMonthlyReport,
  apiGetPendingApprovalParcels,
  apiGetReceiverReport,
  apiGetVendorReport,
  apiListBusinessCategories,
  apiListFinancialTransactions,
  apiListSavedReceivers,
  apiMarkParcelCollected,
  apiMarkParcelCollectionFailed,
  apiRejectParcel,
  apiScheduleParcelCollection,
  apiUpdateBusinessCategory,
  apiUpdateFinancialTransaction,
  apiUpdateSavedReceiver,
} from '../lib/api';
import { ThemeToggle } from './ThemeToggle';
import { OverviewView } from './admin/OverviewView';
import { ManifestView } from './admin/ManifestView';
import { ApprovalView, DailyPickupView, TripSheetView } from './admin/WorkflowViews';
import { AnalyticsView, FinancialLedgerView } from './admin/AnalyticsFinanceView';
import { CategoriesView, ContactsView, UsersView } from './admin/DirectoryViews';
import { ParcelDetailDrawer } from './admin/ParcelDetailDrawer';
import { buildTripManifestText, getCurrentMonthIso, getTodayIso } from './admin/adminUtils';

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenBooking: () => void;
  onOpenAuth?: () => void;
}

type AdminTab =
  | 'overview'
  | 'manifest'
  | 'pickup-approval'
  | 'daily-pickup'
  | 'tripsheet'
  | 'analytics'
  | 'financial-ledger'
  | 'users'
  | 'business-contacts'
  | 'business-categories';

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Overview',
  manifest: 'Parcel Manifest',
  'pickup-approval': 'Pickup Approval',
  'daily-pickup': 'Daily Pickup List',
  tripsheet: 'Driver Trip Sheet',
  analytics: 'Analytics & KPIs',
  'financial-ledger': 'Financial Ledger',
  users: 'Accounts & Staff',
  'business-contacts': 'Saved Receivers',
  'business-categories': 'Business Categories',
};

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  onClose,
  onOpenBooking,
  onOpenAuth,
}) => {
  const {
    currentUser,
    parcels,
    analytics,
    updateParcelStatus,
    updateParcelPayment,
    deleteParcel,
    bulkApproveOrders,
    bulkMarkPicked,
    listAllUsers,
    updateUserRole,
    refreshParcels,
  } = useAuthParcel();

  const toast = useToast();
  const backdropRef = useRef<HTMLDivElement>(null);
  const isStaffMember = currentUser?.role === 'admin' || currentUser?.role === 'team';
  const isVerifiedAdmin = currentUser?.role === 'admin';

  useBodyScrollLock(isOpen);
  useModalScrollForwarding(backdropRef, isOpen, isStaffMember);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [refreshingAll, setRefreshingAll] = useState(false);

  // Workflow states
  const [pickupDate, setPickupDate] = useState<string>(getTodayIso);
  const [pendingApprovalParcels, setPendingApprovalParcels] = useState<ParcelItem[]>([]);
  const [dailyPickupParcels, setDailyPickupParcels] = useState<ParcelItem[]>([]);
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pickupError, setPickupError] = useState<string | null>(null);

  // Financial states
  const [financialTransactions, setFinancialTransactions] = useState<FinancialTransaction[]>([]);
  const [dailyReport, setDailyReport] = useState<DailyCollectionReport | null>(null);
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReport | null>(null);
  const [vendorReport, setVendorReport] = useState<VendorReport[]>([]);
  const [financialLoading, setFinancialLoading] = useState(false);
  const [financialError, setFinancialError] = useState<string | null>(null);
  const [reportDate, setReportDate] = useState<string>(getTodayIso);
  const [reportMonth, setReportMonth] = useState<string>(getCurrentMonthIso);

  // Directory states
  const [managedUsers, setManagedUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);
  const [savedReceivers, setSavedReceivers] = useState<SavedReceiver[]>([]);
  const [businessCategories, setBusinessCategories] = useState<BusinessCategory[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);

  // Always resolve selected parcel from freshest live data
  const selectedParcel = useMemo(() => {
    if (!selectedParcelId) return null;
    return (
      parcels.find((p) => p.id === selectedParcelId) ||
      pendingApprovalParcels.find((p) => p.id === selectedParcelId) ||
      dailyPickupParcels.find((p) => p.id === selectedParcelId) ||
      null
    );
  }, [selectedParcelId, parcels, pendingApprovalParcels, dailyPickupParcels]);

  const loadPickupData = useCallback(
    async (dateOverride?: string) => {
      if (!isStaffMember) return;
      const targetDate = dateOverride || pickupDate;
      setPickupLoading(true);
      setPickupError(null);
      try {
        const [pendingResp, dailyResp] = await Promise.allSettled([
          apiGetPendingApprovalParcels(),
          apiGetDailyPickupList(targetDate),
        ]);
        if (pendingResp.status === 'fulfilled' && Array.isArray(pendingResp.value)) {
          setPendingApprovalParcels(pendingResp.value);
        }
        if (dailyResp.status === 'fulfilled' && Array.isArray(dailyResp.value?.parcels)) {
          setDailyPickupParcels(dailyResp.value.parcels);
        }
        const firstRejected = [pendingResp, dailyResp].find(
          (r): r is PromiseRejectedResult => r.status === 'rejected'
        );
        if (firstRejected) {
          setPickupError(
            firstRejected.reason instanceof Error
              ? firstRejected.reason.message
              : 'Could not refresh pickup queue.'
          );
        }
      } finally {
        setPickupLoading(false);
      }
    },
    [isStaffMember, pickupDate]
  );

  const loadFinancialData = useCallback(
    async (dateOverride?: string, monthOverride?: string) => {
      if (!isVerifiedAdmin) return;
      const targetDate = dateOverride || reportDate;
      const targetMonth = monthOverride || reportMonth;
      setFinancialLoading(true);
      setFinancialError(null);
      try {
        const [txResp, dailyResp, monthlyResp, vendorResp] = await Promise.allSettled([
          apiListFinancialTransactions(),
          apiGetDailyCollectionReport(targetDate),
          apiGetMonthlyReport(targetMonth),
          apiGetVendorReport(),
        ]);
        if (txResp.status === 'fulfilled' && Array.isArray(txResp.value)) {
          setFinancialTransactions(txResp.value);
        }
        if (dailyResp.status === 'fulfilled' && dailyResp.value) {
          setDailyReport(dailyResp.value);
        }
        if (monthlyResp.status === 'fulfilled' && monthlyResp.value) {
          setMonthlyReport(monthlyResp.value);
        }
        if (vendorResp.status === 'fulfilled' && Array.isArray(vendorResp.value)) {
          setVendorReport(vendorResp.value);
        }
        const firstRejected = [txResp, dailyResp, monthlyResp, vendorResp].find(
          (r): r is PromiseRejectedResult => r.status === 'rejected'
        );
        if (firstRejected) {
          setFinancialError(
            firstRejected.reason instanceof Error
              ? firstRejected.reason.message
              : 'Could not load financial records.'
          );
        }
      } finally {
        setFinancialLoading(false);
      }
    },
    [isVerifiedAdmin, reportDate, reportMonth]
  );

  const loadContactsData = useCallback(async () => {
    if (!isStaffMember) return;
    setContactsLoading(true);
    try {
      const canReadReceivers = isVerifiedAdmin || currentUser?.accountType === 'business';
      const [recResp, catResp] = await Promise.allSettled([
        canReadReceivers ? apiListSavedReceivers() : Promise.resolve([]),
        apiListBusinessCategories(),
      ]);
      if (recResp.status === 'fulfilled' && Array.isArray(recResp.value)) {
        setSavedReceivers(recResp.value);
      }
      if (catResp.status === 'fulfilled' && Array.isArray(catResp.value)) {
        setBusinessCategories(catResp.value);
      }
    } finally {
      setContactsLoading(false);
    }
  }, [isStaffMember, isVerifiedAdmin, currentUser?.accountType]);

  const loadUsersData = useCallback(async () => {
    if (!isVerifiedAdmin) return;
    setLoadingUsers(true);
    try {
      const list = await listAllUsers();
      setManagedUsers(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load user accounts.', {
        title: 'Load Failed',
      });
    } finally {
      setLoadingUsers(false);
    }
  }, [isVerifiedAdmin, listAllUsers, toast]);

  // Initial load on open
  useEffect(() => {
    if (!isOpen || !isStaffMember) return;
    loadPickupData();
    if (isVerifiedAdmin) {
      loadFinancialData();
    }
    if (isVerifiedAdmin || currentUser?.accountType === 'business') {
      loadContactsData();
    }
  }, [isOpen, isStaffMember, isVerifiedAdmin, currentUser?.accountType]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'users' || !isVerifiedAdmin) return;
    loadUsersData();
  }, [isOpen, activeTab, isVerifiedAdmin]);

  // Escape key closes drawer -> mobile menu -> dashboard
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedParcelId) {
          setSelectedParcelId(null);
        } else if (mobileNavOpen) {
          setMobileNavOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, selectedParcelId, mobileNavOpen, onClose]);

  const handleRefreshAll = async () => {
    setRefreshingAll(true);
    try {
      const tasks: Array<Promise<unknown>> = [refreshParcels(), loadPickupData()];
      if (isVerifiedAdmin) tasks.push(loadFinancialData());
      if (activeTab === 'users' && isVerifiedAdmin) tasks.push(loadUsersData());
      await Promise.allSettled(tasks);
      toast.info('Dashboard data refreshed.', { title: 'Synced', duration: 2200 });
    } finally {
      setRefreshingAll(false);
    }
  };

  // Parcel mutation handlers
  const handleStatusChange = async (parcelId: string, nextStatus: ParcelStatus) => {
    try {
      await updateParcelStatus(parcelId, nextStatus);
      toast.success(`Parcel ${parcelId} updated to ${getParcelStatusMeta(nextStatus).label}.`, {
        title: 'Status Updated',
        meta: { trackingId: parcelId },
        duration: 2800,
      });
      await loadPickupData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update parcel status.', {
        title: 'Update Failed',
      });
    }
  };

  const handlePaymentToggle = async (parcel: ParcelItem) => {
    const next = parcel.paymentStatus === 'collected' ? 'pending' : 'collected';
    try {
      await updateParcelPayment(parcel.id, next);
      toast.success(
        next === 'collected'
          ? `Marked ₹${parcel.fare} collected for ${parcel.id}.`
          : `Marked ₹${parcel.fare} pending for ${parcel.id}.`,
        {
          title: next === 'collected' ? 'Payment Collected' : 'Payment Marked Pending',
          meta: { trackingId: parcel.id },
          duration: 2800,
        }
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update payment.', {
        title: 'Payment Failed',
      });
    }
  };

  const handleDeleteParcel = async (parcelId: string) => {
    try {
      await deleteParcel(parcelId);
      setSelectedParcelId(null);
      toast.success(`Parcel ${parcelId} deleted permanently.`, {
        title: 'Consignment Deleted',
        meta: { trackingId: parcelId },
        duration: 3000,
      });
      await loadPickupData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete parcel.', {
        title: 'Delete Failed',
      });
    }
  };

  const handleApproveParcel = async (parcelId: string, collectionDate: string, fare: number) => {
    try {
      await apiApproveParcel(parcelId, { collectionDate, fare });
      toast.success(`Parcel ${parcelId} approved for dispatch.`, {
        title: 'Approval Complete',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not approve parcel.', {
        title: 'Approval Failed',
      });
    }
  };

  const handleRejectParcel = async (parcelId: string, reason: string) => {
    try {
      await apiRejectParcel(parcelId, reason);
      toast.success(`Parcel ${parcelId} rejected.`, {
        title: 'Rejection Recorded',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not reject parcel.', {
        title: 'Rejection Failed',
      });
    }
  };

  const handleScheduleCollection = async (parcelId: string, collectionDate: string) => {
    try {
      await apiScheduleParcelCollection(parcelId, collectionDate);
      toast.success(`Parcel ${parcelId} scheduled for ${collectionDate}.`, {
        title: 'Pickup Scheduled',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not schedule pickup.', {
        title: 'Schedule Failed',
      });
    }
  };

  const handleMarkCollected = async (parcelId: string, collectedBy: string, note: string) => {
    try {
      await apiMarkParcelCollected(parcelId, collectedBy, note);
      toast.success(`Parcel ${parcelId} marked collected.`, {
        title: 'Collection Confirmed',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not mark collected.', {
        title: 'Collection Failed',
      });
    }
  };

  const handleMarkFailed = async (parcelId: string, reason: string, rescheduleDate?: string) => {
    try {
      await apiMarkParcelCollectionFailed(
        parcelId,
        currentUser?.name || 'Staff',
        reason,
        rescheduleDate
      );
      toast.success(`Parcel ${parcelId} updated.`, {
        title: 'Collection Attempt Logged',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not record failed attempt.', {
        title: 'Update Failed',
      });
    }
  };

  // Bulk handlers
  const handleBulkApprove = async (ids: string[]) => {
    try {
      await bulkApproveOrders(ids);
      toast.success(`Approved ${ids.length} booking(s).`, { title: 'Bulk Approval' });
      await loadPickupData();
    } catch {
      toast.error('Bulk approval failed.');
    }
  };

  const handleBulkMarkPicked = async (ids: string[]) => {
    try {
      await bulkMarkPicked(ids);
      toast.success(`Marked ${ids.length} parcel(s) as picked.`, { title: 'Bulk Update' });
      await loadPickupData();
    } catch {
      toast.error('Bulk pickup update failed.');
    }
  };

  const handleBulkMarkDelivered = async (ids: string[]) => {
    try {
      await Promise.all(ids.map((id) => updateParcelStatus(id, 'shipped')));
      toast.success(`Marked ${ids.length} parcel(s) as delivered.`, { title: 'Bulk Update' });
      await loadPickupData();
    } catch {
      toast.error('Bulk delivery update failed.');
    }
  };

  // Financial handlers
  const handleCreateTransaction = async (input: NewFinancialTransactionInput) => {
    try {
      await apiCreateFinancialTransaction(input);
      toast.success('Financial transaction saved.', { title: 'Entry Added' });
      await loadFinancialData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save transaction.', {
        title: 'Save Failed',
      });
    }
  };

  const handleUpdateTransaction = async (
    id: string,
    updates: Partial<NewFinancialTransactionInput>,
    reason?: string
  ) => {
    try {
      await apiUpdateFinancialTransaction(
        id,
        updates,
        currentUser?.name || currentUser?.id,
        reason
      );
      toast.success('Payment settlement updated.', { title: 'Ledger Updated' });
      await loadFinancialData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update transaction.', {
        title: 'Update Failed',
      });
    }
  };

  // Directory handlers
  const handleRoleChange = async (user: UserProfile, nextRole: UserRole) => {
    setUpdatingRoleUid(user.id);
    try {
      const updated = await updateUserRole(user.id, nextRole);
      setManagedUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`Updated ${updated.name} to ${updated.role}.`, { title: 'Role Updated' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update role.', {
        title: 'Role Update Failed',
      });
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  const handleCreateReceiver = async (input: NewSavedReceiverInput) => {
    try {
      await apiCreateSavedReceiver(input);
      toast.success('Receiver saved.', { title: 'Contact Added' });
      await loadContactsData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save receiver.', {
        title: 'Save Failed',
      });
    }
  };

  const handleUpdateReceiver = async (id: string, updates: Partial<NewSavedReceiverInput>) => {
    try {
      await apiUpdateSavedReceiver(id, updates);
      toast.success('Receiver updated.', { title: 'Contact Saved' });
      await loadContactsData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update receiver.', {
        title: 'Update Failed',
      });
    }
  };

  const handleDeleteReceiver = async (id: string) => {
    try {
      await apiDeleteSavedReceiver(id);
      toast.success('Receiver deleted.', { title: 'Contact Removed' });
      await loadContactsData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete receiver.', {
        title: 'Delete Failed',
      });
    }
  };

  const handleCreateCategory = async (input: NewBusinessCategoryInput) => {
    try {
      await apiCreateBusinessCategory(input);
      toast.success('Category created.', { title: 'Added' });
      await loadContactsData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create category.', {
        title: 'Failed',
      });
    }
  };

  const handleUpdateCategory = async (id: string, updates: Partial<NewBusinessCategoryInput>) => {
    try {
      await apiUpdateBusinessCategory(id, updates);
      toast.success('Category updated.', { title: 'Saved' });
      await loadContactsData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update category.', {
        title: 'Failed',
      });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await apiDeleteBusinessCategory(id);
      toast.success('Category removed.', { title: 'Deleted' });
      await loadContactsData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete category.', {
        title: 'Failed',
      });
    }
  };

  const handleCopyManifest = () => {
    const text = buildTripManifestText(parcels);
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedManifest(true);
    toast.info('Trip manifest copied for WhatsApp dispatch.', {
      title: 'Manifest Copied',
      duration: 3000,
    });
    setTimeout(() => setCopiedManifest(false), 2400);
  };

  const pendingCount = useMemo(
    () =>
      pendingApprovalParcels.length ||
      parcels.filter((p) => normalizeToBusinessStatus(p.status) === 'pending_approval').length,
    [pendingApprovalParcels, parcels]
  );

  if (!isOpen) return null;

  // Unauthorized Gate
  if (!isStaffMember) {
    return (
      <div
        ref={backdropRef}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040812]/82 backdrop-blur-sm min-h-[100dvh]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="relative w-full max-w-md bg-white dark:bg-[#0B1221] rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#081226] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-12 h-12 mx-auto rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-[#9A5200] dark:text-[#FBBF24] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#0B1324] dark:text-white">
            Staff Authentication Required
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {currentUser
              ? `Signed in as ${currentUser.email || currentUser.name}. Only authorized Joshi Couriers staff can open the Operations Console.`
              : 'Sign in with an authorized administrator or team account to access dispatch manifests and controls.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            {onOpenAuth && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="flex-1 min-h-[44px] px-4 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold cursor-pointer"
              >
                {currentUser ? 'Switch Account' : 'Sign In'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Grouped sidebar navigation
  const navGroups: Array<{
    label: string;
    items: Array<{
      id: AdminTab;
      label: string;
      icon: React.FC<{ className?: string }>;
      count?: number;
      show: boolean;
    }>;
  }> = [
    {
      label: 'Operations',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, show: true },
        { id: 'manifest', label: 'Parcel Manifest', icon: Truck, count: parcels.length, show: true },
        {
          id: 'pickup-approval',
          label: 'Pickup Approval',
          icon: CheckSquare,
          count: pendingCount > 0 ? pendingCount : undefined,
          show: isVerifiedAdmin,
        },
        {
          id: 'daily-pickup',
          label: "Today's Pickup",
          icon: CalendarClock,
          count: dailyPickupParcels.length > 0 ? dailyPickupParcels.length : undefined,
          show: isStaffMember,
        },
      ],
    },
    {
      label: 'Dispatch & Fleet',
      items: [
        { id: 'tripsheet', label: 'Driver Trip Sheet', icon: FileText, show: true },
      ],
    },
    {
      label: 'Finance',
      items: [
        { id: 'analytics', label: 'Analytics & KPIs', icon: BarChart3, show: true },
        { id: 'financial-ledger', label: 'Financial Ledger', icon: Wallet, show: isVerifiedAdmin },
      ],
    },
    {
      label: 'Directory',
      items: [
        { id: 'users', label: 'Accounts & Staff', icon: Users, show: isVerifiedAdmin },
        {
          id: 'business-contacts',
          label: 'Saved Receivers',
          icon: BookUser,
          show: isVerifiedAdmin || currentUser?.accountType === 'business',
        },
        { id: 'business-categories', label: 'Categories', icon: Tag, show: isVerifiedAdmin },
      ],
    },
  ];

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#060B16] text-slate-200 border-r border-white/10">
      {/* Brand */}
      <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0B3D91] border border-white/10 flex items-center justify-center shrink-0">
            <Package className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <span className="font-display font-extrabold text-base tracking-tight text-white truncate">
            Joshi <span className="text-[#FBBF24]">Couriers</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Admin sections">
        {navGroups.map((group) => {
          const visible = group.items.filter((i) => i.show);
          if (visible.length === 0) return null;
          return (
            <div key={group.label} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold text-slate-500 tracking-wide mb-1.5">
                {group.label}
              </p>
              {visible.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full min-h-[40px] px-3 rounded-lg flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B3D91] text-white'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#FBBF24]' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          item.id === 'pickup-approval' && !active
                            ? 'text-[#FBBF24] font-bold'
                            : active
                            ? 'text-blue-200'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/10 space-y-2 shrink-0">
        <div className="px-2.5 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {currentUser?.name || 'Admin'}
            </p>
            <p className="text-[11px] text-slate-400 capitalize truncate">
              {currentUser?.role || 'staff'} · MH21 V 6370
            </p>
          </div>
          <ThemeToggle />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[38px] px-3 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Website</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex w-full min-h-[100dvh] h-[100dvh] bg-[#F6F8FB] dark:bg-[#060B16] text-[#0B1324] dark:text-slate-100 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Joshi Couriers Admin Dashboard"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 h-full jc-no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-[60] lg:hidden flex bg-[#040812]/70 backdrop-blur-xs jc-no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="w-[264px] max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Workspace Header */}
        <header className="h-16 px-3 sm:px-6 bg-white dark:bg-[#0B1221] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-4 shrink-0 jc-no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
                Admin Console
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-display font-bold text-[#0B1324] dark:text-white truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={refreshingAll}
              title="Refresh data"
              aria-label="Refresh dashboard data"
              className="w-11 h-11 lg:w-10 lg:h-10 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshingAll ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={handleCopyManifest}
              className="hidden sm:inline-flex min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B1324] dark:text-slate-100 items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedManifest ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#0B3D91] dark:text-[#FBBF24]" />
                  <span>Manifest</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBooking();
              }}
              className="min-h-[40px] px-3.5 sm:px-4 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Booking</span>
              <span className="sm:hidden">Book</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin dashboard"
              className="w-11 h-11 lg:w-10 lg:h-10 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable View Body */}
        <main
          data-modal-scroll="true"
          className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 lg:p-8"
        >
          <div className="max-w-[1280px] mx-auto">
            {activeTab === 'overview' && (
              <OverviewView
                parcels={parcels}
                analytics={analytics}
                pendingApprovalCount={pendingCount}
                dailyPickupCount={dailyPickupParcels.length}
                isVerifiedAdmin={isVerifiedAdmin}
                onNavigate={(tab) => selectTab(tab as AdminTab)}
                onOpenParcel={(p) => setSelectedParcelId(p.id)}
                onOpenBooking={() => {
                  onClose();
                  onOpenBooking();
                }}
                onCopyManifest={handleCopyManifest}
              />
            )}

            {activeTab === 'manifest' && (
              <ManifestView
                parcels={parcels}
                onOpenParcel={(p) => setSelectedParcelId(p.id)}
                onStatusChange={handleStatusChange}
                onPaymentToggle={handlePaymentToggle}
                onBulkApprove={handleBulkApprove}
                onBulkMarkPicked={handleBulkMarkPicked}
                onBulkMarkDelivered={handleBulkMarkDelivered}
                onOpenBooking={() => {
                  onClose();
                  onOpenBooking();
                }}
              />
            )}

            {activeTab === 'pickup-approval' && isVerifiedAdmin && (
              <ApprovalView
                pendingParcels={pendingApprovalParcels}
                loading={pickupLoading}
                error={pickupError}
                onRefresh={() => loadPickupData()}
                onApprove={handleApproveParcel}
                onReject={handleRejectParcel}
                onOpenParcel={(p) => setSelectedParcelId(p.id)}
              />
            )}

            {activeTab === 'daily-pickup' && (
              <DailyPickupView
                pickupDate={pickupDate}
                onDateChange={(date) => {
                  setPickupDate(date);
                  loadPickupData(date);
                }}
                parcels={dailyPickupParcels}
                loading={pickupLoading}
                error={pickupError}
                collectorName={currentUser?.name || 'Staff'}
                onRefresh={() => loadPickupData()}
                onMarkCollected={handleMarkCollected}
                onMarkFailed={handleMarkFailed}
                onSchedule={handleScheduleCollection}
                onOpenParcel={(p) => setSelectedParcelId(p.id)}
              />
            )}

            {activeTab === 'tripsheet' && (
              <TripSheetView
                parcels={parcels}
                onCopyManifest={handleCopyManifest}
                copiedManifest={copiedManifest}
              />
            )}

            {activeTab === 'analytics' && <AnalyticsView analytics={analytics} />}

            {activeTab === 'financial-ledger' && isVerifiedAdmin && (
              <FinancialLedgerView
                transactions={financialTransactions}
                dailyReport={dailyReport}
                monthlyReport={monthlyReport}
                vendorReport={vendorReport}
                reportDate={reportDate}
                reportMonth={reportMonth}
                loading={financialLoading}
                error={financialError}
                onReportDateChange={(date) => {
                  setReportDate(date);
                  loadFinancialData(date, reportMonth);
                }}
                onReportMonthChange={(month) => {
                  setReportMonth(month);
                  loadFinancialData(reportDate, month);
                }}
                onRefresh={() => loadFinancialData()}
                onCreateTransaction={handleCreateTransaction}
                onUpdateTransaction={handleUpdateTransaction}
                onLookupReceiver={apiGetReceiverReport}
              />
            )}

            {activeTab === 'users' && isVerifiedAdmin && (
              <UsersView
                users={managedUsers}
                currentUserId={currentUser?.id}
                loading={loadingUsers}
                updatingUid={updatingRoleUid}
                onRefresh={loadUsersData}
                onRoleChange={handleRoleChange}
              />
            )}

            {activeTab === 'business-contacts' && (
              <ContactsView
                receivers={savedReceivers}
                loading={contactsLoading}
                onCreate={handleCreateReceiver}
                onUpdate={handleUpdateReceiver}
                onDelete={handleDeleteReceiver}
              />
            )}

            {activeTab === 'business-categories' && isVerifiedAdmin && (
              <CategoriesView
                categories={businessCategories}
                loading={contactsLoading}
                onCreate={handleCreateCategory}
                onUpdate={handleUpdateCategory}
                onDelete={handleDeleteCategory}
              />
            )}
          </div>
        </main>
      </div>

      {/* Parcel Detail Slide-Over Inspector */}
      <ParcelDetailDrawer
        parcel={selectedParcel}
        isVerifiedAdmin={isVerifiedAdmin}
        onClose={() => setSelectedParcelId(null)}
        onStatusChange={handleStatusChange}
        onPaymentToggle={handlePaymentToggle}
        onScheduleCollection={handleScheduleCollection}
        onDeleteParcel={handleDeleteParcel}
        onApproveParcel={isVerifiedAdmin ? handleApproveParcel : undefined}
      />
    </div>
  );
};
