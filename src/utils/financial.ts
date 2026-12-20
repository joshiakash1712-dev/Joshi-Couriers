import type {
  DailyCollectionReport,
  FinancialTransaction,
  MonthlyReport,
  ReceiverReport,
  VendorReport,
} from '../types';

export function computePaymentStatus(
  charge: number,
  amountReceived: number
): 'unpaid' | 'partially_paid' | 'paid' {
  if (amountReceived === 0) return 'unpaid';
  if (amountReceived >= charge) return 'paid';
  return 'partially_paid';
}

export function computeOutstanding(charge: number, amountReceived: number): number {
  return Math.max(0, charge - amountReceived);
}

export function calculateDailyCollectionReport(
  date: string,
  transactions: FinancialTransaction[]
): DailyCollectionReport {
  const start = new Date(`${date}T00:00:00+05:30`).getTime();
  const end = new Date(`${date}T23:59:59+05:30`).getTime();

  let parcelsDelivered = 0;
  let totalExpected = 0;
  let totalCollected = 0;
  let totalUnpaid = 0;
  let cashCollections = 0;
  let upiCollections = 0;

  for (const row of transactions) {
    const createdMs = new Date(row.createdAt).getTime();
    if (Number.isNaN(createdMs) || createdMs < start || createdMs > end) {
      continue;
    }
    totalExpected += row.charge;
    totalCollected += row.amountReceived;
    totalUnpaid += row.outstanding;
    if (row.deliveryStatus === 'delivered') {
      parcelsDelivered += 1;
    }
    if (row.paymentMethod === 'cash') cashCollections += row.amountReceived;
    if (row.paymentMethod === 'upi') upiCollections += row.amountReceived;
  }

  return {
    date,
    parcelsDelivered,
    totalExpected,
    totalCollected,
    totalUnpaid,
    cashCollections,
    upiCollections,
  };
}

export function calculateMonthlyReport(
  month: string,
  transactions: FinancialTransaction[]
): MonthlyReport {
  const match = /^(\d{4})-(\d{2})$/.exec(month.trim());
  if (!match) {
    throw new Error('Invalid month format. Expected YYYY-MM.');
  }
  const year = Number(match[1]);
  const mon = Number(match[2]);
  if (mon < 1 || mon > 12) {
    throw new Error('Invalid month value.');
  }

  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const start = new Date(
    `${year}-${String(mon).padStart(2, '0')}-01T00:00:00+05:30`
  ).getTime();
  const end = new Date(
    `${year}-${String(mon).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}T23:59:59.999+05:30`
  ).getTime();

  let totalBookings = 0;
  let approvedParcels = 0;
  let collectedParcels = 0;
  let deliveredParcels = 0;
  let totalCharges = 0;
  let totalReceived = 0;
  let totalOutstanding = 0;
  let cashCollection = 0;
  let upiCollection = 0;

  for (const row of transactions) {
    const createdMs = new Date(row.createdAt).getTime();
    if (Number.isNaN(createdMs) || createdMs < start || createdMs > end) {
      continue;
    }
    totalBookings += 1;
    if (row.deliveryStatus !== 'pending') approvedParcels += 1;
    if (
      row.deliveryStatus === 'collected' ||
      row.deliveryStatus === 'in_transit' ||
      row.deliveryStatus === 'delivered'
    ) {
      collectedParcels += 1;
    }
    if (row.deliveryStatus === 'delivered') deliveredParcels += 1;
    totalCharges += row.charge;
    totalReceived += row.amountReceived;
    totalOutstanding += row.outstanding;
    if (row.paymentMethod === 'cash') cashCollection += row.amountReceived;
    if (row.paymentMethod === 'upi') upiCollection += row.amountReceived;
  }

  return {
    month,
    totalBookings,
    approvedParcels,
    collectedParcels,
    deliveredParcels,
    totalCharges,
    totalReceived,
    totalOutstanding,
    pendingReceiverPayments: totalOutstanding,
    cashCollection,
    upiCollection,
  };
}

export function calculateVendorReport(
  transactions: FinancialTransaction[]
): VendorReport[] {
  const byVendor = new Map<
    string,
    {
      businessName: string;
      totalParcels: number;
      approvedParcels: number;
      deliveredParcels: number;
      totalChargesGenerated: number;
      receivers: Map<
        string,
        { receiverName: string; receiverPhone: string; parcelCount: number }
      >;
    }
  >();

  for (const row of transactions) {
    const key = row.senderBusiness || row.senderName;
    let vendor = byVendor.get(key);
    if (!vendor) {
      vendor = {
        businessName: key,
        totalParcels: 0,
        approvedParcels: 0,
        deliveredParcels: 0,
        totalChargesGenerated: 0,
        receivers: new Map(),
      };
      byVendor.set(key, vendor);
    }
    vendor.totalParcels += 1;
    if (row.deliveryStatus !== 'pending') vendor.approvedParcels += 1;
    if (row.deliveryStatus === 'delivered') vendor.deliveredParcels += 1;
    vendor.totalChargesGenerated += row.charge;

    const receiverKey = row.receiverPhone || row.receiverName;
    let receiver = vendor.receivers.get(receiverKey);
    if (!receiver) {
      receiver = {
        receiverName: row.receiverName,
        receiverPhone: row.receiverPhone,
        parcelCount: 0,
      };
      vendor.receivers.set(receiverKey, receiver);
    }
    receiver.parcelCount += 1;
  }

  return Array.from(byVendor.values()).map((v) => ({
    businessName: v.businessName,
    totalParcels: v.totalParcels,
    approvedParcels: v.approvedParcels,
    deliveredParcels: v.deliveredParcels,
    totalChargesGenerated: v.totalChargesGenerated,
    receivers: Array.from(v.receivers.values()),
  }));
}

export function calculateReceiverReport(
  receiverPhone: string,
  transactions: FinancialTransaction[]
): ReceiverReport {
  const cleanPhone = receiverPhone.trim().slice(0, 30);
  const matching = transactions.filter((row) => row.receiverPhone === cleanPhone);

  let totalCharges = 0;
  let totalReceived = 0;
  let totalOutstanding = 0;

  const shipments = matching.map((row) => {
    totalCharges += row.charge;
    totalReceived += row.amountReceived;
    totalOutstanding += row.outstanding;
    return {
      trackingId: row.trackingId,
      senderName: row.senderName,
      senderBusiness: row.senderBusiness || undefined,
      charge: row.charge,
      paymentStatus: row.paymentStatus,
      deliveryStatus: row.deliveryStatus,
      amountReceived: row.amountReceived,
      outstanding: row.outstanding,
      status: row.deliveryStatus,
      createdAt: row.createdAt,
    };
  });

  return {
    receiverName: matching[0]?.receiverName || '',
    receiverPhone: cleanPhone,
    shipments,
    totalCharges,
    totalReceived,
    totalOutstanding,
  };
}
