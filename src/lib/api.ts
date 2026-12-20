import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  collection,
  query,
  where,
  limit,
  writeBatch,
  OperationType,
  handleFirestoreError,
  type FirebaseUser,
} from './firebase';
import { ROUTE_LOCATIONS } from '../data/locations';
import {
  ALLOWED_PARCEL_STATUSES,
  DEFAULT_STATUS_NOTES,
  buildTrackingSummary,
  clampString,
  computeAuthoritativeFare,
  mapTrackingSummaryToParcelItem,
  normalizeTrackingId,
  stripUndefined,
} from '../utils/parcelLogic';
import {
  calculateDailyCollectionReport,
  calculateMonthlyReport,
  calculateReceiverReport,
  calculateVendorReport,
  computeOutstanding,
  computePaymentStatus,
} from '../utils/financial';
import type {
  AccountStatus,
  AccountType,
  BusinessCategory,
  DailyCollectionReport,
  FinancialTransaction,
  MonthlyReport,
  NewBusinessCategoryInput,
  NewFinancialTransactionInput,
  NewSavedReceiverInput,
  ParcelItem,
  ParcelStatus,
  ParcelStatusHistory,
  PickupFormData,
  ReceiverReport,
  SavedReceiver,
  UserProfile,
  UserRole,
  VendorReport,
} from '../types';

const ADMIN_EMAILS = ['joshiakash1712@gmail.com', 'joshiakash1209@gmail.com'];
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{3,128}$/;

function requireSignedInUser(): FirebaseUser {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }
  return user;
}

function isVerifiedAdmin(fbUser: FirebaseUser | null): boolean {
  if (!fbUser || !fbUser.email || !fbUser.emailVerified) return false;
  return ADMIN_EMAILS.includes(fbUser.email.toLowerCase().trim());
}

function normalizeUserDoc(uid: string, data: Record<string, unknown>, fbUser?: FirebaseUser | null): UserProfile {
  const persistedRole: UserRole =
    data.role === 'admin' || data.role === 'team' ? data.role : 'customer';
  const effectiveRole: UserRole =
    fbUser && isVerifiedAdmin(fbUser) ? 'admin' : persistedRole;

  const accountType: AccountType = data.accountType === 'business' ? 'business' : 'personal';
  const accountStatus: AccountStatus =
    data.accountStatus === 'inactive' || data.accountStatus === 'suspended'
      ? data.accountStatus
      : 'active';

  return {
    id: clampString(data.id, 128) || uid,
    name: clampString(data.name, 120) || 'Merchant',
    phone: clampString(data.phone, 30),
    email: clampString(data.email, 200) || undefined,
    businessName: clampString(data.businessName, 200) || undefined,
    businessAddress: clampString(data.businessAddress, 500) || undefined,
    city: clampString(data.city, 100) || 'Jalna',
    defaultAddress: clampString(data.defaultAddress, 500),
    role: effectiveRole,
    accountType,
    accountStatus,
    businessCategory: clampString(data.businessCategory, 100) || undefined,
    avatarUrl: clampString(data.avatarUrl, 1000) || undefined,
    createdAt: clampString(data.createdAt, 40) || new Date().toISOString(),
  };
}

function normalizeParcelDoc(docId: string, data: Record<string, unknown>): ParcelItem {
  const fromCity = clampString(data.fromCity, 100) || 'Jalna';
  const toCity = clampString(data.toCity, 100) || 'Partur';
  const status = (ALLOWED_PARCEL_STATUSES.includes(data.status as ParcelStatus)
    ? data.status
    : 'pending_approval') as ParcelStatus;
  const createdAt = clampString(data.createdAt, 40) || new Date().toISOString();
  const rawHistory = Array.isArray(data.history) ? (data.history as ParcelStatusHistory[]) : [];

  return {
    id: clampString(data.id, 128) || docId,
    userId: clampString(data.userId, 128),
    senderName: clampString(data.senderName, 120) || 'Sender',
    senderPhone: clampString(data.senderPhone, 30),
    senderEmail: clampString(data.senderEmail, 200) || undefined,
    senderBusiness: clampString(data.senderBusiness, 200) || undefined,
    pickupAddress: clampString(data.pickupAddress, 500),
    fromLocationId: clampString(data.fromLocationId, 80) || 'jalna',
    fromCity,
    toLocationId: clampString(data.toLocationId, 80) || 'partur',
    toCity,
    receiverName: clampString(data.receiverName, 120) || `Receiver in ${toCity}`,
    receiverPhone: clampString(data.receiverPhone, 30),
    receiverEmail: clampString(data.receiverEmail, 200) || undefined,
    deliveryAddress: clampString(data.deliveryAddress, 500),
    parcelType: clampString(data.parcelType, 150) || 'Documents / Legal Papers',
    weightCategory: clampString(data.weightCategory, 100) || 'Under 1 kg (Light)',
    notes: clampString(data.notes, 1000) || undefined,
    fare: Math.max(0, Math.min(Math.round(Number(data.fare) || 75), 50000)),
    paymentMode: data.paymentMode === 'upi_on_delivery' ? 'upi_on_delivery' : 'cash_on_delivery',
    paymentStatus: data.paymentStatus === 'collected' ? 'collected' : 'pending',
    status,
    collectionDate: clampString(data.collectionDate, 40) || undefined,
    collectionStatus:
      data.collectionStatus === 'collected' ||
      data.collectionStatus === 'failed' ||
      data.collectionStatus === 'rescheduled'
        ? data.collectionStatus
        : 'pending',
    collectedBy: clampString(data.collectedBy, 128) || undefined,
    collectedAt: clampString(data.collectedAt, 40) || undefined,
    createdAt,
    scheduledDeliveryDate: clampString(data.scheduledDeliveryDate, 40),
    deliverySlot: clampString(data.deliverySlot, 120) || 'Tomorrow 6:30-8:30 AM',
    history:
      rawHistory.length > 0
        ? rawHistory
        : [
            {
              status,
              timestamp: createdAt,
              location: fromCity,
              note: DEFAULT_STATUS_NOTES[status] || 'Consignment registered on Jalna-Partur corridor.',
            },
          ],
  };
}

function getNextMorningDateStr(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().split('T')[0];
}

function generateTrackingCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `JC-${num}`;
}

function toCategorySlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function normalizeCategoryDoc(docId: string, data: Record<string, unknown>): BusinessCategory {
  const now = new Date().toISOString();
  return {
    id: clampString(data.id, 128) || docId,
    name: clampString(data.name, 100),
    slug: clampString(data.slug, 100) || docId,
    description: clampString(data.description, 500) || undefined,
    isActive: data.isActive !== false,
    createdAt: clampString(data.createdAt, 40) || now,
    updatedAt: clampString(data.updatedAt, 40) || now,
  };
}

function normalizeSavedReceiverDoc(docId: string, data: Record<string, unknown>): SavedReceiver {
  const now = new Date().toISOString();
  return {
    id: clampString(data.id, 128) || docId,
    businessUid: clampString(data.businessUid, 128),
    receiverName: clampString(data.receiverName, 120),
    receiverPhone: clampString(data.receiverPhone, 30),
    businessName: clampString(data.businessName, 200) || undefined,
    address: clampString(data.address, 500),
    location: clampString(data.location, 100),
    pincode: clampString(data.pincode, 20) || undefined,
    notes: clampString(data.notes, 500) || undefined,
    createdAt: clampString(data.createdAt, 40) || now,
    updatedAt: clampString(data.updatedAt, 40) || now,
  };
}

