import {
  asc, desc, eq, ilike, or, sql,
} from 'drizzle-orm';
import { db } from './index.ts';
import {
  financialTransactions,
  financialTransactionCorrections,
  type DbFinancialTransaction,
} from './schema.ts';
import type { NewFinancialTransactionInput } from '../types.ts';
import { clampText } from './users.ts';

export async function listFinancialTransactions(): Promise<DbFinancialTransaction[]> {
  try {
    const rows = await db
      .select()
      .from(financialTransactions)
      .orderBy(desc(financialTransactions.createdAt));
    return rows;
  } catch (error) {
    console.error('Database error in listFinancialTransactions:', error);
    throw new Error('Could not load financial transactions.', { cause: error });
  }
}

export async function createFinancialTransaction(
  input: NewFinancialTransactionInput
): Promise<DbFinancialTransaction> {
  const cleanTrackingId = clampText(input.trackingId, 40);
  if (!cleanTrackingId) {
    throw new Error('Tracking ID is required.');
  }
  const cleanSenderName = clampText(input.senderName, 120);
  if (!cleanSenderName) {
    throw new Error('Sender name is required.');
  }
  const cleanReceiverName = clampText(input.receiverName, 120);
  if (!cleanReceiverName) {
    throw new Error('Receiver name is required.');
  }
  const cleanReceiverPhone = clampText(input.receiverPhone, 30);
  const charge = Math.max(0, Math.round(Number(input.charge) || 0));
  const amountReceived = Math.max(0, Math.round(Number(input.amountReceived) || 0));
  const outstanding = Math.max(0, charge - amountReceived);
  const paymentStatus =
    amountReceived === 0
      ? 'unpaid'
      : amountReceived >= charge
        ? 'paid'
        : 'partially_paid';
  const deliveryStatus = input.deliveryStatus || 'pending';

  // Duplicate payment prevention: reject if a financial record already exists for this tracking ID
  const existingTx = await db
    .select()
    .from(financialTransactions)
    .where(eq(financialTransactions.trackingId, cleanTrackingId.toUpperCase()))
    .limit(1);
  if (existingTx.length > 0) {
    throw new Error(
      `A financial record already exists for tracking ID ${cleanTrackingId.toUpperCase()}. Use the correction endpoint to adjust.`
    );
  }

  try {
    const result = await db
      .insert(financialTransactions)
      .values({
        trackingId: cleanTrackingId.toUpperCase(),
        senderName: cleanSenderName,
        senderBusiness: clampText(input.senderBusiness, 200) || null,
        receiverName: cleanReceiverName,
        receiverPhone: cleanReceiverPhone,
        charge,
        amountReceived,
        outstanding,
        paymentStatus,
        deliveryStatus,
        paymentMethod: input.paymentMethod || null,
        paymentTimestamp: input.paymentTimestamp ? new Date(input.paymentTimestamp) : null,
        collectedBy: clampText(input.collectedBy, 120) || null,
        transactionRef: clampText(input.transactionRef, 200) || null,
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in createFinancialTransaction:', error);
    throw new Error('Could not record financial transaction.', { cause: error });
  }
}

export async function updateFinancialTransaction(
  id: number,
  updates: Partial<NewFinancialTransactionInput>,
  correctedBy?: string,
  correctionReason?: string
): Promise<DbFinancialTransaction> {
  // Fetch existing record for audit trail
  const existingRows = await db
    .select()
    .from(financialTransactions)
    .where(eq(financialTransactions.id, id))
    .limit(1);

  if (!existingRows[0]) {
    throw new Error('Financial transaction not found.');
  }

  const existing = existingRows[0];
  const patch: Partial<typeof financialTransactions.$inferInsert> = {
    updatedAt: new Date(),
  };
  const corrections: Array<{
    transactionId: number;
    trackingId: string;
    fieldName: string;
    oldValue: string | null;
    newValue: string | null;
    correctedBy: string | null;
    correctionReason: string | null;
  }> = [];

  const recordCorrection = (
    fieldName: string,
    oldValue: any,
    newValue: any
  ) => {
    if (oldValue !== newValue) {
      corrections.push({
        transactionId: id,
        trackingId: existing.trackingId,
        fieldName,
        oldValue: oldValue != null ? String(oldValue) : null,
        newValue: newValue != null ? String(newValue) : null,
        correctedBy: correctedBy || null,
        correctionReason: correctionReason || null,
      });
    }
  };

  if (updates.senderName !== undefined) {
    recordCorrection('senderName', existing.senderName, updates.senderName);
    patch.senderName = clampText(updates.senderName, 120);
  }
  if (updates.senderBusiness !== undefined) {
    recordCorrection('senderBusiness', existing.senderBusiness, updates.senderBusiness);
    patch.senderBusiness = clampText(updates.senderBusiness, 200) || null;
  }
  if (updates.receiverName !== undefined) {
    recordCorrection('receiverName', existing.receiverName, updates.receiverName);
    patch.receiverName = clampText(updates.receiverName, 120);
  }
  if (updates.receiverPhone !== undefined) {
    recordCorrection('receiverPhone', existing.receiverPhone, updates.receiverPhone);
    patch.receiverPhone = clampText(updates.receiverPhone, 30);
  }
  if (updates.charge !== undefined) {
    const newCharge = Math.max(0, Math.round(Number(updates.charge) || 0));
    recordCorrection('charge', existing.charge, newCharge);
    patch.charge = newCharge;
  }
  if (updates.amountReceived !== undefined) {
    const newAmount = Math.max(0, Math.round(Number(updates.amountReceived) || 0));
    recordCorrection('amountReceived', existing.amountReceived, newAmount);
    patch.amountReceived = newAmount;
  }
  if (updates.paymentStatus !== undefined) {
    recordCorrection('paymentStatus', existing.paymentStatus, updates.paymentStatus);
    patch.paymentStatus = updates.paymentStatus;
  }
  if (updates.deliveryStatus !== undefined) {
    recordCorrection('deliveryStatus', existing.deliveryStatus, updates.deliveryStatus);
    patch.deliveryStatus = updates.deliveryStatus;
  }
  if (updates.paymentMethod !== undefined) {
    recordCorrection('paymentMethod', existing.paymentMethod, updates.paymentMethod);
    patch.paymentMethod = updates.paymentMethod;
  }
  if (updates.paymentTimestamp !== undefined) {
    recordCorrection('paymentTimestamp', existing.paymentTimestamp, updates.paymentTimestamp);
    patch.paymentTimestamp = updates.paymentTimestamp ? new Date(updates.paymentTimestamp) : null;
  }
  if (updates.collectedBy !== undefined) {
    recordCorrection('collectedBy', existing.collectedBy, updates.collectedBy);
    patch.collectedBy = clampText(updates.collectedBy, 120) || null;
  }
  if (updates.transactionRef !== undefined) {
    recordCorrection('transactionRef', existing.transactionRef, updates.transactionRef);
    patch.transactionRef = clampText(updates.transactionRef, 200) || null;
  }

  // Recalculate outstanding
  if (patch.charge !== undefined || patch.amountReceived !== undefined) {
    const finalCharge = patch.charge !== undefined ? patch.charge : existing.charge;
    const finalAmount = patch.amountReceived !== undefined ? patch.amountReceived : existing.amountReceived;
    patch.outstanding = Math.max(0, finalCharge - finalAmount);
    recordCorrection('outstanding', existing.outstanding, patch.outstanding);
  }

  try {
    return await db.transaction(async (tx) => {
      // Insert correction records
      if (corrections.length > 0) {
        await tx.insert(financialTransactionCorrections).values(corrections);
      }

      const result = await tx
        .update(financialTransactions)
        .set(patch)
        .where(eq(financialTransactions.id, id))
        .returning();
      if (!result[0]) {
        throw new Error('Financial transaction not found.');
      }
      return result[0];
    });
  } catch (error: any) {
    if (error?.message === 'Financial transaction not found.') throw error;
    console.error('Database error in updateFinancialTransaction:', error);
    throw new Error('Could not update financial transaction.', { cause: error });
  }
}

export async function getDailyCollectionReport(date: string) {
  try {
    const start = new Date(date + 'T00:00:00+05:30');
    const end = new Date(date + 'T23:59:59+05:30');

    const rows = await db
      .select()
      .from(financialTransactions)
      .where(
        sql`${financialTransactions.createdAt} >= ${start} AND ${financialTransactions.createdAt} <= ${end}`
      );

    let parcelsDelivered = 0;
    let totalExpected = 0;
    let totalCollected = 0;
    let totalUnpaid = 0;
    let cashCollections = 0;
    let upiCollections = 0;

    for (const row of rows) {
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
  } catch (error) {
    console.error('Database error in getDailyCollectionReport:', error);
    throw new Error('Could not generate daily collection report.', { cause: error });
  }
}

export async function getMonthlyReport(month: string) {
  try {
    const start = new Date(month + '-01T00:00:00+05:30');
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999);

    const rows = await db
      .select()
      .from(financialTransactions)
      .where(
        sql`${financialTransactions.createdAt} >= ${start} AND ${financialTransactions.createdAt} <= ${end}`
      );

    let totalBookings = 0;
    let totalCharges = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;
    let cashCollection = 0;
    let upiCollection = 0;

    for (const row of rows) {
      totalBookings += 1;
      totalCharges += row.charge;
      totalReceived += row.amountReceived;
      totalOutstanding += row.outstanding;
      if (row.paymentMethod === 'cash') cashCollection += row.amountReceived;
      if (row.paymentMethod === 'upi') upiCollection += row.amountReceived;
    }

    return {
      month,
      totalBookings,
      totalReceived,
      totalOutstanding,
      cashCollection,
      upiCollection,
      totalCharges,
    };
  } catch (error) {
    console.error('Database error in getMonthlyReport:', error);
    throw new Error('Could not generate monthly report.', { cause: error });
  }
}

export async function getVendorReport() {
  try {
    const rows = await db
      .select()
      .from(financialTransactions)
      .orderBy(desc(financialTransactions.createdAt));

    const byVendor = new Map<string, {
      businessName: string;
      totalParcels: number;
      totalChargesGenerated: number;
      receivers: Map<string, { receiverName: string; receiverPhone: string; parcelCount: number }>;
    }>();

    for (const row of rows) {
      const key = row.senderBusiness || row.senderName;
      let vendor = byVendor.get(key);
      if (!vendor) {
        vendor = {
          businessName: key,
          totalParcels: 0,
          totalChargesGenerated: 0,
          receivers: new Map(),
        };
        byVendor.set(key, vendor);
      }
      vendor.totalParcels += 1;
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
      totalChargesGenerated: v.totalChargesGenerated,
      receivers: Array.from(v.receivers.values()),
    }));
  } catch (error) {
    console.error('Database error in getVendorReport:', error);
    throw new Error('Could not generate vendor report.', { cause: error });
  }
}

