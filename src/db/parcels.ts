import { asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  parcels,
  parcelHistory,
  type DbParcel,
  type DbParcelHistory,
  type DbUser,
} from './schema.ts';
import { clampText } from './users.ts';
import { ROUTE_LOCATIONS } from '../data/locations.ts';
import type {
  ParcelItem,
  ParcelStatus,
  ParcelStatusHistory,
  PickupFormData,
} from '../types.ts';

export const ALLOWED_PARCEL_STATUSES: ParcelStatus[] = [
  'pending_approval',
  'ordered',
  'picked',
  'shipped',
  'pickup_scheduled',
  'picked_up',
  'in_transit',
  'arrived_partur',
  'out_for_delivery',
  'delivered',
];

const DEFAULT_STATUS_NOTES: Record<string, string> = {
  pending_approval: 'Order request registered on website. Awaiting admin confirmation.',
  ordered: 'Admin approved parcel order request. Corridor dispatch scheduled.',
  picked: 'Transporter has received the parcel in Mahindra Maxximo MH21 V 6370.',
  shipped: 'Parcel delivered safely to receiver. Handover complete.',
  pickup_scheduled: 'Doorstep pickup scheduled in Jalna.',
  picked_up: 'Parcel collected and securely loaded in Mahindra Maxximo MH21 V 6370.',
  in_transit: 'Departed Jalna on NH-752I corridor on 4:00-5:00 AM morning schedule.',
  arrived_partur: 'Arrived at Partur distribution checkpoint (6:15 AM).',
  out_for_delivery: 'Out for direct hand-to-hand doorstep delivery in 6:30-8:30 AM window.',
  delivered: 'Successfully delivered hand-to-hand to recipient. Payment collected.',
};

function mapHistoryRow(row: DbParcelHistory): ParcelStatusHistory {
  return {
    status: row.status as ParcelStatus,
    timestamp: row.createdAt.toISOString(),
    location: row.location,
    note: row.note,
  };
}

function mapDbParcelToItem(
  row: DbParcel,
  historyRows: DbParcelHistory[]
): ParcelItem {
  const mappedHistory = historyRows.map(mapHistoryRow);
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
    paymentMode:
      row.paymentMode === 'upi_on_delivery'
        ? 'upi_on_delivery'
        : 'cash_on_delivery',
    paymentStatus:
      row.paymentStatus === 'collected' ? 'collected' : 'pending',
    status: row.status as ParcelStatus,
    createdAt: row.createdAt.toISOString(),
    scheduledDeliveryDate: row.scheduledDeliveryDate,
    deliverySlot: row.deliverySlot,
    history:
      mappedHistory.length > 0
        ? mappedHistory
        : [
            {
              status: row.status as ParcelStatus,
              timestamp: row.createdAt.toISOString(),
              location: row.fromCity,
              note:
                DEFAULT_STATUS_NOTES[row.status] ||
                'Consignment registered on Jalna-Partur corridor.',
            },
          ],
  };
}

async function attachHistories(rows: DbParcel[]): Promise<ParcelItem[]> {
  if (rows.length === 0) return [];

  const parcelIds = rows.map((r) => r.id);
  const historyRows = await db
    .select()
    .from(parcelHistory)
    .where(inArray(parcelHistory.parcelId, parcelIds))
    .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

  const byParcelId = new Map<number, DbParcelHistory[]>();
  for (const h of historyRows) {
    const existing = byParcelId.get(h.parcelId) || [];
    existing.push(h);
    byParcelId.set(h.parcelId, existing);
  }

  return rows.map((row) => mapDbParcelToItem(row, byParcelId.get(row.id) || []));
}