function normalizeFinancialTxDoc(docId: string, data: Record<string, unknown>): FinancialTransaction {
  const now = new Date().toISOString();
  const charge = Math.max(0, Math.round(Number(data.charge) || 0));
  const amountReceived = Math.max(0, Math.round(Number(data.amountReceived) || 0));
  const outstanding =
    typeof data.outstanding === 'number'
      ? Math.max(0, Math.round(data.outstanding))
      : computeOutstanding(charge, amountReceived);
  const paymentStatus =
    data.paymentStatus === 'paid' ||
    data.paymentStatus === 'partially_paid' ||
    data.paymentStatus === 'unpaid'
      ? data.paymentStatus
      : computePaymentStatus(charge, amountReceived);
  const deliveryStatus =
    data.deliveryStatus === 'collected' ||
    data.deliveryStatus === 'in_transit' ||
    data.deliveryStatus === 'delivered'
      ? data.deliveryStatus
      : 'pending';

  return {
    id: clampString(data.id, 128) || docId,
    trackingId: clampString(data.trackingId, 40),
    senderName: clampString(data.senderName, 120),
    senderBusiness: clampString(data.senderBusiness, 200) || undefined,
    receiverName: clampString(data.receiverName, 120),
    receiverPhone: clampString(data.receiverPhone, 30),
    charge,
    amountReceived,
    outstanding,
    paymentStatus,
    deliveryStatus,
    paymentMethod:
      data.paymentMethod === 'cash' || data.paymentMethod === 'upi'
        ? data.paymentMethod
        : undefined,
    paymentTimestamp: clampString(data.paymentTimestamp, 40) || undefined,
    collectedBy: clampString(data.collectedBy, 120) || undefined,
    transactionRef: clampString(data.transactionRef, 200) || undefined,
    createdAt: clampString(data.createdAt, 40) || now,
    updatedAt: clampString(data.updatedAt, 40) || now,
  };
}

