import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  X, 
  TrendingUp, 
  DollarSign, 
  Package, 
  CheckCircle2, 
  Clock, 
  Truck, 
  MapPin, 
  Phone, 
  MessageCircle, 
  FileText, 
  Copy, 
  Check, 
  BarChart3, 
  PieChart, 
  Search, 
  ShieldCheck, 
  AlertCircle,
  Filter,
  Printer,
  ChevronDown,
  RefreshCw,
  Trash2,
  Lock,
  Users,
  Plus,
  Building2,
  Edit3,
  AlertTriangle,
  CheckSquare,
  Calendar,
  Phone as PhoneIcon,
  LogOut,
  User as UserIcon,
  Settings,
  ArrowRight
} from 'lucide-react';
import { useAuthParcel } from '../context/AuthParcelContext';
import { useToast } from '../hooks/useToast';
import { useBodyScrollLock, useModalScrollForwarding } from '../hooks/useBodyScrollLock';
import { ParcelItem, ParcelStatus, UserProfile, UserRole, FinancialTransaction, DailyCollectionReport, MonthlyReport, VendorReport, SavedReceiver, BusinessCategory, NewFinancialTransactionInput, NewSavedReceiverInput, NewBusinessCategoryInput } from '../types';
import { getParcelStatusMeta, normalizeToBusinessStatus } from '../utils/parcelStatus';
import {
  apiGetPendingApprovalParcels,
  apiGetDailyPickupList,
  apiGetAllParcels,
  apiSearchParcels,
  apiApproveParcel,
  apiRejectParcel,
  apiMarkParcelCollected,
  apiMarkParcelCollectionFailed,
  apiScheduleParcelCollection,
  apiListBusinessCategories,
  apiCreateBusinessCategory,
  apiUpdateBusinessCategory,
  apiDeleteBusinessCategory,
  apiListSavedReceivers,
  apiCreateSavedReceiver,
  apiUpdateSavedReceiver,
  apiDeleteSavedReceiver,
  apiSearchSavedReceivers,
  apiListFinancialTransactions,
  apiCreateFinancialTransaction,
  apiGetDailyCollectionReport,
  apiGetMonthlyReport,
  apiGetVendorReport,
  apiGetReceiverReport,
} from '../lib/api';

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenBooking: () => void;
  onOpenAuth?: () => void;
}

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
    approveParcelOrder, 
    markParcelPicked, 
    markParcelShipped,
    updateParcelPayment,
    deleteParcel,
    bulkApproveOrders,
    bulkMarkPicked,
    listAllUsers,
    updateUserRole,
    refreshParcels
  } = useAuthParcel();
  
  const toast = useToast();
  const backdropRef = useRef<HTMLDivElement>(null);
  const isStaffMember = currentUser?.role === 'admin' || currentUser?.role === 'team';
  const isVerifiedAdmin = currentUser?.role === 'admin';
  useBodyScrollLock(isOpen);
  useModalScrollForwarding(backdropRef, isOpen, isStaffMember);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const [activeTab, setActiveTab] = useState<
    | 'manifest'
    | 'analytics'
    | 'tripsheet'
    | 'users'
    | 'daily-pickup'
    | 'pickup-approval'
    | 'financial-ledger'
    | 'business-contacts'
    | 'business-categories'
  >('manifest');
  const [manifestSearch, setManifestSearch] = useState('');
  const [selectedPhaseFilter, setSelectedPhaseFilter] = useState<'all' | 'pending_approval' | 'ordered' | 'picked' | 'shipped'>('all');
  const [selectedRouteFilter, setSelectedRouteFilter] = useState<string>('all');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState<'all' | 'pending' | 'collected'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'fare_desc'>('newest');
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [managedUsers, setManagedUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);

  /* ======================== Daily Pickup Management State ======================== */
  const [pickupDate, setPickupDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [pendingApprovalParcels, setPendingApprovalParcels] = useState<ParcelItem[]>([]);
  const [dailyPickupParcels, setDailyPickupParcels] = useState<ParcelItem[]>([]);
  const [allParcels, setAllParcels] = useState<ParcelItem[]>([]);
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pickupError, setPickupError] = useState<string | null>(null);
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [collectionNote, setCollectionNote] = useState('');
  const [approvalEdits, setApprovalEdits] = useState<Record<string, { fare: string; collectionDate: string }>>({});
  const [failingParcelId, setFailingParcelId] = useState<string | null>(null);
  const [failureReasonInput, setFailureReasonInput] = useState('');
  const [rescheduleParcelId, setRescheduleParcelId] = useState<string | null>(null);
  const [rescheduleDateInput, setRescheduleDateInput] = useState('');
  const [rejectingFormParcelId, setRejectingFormParcelId] = useState<string | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');

  const loadPickupData = async (dateOverride?: string) => {
    if (!isStaffMember) return;
    const targetDate = dateOverride || pickupDate;
    setPickupLoading(true);
    setPickupError(null);
    try {
      const [pendingResp, dailyResp, allResp] = await Promise.allSettled([
        apiGetPendingApprovalParcels(),
        apiGetDailyPickupList(targetDate),
        apiGetAllParcels(),
      ]);
      if (pendingResp.status === 'fulfilled' && Array.isArray(pendingResp.value)) {
        setPendingApprovalParcels(pendingResp.value);
      }
      if (dailyResp.status === 'fulfilled' && Array.isArray(dailyResp.value?.parcels)) {
        setDailyPickupParcels(dailyResp.value.parcels);
      }
      if (allResp.status === 'fulfilled' && Array.isArray(allResp.value)) {
        setAllParcels(allResp.value);
      }
      const firstRejected = [pendingResp, dailyResp, allResp].find(
        (r): r is PromiseRejectedResult => r.status === 'rejected'
      );
      if (firstRejected) {
        const msg =
          firstRejected.reason instanceof Error
            ? firstRejected.reason.message
            : 'Database temporarily unavailable. Please try again.';
        setPickupError(msg);
      }
    } catch (err) {
      console.warn('Failed to load pickup data:', err);
      setPickupError(
        err instanceof Error ? err.message : 'Database temporarily unavailable. Please try again.'
      );
    } finally {
      setPickupLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !isStaffMember) return;
    loadPickupData();
  }, [isOpen, isStaffMember]);

  const handleMarkCollected = async (parcelId: string, collectedByName: string) => {
    setCollectingId(parcelId);
    try {
      await apiMarkParcelCollected(parcelId, collectedByName, collectionNote);
      toast.success(`Parcel ${parcelId} marked as collected.`, {
        title: 'Collection Confirmed',
        meta: { trackingId: parcelId },
      });
      setCollectionNote('');
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err: any) {
      toast.error(err?.message || 'Could not mark parcel as collected.', {
        title: 'Collection Failed',
      });
    } finally {
      setCollectingId(null);
    }
  };

  const handleMarkFailed = async (parcelId: string, reason: string, rescheduleDate?: string) => {
    setCollectingId(parcelId);
    try {
      await apiMarkParcelCollectionFailed(parcelId, currentUser?.name || 'Staff', reason, rescheduleDate);
      toast.success(`Parcel ${parcelId} marked as collection failed.`, {
        title: 'Collection Failure Recorded',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err: any) {
      toast.error(err?.message || 'Could not record collection failure.', {
        title: 'Update Failed',
      });
    } finally {
      setCollectingId(null);
    }
  };

  const handleApproveParcel = async (parcelId: string, collectionDate: string, fare: number) => {
    setApprovingId(parcelId);
    try {
      await apiApproveParcel(parcelId, { collectionDate, fare });
      toast.success(`Parcel ${parcelId} approved for dispatch.`, {
        title: 'Approval Complete',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err: any) {
      toast.error(err?.message || 'Could not approve parcel.', {
        title: 'Approval Failed',
      });
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectParcel = async (parcelId: string, reason: string) => {
    setRejectingId(parcelId);
    try {
      await apiRejectParcel(parcelId, reason);
      toast.success(`Parcel ${parcelId} rejected.`, {
        title: 'Rejection Recorded',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err: any) {
      toast.error(err?.message || 'Could not reject parcel.', {
        title: 'Rejection Failed',
      });
    } finally {
      setRejectingId(null);
    }
  };

  const handleScheduleCollection = async (parcelId: string, collectionDate: string) => {
    setSchedulingId(parcelId);
    try {
      await apiScheduleParcelCollection(parcelId, collectionDate);
      toast.success(`Parcel ${parcelId} scheduled for ${collectionDate}.`, {
        title: 'Scheduled',
        meta: { trackingId: parcelId },
      });
      await Promise.all([loadPickupData(), refreshParcels()]);
    } catch (err: any) {
      toast.error(err?.message || 'Could not schedule collection.', {
        title: 'Schedule Failed',
      });
    } finally {
      setSchedulingId(null);
    }
  };

  /* ======================== Financial Ledger State ======================== */
  const [financialTransactions, setFinancialTransactions] = useState<FinancialTransaction[]>([]);
  const [dailyReport, setDailyReport] = useState<DailyCollectionReport | null>(null);
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReport | null>(null);
  const [vendorReport, setVendorReport] = useState<VendorReport[]>([]);
  const [financialLoading, setFinancialLoading] = useState(false);
  const [financialError, setFinancialError] = useState<string | null>(null);
  const [financialReportDate, setFinancialReportDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [financialMonth, setFinancialMonth] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().slice(0, 7);
  });

  const loadFinancialData = async (dateOverride?: string, monthOverride?: string) => {
    if (!isStaffMember) return;
    const targetDate = dateOverride || financialReportDate;
    const targetMonth = monthOverride || financialMonth;
    setFinancialLoading(true);
    setFinancialError(null);
    try {
      const [txnsResp, dailyResp, monthlyResp, vendorResp] = await Promise.allSettled([
        apiListFinancialTransactions(),
        apiGetDailyCollectionReport(targetDate),
        apiGetMonthlyReport(targetMonth),
        apiGetVendorReport(),
      ]);
      if (txnsResp.status === 'fulfilled' && Array.isArray(txnsResp.value)) {
        setFinancialTransactions(txnsResp.value);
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
      const firstRejected = [txnsResp, dailyResp, monthlyResp, vendorResp].find(
        (r): r is PromiseRejectedResult => r.status === 'rejected'
      );
      if (firstRejected) {
        setFinancialError(
          firstRejected.reason instanceof Error
            ? firstRejected.reason.message
            : 'Database temporarily unavailable. Please try again.'
        );
      }
    } catch (err) {
      console.warn('Failed to load financial data:', err);
      setFinancialError(
        err instanceof Error ? err.message : 'Database temporarily unavailable. Please try again.'
      );
    } finally {
      setFinancialLoading(false);
    }
  };

  const handleCreateFinancialTransaction = async (input: NewFinancialTransactionInput) => {
    try {
      await apiCreateFinancialTransaction(input);
      toast.success('Financial transaction recorded.', { title: 'Transaction Saved' });
      await loadFinancialData();
    } catch (err: any) {
      toast.error(err?.message || 'Could not record transaction.', { title: 'Transaction Failed' });
    }
  };

  /* ======================== Business Contacts State ======================== */
  const [savedReceivers, setSavedReceivers] = useState<SavedReceiver[]>([]);
  const [businessCategories, setBusinessCategories] = useState<BusinessCategory[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [showAddReceiverForm, setShowAddReceiverForm] = useState(false);
  const [newReceiverForm, setNewReceiverForm] = useState<NewSavedReceiverInput>({
    receiverName: '',
    receiverPhone: '',
    businessName: '',
    address: '',
    location: '',
    pincode: '',
    notes: '',
  });
  const [confirmDeleteReceiverId, setConfirmDeleteReceiverId] = useState<string | null>(null);
  const [showAddCategoryForm, setShowAddCategoryForm] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDescription, setNewCategoryDescription] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  const loadContactsData = async () => {
    setContactsLoading(true);
    try {
      const tasks: [Promise<SavedReceiver[]> | null, Promise<BusinessCategory[]>] = [
        currentUser?.accountType === 'business' ? apiListSavedReceivers() : null,
        apiListBusinessCategories(),
      ];
      const [receiversResp, categoriesResp] = await Promise.allSettled([
        tasks[0] ?? Promise.resolve([]),
        tasks[1],
      ]);
      if (receiversResp.status === 'fulfilled' && Array.isArray(receiversResp.value)) {
        setSavedReceivers(receiversResp.value);
      }
      if (categoriesResp.status === 'fulfilled' && Array.isArray(categoriesResp.value)) {
        setBusinessCategories(categoriesResp.value);
      }
    } catch (err) {
      console.warn('Failed to load contacts data:', err);
    } finally {
      setContactsLoading(false);
    }
  };

  const handleCreateSavedReceiver = async (input: NewSavedReceiverInput) => {
    try {
      await apiCreateSavedReceiver(input);
      toast.success('Receiver saved to address book.', { title: 'Contact Saved' });
      await loadContactsData();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save receiver.', { title: 'Save Failed' });
    }
  };

  const handleCreateBusinessCategory = async (input: NewBusinessCategoryInput) => {
    try {
      await apiCreateBusinessCategory(input);
      toast.success('Business category created.', { title: 'Category Created' });
      await loadContactsData();
    } catch (err: any) {
      toast.error(err?.message || 'Could not create category.', { title: 'Category Failed' });
    }
  };

  const handleDeleteSavedReceiver = async (id: string) => {
    try {
      await apiDeleteSavedReceiver(id);
      setConfirmDeleteReceiverId(null);
      toast.success('Receiver removed.', { title: 'Contact Deleted' });
      await loadContactsData();
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete receiver.', { title: 'Delete Failed' });
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (isVerifiedAdmin) {
      loadFinancialData();
    }
    if (isVerifiedAdmin || currentUser?.accountType === 'business') {
      loadContactsData();
    }
  }, [isOpen, isVerifiedAdmin, currentUser?.accountType]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'users' || !isVerifiedAdmin) return;
    let active = true;
    setLoadingUsers(true);
    listAllUsers()
      .then((list) => {
        if (active) setManagedUsers(list);
      })
      .catch((err: any) => {
        if (active) {
          toast.error(err?.message || 'Could not load registered accounts.');
        }
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, activeTab, isVerifiedAdmin, listAllUsers, toast]);

  // Status counts normalized to the 4 business states
  const phaseCounts = useMemo(() => {
    let pending_approval = 0;
    let ordered = 0;
    let picked = 0;
    let shipped = 0;

    parcels.forEach((p) => {
      const canonical = normalizeToBusinessStatus(p.status);
      if (canonical === 'pending_approval') pending_approval++;
      else if (canonical === 'ordered') ordered++;
      else if (canonical === 'picked') picked++;
      else shipped++;
    });

    return {
      all: parcels.length,
      pending_approval,
      ordered,
      picked,
      shipped,
    };
  }, [parcels]);

  // Pending COD calculation
  const totalPendingCOD = useMemo(() => {
    return parcels
      .filter(p => p.paymentStatus !== 'collected')
      .reduce((sum, p) => sum + (p.fare || 0), 0);
  }, [parcels]);

  // Filtered and sorted parcels
  const filteredParcels = useMemo(() => {
    return parcels
      .filter(p => {
        // Status filter
        if (selectedPhaseFilter !== 'all') {
          if (normalizeToBusinessStatus(p.status) !== selectedPhaseFilter) return false;
        }

        // Route filter
        if (selectedRouteFilter !== 'all') {
          if (selectedRouteFilter === 'partur' && p.toLocationId !== 'partur') return false;
          if (selectedRouteFilter === 'corridor' && p.toLocationId === 'partur') return false;
        }

        // Payment filter
        if (selectedPaymentFilter !== 'all') {
          if (selectedPaymentFilter === 'pending' && p.paymentStatus === 'collected') return false;
          if (selectedPaymentFilter === 'collected' && p.paymentStatus !== 'collected') return false;
        }

        // Text search
        if (manifestSearch.trim()) {
          const q = manifestSearch.toLowerCase().trim();
          const normalizedQ = q.replace(/^#/, '').replace(/\s+/g, '');
          const matchId =
            p.id.toLowerCase().includes(q) ||
            p.id.toLowerCase().replace(/^jc-/, '').includes(normalizedQ);
          const matchRoute =
            p.fromCity.toLowerCase().includes(q) ||
            p.toCity.toLowerCase().includes(q) ||
            (p.pickupAddress && p.pickupAddress.toLowerCase().includes(q));
          const matchSender =
            p.senderName.toLowerCase().includes(q) ||
            (p.senderPhone && p.senderPhone.includes(q)) ||
            (p.senderBusiness && p.senderBusiness.toLowerCase().includes(q));
          const matchReceiver =
            p.receiverName.toLowerCase().includes(q) ||
            (p.receiverPhone && p.receiverPhone.includes(q)) ||
            (p.deliveryAddress && p.deliveryAddress.toLowerCase().includes(q));
          const matchItem =
            p.parcelType.toLowerCase().includes(q) ||
            (p.notes && p.notes.toLowerCase().includes(q));
          if (!matchId && !matchRoute && !matchSender && !matchReceiver && !matchItem) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortBy === 'fare_desc') {
          return (b.fare || 0) - (a.fare || 0);
        }
        return 0;
      });
  }, [parcels, selectedPhaseFilter, selectedRouteFilter, selectedPaymentFilter, manifestSearch, sortBy]);

  if (!isOpen) return null;

  if (!isStaffMember) {
    return (
      <div
        ref={backdropRef}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs overflow-hidden overscroll-none touch-none min-h-[100dvh]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          data-modal-scroll="true"
          className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain touch-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-auth-gate-title"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-300 dark:active:bg-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center border border-amber-200 dark:border-amber-800">
            <Lock className="w-7 h-7" />
          </div>

          <div>
            <h2 id="admin-auth-gate-title" className="text-xl font-black text-slate-900 dark:text-white">
              Admin Authentication Required
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              {currentUser
                ? `Signed in as ${currentUser.email || currentUser.name}. Only authorized Joshi Couriers administrators can view fleet manifests or delete parcel records.`
                : 'Sign in with an authorized administrator Google account to access fleet manifests, dispatch approvals, and parcel management.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            {onOpenAuth && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-[#0038BD] hover:bg-[#002d99] active:bg-[#002070] text-white hover:text-white active:text-white text-xs font-bold cursor-pointer min-h-[44px] transition-colors"
              >
                {currentUser ? 'Switch to Admin Account' : 'Sign In as Admin'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-300 dark:active:bg-slate-600 text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white text-xs font-bold cursor-pointer min-h-[44px] transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleDeleteParcel = async (parcelId: string) => {
    setDeletingId(parcelId);
    try {
      await deleteParcel(parcelId);
      setConfirmDeleteId(null);
      toast.success(`Parcel record ${parcelId} was permanently deleted by admin.`, {
        title: 'Consignment Deleted',
        meta: { trackingId: parcelId },
        duration: 3500,
      });
    } catch (err: any) {
      toast.error(err?.message || 'Only verified administrators can delete parcel records.', {
        title: 'Delete Rejected',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleStatusChange = async (parcelId: string, newStatus: ParcelStatus) => {
    try {
      await updateParcelStatus(parcelId, newStatus);
      const statusMeta = getParcelStatusMeta(newStatus);
      toast.success(`Parcel ${parcelId} updated to ${statusMeta.label}.`, {
        title: 'Status Updated',
        meta: { trackingId: parcelId },
        duration: 3000,
      });
    } catch (err: any) {
      toast.error(err?.message || 'Could not update parcel status. Please try again.', {
        title: 'Update Failed',
      });
    }
  };

  const handleRoleChange = async (targetUser: UserProfile, nextRole: UserRole) => {
    setUpdatingRoleUid(targetUser.id);
    try {
      const updated = await updateUserRole(targetUser.id, nextRole);
      setManagedUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`Updated ${updated.name}'s access level to ${updated.role}.`, {
        title: 'Access Role Updated',
        duration: 3000,
      });
    } catch (err: any) {
      toast.error(err?.message || 'Could not update account role.', {
        title: 'Role Update Failed',
      });
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  const handlePaymentToggle = async (parcel: ParcelItem) => {
    const nextStatus = parcel.paymentStatus === 'collected' ? 'pending' : 'collected';
    try {
      await updateParcelPayment(parcel.id, nextStatus);
      toast.success(
        nextStatus === 'collected'
          ? `Marked ₹${parcel.fare} collected for ${parcel.id}.`
          : `Marked ₹${parcel.fare} pending for ${parcel.id}.`,
        {
          title: nextStatus === 'collected' ? 'Payment Collected' : 'Payment Marked Pending',
          meta: { trackingId: parcel.id },
          duration: 3000,
        }
      );
    } catch (err: any) {
      toast.error(err?.message || 'Could not update payment status. Please try again.', {
        title: 'Payment Update Failed',
      });
    }
  };

  const handleBulkApprove = async () => {
    const pendingIds = parcels
      .filter(p => normalizeToBusinessStatus(p.status) === 'pending_approval')
      .map(p => p.id);
    if (pendingIds.length === 0) return;
    setIsBulkProcessing(true);
    try {
      await bulkApproveOrders(pendingIds);
      toast.success(`Approved ${pendingIds.length} orders. Status set to Waiting for pickup.`, {
        title: 'Bulk Approval Complete',
        duration: 4000,
      });
    } catch {
      toast.error('Failed to complete bulk approval. Please try again.');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkMarkPicked = async () => {
    const waitingIds = parcels
      .filter(p => normalizeToBusinessStatus(p.status) === 'ordered')
      .map(p => p.id);
    if (waitingIds.length === 0) return;
    setIsBulkProcessing(true);
    try {
      await bulkMarkPicked(waitingIds);
      toast.success(`Marked ${waitingIds.length} parcels as Picked.`, {
        title: 'Parcels Picked Up',
        duration: 4000,
      });
    } catch {
      toast.error('Failed to update parcels. Please try again.');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const copyTripManifest = () => {
    const activeParcels = parcels.filter(p => normalizeToBusinessStatus(p.status) !== 'shipped');
    const parcelList = activeParcels.length > 0 ? activeParcels : parcels;

    let text = `*JOSHI COURIERS - DAILY CORRIDOR DISPATCH SHEET*\n`;
    text += `*Fleet Vehicle:* Mahindra Maxximo (MH21 V 6370)\n`;
    text += `*Transporter Team:* Anant Joshi & Akash Joshi (+91 94040 40606)\n`;
    text += `*Dispatch Date:* ${new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}\n`;
    text += `*Corridor:* Jalna (4:00-5:00 AM) to Partur (6:00-6:30 AM)\n`;
    text += `*Delivery Window:* 6:30 - 8:30 AM Doorstep Delivery\n`;
    text += `===========================================\n\n`;

    let totalCOD = 0;
    parcelList.forEach((p, idx) => {
      const isPaid = p.paymentStatus === 'collected';
      if (!isPaid) totalCOD += p.fare;
      const statusLabel = getParcelStatusMeta(p.status).label.toUpperCase();
      text += `${idx + 1}. [${p.id}] ${p.fromCity} to ${p.toCity} (${statusLabel})\n`;
      text += `   *To:* ${p.receiverName} (${p.receiverPhone})\n`;
      text += `   *Drop Address:* ${p.deliveryAddress}\n`;
      text += `   *Item:* ${p.parcelType} [${p.weightCategory}]\n`;
      text += `   *Fare:* ₹${p.fare} [${isPaid ? 'PAID ONLINE/DIRECT' : 'COLLECT CASH ON DELIVERY'}]\n`;
      if (p.notes) text += `   *Note:* ${p.notes}\n`;
      text += `\n`;
    });

    text += `===========================================\n`;
    text += `*TOTAL CONSIGNMENTS:* ${parcelList.length}\n`;
    text += `*TOTAL CASH TO COLLECT:* ₹${totalCOD}\n`;
    text += `_Joshi Couriers: Trusted Hand-to-Hand Morning Delivery._\n`;

    navigator.clipboard.writeText(text);
    setCopiedManifest(true);
    toast.info('Trip manifest copied to clipboard. Ready to paste in WhatsApp group or driver chat.', {
      title: 'Manifest Copied',
      duration: 3500,
    });
    setTimeout(() => setCopiedManifest(false), 2500);
  };

  const getSenderWhatsAppUrl = (parcel: ParcelItem) => {
    const statusLabel = getParcelStatusMeta(parcel.status).label;
    const text = `*Joshi Couriers - Parcel Status Update* [${parcel.id}]\n\n` +
      `Hello ${parcel.senderName},\n` +
      `Your parcel *${parcel.id}* to ${parcel.receiverName} (${parcel.toCity}) is currently: *${statusLabel}*.\n` +
      `Transporter: Anant Joshi & Akash Joshi.\n` +
      `Expected morning delivery window: 6:30 AM - 8:30 AM.\n\n` +
      `Thank you for shipping with Joshi Couriers Jalna.`;
    const cleanPhone = parcel.senderPhone ? parcel.senderPhone.replace(/\D/g, '') : '';
    const phoneParam = cleanPhone.length >= 10 ? cleanPhone : '';
    return `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`;
  };

  const getReceiverWhatsAppUrl = (parcel: ParcelItem) => {
    const statusLabel = getParcelStatusMeta(parcel.status).label;
    const text = `*Joshi Couriers - Delivery Notification* [${parcel.id}]\n\n` +
      `Hello ${parcel.receiverName},\n` +
      `A parcel from *${parcel.senderName}* (${parcel.fromCity}) is scheduled for you via Joshi Couriers.\n\n` +
      `*Parcel ID:* ${parcel.id}\n` +
      `*Status:* ${statusLabel}\n` +
      `*Drop Location:* ${parcel.deliveryAddress}\n` +
      `*Amount Due:* ₹${parcel.fare} (${parcel.paymentStatus === 'collected' ? 'Already Paid' : 'Cash on Delivery'})\n` +
      `*Delivery Window:* Tomorrow morning 6:30 AM - 8:30 AM\n\n` +
      `Driver Contact: Akash Joshi (+91 94040 40606)`;
    const cleanPhone = parcel.receiverPhone ? parcel.receiverPhone.replace(/\D/g, '') : '';
    const phoneParam = cleanPhone.length >= 10 ? cleanPhone : '';
    return `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/75 backdrop-blur-xs overflow-hidden overscroll-none touch-none min-h-[100dvh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="relative w-full max-w-6xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[94dvh] flex flex-col touch-auto transition-all duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-dialog-title"
      >
        {/* Header Strip with Joshi Couriers Logistics Identity */}
        <div className="bg-[#002888] dark:bg-slate-950 border-b border-blue-900/60 dark:border-slate-800 px-4 sm:px-6 py-4 text-white shrink-0 relative">
          <button 
            onClick={onClose}
            aria-label="Close admin dashboard"
            className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 active:bg-white/30 flex items-center justify-center transition-colors text-white/90 hover:text-white active:text-white focus:outline-none focus:ring-2 focus:ring-white/40 cursor-pointer min-w-[44px] min-h-[44px]"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pr-12">
            <div>
              <div className="flex items-center gap-2 text-amber-300 font-black text-xs uppercase tracking-wider mb-1">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Joshi Couriers: Central Operations &amp; Admin Console</span>
              </div>
              <h2 id="admin-dialog-title" className="text-xl sm:text-2xl font-black tracking-tight text-white flex flex-wrap items-center gap-2">
                <span>Fleet &amp; Dispatch Control</span>
                <span className="text-[10px] bg-emerald-700 text-white px-2.5 py-0.5 rounded-full font-bold uppercase whitespace-nowrap">
                  Live Corridor Sync
                </span>
              </h2>
              <p className="text-xs text-blue-100 dark:text-slate-300 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Vehicle: <strong className="text-white">Mahindra Maxximo (MH21 V 6370)</strong></span>
                <span aria-hidden="true">|</span>
                <span>Crew: Anant Joshi &amp; Akash Joshi (+91 94040 40606)</span>
                <span aria-hidden="true">|</span>
                <span className="text-emerald-300 font-semibold inline-flex items-center gap-1">
                  <span>Morning Route: Jalna</span>
                  <ArrowRight className="w-3 h-3 shrink-0" />
                  <span>Partur</span>
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
              <button
                onClick={copyTripManifest}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 active:bg-white/30 text-white hover:text-white active:text-white text-xs font-bold flex items-center gap-1.5 transition-colors border border-white/25 shadow-xs cursor-pointer min-h-[44px]"
                title="Copy formatted trip manifest for WhatsApp dispatch"
              >
                {copiedManifest ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-300" />
                    <span className="text-emerald-300">Manifest Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-amber-300" />
                    <span>Copy WhatsApp Manifest</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  onClose();
                  onOpenBooking();
                }}
                className="px-3.5 py-2 rounded-xl bg-[#EF8E01] hover:bg-[#d88001] active:bg-[#c77400] text-slate-950 hover:text-slate-950 active:text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer min-h-[44px]"
              >
                <Package className="w-4 h-4" />
                <span>+ New Booking</span>
              </button>
            </div>
          </div>
        </div>

        {/* Real-time KPI Counter Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 sm:p-4 bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 shrink-0 text-xs">
          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <span className="text-slate-400 font-bold uppercase text-[10px] block">
              Total Freight Revenue
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
                ₹{analytics.totalRevenue.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                (₹{analytics.revenueCollected} collected)
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <span className="text-slate-400 font-bold uppercase text-[10px] block">
              Pending COD Collection
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className={`text-lg sm:text-xl font-black ${totalPendingCOD > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'}`}>
                ₹{totalPendingCOD.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-500 font-medium">to collect</span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <span className="text-slate-400 font-bold uppercase text-[10px] block">
              Daily Corridor Run
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-lg sm:text-xl font-black text-[#0038BD] dark:text-blue-400">
                {phaseCounts.all} Parcels
              </span>
              <span className="text-[10px] text-slate-500 font-medium">
                ({phaseCounts.picked} in van)
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
            <span className="text-slate-400 font-bold uppercase text-[10px] block">
              Morning Delivery Window
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400">
                6:30 - 8:30 AM
              </span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                {analytics.onTimeRatePercent}% On-Time
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 pt-2 bg-slate-50/50 dark:bg-slate-900/50 shrink-0 gap-2 sm:gap-4 overflow-x-auto">
          <button
            onClick={() => setActiveTab('manifest')}
            className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
              activeTab === 'manifest'
                ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>Live Parcel Manifest ({parcels.length})</span>
            {phaseCounts.pending_approval > 0 && (
              <span className="bg-amber-500 text-slate-950 text-[10px] px-1.5 py-0.5 rounded-full font-black leading-none whitespace-nowrap">
                {phaseCounts.pending_approval} new
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
              activeTab === 'analytics'
                ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Business Analytics &amp; KPIs</span>
          </button>

          <button
            onClick={() => setActiveTab('tripsheet')}
            className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
              activeTab === 'tripsheet'
                ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Driver Trip Sheet (Print / Dispatch)</span>
          </button>

          {isVerifiedAdmin && (
            <button
              onClick={() => setActiveTab('users')}
              className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
                activeTab === 'users'
                  ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Accounts &amp; Staff Access</span>
            </button>
          )}

          {isStaffMember && (
            <button
              onClick={() => setActiveTab('daily-pickup')}
              className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
                activeTab === 'daily-pickup'
                  ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Today&apos;s Pickup ({dailyPickupParcels.length})</span>
            </button>
          )}

          {isVerifiedAdmin && (
            <button
              onClick={() => setActiveTab('pickup-approval')}
              className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
                activeTab === 'pickup-approval'
                  ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
              }`}
            >
              <AlertCircle className="w-4 h-4" />
              <span>Pickup Approval ({pendingApprovalParcels.length})</span>
            </button>
          )}

          {isVerifiedAdmin && (
            <button
              onClick={() => setActiveTab('financial-ledger')}
              className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
                activeTab === 'financial-ledger'
                  ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
              }`}
            >
              <DollarSign className="w-4 h-4" />
              <span>Financial Ledger</span>
            </button>
          )}

          {currentUser?.accountType === 'business' && (
            <button
              onClick={() => setActiveTab('business-contacts')}
              className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
                activeTab === 'business-contacts'
                  ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
              }`}
            >
              <UserIcon className="w-4 h-4" />
              <span>Saved Receivers ({savedReceivers.length})</span>
            </button>
          )}

          {isVerifiedAdmin && (
            <button
              onClick={() => setActiveTab('business-categories')}
              className={`pb-3 px-1 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
                activeTab === 'business-categories'
                  ? 'border-[#0038BD] text-[#0038BD] dark:text-blue-300 dark:border-blue-400 hover:text-[#002888] dark:hover:text-blue-200'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Business Categories</span>
            </button>
          )}
        </div>

        {/* Tab 1: Live Parcel Manifest & Status Controls */}
        {activeTab === 'manifest' && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 md:p-6 space-y-4"
          >
            
            {/* Quick Status Filter Badges */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] mr-1 hidden sm:inline">
                Parcel Status:
              </span>
              
              <button
                type="button"
                onClick={() => setSelectedPhaseFilter('all')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer min-h-[38px] flex items-center gap-1.5 whitespace-nowrap ${
                  selectedPhaseFilter === 'all'
                    ? 'bg-[#0038BD] hover:bg-[#002d99] active:bg-[#002070] text-white hover:text-white active:text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-950 dark:hover:text-white active:bg-slate-300 dark:active:bg-slate-600 active:text-slate-950 dark:active:text-white'
                }`}
              >
                <span>All Parcels</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedPhaseFilter === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                }`}>
                  {phaseCounts.all}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPhaseFilter('pending_approval')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer min-h-[38px] flex items-center gap-1.5 whitespace-nowrap ${
                  selectedPhaseFilter === 'pending_approval'
                    ? 'bg-amber-700 hover:bg-amber-800 active:bg-amber-900 text-white hover:text-white active:text-white shadow-xs'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 hover:text-amber-950 dark:hover:text-amber-100 active:bg-amber-200 dark:active:bg-amber-800/80 active:text-amber-950 dark:active:text-white'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Pending</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                  selectedPhaseFilter === 'pending_approval'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-500 text-slate-950'
                }`}>
                  {phaseCounts.pending_approval}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPhaseFilter('ordered')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer min-h-[38px] flex items-center gap-1.5 whitespace-nowrap ${
                  selectedPhaseFilter === 'ordered'
                    ? 'bg-[#0038BD] hover:bg-[#002d99] active:bg-[#002070] text-white hover:text-white active:text-white shadow-xs'
                    : 'bg-blue-50 dark:bg-blue-950/40 text-[#0038BD] dark:text-blue-200 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 hover:text-[#002888] dark:hover:text-blue-100 active:bg-blue-200 dark:active:bg-blue-800/80 active:text-[#002070] dark:active:text-white'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Waiting</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedPhaseFilter === 'ordered'
                    ? 'bg-white/20 text-white'
                    : 'bg-blue-600 text-white'
                }`}>
                  {phaseCounts.ordered}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPhaseFilter('picked')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer min-h-[38px] flex items-center gap-1.5 whitespace-nowrap ${
                  selectedPhaseFilter === 'picked'
                    ? 'bg-indigo-700 hover:bg-indigo-800 active:bg-indigo-900 text-white hover:text-white active:text-white shadow-xs'
                    : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 hover:text-indigo-950 dark:hover:text-indigo-100 active:bg-indigo-200 dark:active:bg-indigo-800/80 active:text-indigo-950 dark:active:text-white'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Picked</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedPhaseFilter === 'picked'
                    ? 'bg-white/20 text-white'
                    : 'bg-indigo-700 text-white'
                }`}>
                  {phaseCounts.picked}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPhaseFilter('shipped')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer min-h-[38px] flex items-center gap-1.5 whitespace-nowrap ${
                  selectedPhaseFilter === 'shipped'
                    ? 'bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white hover:text-white active:text-white shadow-xs'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 hover:text-emerald-950 dark:hover:text-emerald-100 active:bg-emerald-200 dark:active:bg-emerald-800/80 active:text-emerald-950 dark:active:text-white'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Delivered</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedPhaseFilter === 'shipped'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-700 text-white'
                }`}>
                  {phaseCounts.shipped}
                </span>
              </button>
            </div>

            {/* Batch Action Alerts for Daily Morning Corridor Run */}
            {phaseCounts.pending_approval > 0 && (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in duration-150">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-amber-950 dark:text-amber-200 text-sm">
                      {phaseCounts.pending_approval} Pending Parcels Awaiting Admin Approval
                    </h4>
                    <p className="text-amber-800 dark:text-amber-300 text-[11px] mt-0.5">
                      Approving moves these parcels to Waiting for pickup on tomorrow morning's 4:00 AM dispatch.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBulkProcessing}
                  onClick={handleBulkApprove}
                  className="px-4 py-2 bg-amber-700 hover:bg-amber-800 active:bg-amber-900 text-white hover:text-white active:text-white font-bold rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-60 min-h-[44px]"
                >
                  {isBulkProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Approve All ({phaseCounts.pending_approval})</span>
                </button>
              </div>
            )}

            {phaseCounts.ordered > 0 && (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in duration-150">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#0038BD] text-white flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-blue-950 dark:text-blue-200 text-sm">
                      {phaseCounts.ordered} Approved Parcels Waiting for Pickup
                    </h4>
                    <p className="text-blue-800 dark:text-blue-300 text-[11px] mt-0.5">
                      Once collected by the transporter into Mahindra Maxximo MH21 V 6370, mark them as Picked.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBulkProcessing}
                  onClick={handleBulkMarkPicked}
                  className="px-4 py-2 bg-[#0038BD] hover:bg-[#002d99] active:bg-[#002070] text-white hover:text-white active:text-white font-bold rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-60 min-h-[44px]"
                >
                  {isBulkProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                  <span>Mark All Picked</span>
                </button>
              </div>
            )}

            {/* Filter & Search Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 text-xs">
              {/* Search input */}
              <div className="sm:col-span-6 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search tracking ID, sender, receiver, phone, commodity..."
                  value={manifestSearch}
                  onChange={(e) => setManifestSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0038BD] min-h-[38px]"
                />
                {manifestSearch && (
                  <button 
                    onClick={() => setManifestSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-2.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Destination filter */}
              <div className="sm:col-span-2">
                <select
                  value={selectedRouteFilter}
                  onChange={(e) => setSelectedRouteFilter(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-2 focus:ring-[#0038BD] min-h-[38px]"
                >
                  <option value="all">All Destinations</option>
                  <option value="partur">Partur Drops Only</option>
                  <option value="corridor">En-Route Stops Only</option>
                </select>
              </div>

              {/* Payment filter */}
              <div className="sm:col-span-2">
                <select
                  value={selectedPaymentFilter}
                  onChange={(e) => setSelectedPaymentFilter(e.target.value as any)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-2 focus:ring-[#0038BD] min-h-[38px]"
                >
                  <option value="all">All Payments</option>
                  <option value="pending">COD Pending</option>
                  <option value="collected">Paid / Collected</option>
                </select>
              </div>

              {/* Sort filter */}
              <div className="sm:col-span-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-2 focus:ring-[#0038BD] min-h-[38px]"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="fare_desc">Highest Fare</option>
                </select>
              </div>
            </div>

            {/* Manifest Items List */}
            <div className="space-y-3">
              {filteredParcels.length === 0 ? (
                <div className="text-center py-12 px-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <Package className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
                    No consignments matching filters
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    Try clearing search criteria or select another corridor phase.
                  </p>
                  {(manifestSearch || selectedPhaseFilter !== 'all' || selectedRouteFilter !== 'all' || selectedPaymentFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setManifestSearch('');
                        setSelectedPhaseFilter('all');
                        setSelectedRouteFilter('all');
                        setSelectedPaymentFilter('all');
                      }}
                      className="mt-3 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-xs font-bold text-slate-800 hover:text-slate-950 active:text-slate-950 dark:bg-slate-700 dark:hover:bg-slate-600 dark:active:bg-slate-500 dark:text-slate-100 dark:hover:text-white dark:active:text-white cursor-pointer transition-colors"
                    >
                      Reset All Filters
                    </button>
                  )}
                </div>
              ) : (
                filteredParcels.map((parcel) => {
                  const businessStatus = normalizeToBusinessStatus(parcel.status);
                  const statusMeta = getParcelStatusMeta(parcel.status);
                  const isDelivered = businessStatus === 'shipped';
                  const isPicked = businessStatus === 'picked';
                  const isWaiting = businessStatus === 'ordered';
                  const isPending = businessStatus === 'pending_approval';

                  return (
                    <div
                      key={parcel.id}
                      className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 p-4 sm:p-5 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 transition-all space-y-3.5"
                    >
                      {/* Top Bar with Tracking ID, Route, Slot & Actions */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700/80 pb-3">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                          {/* Tracking ID Badge */}
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80">
                            <span className="font-mono font-black text-xs sm:text-sm text-[#0038BD] dark:text-blue-300">
                              {parcel.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(parcel.id);
                                toast.info(`Copied ${parcel.id} to clipboard.`);
                              }}
                              className="text-slate-500 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white hover:bg-blue-100/70 dark:hover:bg-blue-900/60 rounded-md cursor-pointer p-0.5 transition-colors"
                              title="Copy tracking ID"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Route Tag */}
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-700/60 text-xs font-bold text-slate-800 dark:text-slate-200">
                            <MapPin className="w-3.5 h-3.5 text-[#0038BD] dark:text-blue-400" />
                            <span>{parcel.fromCity}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#EF8E01] shrink-0" />
                            <span>{parcel.toCity}</span>
                          </div>

                          {/* Delivery Slot */}
                          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <Clock className="w-3 h-3 text-[#EF8E01]" />
                            <span>{parcel.deliverySlot}</span>
                          </div>
                        </div>

                        {/* Top Right: Payment Badge + Direct Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Payment Toggle Pill */}
                          <button
                            type="button"
                            onClick={() => handlePaymentToggle(parcel)}
                            className={`px-2.5 py-1 rounded-xl text-xs font-black flex items-center gap-1 transition-all cursor-pointer ${
                              parcel.paymentStatus === 'collected'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 hover:text-emerald-950 dark:hover:text-emerald-100 active:bg-emerald-200 dark:active:bg-emerald-800/80 active:text-emerald-950 dark:active:text-white'
                                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/70 hover:text-amber-950 dark:hover:text-amber-100 active:bg-amber-200 dark:active:bg-amber-800/80 active:text-amber-950 dark:active:text-white'
                            }`}
                            title="Click to toggle payment status"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            <span>₹{parcel.fare}</span>
                            <span className="text-[10px] uppercase font-bold ml-0.5">
                              {parcel.paymentStatus === 'collected' ? 'PAID' : 'COLLECT COD'}
                            </span>
                          </button>

                          {/* 4-State Direct Step Progression Action */}
                          {isPending && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await approveParcelOrder(parcel.id);
                                  toast.success(`Parcel ${parcel.id} approved by admin. Status set to Waiting.`, {
                                    title: 'Parcel Approved',
                                    meta: { trackingId: parcel.id },
                                  });
                                } catch (err: any) {
                                  toast.error(err?.message || 'Could not approve order. Please try again.', {
                                    title: 'Approval Failed',
                                  });
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[#0038BD] hover:bg-[#002d99] active:bg-[#002070] text-white hover:text-white active:text-white font-bold text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors min-h-[38px] whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Approve (Set Waiting)</span>
                            </button>
                          )}

                          {isWaiting && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await markParcelPicked(parcel.id);
                                  toast.success(`Parcel ${parcel.id} marked as Picked.`, {
                                    title: 'Parcel Picked Up',
                                    meta: { trackingId: parcel.id },
                                  });
                                } catch (err: any) {
                                  toast.error(err?.message || 'Could not mark parcel as picked. Please try again.', {
                                    title: 'Update Failed',
                                  });
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 active:bg-indigo-900 text-white hover:text-white active:text-white font-bold text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors min-h-[38px] whitespace-nowrap"
                            >
                              <Truck className="w-4 h-4" />
                              <span>Mark Picked</span>
                            </button>
                          )}

                          {isPicked && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await markParcelShipped(parcel.id);
                                  toast.success(`Parcel ${parcel.id} marked as Delivered at receiver.`, {
                                    title: 'Delivery Completed',
                                    meta: { trackingId: parcel.id },
                                  });
                                } catch (err: any) {
                                  toast.error(err?.message || 'Could not complete parcel delivery. Please try again.', {
                                    title: 'Update Failed',
                                  });
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white hover:text-white active:text-white font-bold text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors min-h-[38px] whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Mark Delivered</span>
                            </button>
                          )}

                          {/* Status Dropdown Selector */}
                          <div className="flex items-center gap-1">
                            <select
                              value={businessStatus}
                              onChange={(e) => handleStatusChange(parcel.id, e.target.value as ParcelStatus)}
                              aria-label={`Parcel status for ${parcel.id}`}
                              className={`text-xs font-bold rounded-xl px-2.5 py-1.5 border cursor-pointer min-h-[38px] ${statusMeta.selectClass}`}
                            >
                              <option value="pending_approval">Pending (Awaiting Approval)</option>
                              <option value="ordered">Waiting (Approved for Pickup)</option>
                              <option value="picked">Picked (Parcel Picked Up)</option>
                              <option value="shipped">Delivered (Delivered at Receiver)</option>
                            </select>
                          </div>

                          {isVerifiedAdmin && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(confirmDeleteId === parcel.id ? null : parcel.id)}
                              className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/70 hover:text-rose-950 dark:hover:text-white active:bg-rose-200 dark:active:bg-rose-800/80 active:text-rose-950 dark:active:text-white transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
                              title="Admin: Delete parcel record"
                              aria-label={`Delete parcel ${parcel.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isVerifiedAdmin && confirmDeleteId === parcel.id && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                          <div className="text-rose-900 dark:text-rose-200">
                            <strong className="font-bold">Confirm permanent deletion of {parcel.id}?</strong>
                            <span className="block text-[11px] opacity-90">
                              Consignment data stays preserved in the database unless an administrator explicitly deletes it.
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={deletingId === parcel.id}
                              className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:bg-slate-200 dark:active:bg-slate-600 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white font-bold cursor-pointer min-h-[36px] transition-colors"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteParcel(parcel.id)}
                              disabled={deletingId === parcel.id}
                              className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 active:bg-rose-900 text-white hover:text-white active:text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 min-h-[36px] transition-colors"
                            >
                              {deletingId === parcel.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                              <span>{deletingId === parcel.id ? 'Deleting...' : 'Delete Permanently'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* 3-Column Detailed Logistics Information */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 text-xs">
                        {/* Sender details with 1-click Contact */}
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700">
                          <span className="text-slate-400 dark:text-slate-400 font-bold uppercase text-[10px] block">
                            Sender Information (Jalna)
                          </span>
                          <strong className="text-slate-900 dark:text-slate-100 font-bold block mt-0.5">
                            {parcel.senderName}
                          </strong>
                          <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-0.5">
                            {parcel.senderBusiness ? `${parcel.senderBusiness} • ` : ''}{parcel.pickupAddress}
                          </p>
                          
                          <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700">
                            <a 
                              href={`tel:${parcel.senderPhone}`} 
                              className="inline-flex items-center gap-1 text-[#0038BD] dark:text-blue-300 hover:text-[#002888] dark:hover:text-blue-200 active:text-[#002070] dark:active:text-white hover:underline font-bold text-[11px]"
                            >
                              <Phone className="w-3 h-3" />
                              <span>{parcel.senderPhone}</span>
                            </a>

                            <a
                              href={getSenderWhatsAppUrl(parcel)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/70 hover:text-emerald-950 dark:hover:text-emerald-100 active:bg-emerald-200 dark:active:bg-emerald-800/80 active:text-emerald-950 dark:active:text-white transition-colors"
                              title="Send WhatsApp update to sender"
                            >
                              <MessageCircle className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />
                              <span>WhatsApp</span>
                            </a>
                          </div>
                        </div>

                        {/* Receiver details with 1-click Contact & ETA */}
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700">
                          <span className="text-slate-400 dark:text-slate-400 font-bold uppercase text-[10px] block">
                            Receiver &amp; Drop Location ({parcel.toCity})
                          </span>
                          <strong className="text-slate-900 dark:text-slate-100 font-bold block mt-0.5">
                            {parcel.receiverName}
                          </strong>
                          <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-0.5 flex items-start gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span>{parcel.deliveryAddress}</span>
                          </p>

                          <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700">
                            {parcel.receiverPhone ? (
                              <>
                                <a 
                                  href={`tel:${parcel.receiverPhone}`} 
                                  className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-200 active:text-emerald-950 dark:active:text-white hover:underline font-bold text-[11px]"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>{parcel.receiverPhone}</span>
                                </a>

                                <a
                                  href={getReceiverWhatsAppUrl(parcel)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/70 hover:text-emerald-950 dark:hover:text-emerald-100 active:bg-emerald-200 dark:active:bg-emerald-800/80 active:text-emerald-950 dark:active:text-white transition-colors"
                                  title="Send WhatsApp ETA alert to receiver"
                                >
                                  <MessageCircle className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />
                                  <span>WhatsApp</span>
                                </a>
                              </>
                            ) : (
                              <span className="text-slate-400 text-[11px]">No receiver phone listed</span>
                            )}
                          </div>
                        </div>

                        {/* Cargo & Notes details */}
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
                          <div>
                            <span className="text-slate-400 dark:text-slate-400 font-bold uppercase text-[10px] block">
                              Commodity &amp; Packaging
                            </span>
                            <div className="flex items-center justify-between mt-0.5">
                              <strong className="text-slate-900 dark:text-slate-100 font-bold">
                                {parcel.parcelType}
                              </strong>
                              <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-bold">
                                {parcel.weightCategory}
                              </span>
                            </div>

                            {parcel.notes && (
                              <p className="text-amber-800 dark:text-amber-400 text-[11px] italic mt-1.5 bg-amber-50 dark:bg-amber-950/30 p-1.5 rounded border border-amber-200/60 dark:border-amber-800/40">
                                Note: {parcel.notes}
                              </p>
                            )}
                          </div>

                          <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Created: {new Date(parcel.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              MH21 V 6370 Run
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
        )}

        {/* Tab 2: Analytics & KPIs View */}
        {activeTab === 'analytics' && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6"
          >
            
            {/* Top KPI Cards Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              
              {/* Card 1: Total Freight Revenue */}
              <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total Freight
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                    ₹
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                    ₹{analytics.totalRevenue.toLocaleString()}
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold mt-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>₹{analytics.revenueCollected} collected • ₹{analytics.revenuePending} pending</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Total Parcels Handled */}
              <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total Consignments
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0038BD] dark:text-blue-400 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                    {analytics.totalParcels}
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                    <span className="text-amber-700 dark:text-amber-400 font-bold">{analytics.activeParcels} active</span>
                    <span>•</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">{analytics.deliveredParcels} delivered</span>
                  </div>
                </div>
              </div>

              {/* Card 3: Average Parcel Fare */}
              <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Average Ticket
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-[#EF8E01] dark:text-amber-400 flex items-center justify-center">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                    ₹{analytics.averageFare}
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                    Transparent range: ₹70 to ₹130
                  </p>
                </div>
              </div>

              {/* Card 4: Morning Delivery On-Time Rate */}
              <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Morning Window
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                    {analytics.onTimeRatePercent}%
                  </span>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold mt-1">
                    6:30 - 8:30 AM in Partur
                  </p>
                </div>
              </div>

            </div>

            {/* Vehicle & Trip Schedule Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-900 to-[#0038BD] text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-black uppercase tracking-wider">
                  <Truck className="w-4 h-4" />
                  <span>Daily Morning Corridor Run: MH21 V 6370</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold">
                  Next Trip: Tomorrow Morning 4:00 - 5:00 AM Departure
                </h3>
                <p className="text-xs text-blue-100 max-w-xl">
                  Parcels collected today from Jalna shops will arrive in Partur by 6:00 - 6:30 AM. Doorstep deliveries will be completed between 6:30 AM and 8:30 AM before market opening.
                </p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Vehicle Ready</span>
                </span>
                <span className="text-[11px] text-blue-200">Roof Carrier + Secure Cabin</span>
              </div>
            </div>

            {/* Two-Column Analytics Charts & Breakdowns */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              
              {/* Route Breakdown */}
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#0038BD] dark:text-blue-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Route Volume &amp; Revenue Breakdown
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">Corridor share</span>
                </div>

                <div className="space-y-3">
                  {analytics.routeBreakdown.map((r, idx) => {
                    const pct = Math.round((r.count / (analytics.totalParcels || 1)) * 100) || 0;
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                          <span>{r.route}</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {r.count} parcels (₹{r.revenue})
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden flex">
                          <div
                            className={`h-full rounded-full ${
                              idx === 0 ? 'bg-[#0038BD]' : idx === 1 ? 'bg-[#EF8E01]' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500">
                          <span>{pct}% of total volume</span>
                          <span>Avg: ₹{Math.round(r.revenue / (r.count || 1))} / parcel</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Category Breakdown */}
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-[#EF8E01]" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Merchant Cargo Categories
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">By commodity</span>
                </div>

                <div className="space-y-3">
                  {analytics.categoryBreakdown.map((cat, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                        <span>{cat.category}</span>
                        <span className="text-[#0038BD] dark:text-blue-400 font-bold">
                          {cat.count} shipments ({cat.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-600 to-[#EF8E01] rounded-full"
                          style={{ width: `${cat.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Stage Status Pipeline */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Live Corridor Status Distribution</span>
              </h3>
              
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {[
                  { key: 'pending_approval', label: 'Pending', count: phaseCounts.pending_approval, color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800/60' },
                  { key: 'ordered', label: 'Waiting', count: phaseCounts.ordered, color: 'bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-300 border-blue-200 dark:border-blue-800/60' },
                  { key: 'picked', label: 'Picked', count: phaseCounts.picked, color: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60' },
                  { key: 'shipped', label: 'Delivered', count: phaseCounts.shipped, color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60' },
                  { key: 'cod_pending', label: 'COD Uncollected', count: parcels.filter(p => p.paymentStatus !== 'collected').length, color: 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-300 border-rose-200 dark:border-rose-800/60' },
                ].map(item => (
                  <div 
                    key={item.key} 
                    className={`p-3 rounded-xl border ${item.color} text-center flex flex-col justify-center`}
                  >
                    <span className="text-xl font-black block">
                      {item.count}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider block leading-tight mt-1">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* Tab 3: Driver Trip Sheet & WhatsApp Dispatch View */}
        {activeTab === 'tripsheet' && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4"
          >
            
            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0038BD] dark:text-blue-400" />
                  <span>Daily Morning Corridor Run Sheet (Mahindra Maxximo MH21 V 6370)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sequential delivery run for Anant Joshi &amp; Akash Joshi. Formatted for instant WhatsApp dispatch or printout.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyTripManifest}
                  className="px-3.5 py-2 rounded-xl bg-[#0038BD] hover:bg-[#002d99] active:bg-[#002070] text-white hover:text-white active:text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer min-h-[44px]"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedManifest ? 'Copied!' : 'Copy for WhatsApp'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:bg-slate-200 dark:active:bg-slate-600 text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white active:text-slate-950 dark:active:text-white border border-slate-300 dark:border-slate-600 font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer min-h-[44px]"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Sheet</span>
                </button>
              </div>
            </div>

            {/* Printable Trip Manifest Table */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs">
              <div className="p-4 bg-slate-100 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <span>Departure: Jalna (4:00 - 5:00 AM)</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#EF8E01] shrink-0" />
                  <span>Arrival: Partur (6:00 - 6:30 AM)</span>
                </div>
                <div className="font-bold text-emerald-700 dark:text-emerald-400">
                  Total Consignments: {parcels.length} | Pending COD to Collect: ₹{totalPendingCOD}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 uppercase font-bold text-[10px] border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Parcel ID</th>
                      <th className="py-2.5 px-3">Receiver &amp; Drop Address</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3">COD Due</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {parcels.map((parcel, idx) => (
                      <tr key={parcel.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/50">
                        <td className="py-3 px-3 font-mono font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-mono font-black text-[#0038BD] dark:text-blue-300">
                            {parcel.id}
                          </span>
                          <span className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                            <span>{parcel.fromCity}</span>
                            <ArrowRight className="w-3 h-3 shrink-0" />
                            <span>{parcel.toCity}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 dark:text-slate-100 block">
                            {parcel.receiverName}
                          </strong>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block max-w-xs truncate">
                            {parcel.deliveryAddress}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <a href={`tel:${parcel.receiverPhone}`} className="text-[#0038BD] dark:text-blue-300 hover:text-[#002888] dark:hover:text-blue-200 active:text-[#002070] dark:active:text-white hover:underline">
                            {parcel.receiverPhone || 'N/A'}
                          </a>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {parcel.parcelType}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            {parcel.weightCategory}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold">
                          {parcel.paymentStatus === 'collected' ? (
                            <span className="text-emerald-700 dark:text-emerald-400">PAID (₹{parcel.fare})</span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400 font-black">₹{parcel.fare} COD</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border whitespace-nowrap ${getParcelStatusMeta(parcel.status).badgeClass}`}>
                            {getParcelStatusMeta(parcel.status).label}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* Tab 4: Accounts & Staff Access (Verified Admin Only) */}
        {activeTab === 'users' && isVerifiedAdmin && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0038BD] dark:text-blue-400" />
                  <span>Registered Accounts &amp; Dispatch Staff Roles</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Grant Team permission to drivers or dispatch coordinators so they can update parcel delivery statuses.
                </p>
              </div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
                {managedUsers.length} Registered Accounts
              </span>
            </div>

            {loadingUsers ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#0038BD]" />
                <span>Loading registered accounts...</span>
              </div>
            ) : managedUsers.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                No registered customer accounts yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {managedUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <div
                      key={u.id}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {u.name}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              u.role === 'admin'
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200'
                                : u.role === 'team'
                                ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {u.role}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-semibold text-[#0038BD] dark:text-blue-300">
                              (Current Session)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                          {u.email || 'No email'}
                          {u.phone ? ` • ${u.phone}` : ''}
                          {u.businessName ? ` • ${u.businessName}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={u.role}
                          disabled={isSelf || updatingRoleUid === u.id}
                          onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                          aria-label={`Access role for ${u.name}`}
                          className="text-xs font-bold rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 disabled:opacity-60 min-h-[38px] cursor-pointer"
                        >
                          <option value="customer">Customer</option>
                          <option value="team">Dispatch Team</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Daily Pickup Management (Staff & Admin) */}
        {activeTab === 'daily-pickup' && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5"
          >
            {/* Date Selector */}
            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0038BD] dark:text-blue-400" />
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  Pickup Date
                </span>
              </div>
              <input
                type="date"
                value={pickupDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setPickupDate(nextDate);
                  loadPickupData(nextDate);
                }}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0038BD]"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <span>Jalna 4:00-5:00 AM</span>
                <ArrowRight className="w-3 h-3 shrink-0" />
                <span>Partur 6:00-6:30 AM</span>
              </span>
            </div>

            {pickupError && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                <span>{pickupError}</span>
                <button
                  type="button"
                  onClick={() => void loadPickupData()}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {pickupLoading && (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#0038BD]" />
                <span>Loading pickup list...</span>
              </div>
            )}

            {/* Daily Pickup Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">
                  Scheduled for Today
                </span>
                <span className="text-xl font-black text-[#0038BD] dark:text-blue-400">
                  {dailyPickupParcels.length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">
                  Collected
                </span>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                  {dailyPickupParcels.filter((p) => p.collectionStatus === 'collected').length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">
                  Pending Collection
                </span>
                <span className="text-xl font-black text-amber-600 dark:text-amber-400">
                  {dailyPickupParcels.filter((p) => p.collectionStatus === 'pending').length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">
                  Failed / Rescheduled
                </span>
                <span className="text-xl font-black text-rose-600 dark:text-rose-400">
                  {dailyPickupParcels.filter((p) => p.collectionStatus === 'failed' || p.collectionStatus === 'rescheduled').length}
                </span>
              </div>
            </div>

            {/* Warning for outstanding collections */}
            {dailyPickupParcels.filter((p) => p.collectionStatus === 'pending').length > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in duration-150">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-amber-950 dark:text-amber-200 text-sm">
                      {dailyPickupParcels.filter((p) => p.collectionStatus === 'pending').length} Parcels Still Pending Collection
                    </h4>
                    <p className="text-amber-800 dark:text-amber-300 text-[11px] mt-0.5">
                      Mark each parcel as collected when physically picked up. Uncollected parcels remain traceable.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Daily Pickup List */}
            <div className="space-y-3">
              {dailyPickupParcels.length === 0 && !pickupLoading ? (
                <div className="text-center py-12 px-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <Truck className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
                    No parcels scheduled for pickup on {pickupDate}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    Approve pending requests and assign a collection date to add them to today&apos;s pickup list.
                  </p>
                </div>
              ) : (
                dailyPickupParcels.map((parcel) => {
                  const isCollected = parcel.collectionStatus === 'collected';
                  const isFailed = parcel.collectionStatus === 'failed' || parcel.collectionStatus === 'rescheduled';
                  const isPending = parcel.collectionStatus === 'pending';

                  return (
                    <div
                      key={parcel.id}
                      className={`bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 p-4 shadow-2xs transition-all ${
                        isCollected
                          ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/10'
                          : isFailed
                            ? 'border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/10'
                            : ''
                      }`}
                    >
                      {/* Header: Tracking ID, Route, Status */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-xs sm:text-sm text-[#0038BD] dark:text-blue-300">
                            {parcel.id}
                          </span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(parcel.id);
                              toast.info(`Copied ${parcel.id}`);
                            }}
                            className="text-slate-500 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/70 rounded-md cursor-pointer p-1 transition-colors"
                            title="Copy tracking ID"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200">
                          <MapPin className="w-3 h-3" />
                          <span>{parcel.fromCity}</span>
                          <ArrowRight className="w-3 h-3 text-[#EF8E01] shrink-0" />
                          <span>{parcel.toCity}</span>
                        </div>
                        <div className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold">
                          {isCollected ? (
                            <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">Collected</span>
                          ) : isFailed ? (
                            <span className="bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200">Collection Failed</span>
                          ) : (
                            <span className="bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">Pending Collection</span>
                          )}
                        </div>
                      </div>

                      {/* Sender & Receiver */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50 dark:border-slate-700/50">
                          <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Sender</span>
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {parcel.senderName}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            {parcel.senderBusiness || parcel.pickupAddress}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50 dark:border-slate-700/50">
                          <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Receiver</span>
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {parcel.receiverName}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            {parcel.deliveryAddress}
                          </span>
                        </div>
                      </div>

                      {/* Item & Payment */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50 dark:border-slate-700/50">
                          <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Item</span>
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {parcel.parcelType}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            {parcel.weightCategory}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50 dark:border-slate-700/50">
                          <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Charge</span>
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">₹{parcel.fare}</span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            {parcel.paymentStatus === 'collected' ? 'Paid' : 'COD'}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50 dark:border-slate-700/50">
                          <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Delivery Window</span>
                          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            {parcel.deliverySlot}
                          </span>
                        </div>
                      </div>

                      {/* Collection Actions */}
                      <div className="space-y-2">
                        <div className="flex flex-col sm:flex-row gap-2">
                          {isPending && (
                            <>
                              <button
                                onClick={() => handleMarkCollected(parcel.id, currentUser?.name || 'Staff')}
                                disabled={collectingId === parcel.id}
                                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                              >
                                {collectingId === parcel.id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                                <span>Mark Collected</span>
                              </button>
                              <button
                                onClick={() => {
                                  setRescheduleParcelId(null);
                                  setFailingParcelId(failingParcelId === parcel.id ? null : parcel.id);
                                  setFailureReasonInput('');
                                }}
                                disabled={collectingId === parcel.id}
                                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Failed</span>
                              </button>
                            </>
                          )}
                          {!isCollected && (
                            <button
                              onClick={() => {
                                setFailingParcelId(null);
                                setRescheduleParcelId(rescheduleParcelId === parcel.id ? null : parcel.id);
                                setRescheduleDateInput(parcel.collectionDate || pickupDate);
                              }}
                              disabled={collectingId === parcel.id || schedulingId === parcel.id || isCollected}
                              className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Reschedule</span>
                            </button>
                          )}
                          {isCollected && (
                            <span className="flex-1 py-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 min-h-[44px]">
                              <Check className="w-3.5 h-3.5" />
                              <span>Collected</span>
                            </span>
                          )}
                        </div>

                        {failingParcelId === parcel.id && (
                          <div className="flex flex-col sm:flex-row gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
                            <input
                              type="text"
                              value={failureReasonInput}
                              onChange={(e) => setFailureReasonInput(e.target.value)}
                              placeholder="Enter reason for collection failure"
                              className="flex-1 h-10 px-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                onClick={async () => {
                                  if (!failureReasonInput.trim()) return;
                                  await handleMarkFailed(parcel.id, failureReasonInput.trim());
                                  setFailingParcelId(null);
                                  setFailureReasonInput('');
                                }}
                                disabled={!failureReasonInput.trim() || collectingId === parcel.id}
                                className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
                              >
                                Confirm Failed
                              </button>
                              <button
                                onClick={() => setFailingParcelId(null)}
                                className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer min-h-[40px]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {rescheduleParcelId === parcel.id && (
                          <div className="flex flex-col sm:flex-row gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                            <input
                              type="date"
                              value={rescheduleDateInput}
                              onChange={(e) => setRescheduleDateInput(e.target.value)}
                              className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                onClick={async () => {
                                  if (!rescheduleDateInput) return;
                                  await handleScheduleCollection(parcel.id, rescheduleDateInput);
                                  setRescheduleParcelId(null);
                                }}
                                disabled={!rescheduleDateInput || schedulingId === parcel.id}
                                className="px-3 py-2 rounded-lg bg-[#0038BD] hover:bg-[#002d99] text-white text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
                              >
                                Save Date
                              </button>
                              <button
                                onClick={() => setRescheduleParcelId(null)}
                                className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer min-h-[40px]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 6: Pickup Approval (Admin Only) */}
        {activeTab === 'pickup-approval' && isVerifiedAdmin && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5"
          >
            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>Pending Approval Requests</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Review new parcel booking requests and approve with manual pricing before they enter the pickup list.
                </p>
              </div>
              {pendingApprovalParcels.length > 0 && (
                <button
                  onClick={async () => {
                    setApprovingId('bulk');
                    try {
                      const pendingIds = pendingApprovalParcels.map((p) => p.id);
                      for (const id of pendingIds) {
                        await apiApproveParcel(id, { collectionDate: pickupDate, fare: 75 });
                      }
                      toast.success(`Approved ${pendingIds.length} orders.`, {
                        title: 'Bulk Approval Complete',
                      });
                      await loadPickupData();
                    } catch (err: any) {
                      toast.error(err?.message || 'Bulk approval failed.', {
                        title: 'Bulk Approval Failed',
                      });
                    } finally {
                      setApprovingId(null);
                    }
                  }}
                  disabled={approvingId === 'bulk'}
                  className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 active:bg-amber-900 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                >
                  {approvingId === 'bulk' ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Approve All (₹75 each)</span>
                </button>
              )}
            </div>

            {pendingApprovalParcels.length === 0 && (
              <div className="text-center py-12 px-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                <Package className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
                  No Pending Approval Requests
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  All parcel booking requests have been reviewed.
                </p>
              </div>
            )}

            {pendingApprovalParcels.map((parcel) => {
              const editState = approvalEdits[parcel.id] || {
                fare: String(parcel.fare ?? 75),
                collectionDate: parcel.collectionDate || pickupDate,
              };
              const parsedFare = Number(editState.fare);
              const validFare = Number.isFinite(parsedFare) && parsedFare >= 0 ? Math.round(parsedFare) : parcel.fare;

              return (
              <div
                key={parcel.id}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 p-4 shadow-2xs transition-all"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-xs text-[#0038BD] dark:text-blue-300">
                      {parcel.id}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                      Pending
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="inline-flex items-center gap-1">
                      <span>{parcel.fromCity}</span>
                      <ArrowRight className="w-3 h-3 text-[#EF8E01] shrink-0" />
                      <span>{parcel.toCity}</span>
                    </span>
                    <span className="text-slate-400" aria-hidden="true">|</span>
                    <span>{parcel.deliverySlot}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Sender</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {parcel.senderName}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      {parcel.senderPhone}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Receiver</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {parcel.receiverName}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      {parcel.deliveryAddress}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Item</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {parcel.parcelType}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Weight</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {parcel.weightCategory}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100/50">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Manual Price (INR)</span>
                    <input
                      type="number"
                      min={0}
                      value={editState.fare}
                      onChange={(e) =>
                        setApprovalEdits((prev) => ({
                          ...prev,
                          [parcel.id]: {
                            ...editState,
                            fare: e.target.value,
                          },
                        }))
                      }
                      className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0038BD]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="date"
                      value={editState.collectionDate}
                      onChange={(e) =>
                        setApprovalEdits((prev) => ({
                          ...prev,
                          [parcel.id]: {
                            ...editState,
                            collectionDate: e.target.value,
                          },
                        }))
                      }
                      className="flex-1 h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#0038BD]"
                    />
                    <button
                      onClick={() => handleApproveParcel(parcel.id, editState.collectionDate, validFare)}
                      disabled={approvingId === parcel.id}
                      className="flex-1 py-2 rounded-xl bg-[#0038BD] hover:bg-[#002d99] active:bg-[#002070] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                    >
                      {approvingId === parcel.id ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <Check className="w-3 h-3" />
                      )}
                      <span>Approve (₹{validFare})</span>
                    </button>
                    <button
                      onClick={() => {
                        setRejectingFormParcelId(rejectingFormParcelId === parcel.id ? null : parcel.id);
                        setRejectionReasonInput('');
                      }}
                      disabled={rejectingId === parcel.id}
                      className="py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 min-h-[44px] px-4"
                    >
                      {rejectingId === parcel.id ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      <span>Reject</span>
                    </button>
                  </div>

                  {rejectingFormParcelId === parcel.id && (
                    <div className="flex flex-col sm:flex-row gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
                      <input
                        type="text"
                        value={rejectionReasonInput}
                        onChange={(e) => setRejectionReasonInput(e.target.value)}
                        placeholder="Enter rejection reason"
                        className="flex-1 h-10 px-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            if (!rejectionReasonInput.trim()) return;
                            await handleRejectParcel(parcel.id, rejectionReasonInput.trim());
                            setRejectingFormParcelId(null);
                            setRejectionReasonInput('');
                          }}
                          disabled={!rejectionReasonInput.trim() || rejectingId === parcel.id}
                          className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
                        >
                          Confirm Reject
                        </button>
                        <button
                          onClick={() => setRejectingFormParcelId(null)}
                          className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer min-h-[40px]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
        {activeTab === 'financial-ledger' && isVerifiedAdmin && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5"
          >
            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#EF8E01]" />
                  <span>Financial Ledger &amp; Daily Collections</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Receiver-paid delivery charges, collections, and outstanding balances.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={financialReportDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setFinancialReportDate(nextDate);
                    loadFinancialData(nextDate, financialMonth);
                  }}
                  className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#0038BD]"
                />
                <input
                  type="month"
                  value={financialMonth}
                  onChange={(e) => {
                    const nextMonth = e.target.value;
                    setFinancialMonth(nextMonth);
                    loadFinancialData(financialReportDate, nextMonth);
                  }}
                  className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#0038BD]"
                />
              </div>
            </div>

            {financialError && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                <span>{financialError}</span>
                <button
                  type="button"
                  onClick={() => void loadFinancialData()}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {financialLoading && (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#0038BD]" />
                <span>Loading financial data...</span>
              </div>
            )}

            {/* Daily Report */}
            {dailyReport && (
              <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100">Daily Collection: {dailyReport.date}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Asia/Kolkata</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Delivered</span>
                    <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">{dailyReport.parcelsDelivered}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Expected</span>
                    <span className="text-xl font-black text-slate-900 dark:text-slate-100">₹{dailyReport.totalExpected}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Collected</span>
                    <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">₹{dailyReport.totalCollected}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Outstanding</span>
                    <span className="text-xl font-black text-amber-600 dark:text-amber-400">₹{dailyReport.totalUnpaid}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs mt-2">
                  <span className="text-slate-500 dark:text-slate-400">Cash:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">₹{dailyReport.cashCollections}</span>
                  <span className="text-slate-500 dark:text-slate-400">•</span>
                  <span className="text-slate-500 dark:text-slate-400">UPI:</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400">₹{dailyReport.upiCollections}</span>
                </div>
              </div>
            )}

            {/* Monthly Report */}
            {monthlyReport && (
              <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100">Monthly Summary: {monthlyReport.month}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Bookings</span>
                    <span className="text-xl font-black text-slate-900 dark:text-slate-100">{monthlyReport.totalBookings}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Charges</span>
                    <span className="text-xl font-black text-slate-900 dark:text-slate-100">₹{monthlyReport.totalCharges}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Received</span>
                    <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">₹{monthlyReport.totalReceived}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Pending</span>
                    <span className="text-xl font-black text-amber-600 dark:text-amber-400">₹{monthlyReport.totalOutstanding ?? monthlyReport.pendingReceiverPayments ?? 0}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs mt-2">
                  <span className="text-slate-500 dark:text-slate-400">Cash:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">₹{monthlyReport.cashCollection}</span>
                  <span className="text-slate-500 dark:text-slate-400">•</span>
                  <span className="text-slate-500 dark:text-slate-400">UPI:</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400">₹{monthlyReport.upiCollection}</span>
                </div>
              </div>
            )}

            {/* Vendor Report */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">Vendor-Wise Activity</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 uppercase font-bold text-[9px] border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2 px-3">Business</th>
                      <th className="py-2 px-3">Parcels</th>
                      <th className="py-2 px-3">Delivered</th>
                      <th className="py-2 px-3">Charges Generated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {vendorReport.map((v) => (
                      <tr key={v.businessName} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/50">
                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100">
                          {v.businessName}
                        </td>
                        <td className="py-3 px-3 text-slate-900 dark:text-slate-100">{v.totalParcels}</td>
                        <td className="py-3 px-3 text-slate-900 dark:text-slate-100">{v.deliveredParcels}</td>
                        <td className="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">₹{v.totalChargesGenerated}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'business-contacts' && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5"
          >
            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-[#0038BD] dark:text-blue-400" />
                  <span>Saved Receivers (Business Address Book)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Save frequent receivers for faster parcel booking. Private to your business account.
                </p>
              </div>
              <button
                onClick={() => setShowAddReceiverForm((prev) => !prev)}
                className="px-4 py-2 rounded-xl bg-[#EF8E01] hover:bg-[#d88001] active:bg-[#c77400] text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer min-h-[44px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddReceiverForm ? 'Close Form' : 'Add Receiver'}</span>
              </button>
            </div>

            {showAddReceiverForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newReceiverForm.receiverName.trim() || !newReceiverForm.receiverPhone.trim() || !newReceiverForm.address.trim() || !newReceiverForm.location.trim()) {
                    return;
                  }
                  await handleCreateSavedReceiver({
                    receiverName: newReceiverForm.receiverName.trim(),
                    receiverPhone: newReceiverForm.receiverPhone.trim(),
                    businessName: newReceiverForm.businessName?.trim() || undefined,
                    address: newReceiverForm.address.trim(),
                    location: newReceiverForm.location.trim(),
                    pincode: newReceiverForm.pincode?.trim() || undefined,
                    notes: newReceiverForm.notes?.trim() || undefined,
                  });
                  setNewReceiverForm({
                    receiverName: '',
                    receiverPhone: '',
                    businessName: '',
                    address: '',
                    location: '',
                    pincode: '',
                    notes: '',
                  });
                  setShowAddReceiverForm(false);
                }}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <input
                  type="text"
                  required
                  value={newReceiverForm.receiverName}
                  onChange={(e) => setNewReceiverForm((p) => ({ ...p, receiverName: e.target.value }))}
                  placeholder="Receiver full name *"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="tel"
                  required
                  value={newReceiverForm.receiverPhone}
                  onChange={(e) => setNewReceiverForm((p) => ({ ...p, receiverPhone: e.target.value }))}
                  placeholder="Receiver phone *"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={newReceiverForm.businessName || ''}
                  onChange={(e) => setNewReceiverForm((p) => ({ ...p, businessName: e.target.value }))}
                  placeholder="Business or shop name (optional)"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  required
                  value={newReceiverForm.location}
                  onChange={(e) => setNewReceiverForm((p) => ({ ...p, location: e.target.value }))}
                  placeholder="Village / City *"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  required
                  value={newReceiverForm.address}
                  onChange={(e) => setNewReceiverForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Delivery address *"
                  className="sm:col-span-2 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={newReceiverForm.pincode || ''}
                  onChange={(e) => setNewReceiverForm((p) => ({ ...p, pincode: e.target.value }))}
                  placeholder="PIN code (optional)"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={newReceiverForm.notes || ''}
                  onChange={(e) => setNewReceiverForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Notes (optional)"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddReceiverForm(false)}
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer min-h-[44px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0038BD] hover:bg-[#002d99] text-white text-xs font-bold cursor-pointer min-h-[44px]"
                  >
                    Save Receiver
                  </button>
                </div>
              </form>
            )}

            {contactsLoading && (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#0038BD]" />
                <span>Loading saved receivers...</span>
              </div>
            )}

            {savedReceivers.length === 0 && !contactsLoading ? (
              <div className="text-center py-12 px-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                <UserIcon className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
                  No Saved Receivers Yet
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Add frequent receivers to speed up parcel booking.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {savedReceivers.map((r) => (
                  <div
                    key={r.id}
                    className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {r.receiverName}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                        {r.businessName || 'No business name'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {r.address}, {r.location}{r.pincode ? ` • ${r.pincode}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`tel:${r.receiverPhone}`}
                        className="text-xs font-bold text-[#0038BD] dark:text-blue-300 hover:text-[#002888] dark:hover:text-blue-200"
                      >
                        {r.receiverPhone}
                      </a>
                      {confirmDeleteReceiverId === r.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDeleteSavedReceiver(r.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer min-h-[36px]"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmDeleteReceiverId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold cursor-pointer min-h-[36px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteReceiverId(r.id)}
                          className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:text-rose-800 dark:hover:text-rose-200 cursor-pointer transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
                          title="Delete receiver"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {activeTab === 'business-categories' && isVerifiedAdmin && (
          <div
            data-modal-scroll="true"
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5"
          >
            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#0038BD] dark:text-blue-400" />
                  <span>Business Categories</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage configurable business categories for merchant accounts.
                </p>
              </div>
              <button
                onClick={() => setShowAddCategoryForm((prev) => !prev)}
                className="px-4 py-2 rounded-xl bg-[#EF8E01] hover:bg-[#d88001] active:bg-[#c77400] text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer min-h-[44px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddCategoryForm ? 'Close Form' : 'Add Category'}</span>
              </button>
            </div>

            {showAddCategoryForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCategoryName.trim()) return;
                  await handleCreateBusinessCategory({
                    name: newCategoryName.trim(),
                    description: newCategoryDescription.trim() || undefined,
                    isActive: true,
                  });
                  setNewCategoryName('');
                  setNewCategoryDescription('');
                  setShowAddCategoryForm(false);
                }}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Category name *"
                  className="flex-1 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={newCategoryDescription}
                  onChange={(e) => setNewCategoryDescription(e.target.value)}
                  placeholder="Description (optional)"
                  className="flex-1 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0038BD] hover:bg-[#002d99] text-white text-xs font-bold cursor-pointer min-h-[44px]"
                >
                  Create Category
                </button>
              </form>
            )}

            {businessCategories.length === 0 ? (
              <div className="text-center py-12 px-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                <Building2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
                  No Business Categories Yet
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Create categories to organize business accounts.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {businessCategories.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {c.name}
                      </span>
                      <span className={`ml-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        c.isActive ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}>
                        {c.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {c.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {c.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          const nextActive = !c.isActive;
                          try {
                            await apiUpdateBusinessCategory(c.id, { isActive: nextActive });
                            toast.success(`Category ${nextActive ? 'activated' : 'deactivated'}.`);
                            await loadContactsData();
                          } catch (err: any) {
                            toast.error(err?.message || 'Could not update category.');
                          }
                        }}
                        className="p-2 rounded-xl text-[#0038BD] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 cursor-pointer transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
                        title="Toggle active status"
                      >
                        {c.isActive ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                      </button>
                      {confirmDeleteCategoryId === c.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={async () => {
                              try {
                                await apiDeleteBusinessCategory(c.id);
                                setConfirmDeleteCategoryId(null);
                                toast.success('Category deleted.');
                                await loadContactsData();
                              } catch (err: any) {
                                toast.error(err?.message || 'Could not delete category.');
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer min-h-[36px]"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmDeleteCategoryId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold cursor-pointer min-h-[36px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteCategoryId(c.id)}
                          className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:text-rose-800 dark:hover:text-rose-200 cursor-pointer transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
                          title="Delete category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {/* Footer info & Controls */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span>Fleet: Mahindra Maxximo MH21 V 6370</span>
            <span aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-1">
              <span>Morning Route: Jalna (4:00 - 5:00 AM)</span>
              <ArrowRight className="w-3 h-3 shrink-0" />
              <span>Partur (6:00 - 6:30 AM)</span>
            </span>
            <span aria-hidden="true">|</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-bold">Doorstep Delivery: 6:30 - 8:30 AM</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                onClose();
                onOpenBooking();
              }}
              className="px-4 py-2 rounded-xl bg-[#EF8E01] hover:bg-[#d88001] active:bg-[#c77400] text-slate-950 hover:text-slate-950 active:text-slate-950 font-bold text-xs transition-colors cursor-pointer min-h-[44px]"
            >
              + Create Booking
            </button>
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 active:bg-slate-400 dark:bg-slate-800 dark:hover:bg-slate-700 dark:active:bg-slate-600 text-slate-800 hover:text-slate-950 active:text-slate-950 dark:text-slate-200 dark:hover:text-white dark:active:text-white text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