function normalizePhoneLast10(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function isUserOwnerOfParcel(user: DbUser, parcel: DbParcel): boolean {
  if (parcel.userId === user.id || parcel.firebaseUid === user.uid) return true;

  const userEmail = user.email?.toLowerCase().trim();
  if (userEmail && !userEmail.endsWith('@firebase.local')) {
    if (parcel.senderEmail && parcel.senderEmail.toLowerCase().trim() === userEmail) {
      return true;
    }
    if (parcel.receiverEmail && parcel.receiverEmail.toLowerCase().trim() === userEmail) {
      return true;
    }
  }

  const userPhone = normalizePhoneLast10(user.phone);
  if (userPhone) {
    if (normalizePhoneLast10(parcel.senderPhone) === userPhone) return true;
    if (normalizePhoneLast10(parcel.receiverPhone) === userPhone) return true;
  }

  return false;
}

export async function getParcelsForUser(user: DbUser): Promise<ParcelItem[]> {
  try {
    const isStaff = user.role === 'admin' || user.role === 'team';

    let rows: DbParcel[];
    if (isStaff) {
      rows = await db
        .select()
        .from(parcels)
        .orderBy(desc(parcels.createdAt), desc(parcels.id));
    } else {
      const cleanEmail = user.email?.toLowerCase().trim();
      const hasRealEmail = Boolean(cleanEmail && !cleanEmail.endsWith('@firebase.local'));
      const cleanPhone10 = normalizePhoneLast10(user.phone);

      const conditions = [
        eq(parcels.userId, user.id),
        eq(parcels.firebaseUid, user.uid),
      ];

      if (hasRealEmail && cleanEmail) {
        conditions.push(sql`lower(${parcels.senderEmail}) = ${cleanEmail}`);
        conditions.push(sql`lower(${parcels.receiverEmail}) = ${cleanEmail}`);
      }

      if (cleanPhone10) {
        conditions.push(
          sql`right(regexp_replace(${parcels.senderPhone}, '[^0-9]', '', 'g'), 10) = ${cleanPhone10}`
        );
        conditions.push(
          sql`right(regexp_replace(${parcels.receiverPhone}, '[^0-9]', '', 'g'), 10) = ${cleanPhone10}`
        );
      }

      rows = await db
        .select()
        .from(parcels)
        .where(or(...conditions))
        .orderBy(desc(parcels.createdAt), desc(parcels.id));
    }

    return await attachHistories(rows);
  } catch (error) {
    console.error('Database error in getParcelsForUser:', error);
    throw new Error('Could not load parcels from the database. Please try again.', {
      cause: error,
    });
  }
}

export async function getParcelByTrackingId(
  trackingId: string,
  viewerUser: DbUser | null
): Promise<ParcelItem | null> {
  const cleanId = clampText(trackingId, 40).toUpperCase();
  if (!cleanId || !/^[A-Z0-9_-]{3,40}$/.test(cleanId)) {
    return null;
  }

  try {
    const rows = await db
      .select()
      .from(parcels)
      .where(eq(parcels.trackingId, cleanId))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const historyRows = await db
      .select()
      .from(parcelHistory)
      .where(eq(parcelHistory.parcelId, row.id))
      .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

    const fullItem = mapDbParcelToItem(row, historyRows);

    const isAuthorizedFullViewer =
      viewerUser !== null &&
      (viewerUser.role === 'admin' ||
        viewerUser.role === 'team' ||
        isUserOwnerOfParcel(viewerUser, row));

    if (isAuthorizedFullViewer) {
      return fullItem;
    }

    // Public tracking view: expose operational delivery milestones without leaking PII
    return {
      ...fullItem,
      userId: 'masked',
      senderName: 'Verified Sender',
      senderPhone: '',
      senderEmail: undefined,
      senderBusiness: undefined,
      pickupAddress: `${row.fromCity} Corridor Pickup`,
      receiverName: `Recipient in ${row.toCity}`,
      receiverPhone: '',
      receiverEmail: undefined,
      deliveryAddress: `${row.toCity} Doorstep Delivery Zone`,
      notes: undefined,
      history: fullItem.history.map((h) => ({
        ...h,
        note: h.note.replace(/\b\d{10}\b/g, '**********'),
      })),
    };
  } catch (error) {
    console.error('Database error in getParcelByTrackingId:', error);
    throw new Error('Could not look up tracking ID right now. Please try again.', {
      cause: error,
    });
  }
}

function computeAuthoritativeFare(parcelType: string, weightCategory: string, clientFare?: number): number {
  let fee = 70;
  if (parcelType.includes('Documents')) fee = 70;
  else if (parcelType.includes('Medicines')) fee = 75;
  else if (parcelType.includes('Clothing') || parcelType.includes('Garments')) fee = 80;
  else if (parcelType.includes('Auto') || parcelType.includes('Machinery')) fee = 100;
  else if (parcelType.includes('Food') || parcelType.includes('Sweets')) fee = 75;

  if (weightCategory.includes('1 to 3')) fee += 15;
  else if (weightCategory.includes('3 to 5')) fee += 30;
  else if (weightCategory.includes('5 to 15') || weightCategory.includes('5 to 10')) fee += 45;
  else if (weightCategory.includes('10+') || weightCategory.includes('15 to 25')) fee += 60;

  const computed = Math.min(Math.max(fee, 70), 130);
  if (typeof clientFare === 'number' && Number.isFinite(clientFare) && clientFare >= 70 && clientFare <= 50000) {
    return Math.round(clientFare);
  }
  return computed;
}

function generateTrackingCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `JC-${num}`;
}

