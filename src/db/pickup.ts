import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  parcels,
  parcelHistory,
  type DbParcel,
} from './schema.ts';
import { clampText } from './users.ts';
import type { ParcelItem, ParcelStatus } from '../types.ts';

export type CollectionStatus = 'pending' | 'collected' | 'failed' | 'rescheduled';

function mapDbParcelToItemSimple(
  row: DbParcel,
  historyRows: { id: number; parcelId: number; status: string; location: string; note: string; actorUid?: string; createdAt: Date }[]
): ParcelItem {
  const mappedHistory = historyRows.map((h) => ({
    status: h.status as ParcelStatus,
    timestamp: h.createdAt.toISOString(),
    location: h.location,
    note: h.note,
  }));
  return {
    id: row.trackingId,
    userId: row.firebaseUid,
    senderName: row.senderName,
    senderPhone: row.senderPhone,
    senderEmail: row.senderEmail || undefined,
    senderBusiness: row.senderBusiness || undefined,
    pickupAddress: row.pickupAddress,
    fromLocationId: row.fromLocationId,
    fromCity: row.fromCity,
    toLocationId: row.toLocationId,
    toCity: row.toCity,
    receiverName: row.receiverName,
    receiverPhone: row.receiverPhone,
    receiverEmail: row.receiverEmail || undefined,
    deliveryAddress: row.deliveryAddress,
    parcelType: row.parcelType,
    weightCategory: row.weightCategory,
    notes: row.notes || undefined,
    fare: row.fare,
    paymentMode: row.paymentMode === 'upi_on_delivery' ? 'upi_on_delivery' : 'cash_on_delivery',
    paymentStatus: row.paymentStatus === 'collected' ? 'collected' : 'pending',
    status: row.status as ParcelStatus,
    createdAt: row.createdAt.toISOString(),
    scheduledDeliveryDate: row.scheduledDeliveryDate,
    deliverySlot: row.deliverySlot,
    history: mappedHistory,
  };
}

export async function getPendingApprovalParcels(): Promise<ParcelItem[]> {
  try {
    const rows = await db
      .select()
      .from(parcels)
      .where(eq(parcels.status, 'pending_approval'))
      .orderBy(asc(parcels.createdAt), asc(parcels.id));

    const result: ParcelItem[] = [];
    for (const row of rows) {
      const historyRows = await db
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, row.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));
      result.push(mapDbParcelToItemSimple(row, historyRows));
    }
    return result;
  } catch (error) {
    console.error('Database error in getPendingApprovalParcels:', error);
    throw new Error('Could not load pending approval parcels.', { cause: error });
  }
}

export async function getParcelsForPickupDate(date: string): Promise<ParcelItem[]> {
  try {
    const rows = await db
      .select()
      .from(parcels)
      .where(
        and(
          eq(parcels.collectionDate, date),
          eq(parcels.collectionStatus, 'pending')
        )
      )
      .orderBy(asc(parcels.createdAt), asc(parcels.id));

    const result: ParcelItem[] = [];
    for (const row of rows) {
      const historyRows = await db
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, row.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));
      result.push(mapDbParcelToItemSimple(row, historyRows));
    }
    return result;
  } catch (error) {
    console.error('Database error in getParcelsForPickupDate:', error);
    throw new Error('Could not load parcels for pickup date.', { cause: error });
  }
}

export async function getAllParcelsForAdmin(): Promise<ParcelItem[]> {
  try {
    const rows = await db
      .select()
      .from(parcels)
      .orderBy(desc(parcels.createdAt), desc(parcels.id));

    const result: ParcelItem[] = [];
    for (const row of rows) {
      const historyRows = await db
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, row.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));
      result.push(mapDbParcelToItemSimple(row, historyRows));
    }
    return result;
  } catch (error) {
    console.error('Database error in getAllParcelsForAdmin:', error);
    throw new Error('Could not load all parcels.', { cause: error });
  }
}