function sortParcelsNewestFirst(items: ParcelItem[]): ParcelItem[] {
  return [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function sortParcelsOldestFirst(items: ParcelItem[]): ParcelItem[] {
  return [...items].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

async function getActorProfile(): Promise<{ fbUser: FirebaseUser; profile: UserProfile }> {
  const fbUser = requireSignedInUser();
  const profile = await apiSyncMe();
  return { fbUser, profile };
}

async function requireStaffActor(): Promise<{ fbUser: FirebaseUser; profile: UserProfile }> {
  const ctx = await getActorProfile();
  if (ctx.profile.role !== 'admin' && ctx.profile.role !== 'team') {
    throw new Error('FORBIDDEN: Staff access required.');
  }
  return ctx;
}

async function requireAdminActor(): Promise<{ fbUser: FirebaseUser; profile: UserProfile }> {
  const ctx = await getActorProfile();
  if (ctx.profile.role !== 'admin') {
    throw new Error('FORBIDDEN: Administrator access required.');
  }
  return ctx;
}

/* ======================== User Profile & Auth Sync ======================== */

export async function apiSyncMe(): Promise<UserProfile> {
  const fbUser = requireSignedInUser();
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const now = new Date().toISOString();
  const shouldBeAdmin = isVerifiedAdmin(fbUser);

  if (snap.exists()) {
    const existing = snap.data() as Record<string, unknown>;
    const normalized = normalizeUserDoc(fbUser.uid, existing, fbUser);

    if (shouldBeAdmin && existing.role !== 'admin') {
      try {
        await updateDoc(userRef, {
          role: 'admin',
          updatedAt: now,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }

    return normalized;
  }

  const cleanEmail = clampString(fbUser.email, 200) || undefined;
  const fallbackName =
    clampString(fbUser.displayName, 120) ||
    (cleanEmail && cleanEmail.includes('@') ? cleanEmail.split('@')[0] : '') ||
    'Merchant';
  const cleanAvatar =
    fbUser.photoURL &&
    (fbUser.photoURL.startsWith('https://') || fbUser.photoURL.startsWith('http://'))
      ? clampString(fbUser.photoURL, 1000)
      : undefined;

  const newDoc = stripUndefined({
    id: fbUser.uid,
    name: fallbackName,
    email: cleanEmail,
    phone: clampString(fbUser.phoneNumber, 30),
    businessName: '',
    city: 'Jalna',
    defaultAddress: '',
    role: (shouldBeAdmin ? 'admin' : 'customer') as UserRole,
    accountType: 'personal' as AccountType,
    accountStatus: 'active' as AccountStatus,
    avatarUrl: cleanAvatar,
    createdAt: now,
    updatedAt: now,
  });

  try {
    await setDoc(userRef, newDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return normalizeUserDoc(fbUser.uid, newDoc, fbUser);
}

export async function apiUpdateMe(
  updates: Partial<UserProfile>
): Promise<UserProfile> {
  const fbUser = requireSignedInUser();
  const existingProfile = await apiSyncMe();
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  const sanitized: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  if (updates.name !== undefined) {
    const val = clampString(updates.name, 120);
    if (val.length >= 1) sanitized.name = val;
  }
  if (updates.email !== undefined) {
    sanitized.email = clampString(updates.email, 200);
  }
  if (updates.phone !== undefined) {
    sanitized.phone = clampString(updates.phone, 30);
  }
  if (updates.businessName !== undefined) {
    sanitized.businessName = clampString(updates.businessName, 200);
  }
  if (updates.businessAddress !== undefined) {
    sanitized.businessAddress = clampString(updates.businessAddress, 500);
  }
  if (updates.businessCategory !== undefined) {
    sanitized.businessCategory = clampString(updates.businessCategory, 100);
  }
  if (updates.city !== undefined) {
    sanitized.city = clampString(updates.city, 100) || 'Jalna';
  }
  if (updates.defaultAddress !== undefined) {
    sanitized.defaultAddress = clampString(updates.defaultAddress, 500);
  }
  if (updates.avatarUrl !== undefined) {
    const url = clampString(updates.avatarUrl, 1000);
    if (!url || url.startsWith('https://') || url.startsWith('http://')) {
      sanitized.avatarUrl = url;
    }
  }

  try {
    await updateDoc(userRef, sanitized);
    const updatedSnap = await getDoc(userRef);
    if (updatedSnap.exists()) {
      return normalizeUserDoc(fbUser.uid, updatedSnap.data() as Record<string, unknown>, fbUser);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return {
    ...existingProfile,
    ...(sanitized as Partial<UserProfile>),
  };
}

export async function apiRegisterProfile(payload: {
  name?: string;
  phone?: string;
  businessName?: string;
  accountType?: AccountType;
  businessCategory?: string;
  businessAddress?: string;
}): Promise<UserProfile> {
  const fbUser = requireSignedInUser();
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const now = new Date().toISOString();
  const requestedType: AccountType = payload.accountType === 'business' ? 'business' : 'personal';
  const cleanName =
    clampString(payload.name, 120) ||
    clampString(fbUser.displayName, 120) ||
    (fbUser.email ? fbUser.email.split('@')[0] : '') ||
    'Merchant';
  const cleanPhone = clampString(payload.phone, 30);
  const cleanBusinessName = clampString(payload.businessName, 200);
  const cleanBusinessAddress = clampString(payload.businessAddress, 500);
  const cleanBusinessCategory = clampString(payload.businessCategory, 100);

  if (!snap.exists()) {
    const docData = stripUndefined({
      id: fbUser.uid,
      name: cleanName,
      email: clampString(fbUser.email, 200) || undefined,
      phone: cleanPhone,
      businessName: cleanBusinessName,
      businessAddress: cleanBusinessAddress || undefined,
      businessCategory: cleanBusinessCategory || undefined,
      city: 'Jalna',
      defaultAddress: cleanBusinessAddress || '',
      role: (isVerifiedAdmin(fbUser) ? 'admin' : 'customer') as UserRole,
      accountType: requestedType,
      accountStatus: 'active' as AccountStatus,
      createdAt: now,
      updatedAt: now,
    });

    try {
      await setDoc(userRef, docData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    return normalizeUserDoc(fbUser.uid, docData, fbUser);
  }

  const existing = snap.data() as Record<string, unknown>;
  const updates = stripUndefined({
    name: payload.name !== undefined ? cleanName : undefined,
    phone: payload.phone !== undefined ? cleanPhone : undefined,
    businessName: payload.businessName !== undefined ? cleanBusinessName : undefined,
    businessAddress: payload.businessAddress !== undefined ? cleanBusinessAddress : undefined,
    businessCategory: payload.businessCategory !== undefined ? cleanBusinessCategory : undefined,
    defaultAddress:
      payload.businessAddress !== undefined && !existing.defaultAddress
        ? cleanBusinessAddress
        : undefined,
    accountType:
      requestedType === 'business' && (!existing.accountType || existing.accountType === 'personal')
        ? 'business'
        : undefined,
    updatedAt: now,
  });

  if (Object.keys(updates).length > 1) {
    try {
      await updateDoc(userRef, updates);
      const updatedSnap = await getDoc(userRef);
      if (updatedSnap.exists()) {
        return normalizeUserDoc(fbUser.uid, updatedSnap.data() as Record<string, unknown>, fbUser);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }

  return normalizeUserDoc(fbUser.uid, existing, fbUser);
}

export async function apiAdminListUsers(): Promise<UserProfile[]> {
  await requireAdminActor();
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(500)));
    const list = snap.docs.map((d) => normalizeUserDoc(d.id, d.data() as Record<string, unknown>));
    return list.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function apiAdminUpdateUserRole(
  uid: string,
  role: UserRole
): Promise<UserProfile> {
  const { fbUser } = await requireAdminActor();
  const cleanUid = clampString(uid, 128);
  if (!cleanUid || !VALID_ID_REGEX.test(cleanUid)) {
    throw new Error('Target user ID is invalid.');
  }
  if (role !== 'customer' && role !== 'team' && role !== 'admin') {
    throw new Error('Invalid role value.');
  }
  if (cleanUid === fbUser.uid) {
    throw new Error('Users cannot modify their own role or permissions.');
  }

  const userPath = `users/${cleanUid}`;
  const userRef = doc(db, 'users', cleanUid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!snap.exists()) {
    throw new Error('Target user account not found.');
  }

  try {
    await updateDoc(userRef, {
      role,
      updatedAt: new Date().toISOString(),
    });
    const updatedSnap = await getDoc(userRef);
    return normalizeUserDoc(cleanUid, (updatedSnap.data() || snap.data()) as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

/* ======================== Parcels & Tracking ======================== */

export async function apiListParcels(): Promise<ParcelItem[]> {
  const { fbUser, profile } = await getActorProfile();
  const isStaff = profile.role === 'admin' || profile.role === 'team';

  if (isStaff) {
    try {
      const snap = await getDocs(query(collection(db, 'parcels'), limit(500)));
      const items = snap.docs.map((d) =>
        normalizeParcelDoc(d.id, d.data() as Record<string, unknown>)
      );
      return sortParcelsNewestFirst(items);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'parcels');
    }
  }

  const parcelMap = new Map<string, ParcelItem>();

  try {
    const ownedSnap = await getDocs(
      query(collection(db, 'parcels'), where('userId', '==', fbUser.uid), limit(200))
    );
    ownedSnap.docs.forEach((d) => {
      parcelMap.set(d.id, normalizeParcelDoc(d.id, d.data() as Record<string, unknown>));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parcels');
  }

  if (fbUser.emailVerified && fbUser.email) {
    const rawEmail = fbUser.email.trim();
    const lowerEmail = rawEmail.toLowerCase();
    const emailQueries = [
      getDocs(query(collection(db, 'parcels'), where('senderEmail', '==', rawEmail), limit(100))),
      getDocs(query(collection(db, 'parcels'), where('receiverEmail', '==', rawEmail), limit(100))),
    ];
    if (lowerEmail !== rawEmail) {
      emailQueries.push(
        getDocs(query(collection(db, 'parcels'), where('senderEmail', '==', lowerEmail), limit(100))),
        getDocs(query(collection(db, 'parcels'), where('receiverEmail', '==', lowerEmail), limit(100)))
      );
    }
    const results = await Promise.allSettled(emailQueries);
    for (const res of results) {
      if (res.status === 'fulfilled') {
        res.value.docs.forEach((d) => {
          if (!parcelMap.has(d.id)) {
            parcelMap.set(d.id, normalizeParcelDoc(d.id, d.data() as Record<string, unknown>));
          }
        });
      }
    }
  }

  return sortParcelsNewestFirst(Array.from(parcelMap.values()));
}

export async function apiTrackParcel(trackingId: string): Promise<ParcelItem | null> {
  const cleanId = normalizeTrackingId(trackingId);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    return null;
  }

  const trackingPath = `parcel_tracking/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'parcel_tracking', cleanId));
    if (!snap.exists()) {
      return null;
    }
    return mapTrackingSummaryToParcelItem(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, trackingPath);
  }
}

export async function apiCreateParcel(
  payload: PickupFormData & { trackingId?: string; fare?: number; receiverEmail?: string }
): Promise<ParcelItem> {
  const { fbUser, profile } = await getActorProfile();
  const isStaff = profile.role === 'admin' || profile.role === 'team';

  const fromLoc = ROUTE_LOCATIONS.find((l) => l.id === payload.fromLocationId);
  const toLoc = ROUTE_LOCATIONS.find((l) => l.id === payload.toLocationId);
  if (!fromLoc || !toLoc) {
    throw new Error('Please choose valid pickup and delivery corridor stops.');
  }
  if (fromLoc.id === toLoc.id) {
    throw new Error('Pickup location and delivery destination must be different.');
  }

  const senderName = clampString(payload.senderName || profile.name, 120);
  const senderPhone = clampString(payload.senderPhone || profile.phone, 30);
  const pickupAddress = clampString(payload.pickupAddress || profile.defaultAddress, 500);

  if (!senderName) {
    throw new Error('Sender name is required.');
  }
  if (!senderPhone || senderPhone.replace(/\D/g, '').length < 10) {
    throw new Error('A valid 10-digit sender phone or WhatsApp number is required.');
  }
  if (!pickupAddress) {
    throw new Error('Pickup address is required.');
  }

  const receiverPhone = clampString(payload.receiverPhone, 30);
  if (receiverPhone && receiverPhone.replace(/\D/g, '').length < 10) {
    throw new Error('Please enter a valid 10-digit receiver contact number.');
  }

  const parcelType = clampString(payload.parcelType, 150) || 'Documents / Legal Papers';
  const weightCategory = clampString(payload.weightCategory, 100) || 'Under 1 kg (Light)';
  const receiverName = clampString(payload.receiverName, 120) || `Receiver in ${toLoc.name}`;
  const deliveryAddress = clampString(payload.deliveryAddress, 500) || `${toLoc.name} Delivery Address`;
  const notes = clampString(payload.notes, 1000) || undefined;
  const senderBusiness = clampString(profile.businessName, 200) || undefined;
  const senderEmail =
    fbUser.emailVerified && fbUser.email ? clampString(fbUser.email.toLowerCase(), 200) : undefined;
  const receiverEmail = clampString(payload.receiverEmail?.toLowerCase(), 200) || undefined;

  const fare = computeAuthoritativeFare(parcelType, weightCategory, payload.fare, isStaff);

  let trackingId = payload.trackingId ? normalizeTrackingId(payload.trackingId) : '';
  if (trackingId) {
    if (!VALID_ID_REGEX.test(trackingId)) {
      throw new Error('Invalid tracking ID format.');
    }
    try {
      const existingSnap = await getDoc(doc(db, 'parcel_tracking', trackingId));
      if (existingSnap.exists()) {
        throw new Error(`Tracking ID ${trackingId} already exists.`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('already exists')) throw error;
      handleFirestoreError(error, OperationType.GET, `parcel_tracking/${trackingId}`);
    }
  } else {
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateTrackingCode();
      try {
        const existingSnap = await getDoc(doc(db, 'parcel_tracking', candidate));
        if (!existingSnap.exists()) {
          trackingId = candidate;
          break;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `parcel_tracking/${candidate}`);
      }
    }
    if (!trackingId) {
      trackingId = `JC-${Date.now().toString().slice(-8)}`;
    }
  }

  const now = new Date().toISOString();
  const initialHistory: ParcelStatusHistory[] = [
    {
      status: 'pending_approval',
      timestamp: now,
      location: fromLoc.name,
      note: DEFAULT_STATUS_NOTES.pending_approval,
    },
  ];

  const parcelItem: ParcelItem = stripUndefined({
    id: trackingId,
    userId: fbUser.uid,
    senderName,
    senderPhone,
    senderEmail,
    senderBusiness,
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
    fare,
    paymentMode: 'cash_on_delivery',
    paymentStatus: 'pending',
    status: 'pending_approval',
    collectionStatus: 'pending',
    createdAt: now,
    scheduledDeliveryDate: getNextMorningDateStr(),
    deliverySlot: 'Tomorrow 6:30-8:30 AM',
    history: initialHistory,
  });

  const parcelDoc = stripUndefined({
    ...parcelItem,
    updatedAt: now,
  });
  const trackingSummary = buildTrackingSummary(parcelItem);

  const batch = writeBatch(db);
  batch.set(doc(db, 'parcels', trackingId), parcelDoc);
  batch.set(doc(db, 'parcel_tracking', trackingId), trackingSummary);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `parcels/${trackingId}`);
  }

  return parcelItem;
}

async function applyParcelStaffMutation(
  trackingId: string,
  buildUpdate: (existing: ParcelItem, now: string) => {
    patch: Record<string, unknown>;
    nextItem: ParcelItem;
    trackingChanged: boolean;
  }
): Promise<ParcelItem> {
  await requireStaffActor();
  const cleanId = normalizeTrackingId(trackingId);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error('Tracking ID is required.');
  }

  const parcelPath = `parcels/${cleanId}`;
  const parcelRef = doc(db, 'parcels', cleanId);
  const trackingRef = doc(db, 'parcel_tracking', cleanId);

  let snap;
  let trackingSnap;
  try {
    [snap, trackingSnap] = await Promise.all([getDoc(parcelRef), getDoc(trackingRef)]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, parcelPath);
  }

  if (!snap.exists()) {
    throw new Error('Parcel record not found.');
  }

  const existing = normalizeParcelDoc(cleanId, snap.data() as Record<string, unknown>);
  const now = new Date().toISOString();
  const { patch, nextItem, trackingChanged } = buildUpdate(existing, now);

  const batch = writeBatch(db);
  batch.update(parcelRef, stripUndefined({ ...patch, updatedAt: now }));

  if (trackingChanged || !trackingSnap.exists()) {
    const summary = buildTrackingSummary(nextItem);
    if (trackingSnap.exists()) {
      batch.update(trackingRef, {
        status: summary.status,
        paymentStatus: summary.paymentStatus,
        fare: summary.fare,
        history: summary.history,
      });
    } else {
      batch.set(trackingRef, summary);
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, parcelPath);
  }

  return nextItem;
}

export async function apiUpdateParcelStatus(
  trackingId: string,
  status: ParcelStatus,
  note?: string
): Promise<ParcelItem> {
  if (!ALLOWED_PARCEL_STATUSES.includes(status)) {
    throw new Error('Invalid parcel status.');
  }

  return applyParcelStaffMutation(trackingId, (existing, now) => {
    const location =
      status === 'delivered' ||
      status === 'shipped' ||
      status === 'arrived_partur' ||
      status === 'out_for_delivery'
        ? existing.toCity
        : existing.fromCity;
    const entry: ParcelStatusHistory = {
      status,
      timestamp: now,
      location,
      note:
        clampString(note, 500) ||
        DEFAULT_STATUS_NOTES[status] ||
        `Parcel status updated to ${status}.`,
    };
    const nextHistory = [...existing.history.slice(-99), entry];
    const nextItem: ParcelItem = {
      ...existing,
      status,
      history: nextHistory,
    };

    return {
      patch: { status, history: nextHistory },
      nextItem,
      trackingChanged: true,
    };
  });
}

export async function apiUpdateParcelPayment(
  trackingId: string,
  paymentStatus: 'pending' | 'collected'
): Promise<ParcelItem> {
  if (paymentStatus !== 'pending' && paymentStatus !== 'collected') {
    throw new Error('Invalid payment status.');
  }

  return applyParcelStaffMutation(trackingId, (existing, now) => {
    const entry: ParcelStatusHistory = {
      status: existing.status,
      timestamp: now,
      location: existing.toCity,
      note:
        paymentStatus === 'collected'
          ? `Payment of Rs.${existing.fare} marked as collected.`
          : `Payment of Rs.${existing.fare} marked as pending.`,
    };
    const nextHistory = [...existing.history.slice(-99), entry];
    const nextItem: ParcelItem = {
      ...existing,
      paymentStatus,
      history: nextHistory,
    };

    return {
      patch: { paymentStatus, history: nextHistory },
      nextItem,
      trackingChanged: true,
    };
  });
}

export async function apiDeleteParcel(trackingId: string): Promise<void> {
  await requireAdminActor();
  const cleanId = normalizeTrackingId(trackingId);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error('Tracking ID is required.');
  }

  const parcelPath = `parcels/${cleanId}`;
  const parcelRef = doc(db, 'parcels', cleanId);
  const trackingRef = doc(db, 'parcel_tracking', cleanId);

  let snap;
  let trackingSnap;
  try {
    [snap, trackingSnap] = await Promise.all([getDoc(parcelRef), getDoc(trackingRef)]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, parcelPath);
  }

  if (!snap.exists()) {
    throw new Error('Parcel record not found.');
  }

  const batch = writeBatch(db);
  batch.delete(parcelRef);
  if (trackingSnap.exists()) {
    batch.delete(trackingRef);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, parcelPath);
  }
}

/* ======================== Daily Pickup Management ======================== */

export async function apiGetPendingApprovalParcels(): Promise<ParcelItem[]> {
  await requireStaffActor();
  try {
    const snap = await getDocs(
      query(collection(db, 'parcels'), where('status', '==', 'pending_approval'), limit(200))
    );
    const items = snap.docs.map((d) =>
      normalizeParcelDoc(d.id, d.data() as Record<string, unknown>)
    );
    return sortParcelsOldestFirst(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parcels');
  }
}

export async function apiGetDailyPickupList(
  date: string
): Promise<{ parcels: ParcelItem[]; date: string }> {
  await requireStaffActor();
  const cleanDate = clampString(date, 40);
  if (!cleanDate) {
    throw new Error('Date is required (YYYY-MM-DD).');
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'parcels'), where('collectionDate', '==', cleanDate), limit(200))
    );
    const items = snap.docs.map((d) =>
      normalizeParcelDoc(d.id, d.data() as Record<string, unknown>)
    );
    return {
      parcels: sortParcelsOldestFirst(items),
      date: cleanDate,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parcels');
  }
}

export async function apiGetAllParcels(): Promise<ParcelItem[]> {
  await requireStaffActor();
  try {
    const snap = await getDocs(query(collection(db, 'parcels'), limit(500)));
    const items = snap.docs.map((d) =>
      normalizeParcelDoc(d.id, d.data() as Record<string, unknown>)
    );
    return sortParcelsNewestFirst(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parcels');
  }
}

export async function apiSearchParcels(q: string): Promise<ParcelItem[]> {
  const term = clampString(q, 120).toLowerCase();
  if (!term) {
    throw new Error('Search query is required.');
  }
  const all = await apiGetAllParcels();
  return all.filter((p) => {
    return (
      p.id.toLowerCase().includes(term) ||
      p.senderName.toLowerCase().includes(term) ||
      p.receiverName.toLowerCase().includes(term) ||
      p.senderPhone.toLowerCase().includes(term) ||
      p.receiverPhone.toLowerCase().includes(term) ||
      p.fromCity.toLowerCase().includes(term) ||
      p.toCity.toLowerCase().includes(term)
    );
  });
}

export async function apiApproveParcel(
  trackingId: string,
  updates: { collectionDate?: string; fare?: number; note?: string }
): Promise<ParcelItem> {
  return applyParcelStaffMutation(trackingId, (existing, now) => {
    const nextFare =
      updates.fare !== undefined && Number.isFinite(Number(updates.fare))
        ? Math.max(0, Math.min(Math.round(Number(updates.fare)), 50000))
        : existing.fare;
    const cleanCollectionDate = clampString(updates.collectionDate, 40) || existing.collectionDate;
    const entry: ParcelStatusHistory = {
      status: 'ordered',
      timestamp: now,
      location: existing.fromCity,
      note: clampString(updates.note, 500) || DEFAULT_STATUS_NOTES.ordered,
    };
    const nextHistory = [...existing.history.slice(-99), entry];

    const patch: Record<string, unknown> = {
      status: 'ordered',
      fare: nextFare,
      history: nextHistory,
    };
    if (cleanCollectionDate) {
      patch.collectionDate = cleanCollectionDate;
      patch.collectionStatus = 'pending';
    }

    const nextItem: ParcelItem = {
      ...existing,
      status: 'ordered',
      fare: nextFare,
      collectionDate: cleanCollectionDate,
      collectionStatus: cleanCollectionDate ? 'pending' : existing.collectionStatus,
      history: nextHistory,
    };

    return {
      patch,
      nextItem,
      trackingChanged: true,
    };
  });
}

export async function apiRejectParcel(
  trackingId: string,
  reason: string
): Promise<ParcelItem> {
  const cleanReason = clampString(reason, 450);
  return applyParcelStaffMutation(trackingId, (existing, now) => {
    const entry: ParcelStatusHistory = {
      status: 'pending_approval',
      timestamp: now,
      location: existing.fromCity,
      note: `Rejected by admin: ${cleanReason || 'Cancelled on review.'}`,
    };
    const nextHistory = [...existing.history.slice(-99), entry];
    const nextItem: ParcelItem = {
      ...existing,
      status: 'pending_approval',
      history: nextHistory,
    };

    return {
      patch: { status: 'pending_approval', history: nextHistory },
      nextItem,
      trackingChanged: true,
    };
  });
}

export async function apiMarkParcelCollected(
  trackingId: string,
  collectedBy: string,
  note?: string
): Promise<ParcelItem> {
  const cleanCollectedBy = clampString(collectedBy, 120) || 'Staff';
  return applyParcelStaffMutation(trackingId, (existing, now) => {
    const entry: ParcelStatusHistory = {
      status: 'picked',
      timestamp: now,
      location: existing.fromCity,
      note: clampString(note, 500) || `Parcel picked up by ${cleanCollectedBy}.`,
    };
    const nextHistory = [...existing.history.slice(-99), entry];
    const nextItem: ParcelItem = {
      ...existing,
      collectionStatus: 'collected',
      collectedBy: cleanCollectedBy,
      collectedAt: now,
      status: 'picked',
      history: nextHistory,
    };

    return {
      patch: {
        collectionStatus: 'collected',
        collectedBy: cleanCollectedBy,
        collectedAt: now,
        status: 'picked',
        history: nextHistory,
      },
      nextItem,
      trackingChanged: true,
    };
  });
}

export async function apiMarkParcelCollectionFailed(
  trackingId: string,
  _collectedBy: string,
  reason: string,
  rescheduleDate?: string
): Promise<ParcelItem> {
  const cleanReason = clampString(reason, 400);
  const cleanReschedule = clampString(rescheduleDate, 40);

  return applyParcelStaffMutation(trackingId, (existing, now) => {
    const nextCollectionStatus = cleanReschedule ? 'rescheduled' : 'failed';
    const entry: ParcelStatusHistory = {
      status: existing.status,
      timestamp: now,
      location: existing.fromCity,
      note: `Collection failed: ${cleanReason || 'Unable to collect'}${
        cleanReschedule ? ` Rescheduled to ${cleanReschedule}.` : ''
      }`,
    };
    const nextHistory = [...existing.history.slice(-99), entry];

    const patch: Record<string, unknown> = {
      collectionStatus: nextCollectionStatus,
      history: nextHistory,
    };
    if (cleanReschedule) {
      patch.collectionDate = cleanReschedule;
    }

    const nextItem: ParcelItem = {
      ...existing,
      collectionStatus: nextCollectionStatus,
      collectionDate: cleanReschedule || existing.collectionDate,
      history: nextHistory,
    };

    return {
      patch,
      nextItem,
      trackingChanged: true,
    };
  });
}

export async function apiScheduleParcelCollection(
  trackingId: string,
  collectionDate: string
): Promise<ParcelItem> {
  const cleanDate = clampString(collectionDate, 40);
  if (!cleanDate) {
    throw new Error('Collection date is required.');
  }

  return applyParcelStaffMutation(trackingId, (existing, now) => {
    const entry: ParcelStatusHistory = {
      status: existing.status,
      timestamp: now,
      location: existing.fromCity,
      note: `Scheduled for collection on ${cleanDate}.`,
    };
    const nextHistory = [...existing.history.slice(-99), entry];
    const nextItem: ParcelItem = {
      ...existing,
      collectionDate: cleanDate,
      collectionStatus: 'pending',
      history: nextHistory,
    };

    return {
      patch: {
        collectionDate: cleanDate,
        collectionStatus: 'pending',
        history: nextHistory,
      },
      nextItem,
      trackingChanged: true,
    };
  });
}

/* ======================== Business Categories ======================== */

export async function apiListBusinessCategories(): Promise<BusinessCategory[]> {
  const { profile } = await getActorProfile();
  const isAdmin = profile.role === 'admin';

  try {
    const q = isAdmin
      ? query(collection(db, 'business_categories'), limit(200))
      : query(collection(db, 'business_categories'), where('isActive', '==', true), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizeCategoryDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'business_categories');
  }
}

export async function apiCreateBusinessCategory(
  input: NewBusinessCategoryInput
): Promise<BusinessCategory> {
  await requireAdminActor();
  const cleanName = clampString(input.name, 100);
  if (!cleanName) {
    throw new Error('Category name is required.');
  }

  const baseSlug = toCategorySlug(cleanName) || `cat-${Date.now()}`;
  const docId = VALID_ID_REGEX.test(baseSlug) ? baseSlug : `cat-${Date.now()}`;
  const catPath = `business_categories/${docId}`;
  const catRef = doc(db, 'business_categories', docId);

  try {
    const existing = await getDoc(catRef);
    if (existing.exists()) {
      throw new Error(`Category "${cleanName}" already exists.`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) throw error;
    handleFirestoreError(error, OperationType.GET, catPath);
  }

  const now = new Date().toISOString();
  const categoryDoc = stripUndefined({
    id: docId,
    name: cleanName,
    slug: baseSlug,
    description: clampString(input.description, 500) || undefined,
    isActive: input.isActive !== false,
    createdAt: now,
    updatedAt: now,
  });

  try {
    await setDoc(catRef, categoryDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, catPath);
  }

  return normalizeCategoryDoc(docId, categoryDoc);
}

export async function apiUpdateBusinessCategory(
  id: string,
  updates: Partial<NewBusinessCategoryInput>
): Promise<BusinessCategory> {
  await requireAdminActor();
  const cleanId = clampString(id, 128);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error('Valid category ID is required.');
  }

  const catPath = `business_categories/${cleanId}`;
  const catRef = doc(db, 'business_categories', cleanId);

  let snap;
  try {
    snap = await getDoc(catRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, catPath);
  }

  if (!snap.exists()) {
    throw new Error('Category not found.');
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updatedAt: now };

  if (updates.name !== undefined) {
    const cleanName = clampString(updates.name, 100);
    if (!cleanName) {
      throw new Error('Category name cannot be empty.');
    }
    patch.name = cleanName;
    patch.slug = toCategorySlug(cleanName) || cleanId;
  }
  if (updates.description !== undefined) {
    patch.description = clampString(updates.description, 500);
  }
  if (updates.isActive !== undefined) {
    patch.isActive = Boolean(updates.isActive);
  }

  try {
    await updateDoc(catRef, patch);
    const updatedSnap = await getDoc(catRef);
    return normalizeCategoryDoc(
      cleanId,
      (updatedSnap.data() || snap.data()) as Record<string, unknown>
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, catPath);
  }
}

export async function apiDeleteBusinessCategory(id: string): Promise<void> {
  await requireAdminActor();
  const cleanId = clampString(id, 128);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error('Valid category ID is required.');
  }

  const catPath = `business_categories/${cleanId}`;
  const catRef = doc(db, 'business_categories', cleanId);

  let snap;
  try {
    snap = await getDoc(catRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, catPath);
  }

  if (!snap.exists()) {
    throw new Error('Category not found.');
  }

  try {
    await deleteDoc(catRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, catPath);
  }
}

/* ======================== Saved Receivers ======================== */

async function requireBusinessOrAdminActor(): Promise<{ fbUser: FirebaseUser; profile: UserProfile }> {
  const ctx = await getActorProfile();
  if (ctx.profile.accountType !== 'business' && ctx.profile.role !== 'admin') {
    throw new Error('FORBIDDEN: Business account required.');
  }
  return ctx;
}

export async function apiListSavedReceivers(): Promise<SavedReceiver[]> {
  const { fbUser } = await requireBusinessOrAdminActor();
  try {
    const snap = await getDocs(
      query(collection(db, 'saved_receivers'), where('businessUid', '==', fbUser.uid), limit(300))
    );
    return snap.docs
      .map((d) => normalizeSavedReceiverDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.receiverName.localeCompare(b.receiverName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'saved_receivers');
  }
}

export async function apiCreateSavedReceiver(
  input: NewSavedReceiverInput
): Promise<SavedReceiver> {
  const { fbUser } = await requireBusinessOrAdminActor();
  const receiverName = clampString(input.receiverName, 120);
  const receiverPhone = clampString(input.receiverPhone, 30);
  const address = clampString(input.address, 500);
  const location = clampString(input.location, 100);

  if (!receiverName) throw new Error('Receiver name is required.');
  if (!receiverPhone) throw new Error('Receiver phone is required.');
  if (!address) throw new Error('Address is required.');
  if (!location) throw new Error('Location is required.');

  const newRef = doc(collection(db, 'saved_receivers'));
  const now = new Date().toISOString();
  const receiverDoc = stripUndefined({
    id: newRef.id,
    businessUid: fbUser.uid,
    receiverName,
    receiverPhone,
    businessName: clampString(input.businessName, 200) || undefined,
    address,
    location,
    pincode: clampString(input.pincode, 20) || undefined,
    notes: clampString(input.notes, 500) || undefined,
    createdAt: now,
    updatedAt: now,
  });

  try {
    await setDoc(newRef, receiverDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `saved_receivers/${newRef.id}`);
  }

  return normalizeSavedReceiverDoc(newRef.id, receiverDoc);
}

export async function apiUpdateSavedReceiver(
  id: string,
  updates: Partial<NewSavedReceiverInput>
): Promise<SavedReceiver> {
  const { fbUser, profile } = await requireBusinessOrAdminActor();
  const cleanId = clampString(id, 128);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error('Valid receiver ID is required.');
  }

  const receiverPath = `saved_receivers/${cleanId}`;
  const receiverRef = doc(db, 'saved_receivers', cleanId);

  let snap;
  try {
    snap = await getDoc(receiverRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, receiverPath);
  }

  if (!snap.exists()) {
    throw new Error('Receiver not found or access denied.');
  }

  const existing = snap.data() as Record<string, unknown>;
  if (existing.businessUid !== fbUser.uid && profile.role !== 'admin') {
    throw new Error('Receiver not found or access denied.');
  }

  const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (updates.receiverName !== undefined) {
    const val = clampString(updates.receiverName, 120);
    if (!val) throw new Error('Receiver name cannot be empty.');
    patch.receiverName = val;
  }
  if (updates.receiverPhone !== undefined) {
    const val = clampString(updates.receiverPhone, 30);
    if (!val) throw new Error('Receiver phone cannot be empty.');
    patch.receiverPhone = val;
  }
  if (updates.businessName !== undefined) {
    patch.businessName = clampString(updates.businessName, 200);
  }
  if (updates.address !== undefined) {
    const val = clampString(updates.address, 500);
    if (!val) throw new Error('Address cannot be empty.');
    patch.address = val;
  }
  if (updates.location !== undefined) {
    const val = clampString(updates.location, 100);
    if (!val) throw new Error('Location cannot be empty.');
    patch.location = val;
  }
  if (updates.pincode !== undefined) {
    patch.pincode = clampString(updates.pincode, 20);
  }
  if (updates.notes !== undefined) {
    patch.notes = clampString(updates.notes, 500);
  }

  try {
    await updateDoc(receiverRef, patch);
    const updatedSnap = await getDoc(receiverRef);
    return normalizeSavedReceiverDoc(
      cleanId,
      (updatedSnap.data() || existing) as Record<string, unknown>
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, receiverPath);
  }
}

export async function apiDeleteSavedReceiver(id: string): Promise<void> {
  const { fbUser, profile } = await requireBusinessOrAdminActor();
  const cleanId = clampString(id, 128);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error('Valid receiver ID is required.');
  }

  const receiverPath = `saved_receivers/${cleanId}`;
  const receiverRef = doc(db, 'saved_receivers', cleanId);

  let snap;
  try {
    snap = await getDoc(receiverRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, receiverPath);
  }

  if (!snap.exists()) {
    throw new Error('Receiver not found or access denied.');
  }

  const existing = snap.data() as Record<string, unknown>;
  if (existing.businessUid !== fbUser.uid && profile.role !== 'admin') {
    throw new Error('Receiver not found or access denied.');
  }

  try {
    await deleteDoc(receiverRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, receiverPath);
  }
}

export async function apiSearchSavedReceivers(q: string): Promise<SavedReceiver[]> {
  const term = clampString(q, 120).toLowerCase();
  if (!term) {
    throw new Error('Search query is required.');
  }
  const list = await apiListSavedReceivers();
  return list.filter((r) => {
    return (
      r.receiverName.toLowerCase().includes(term) ||
      r.receiverPhone.toLowerCase().includes(term) ||
      (r.businessName && r.businessName.toLowerCase().includes(term)) ||
      r.address.toLowerCase().includes(term) ||
      r.location.toLowerCase().includes(term)
    );
  });
}

/* ======================== Financial Transactions ======================== */

export async function apiListFinancialTransactions(): Promise<FinancialTransaction[]> {
  await requireStaffActor();
  try {
    const snap = await getDocs(query(collection(db, 'financial_transactions'), limit(500)));
    return snap.docs
      .map((d) => normalizeFinancialTxDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'financial_transactions');
  }
}

export async function apiCreateFinancialTransaction(
  input: NewFinancialTransactionInput
): Promise<FinancialTransaction> {
  await requireStaffActor();
  const cleanTrackingId = normalizeTrackingId(input.trackingId);
  if (!cleanTrackingId || !VALID_ID_REGEX.test(cleanTrackingId)) {
    throw new Error('Valid tracking ID is required.');
  }
  const cleanSenderName = clampString(input.senderName, 120);
  if (!cleanSenderName) {
    throw new Error('Sender name is required.');
  }
  const cleanReceiverName = clampString(input.receiverName, 120);
  if (!cleanReceiverName) {
    throw new Error('Receiver name is required.');
  }

  const txPath = `financial_transactions/${cleanTrackingId}`;
  const txRef = doc(db, 'financial_transactions', cleanTrackingId);

  try {
    const existing = await getDoc(txRef);
    if (existing.exists()) {
      throw new Error(
        `A financial record already exists for tracking ID ${cleanTrackingId}. Use the correction endpoint to adjust.`
      );
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) throw error;
    handleFirestoreError(error, OperationType.GET, txPath);
  }

  const charge = Math.max(0, Math.min(Math.round(Number(input.charge) || 0), 500000));
  const amountReceived = Math.max(
    0,
    Math.min(Math.round(Number(input.amountReceived) || 0), 500000)
  );
  const outstanding = computeOutstanding(charge, amountReceived);
  const paymentStatus = computePaymentStatus(charge, amountReceived);
  const deliveryStatus =
    input.deliveryStatus === 'collected' ||
    input.deliveryStatus === 'in_transit' ||
    input.deliveryStatus === 'delivered'
      ? input.deliveryStatus
      : 'pending';
  const paymentMethod =
    input.paymentMethod === 'cash' || input.paymentMethod === 'upi'
      ? input.paymentMethod
      : undefined;
  const paymentTimestamp =
    input.paymentTimestamp instanceof Date
      ? input.paymentTimestamp.toISOString()
      : clampString(input.paymentTimestamp, 40) || undefined;

  const now = new Date().toISOString();
  const txDoc = stripUndefined({
    id: cleanTrackingId,
    trackingId: cleanTrackingId,
    senderName: cleanSenderName,
    senderBusiness: clampString(input.senderBusiness, 200) || undefined,
    receiverName: cleanReceiverName,
    receiverPhone: clampString(input.receiverPhone, 30),
    charge,
    amountReceived,
    outstanding,
    paymentStatus,
    deliveryStatus,
    paymentMethod,
    paymentTimestamp,
    collectedBy: clampString(input.collectedBy, 120) || undefined,
    transactionRef: clampString(input.transactionRef, 200) || undefined,
    createdAt: now,
    updatedAt: now,
  });

  try {
    await setDoc(txRef, txDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, txPath);
  }

  return normalizeFinancialTxDoc(cleanTrackingId, txDoc);
}

export async function apiUpdateFinancialTransaction(
  id: string,
  updates: Partial<NewFinancialTransactionInput>,
  correctedBy?: string,
  correctionReason?: string
): Promise<FinancialTransaction> {
  const { fbUser } = await requireStaffActor();
  const cleanId = clampString(id, 128);
  if (!cleanId || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error('Valid transaction ID is required.');
  }

  const txPath = `financial_transactions/${cleanId}`;
  const txRef = doc(db, 'financial_transactions', cleanId);

  let snap;
  try {
    snap = await getDoc(txRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, txPath);
  }

  if (!snap.exists()) {
    throw new Error('Financial transaction not found.');
  }

  const existing = normalizeFinancialTxDoc(cleanId, snap.data() as Record<string, unknown>);
  const safeCorrectedBy = clampString(correctedBy, 128) || fbUser.uid;
  const safeReason = clampString(correctionReason, 500) || undefined;
  const now = new Date().toISOString();

  const patch: Record<string, unknown> = { updatedAt: now };
  const corrections: Array<{ fieldName: string; oldValue?: string; newValue?: string }> = [];

  const recordDiff = (fieldName: string, oldVal: unknown, newVal: unknown) => {
    const oldStr = oldVal !== undefined && oldVal !== null ? String(oldVal) : undefined;
    const newStr = newVal !== undefined && newVal !== null ? String(newVal) : undefined;
    if (oldStr !== newStr) {
      corrections.push({ fieldName, oldValue: oldStr, newValue: newStr });
    }
  };

  if (updates.senderName !== undefined) {
    const val = clampString(updates.senderName, 120);
    if (!val) throw new Error('Sender name cannot be empty.');
    recordDiff('senderName', existing.senderName, val);
    patch.senderName = val;
  }
  if (updates.senderBusiness !== undefined) {
    const val = clampString(updates.senderBusiness, 200);
    recordDiff('senderBusiness', existing.senderBusiness, val);
    patch.senderBusiness = val;
  }
  if (updates.receiverName !== undefined) {
    const val = clampString(updates.receiverName, 120);
    if (!val) throw new Error('Receiver name cannot be empty.');
    recordDiff('receiverName', existing.receiverName, val);
    patch.receiverName = val;
  }
  if (updates.receiverPhone !== undefined) {
    const val = clampString(updates.receiverPhone, 30);
    recordDiff('receiverPhone', existing.receiverPhone, val);
    patch.receiverPhone = val;
  }

  let nextCharge = existing.charge;
  let nextReceived = existing.amountReceived;

  if (updates.charge !== undefined) {
    nextCharge = Math.max(0, Math.min(Math.round(Number(updates.charge) || 0), 500000));
    recordDiff('charge', existing.charge, nextCharge);
    patch.charge = nextCharge;
  }
  if (updates.amountReceived !== undefined) {
    nextReceived = Math.max(
      0,
      Math.min(Math.round(Number(updates.amountReceived) || 0), 500000)
    );
    recordDiff('amountReceived', existing.amountReceived, nextReceived);
    patch.amountReceived = nextReceived;
  }

  if (updates.charge !== undefined || updates.amountReceived !== undefined) {
    const nextOutstanding = computeOutstanding(nextCharge, nextReceived);
    const nextPayStatus = computePaymentStatus(nextCharge, nextReceived);
    recordDiff('outstanding', existing.outstanding, nextOutstanding);
    recordDiff('paymentStatus', existing.paymentStatus, nextPayStatus);
    patch.outstanding = nextOutstanding;
    patch.paymentStatus = nextPayStatus;
  } else if (updates.paymentStatus !== undefined) {
    recordDiff('paymentStatus', existing.paymentStatus, updates.paymentStatus);
    patch.paymentStatus = updates.paymentStatus;
  }

  if (updates.deliveryStatus !== undefined) {
    recordDiff('deliveryStatus', existing.deliveryStatus, updates.deliveryStatus);
    patch.deliveryStatus = updates.deliveryStatus;
  }
  if (updates.paymentMethod !== undefined) {
    recordDiff('paymentMethod', existing.paymentMethod, updates.paymentMethod);
    patch.paymentMethod = updates.paymentMethod;
  }
  if (updates.paymentTimestamp !== undefined) {
    const val =
      updates.paymentTimestamp instanceof Date
        ? updates.paymentTimestamp.toISOString()
        : clampString(updates.paymentTimestamp, 40);
    recordDiff('paymentTimestamp', existing.paymentTimestamp, val);
    patch.paymentTimestamp = val;
  }
  if (updates.collectedBy !== undefined) {
    const val = clampString(updates.collectedBy, 120);
    recordDiff('collectedBy', existing.collectedBy, val);
    patch.collectedBy = val;
  }
  if (updates.transactionRef !== undefined) {
    const val = clampString(updates.transactionRef, 200);
    recordDiff('transactionRef', existing.transactionRef, val);
    patch.transactionRef = val;
  }

  const batch = writeBatch(db);
  batch.update(txRef, patch);

  for (const corr of corrections) {
    const corrRef = doc(collection(db, 'financial_transactions', cleanId, 'corrections'));
    batch.set(
      corrRef,
      stripUndefined({
        id: corrRef.id,
        transactionId: cleanId,
        trackingId: existing.trackingId,
        fieldName: clampString(corr.fieldName, 64),
        oldValue: corr.oldValue ? clampString(corr.oldValue, 500) : undefined,
        newValue: corr.newValue ? clampString(corr.newValue, 500) : undefined,
        correctedBy: safeCorrectedBy,
        correctionReason: safeReason,
        createdAt: now,
      })
    );
  }

  try {
    await batch.commit();
    const updatedSnap = await getDoc(txRef);
    return normalizeFinancialTxDoc(
      cleanId,
      (updatedSnap.data() || snap.data()) as Record<string, unknown>
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, txPath);
  }
}

export async function apiSearchFinancialTransactions(
  q: string
): Promise<FinancialTransaction[]> {
  const term = clampString(q, 120).toLowerCase();
  if (!term) {
    throw new Error('Search query is required.');
  }
  const all = await apiListFinancialTransactions();
  return all.filter((tx) => {
    return (
      tx.trackingId.toLowerCase().includes(term) ||
      tx.senderName.toLowerCase().includes(term) ||
      tx.receiverName.toLowerCase().includes(term) ||
      tx.receiverPhone.toLowerCase().includes(term)
    );
  });
}

/* ======================== Financial Reports ======================== */

export async function apiGetDailyCollectionReport(
  date: string
): Promise<DailyCollectionReport> {
  const cleanDate = clampString(date, 40);
  if (!cleanDate) {
    throw new Error('Date is required (YYYY-MM-DD).');
  }
  const transactions = await apiListFinancialTransactions();
  return calculateDailyCollectionReport(cleanDate, transactions);
}

export async function apiGetMonthlyReport(month: string): Promise<MonthlyReport> {
  const cleanMonth = clampString(month, 40);
  if (!cleanMonth) {
    throw new Error('Month is required (YYYY-MM).');
  }
  const transactions = await apiListFinancialTransactions();
  return calculateMonthlyReport(cleanMonth, transactions);
}

export async function apiGetVendorReport(): Promise<VendorReport[]> {
  const transactions = await apiListFinancialTransactions();
  return calculateVendorReport(transactions);
}

export async function apiGetReceiverReport(phone: string): Promise<ReceiverReport> {
  const cleanPhone = clampString(phone, 30);
  if (!cleanPhone) {
    throw new Error('Receiver phone is required.');
  }
  const transactions = await apiListFinancialTransactions();
  return calculateReceiverReport(cleanPhone, transactions);
}