export async function getReceiverReport(receiverPhone: string) {
  try {
    const cleanPhone = clampText(receiverPhone, 30);
    const rows = await db
      .select()
      .from(financialTransactions)
      .where(eq(financialTransactions.receiverPhone, cleanPhone))
      .orderBy(desc(financialTransactions.createdAt));

    let totalCharges = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;

    const shipments = rows.map((row) => {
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
        createdAt: row.createdAt.toISOString(),
      };
    });

    return {
      receiverName: rows[0]?.receiverName || '',
      receiverPhone: cleanPhone,
      shipments,
      totalCharges,
      totalReceived,
      totalOutstanding,
    };
  } catch (error) {
    console.error('Database error in getReceiverReport:', error);
    throw new Error('Could not generate receiver report.', { cause: error });
  }
}

export async function searchFinancialTransactions(query: string): Promise<DbFinancialTransaction[]> {
  try {
    const q = `%${query}%`;
    const rows = await db
      .select()
      .from(financialTransactions)
      .where(
        or(
          ilike(financialTransactions.trackingId, q),
          ilike(financialTransactions.senderName, q),
          ilike(financialTransactions.receiverName, q),
          ilike(financialTransactions.receiverPhone, q)
        )
      )
      .orderBy(desc(financialTransactions.createdAt));
    return rows;
  } catch (error) {
    console.error('Database error in searchFinancialTransactions:', error);
    throw new Error('Could not search financial transactions.', { cause: error });
  }
}