export async function approveParcel(
  trackingId: string,
  actorUid: string,
  collectionDate?: string,
  fare?: number,
  note?: string
): Promise<ParcelItem> {
  const cleanId = clampText(trackingId, 40).toUpperCase();
  if (!cleanId) {
    throw new Error('Tracking ID is required.');
  }

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(parcels)
        .where(eq(parcels.trackingId, cleanId))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        throw new Error('NOT_FOUND: Parcel record not found.');
      }

      const updateValues: Record<string, unknown> = {
        status: 'ordered',
        updatedAt: new Date(),
      };

      if (collectionDate) {
        updateValues.collectionDate = collectionDate;
        updateValues.collectionStatus = 'pending';
      }
      if (fare !== undefined) {
        updateValues.fare = Math.max(0, Math.round(Number(fare)));
      }

      const [updatedParcel] = await tx
        .update(parcels)
        .set(updateValues)
        .where(eq(parcels.id, existing.id))
        .returning();

      await tx.insert(parcelHistory).values({
        parcelId: existing.id,
        status: 'ordered',
        location: existing.fromCity,
        note: note || 'Admin approved parcel order request. Corridor dispatch confirmed.',
        actorUid,
      });

      const historyRows = await tx
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, existing.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

      return mapDbParcelToItemSimple(updatedParcel, historyRows);
    });
  } catch (error: any) {
    if (error?.message?.startsWith('NOT_FOUND:')) throw error;
    console.error('Database error in approveParcel:', error);
    throw new Error('Could not approve parcel.', { cause: error });
  }
}

export async function rejectParcel(
  trackingId: string,
  actorUid: string,
  reason: string
): Promise<ParcelItem> {
  const cleanId = clampText(trackingId, 40).toUpperCase();
  if (!cleanId) {
    throw new Error('Tracking ID is required.');
  }

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(parcels)
        .where(eq(parcels.trackingId, cleanId))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        throw new Error('NOT_FOUND: Parcel record not found.');
      }

      const [updatedParcel] = await tx
        .update(parcels)
        .set({
          status: 'pending_approval',
          updatedAt: new Date(),
        })
        .where(eq(parcels.id, existing.id))
        .returning();

      await tx.insert(parcelHistory).values({
        parcelId: existing.id,
        status: 'pending_approval',
        location: existing.fromCity,
        note: `Rejected by admin: ${clampText(reason, 500)}`,
        actorUid,
      });

      const historyRows = await tx
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, existing.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

      return mapDbParcelToItemSimple(updatedParcel, historyRows);
    });
  } catch (error: any) {
    if (error?.message?.startsWith('NOT_FOUND:')) throw error;
    console.error('Database error in rejectParcel:', error);
    throw new Error('Could not reject parcel.', { cause: error });
  }
}

export async function markParcelCollected(
  trackingId: string,
  collectedBy: string,
  note?: string
): Promise<ParcelItem> {
  const cleanId = clampText(trackingId, 40).toUpperCase();
  if (!cleanId) {
    throw new Error('Tracking ID is required.');
  }

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(parcels)
        .where(eq(parcels.trackingId, cleanId))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        throw new Error('NOT_FOUND: Parcel record not found.');
      }

      const [updatedParcel] = await tx
        .update(parcels)
        .set({
          collectionStatus: 'collected',
          collectedBy,
          collectedAt: new Date(),
          status: 'picked',
          updatedAt: new Date(),
        })
        .where(eq(parcels.id, existing.id))
        .returning();

      await tx.insert(parcelHistory).values({
        parcelId: existing.id,
        status: 'picked',
        location: existing.fromCity,
        note: note || `Collected by ${clampText(collectedBy, 120)}.`,
        actorUid: collectedBy,
      });

      const historyRows = await tx
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, existing.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

      return mapDbParcelToItemSimple(updatedParcel, historyRows);
    });
  } catch (error: any) {
    if (error?.message?.startsWith('NOT_FOUND:')) throw error;
    console.error('Database error in markParcelCollected:', error);
    throw new Error('Could not mark parcel as collected.', { cause: error });
  }
}