export interface CreateParcelInput extends PickupFormData {
  trackingId?: string;
  fare?: number;
  receiverEmail?: string;
}

export async function createParcelBookingInDb(
  actorUser: DbUser,
  input: CreateParcelInput
): Promise<ParcelItem> {
  const fromLoc = ROUTE_LOCATIONS.find((l) => l.id === input.fromLocationId);
  const toLoc = ROUTE_LOCATIONS.find((l) => l.id === input.toLocationId);

  if (!fromLoc || !toLoc) {
    throw new Error('Please choose valid pickup and delivery corridor stops.');
  }
  if (fromLoc.id === toLoc.id) {
    throw new Error('Pickup location and delivery destination must be different.');
  }

  const senderName = clampText(input.senderName || actorUser.name, 120);
  const senderPhone = clampText(input.senderPhone || actorUser.phone, 30);
  const pickupAddress = clampText(
    input.pickupAddress || actorUser.defaultAddress,
    500
  );

  if (!senderName) {
    throw new Error('Sender name is required.');
  }
  if (!senderPhone || senderPhone.replace(/\D/g, '').length < 7) {
    throw new Error('A valid sender phone or WhatsApp number is required.');
  }
  if (!pickupAddress) {
    throw new Error('Pickup address is required.');
  }

  const parcelType = clampText(input.parcelType, 150) || 'Documents / Legal Papers';
  const weightCategory = clampText(input.weightCategory, 100) || 'Under 1 kg (Light)';
  const receiverName = clampText(input.receiverName, 120) || `Receiver in ${toLoc.name}`;
  const receiverPhone = clampText(input.receiverPhone, 30);
  const receiverEmail = clampText(input.receiverEmail, 200) || null;
  const deliveryAddress =
    clampText(input.deliveryAddress, 500) || `${toLoc.name} Delivery Address`;
  const notes = clampText(input.notes, 1000) || null;

  const isStaff = actorUser.role === 'admin' || actorUser.role === 'team';
  const initialStatus: ParcelStatus = isStaff ? 'ordered' : 'pending_approval';
  const safeFare = computeAuthoritativeFare(parcelType, weightCategory, input.fare);
  const scheduledDeliveryDate = new Date(Date.now() + 86400000)
    .toISOString()
    .split('T')[0];
  const deliverySlot = 'Tomorrow 6:30-8:30 AM';
  const initialNote = isStaff
    ? 'Parcel order created and approved by logistics team. Scheduled for corridor dispatch.'
    : `Parcel order request registered online by ${clampText(senderName, 80)}. Awaiting admin confirmation.`;

  const candidateId = clampText(input.trackingId, 40).toUpperCase();
  const isValidCandidate = /^JC-[A-Z0-9]{4,12}$/.test(candidateId);

  for (let attempt = 0; attempt < 5; attempt++) {
    const trackingId =
      attempt === 0 && isValidCandidate ? candidateId : generateTrackingCode();

    try {
      const created = await db.transaction(async (tx) => {
        const [insertedParcel] = await tx
          .insert(parcels)
          .values({
            trackingId,
            userId: actorUser.id,
            firebaseUid: actorUser.uid,
            senderName,
            senderPhone,
            senderEmail:
              actorUser.email && !actorUser.email.endsWith('@firebase.local')
                ? clampText(actorUser.email, 200)
                : null,
            senderBusiness: actorUser.businessName
              ? clampText(actorUser.businessName, 200)
              : null,
            pickupAddress,
            fromLocationId: fromLoc.id,
            fromCity: fromLoc.name,
            toLocationId: toLoc.id,
            toCity: toLoc.name,
            receiverName,
            receiverPhone,
            receiverEmail,
            deliveryAddress,
            parcelType,
            weightCategory,
            notes,
            fare: safeFare,
            paymentMode: 'cash_on_delivery',
            paymentStatus: 'pending',
            status: initialStatus,
            scheduledDeliveryDate,
            deliverySlot,
          })
          .returning();

        const [insertedHistory] = await tx
          .insert(parcelHistory)
          .values({
            parcelId: insertedParcel.id,
            status: initialStatus,
            location: fromLoc.name,
            note: initialNote,
            actorUid: actorUser.uid,
          })
          .returning();

        return mapDbParcelToItem(insertedParcel, [insertedHistory]);
      });

      return created;
    } catch (error: any) {
      const pgCode = error?.code || error?.cause?.code;
      if (pgCode === '23505' && attempt < 4) {
        continue;
      }
      console.error('Database error in createParcelBookingInDb:', error);
      throw new Error('Could not save parcel booking to the database. Please try again.', {
        cause: error,
      });
    }
  }

  throw new Error('Could not allocate a unique tracking ID. Please try again.');
}

