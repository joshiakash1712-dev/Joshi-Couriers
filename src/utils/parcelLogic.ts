import type {
  ParcelItem,
  ParcelStatus,
  ParcelStatusHistory,
  TrackingPhase,
  UserProfile,
} from '../types';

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

export const DEFAULT_STATUS_NOTES: Record<string, string> = {
  pending_approval: 'Parcel booked. Pending admin approval.',
  ordered: 'Approved by admin. Waiting for pickup.',
  picked: 'Parcel picked up by courier team.',
  shipped: 'Parcel delivered safely at receiver.',
  pickup_scheduled: 'Approved by admin. Waiting for pickup.',
  picked_up: 'Parcel picked up by courier team.',
  in_transit: 'Parcel picked up by courier team.',
  arrived_partur: 'Parcel picked up by courier team.',
  out_for_delivery: 'Parcel picked up by courier team.',
  delivered: 'Parcel delivered safely at receiver.',
};

export function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function stripUndefined<T extends object>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as T;
}

export function getCanonicalPhase(status: string): TrackingPhase {
  if (status === 'shipped' || status === 'delivered') return 'shipped';
  if (
    status === 'picked' ||
    status === 'picked_up' ||
    status === 'in_transit' ||
    status === 'arrived_partur' ||
    status === 'out_for_delivery'
  ) {
    return 'picked';
  }
  return 'ordered';
}

export function normalizeTrackingId(raw: string): string {
  const compact = (raw || '').trim().replace(/^#/, '').replace(/\s+/g, '').toUpperCase();
  if (!compact) return '';
  if (/^JC\d{4,12}$/.test(compact)) {
    return `JC-${compact.slice(2)}`;
  }
  if (/^\d{4,12}$/.test(compact)) {
    return `JC-${compact}`;
  }
  return compact.slice(0, 40);
}

export function computeAuthoritativeFare(
  parcelType: string,
  weightCategory: string,
  clientFare?: number,
  allowStaffOverride = false
): number {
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
  if (
    allowStaffOverride &&
    typeof clientFare === 'number' &&
    Number.isFinite(clientFare) &&
    clientFare >= 70 &&
    clientFare <= 50000
  ) {
    return Math.round(clientFare);
  }
  return computed;
}

export function normalizePhoneLast10(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

export interface ViewerAuthContext {
  emailVerified?: boolean;
  verifiedPhone?: string | null;
}

export function isUserOwnerOfParcel(
  user: Pick<UserProfile, 'id' | 'email'>,
  parcel: Pick<
    ParcelItem,
    'userId' | 'senderEmail' | 'receiverEmail' | 'senderPhone' | 'receiverPhone'
  >,
  viewerAuth?: ViewerAuthContext
): boolean {
  if (parcel.userId === user.id) return true;

  if (viewerAuth?.emailVerified) {
    const userEmail = user.email?.toLowerCase().trim();
    if (userEmail && !userEmail.endsWith('@firebase.local')) {
      if (parcel.senderEmail && parcel.senderEmail.toLowerCase().trim() === userEmail) {
        return true;
      }
      if (parcel.receiverEmail && parcel.receiverEmail.toLowerCase().trim() === userEmail) {
        return true;
      }
    }
  }

  const verifiedPhone10 = normalizePhoneLast10(viewerAuth?.verifiedPhone);
  if (verifiedPhone10) {
    if (normalizePhoneLast10(parcel.senderPhone) === verifiedPhone10) return true;
    if (normalizePhoneLast10(parcel.receiverPhone) === verifiedPhone10) return true;
  }

  return false;
}

export function sanitizePublicNote(note: string): string {
  return (note || '')
    .replace(/\b\d{10}\b/g, '**********')
    .replace(/\bMH[\s-]*21[\s-]*V[\s-]*6370\b/gi, 'corridor van');
}

export function sanitizeHistoryForPublic(
  history: ParcelStatusHistory[]
): ParcelStatusHistory[] {
  return (history || []).slice(-100).map((h) => ({
    status: h.status,
    timestamp: h.timestamp,
    location: clampString(h.location, 100) || 'Jalna-Partur Corridor',
    note: sanitizePublicNote(clampString(h.note, 500)),
  }));
}

export function buildTrackingSummary(parcel: ParcelItem) {
  return {
    id: parcel.id,
    fromLocationId: clampString(parcel.fromLocationId, 80),
    fromCity: clampString(parcel.fromCity, 100),
    toLocationId: clampString(parcel.toLocationId, 80),
    toCity: clampString(parcel.toCity, 100),
    parcelType: clampString(parcel.parcelType, 150),
    weightCategory: clampString(parcel.weightCategory, 100),
    fare: Math.max(0, Math.min(Math.round(Number(parcel.fare) || 75), 50000)),
    paymentMode:
      parcel.paymentMode === 'upi_on_delivery' ? 'upi_on_delivery' : 'cash_on_delivery',
    paymentStatus: parcel.paymentStatus === 'collected' ? 'collected' : 'pending',
    status: parcel.status,
    createdAt: parcel.createdAt,
    scheduledDeliveryDate: clampString(parcel.scheduledDeliveryDate, 40),
    deliverySlot: clampString(parcel.deliverySlot, 120),
    history: sanitizeHistoryForPublic(parcel.history),
  };
}

export function mapTrackingSummaryToParcelItem(data: Record<string, unknown>): ParcelItem {
  const fromCity = String(data.fromCity || 'Jalna');
  const toCity = String(data.toCity || 'Partur');
  return {
    id: String(data.id || ''),
    userId: 'masked',
    senderName: 'Verified Sender',
    senderPhone: '',
    pickupAddress: `${fromCity} Corridor Pickup`,
    fromLocationId: String(data.fromLocationId || 'jalna'),
    fromCity,
    toLocationId: String(data.toLocationId || 'partur'),
    toCity,
    receiverName: `Recipient in ${toCity}`,
    receiverPhone: '',
    deliveryAddress: `${toCity} Doorstep Delivery Zone`,
    parcelType: String(data.parcelType || 'Parcel'),
    weightCategory: String(data.weightCategory || 'Standard'),
    fare: Number(data.fare) || 75,
    paymentMode:
      data.paymentMode === 'upi_on_delivery' ? 'upi_on_delivery' : 'cash_on_delivery',
    paymentStatus: data.paymentStatus === 'collected' ? 'collected' : 'pending',
    status: (data.status || 'ordered') as ParcelStatus,
    createdAt: String(data.createdAt || new Date().toISOString()),
    scheduledDeliveryDate: String(data.scheduledDeliveryDate || ''),
    deliverySlot: String(data.deliverySlot || 'Tomorrow 6:30-8:30 AM'),
    history: Array.isArray(data.history)
      ? (data.history as ParcelStatusHistory[])
      : [],
  };
}

export function maskParcelForPublic(parcel: ParcelItem): ParcelItem {
  return {
    ...parcel,
    userId: 'masked',
    senderName: 'Verified Sender',
    senderPhone: '',
    senderEmail: undefined,
    senderBusiness: undefined,
    pickupAddress: `${parcel.fromCity} Corridor Pickup`,
    receiverName: `Recipient in ${parcel.toCity}`,
    receiverPhone: '',
    receiverEmail: undefined,
    deliveryAddress: `${parcel.toCity} Doorstep Delivery Zone`,
    notes: undefined,
    history: sanitizeHistoryForPublic(parcel.history),
  };
}