export async function markParcelCollectionFailed(
  trackingId: string,
  collectedBy: string,
  reason: string,
  rescheduleDate?: string
): Promise<ParcelItem> {
  const cleanId = clampText(trackingId, 40).toUpperCase();
  if (!cleanId) {
    throw new Error('Tracking ID is required.');
  }

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(parcels)
        .where(eq(parcels.trackingId, cleanId))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        throw new Error('NOT_FOUND: Parcel record not found.');
      }

      const updateValues: Record<string, unknown> = {
        collectionStatus: 'failed',
        updatedAt: new Date(),
      };

      if (rescheduleDate) {
        updateValues.collectionDate = rescheduleDate;
        updateValues.collectionStatus = 'rescheduled';
      }

      const [updatedParcel] = await tx
        .update(parcels)
        .set(updateValues)
        .where(eq(parcels.id, existing.id))
        .returning();

      await tx.insert(parcelHistory).values({
        parcelId: existing.id,
        status: existing.status,
        location: existing.fromCity,
        note: `Collection failed: ${clampText(reason, 500)}${rescheduleDate ? ` Rescheduled to ${rescheduleDate}.` : ''}`,
        actorUid: collectedBy,
      });

      const historyRows = await tx
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, existing.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

      return mapDbParcelToItemSimple(updatedParcel, historyRows);
    });
  } catch (error: any) {
    if (error?.message?.startsWith('NOT_FOUND:')) throw error;
    console.error('Database error in markParcelCollectionFailed:', error);
    throw new Error('Could not mark collection as failed.', { cause: error });
  }
}

export async function scheduleParcelCollection(
  trackingId: string,
  collectionDate: string,
  actorUid: string
): Promise<ParcelItem> {
  const cleanId = clampText(trackingId, 40).toUpperCase();
  if (!cleanId) {
    throw new Error('Tracking ID is required.');
  }

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(parcels)
        .where(eq(parcels.trackingId, cleanId))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        throw new Error('NOT_FOUND: Parcel record not found.');
      }

      const [updatedParcel] = await tx
        .update(parcels)
        .set({
          collectionDate,
          collectionStatus: 'pending',
          updatedAt: new Date(),
        })
        .where(eq(parcels.id, existing.id))
        .returning();

      await tx.insert(parcelHistory).values({
        parcelId: existing.id,
        status: existing.status,
        location: existing.fromCity,
        note: `Scheduled for collection on ${collectionDate}.`,
        actorUid,
      });

      const historyRows = await tx
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, existing.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

      return mapDbParcelToItemSimple(updatedParcel, historyRows);
    });
  } catch (error: any) {
    if (error?.message?.startsWith('NOT_FOUND:')) throw error;
    console.error('Database error in scheduleParcelCollection:', error);
    throw new Error('Could not schedule parcel collection.', { cause: error });
  }
}

export async function searchParcels(query: string): Promise<ParcelItem[]> {
  try {
    const q = `%${query}%`;
    const rows = await db
      .select()
      .from(parcels)
      .where(
        or(
          ilike(parcels.trackingId, q),
          ilike(parcels.senderName, q),
          ilike(parcels.receiverName, q),
          ilike(parcels.senderPhone, q),
          ilike(parcels.receiverPhone, q),
          ilike(parcels.fromCity, q),
          ilike(parcels.toCity, q)
        )
      )
      .orderBy(desc(parcels.createdAt), desc(parcels.id));

    const result: ParcelItem[] = [];
    for (const row of rows) {
      const historyRows = await db
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, row.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));
      result.push(mapDbParcelToItemSimple(row, historyRows));
    }
    return result;
  } catch (error) {
    console.error('Database error in searchParcels:', error);
    throw new Error('Could not search parcels.', { cause: error });
  }
}