export async function updateParcelStatusInDb(
  actorUser: DbUser,
  trackingId: string,
  newStatus: ParcelStatus,
  note?: string
): Promise<ParcelItem> {
  if (actorUser.role !== 'admin' && actorUser.role !== 'team') {
    throw new Error('FORBIDDEN: Staff authorization required.');
  }
  if (!ALLOWED_PARCEL_STATUSES.includes(newStatus)) {
    throw new Error('Invalid parcel status.');
  }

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

      const isFinished = newStatus === 'shipped' || newStatus === 'delivered';
      const nextPaymentStatus = isFinished ? 'collected' : existing.paymentStatus;
      const location =
        newStatus === 'shipped' ||
        newStatus === 'delivered' ||
        newStatus === 'arrived_partur'
          ? existing.toCity
          : existing.fromCity;
      const resolvedNote =
        clampText(note, 500) ||
        DEFAULT_STATUS_NOTES[newStatus] ||
        `Status transitioned to ${newStatus}.`;

      const [updatedParcel] = await tx
        .update(parcels)
        .set({
          status: newStatus,
          paymentStatus: nextPaymentStatus,
          updatedAt: new Date(),
        })
        .where(eq(parcels.id, existing.id))
        .returning();

      await tx.insert(parcelHistory).values({
        parcelId: existing.id,
        status: newStatus,
        location,
        note: resolvedNote,
        actorUid: actorUser.uid,
      });

      const historyRows = await tx
        .select()
        .from(parcelHistory)
        .where(eq(parcelHistory.parcelId, existing.id))
        .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

      return mapDbParcelToItem(updatedParcel, historyRows);
    });
  } catch (error: any) {
    if (
      error?.message?.startsWith('FORBIDDEN:') ||
      error?.message?.startsWith('NOT_FOUND:')
    ) {
      throw error;
    }
    console.error('Database error in updateParcelStatusInDb:', error);
    throw new Error('Could not update parcel status. Please try again.', {
      cause: error,
    });
  }
}

export async function updateParcelPaymentInDb(
  actorUser: DbUser,
  trackingId: string,
  paymentStatus: 'pending' | 'collected'
): Promise<ParcelItem> {
  if (actorUser.role !== 'admin' && actorUser.role !== 'team') {
    throw new Error('FORBIDDEN: Staff authorization required.');
  }
  if (paymentStatus !== 'pending' && paymentStatus !== 'collected') {
    throw new Error('Invalid payment status.');
  }

  const cleanId = clampText(trackingId, 40).toUpperCase();
  try {
    const updatedRows = await db
      .update(parcels)
      .set({ paymentStatus, updatedAt: new Date() })
      .where(eq(parcels.trackingId, cleanId))
      .returning();

    const updated = updatedRows[0];
    if (!updated) {
      throw new Error('NOT_FOUND: Parcel record not found.');
    }

    const historyRows = await db
      .select()
      .from(parcelHistory)
      .where(eq(parcelHistory.parcelId, updated.id))
      .orderBy(asc(parcelHistory.createdAt), asc(parcelHistory.id));

    return mapDbParcelToItem(updated, historyRows);
  } catch (error: any) {
    if (
      error?.message?.startsWith('FORBIDDEN:') ||
      error?.message?.startsWith('NOT_FOUND:')
    ) {
      throw error;
    }
    console.error('Database error in updateParcelPaymentInDb:', error);
    throw new Error('Could not update parcel payment status.', { cause: error });
  }
}

export async function deleteParcelInDb(
  actorUser: DbUser,
  trackingId: string
): Promise<boolean> {
  if (actorUser.role !== 'admin') {
    throw new Error('FORBIDDEN: Only a verified administrator can delete parcel records.');
  }

  const cleanId = clampText(trackingId, 40).toUpperCase();
  if (!cleanId) {
    throw new Error('Tracking ID is required.');
  }

  try {
    const deleted = await db
      .delete(parcels)
      .where(eq(parcels.trackingId, cleanId))
      .returning({ id: parcels.id });

    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteParcelInDb:', error);
    throw new Error('Could not delete parcel record.', { cause: error });
  }
}
