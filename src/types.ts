export interface ServiceOffer {
  id: string;
  num: string;
  title: string;
  shortDesc: string;
  fullDesc: string;
  highlights: string[];
  iconName: string;
}

export interface StatItem {
  value: string;
  label: string;
  desc: string;
}

export interface TestimonialItem {
  id: string;
  quote: string;
  author: string;
  location: string;
  category: string;
  date: string;
}

export interface PickupFormData {
  fromLocationId: string;
  toLocationId: string;
  fromCity?: string;
  toCity?: string;
  senderName: string;
  senderPhone: string;
  pickupAddress: string;
  receiverName?: string;
  receiverPhone?: string;
  deliveryAddress?: string;
  parcelType: string;
  weightCategory: string;
  notes: string;
}

export type UserRole = 'customer' | 'admin' | 'team';

export type AccountType = 'personal' | 'business';

export type AccountStatus = 'active' | 'inactive' | 'suspended';

export type WorkspaceId = 'admin' | 'customer';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email?: string;
  businessName?: string;
  businessAddress?: string;
  city: string;
  defaultAddress: string;
  role: UserRole;
  accountType: AccountType;
  accountStatus: AccountStatus;
  businessCategory?: string;
  avatarUrl?: string;
  createdAt: string;
}

export type TrackingPhase = 'ordered' | 'picked' | 'shipped';

export type ParcelStatus = 
  | 'pending_approval'
  | 'ordered'
  | 'picked'
  | 'shipped'
  | 'pickup_scheduled'
  | 'picked_up'
  | 'in_transit'
  | 'arrived_partur'
  | 'out_for_delivery'
  | 'delivered';

export interface ParcelStatusHistory {
  status: ParcelStatus;
  timestamp: string;
  location: string;
  note: string;
}

export interface ParcelItem {
  id: string; // e.g. JC-91024
  userId: string; // user id or 'guest'
  senderName: string;
  senderPhone: string;
  senderEmail?: string;
  senderBusiness?: string;
  pickupAddress: string;
  fromLocationId: string;
  fromCity: string;
  toLocationId: string;
  toCity: string;
  receiverName: string;
  receiverPhone: string;
  receiverEmail?: string;
  deliveryAddress: string;
  parcelType: string;
  weightCategory: string;
  notes?: string;
  fare: number;
  paymentMode: 'cash_on_delivery' | 'upi_on_delivery';
  paymentStatus: 'pending' | 'collected';
  status: ParcelStatus;
  collectionDate?: string;
  collectionStatus?: 'pending' | 'collected' | 'failed' | 'rescheduled';
  collectedBy?: string;
  collectedAt?: string;
  createdAt: string;
  scheduledDeliveryDate: string;
  deliverySlot: string; // e.g. "Tomorrow 6:30-8:30 AM"
  history: ParcelStatusHistory[];
}

export interface ClientMonthlyStat {
  monthKey: string; // e.g. '2026-09'
  monthLabel: string; // e.g. 'Sep 2026'
  orderCount: number;
  totalSpend: number;
  ordered: number;
  picked: number;
  shipped: number;
}

export interface ClientReportSummary {
  timeframe: 'this_month' | 'past_6_months' | 'yearly' | 'all_time';
  timeframeLabel: string;
  totalOrders: number;
  totalSpend: number;
  orderedCount: number;
  pickedCount: number;
  shippedCount: number;
  monthlyTrend: ClientMonthlyStat[];
  ordersInPeriod: ParcelItem[];
}

export interface AnalyticsSummary {
  totalParcels: number;
  activeParcels: number;
  deliveredParcels: number;
  totalRevenue: number;
  averageFare: number;
  revenueCollected: number;
  revenuePending: number;
  onTimeRatePercent: number;
  routeBreakdown: { route: string; count: number; revenue: number }[];
  categoryBreakdown: { category: string; count: number; percentage: number }[];
  statusBreakdown: Record<ParcelStatus, number>;
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMeta {
  trackingId?: string;
  route?: string;
  fee?: number;
  pincode?: string;
}

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number;
  action?: ToastAction;
  meta?: ToastMeta;
  createdAt: number;
}

export interface ToastOptions {
  id?: string;
  type?: ToastType;
  title?: string;
  message?: string;
  duration?: number;
  action?: ToastAction;
  meta?: ToastMeta;
}

export interface BusinessCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NewBusinessCategoryInput {
  name: string;
  description?: string;
  isActive?: boolean;
}

export interface SavedReceiver {
  id: string;
  businessUid: string;
  receiverName: string;
  receiverPhone: string;
  businessName?: string;
  address: string;
  location: string;
  pincode?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewSavedReceiverInput {
  receiverName: string;
  receiverPhone: string;
  businessName?: string;
  address: string;
  location: string;
  pincode?: string;
  notes?: string;
}

export interface FinancialTransaction {
  id: string;
  trackingId: string;
  senderName: string;
  senderBusiness?: string;
  receiverName: string;
  receiverPhone: string;
  charge: number;
  amountReceived: number;
  outstanding: number;
  paymentStatus: 'unpaid' | 'partially_paid' | 'paid';
  deliveryStatus: 'pending' | 'collected' | 'in_transit' | 'delivered';
  paymentMethod?: 'cash' | 'upi';
  paymentTimestamp?: string;
  collectedBy?: string;
  transactionRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewFinancialTransactionInput {
  trackingId: string;
  senderName: string;
  senderBusiness?: string;
  receiverName: string;
  receiverPhone: string;
  charge: number;
  amountReceived?: number;
  paymentStatus?: 'unpaid' | 'partially_paid' | 'paid';
  deliveryStatus?: 'pending' | 'collected' | 'in_transit' | 'delivered';
  paymentMethod?: 'cash' | 'upi';
  paymentTimestamp?: string | Date;
  collectedBy?: string;
  transactionRef?: string;
}

export interface Expense {
  id: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  recordedBy?: string;
  createdAt: string;
}

export interface NewExpenseInput {
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  recordedBy?: string;
}

export interface DailyCollectionReport {
  date: string;
  parcelsDelivered: number;
  totalExpected: number;
  totalCollected: number;
  totalUnpaid: number;
  cashCollections: number;
  upiCollections: number;
}

export interface MonthlyReport {
  month: string;
  totalBookings: number;
  approvedParcels: number;
  collectedParcels: number;
  deliveredParcels: number;
  totalCharges: number;
  totalReceived: number;
  totalOutstanding: number;
  pendingReceiverPayments: number;
  cashCollection: number;
  upiCollection: number;
}

export interface VendorReport {
  businessName: string;
  totalParcels: number;
  approvedParcels: number;
  deliveredParcels: number;
  totalChargesGenerated: number;
  receivers: Array<{
    receiverName: string;
    receiverPhone: string;
    parcelCount: number;
  }>;
}

export interface ReceiverReport {
  receiverName: string;
  receiverPhone: string;
  shipments: Array<{
    trackingId: string;
    senderName: string;
    senderBusiness?: string;
    charge: number;
    paymentStatus: 'unpaid' | 'partially_paid' | 'paid';
    deliveryStatus?: 'pending' | 'collected' | 'in_transit' | 'delivered';
    amountReceived: number;
    outstanding: number;
    status: string;
    createdAt: string;
  }>;
  totalCharges: number;
  totalReceived: number;
  totalOutstanding: number;
}
