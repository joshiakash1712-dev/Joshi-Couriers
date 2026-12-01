import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  UserProfile,
  ParcelItem,
  ParcelStatus,
  ParcelStatusHistory,
  AnalyticsSummary,
  PickupFormData,
  TrackingPhase,
  ClientMonthlyStat,
  ClientReportSummary,
  UserRole,
  WorkspaceId,
  AccountType,
  AccountStatus,
} from '../types';
import { ROUTE_LOCATIONS } from '../data/locations';
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  testConnection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  writeBatch,
  OperationType,
  handleFirestoreError,
  FirebaseUser,
} from '../lib/firebase';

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

function stripUndefined<T extends object>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as T;
}

function clampString(value: string | undefined | null, maxLen: number): string {
  return (value || '').trim().slice(0, maxLen);
}

const ADMIN_EMAILS = ['joshiakash1712@gmail.com', 'joshiakash1209@gmail.com'];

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

export function isVerifiedAdminFirebaseUser(fbUser: FirebaseUser | null): boolean {
  if (!fbUser || !fbUser.email || !fbUser.emailVerified) return false;
  return ADMIN_EMAILS.includes(fbUser.email.toLowerCase().trim());
}

export function resolveAuthorizedWorkspaces(role: UserRole): WorkspaceId[] {
  return role === 'admin' || role === 'team' ? ['admin', 'customer'] : ['customer'];
}

export function resolveEffectiveUserProfile(
  fbUser: FirebaseUser,
  persistedProfile: UserProfile
): UserProfile {
  const persistedRole: UserRole =
    persistedProfile.role === 'admin' || persistedProfile.role === 'team'
      ? persistedProfile.role
      : 'customer';
  const effectiveRole: UserRole =
    persistedRole === 'admin' || persistedRole === 'team'
      ? persistedRole
      : isVerifiedAdminFirebaseUser(fbUser)
        ? 'admin'
        : 'customer';

  if (effectiveRole === persistedProfile.role) {
    return persistedProfile;
  }

  return {
    ...persistedProfile,
    role: effectiveRole,
  };
}

function sanitizeHistoryForPublic(history: ParcelStatusHistory[]): ParcelStatusHistory[] {
  return (history || []).slice(-100).map((h) => ({
    status: h.status,
    timestamp: h.timestamp,
    location: clampString(h.location, 100) || 'Jalna-Partur Corridor',
    note: clampString(h.note, 500).replace(/\b\d{10}\b/g, '**********'),
  }));
}

function buildTrackingSummary(parcel: ParcelItem) {
  return {
    id: parcel.id,
    fromLocationId: clampString(parcel.fromLocationId, 80),
    fromCity: clampString(parcel.fromCity, 100),
    toLocationId: clampString(parcel.toLocationId, 80),
    toCity: clampString(parcel.toCity, 100),
    parcelType: clampString(parcel.parcelType, 150),
    weightCategory: clampString(parcel.weightCategory, 100),
    fare: Math.max(0, Math.min(Math.round(Number(parcel.fare) || 75), 50000)),
    paymentMode: parcel.paymentMode === 'upi_on_delivery' ? 'upi_on_delivery' : 'cash_on_delivery',
    paymentStatus: parcel.paymentStatus === 'collected' ? 'collected' : 'pending',
    status: parcel.status,
    createdAt: parcel.createdAt,
    scheduledDeliveryDate: clampString(parcel.scheduledDeliveryDate, 40),
    deliverySlot: clampString(parcel.deliverySlot, 120),
    history: sanitizeHistoryForPublic(parcel.history),
  };
}

function mapTrackingSummaryToParcelItem(data: Record<string, any>): ParcelItem {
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
    paymentMode: data.paymentMode === 'upi_on_delivery' ? 'upi_on_delivery' : 'cash_on_delivery',
    paymentStatus: data.paymentStatus === 'collected' ? 'collected' : 'pending',
    status: (data.status || 'ordered') as ParcelStatus,
    createdAt: String(data.createdAt || new Date().toISOString()),
    scheduledDeliveryDate: String(data.scheduledDeliveryDate || ''),
    deliverySlot: String(data.deliverySlot || 'Tomorrow 6:30-8:30 AM'),
    history: Array.isArray(data.history) ? data.history : [],
  };
}

function computeAuthoritativeFare(
  parcelType: string,
  weightCategory: string,
  clientFare?: number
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
  if (typeof clientFare === 'number' && Number.isFinite(clientFare) && clientFare >= 70 && clientFare <= 50000) {
    return Math.round(clientFare);
  }
  return computed;
}

function generateTrackingCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `JC-${num}`;
}

interface AuthParcelContextType {
  currentUser: UserProfile | null;
  authorizedWorkspaces: WorkspaceId[];
  authLoading: boolean;
  parcelsLoaded: boolean;
  parcels: ParcelItem[];
  userParcels: ParcelItem[];
  analytics: AnalyticsSummary;
  signInWithGoogle: () => Promise<UserProfile | null>;
  signInWithEmail: (email: string, pass: string) => Promise<UserProfile | null>;
  signInAsDemoAdmin: () => Promise<UserProfile | null>;
  signUpWithEmail: (
    email: string,
    pass: string,
    name: string,
    phone?: string,
    businessName?: string
  ) => Promise<UserProfile | null>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (data: Partial<UserProfile>) => Promise<void>;
  createParcelBooking: (data: PickupFormData, calculatedFare?: number) => Promise<ParcelItem>;
  updateParcelStatus: (parcelId: string, newStatus: ParcelStatus, note?: string) => Promise<void>;
  approveParcelOrder: (parcelId: string) => Promise<void>;
  markParcelPicked: (parcelId: string) => Promise<void>;
  markParcelShipped: (parcelId: string) => Promise<void>;
  updateParcelPayment: (parcelId: string, paymentStatus: 'pending' | 'collected') => Promise<void>;
  deleteParcel: (parcelId: string) => Promise<void>;
  bulkApproveOrders: (parcelIds: string[]) => Promise<void>;
  bulkMarkPicked: (parcelIds: string[]) => Promise<void>;
  refreshParcels: () => Promise<void>;
  listAllUsers: () => Promise<UserProfile[]>;
  updateUserRole: (targetUid: string, nextRole: UserRole) => Promise<UserProfile>;
  getClientReports: (
    timeframe: 'this_month' | 'past_6_months' | 'yearly' | 'all_time'
  ) => ClientReportSummary;
  getParcelById: (parcelId: string) => ParcelItem | undefined;
  fetchParcelByTrackingId: (parcelId: string) => Promise<ParcelItem | null>;
  subscribeToParcel: (
    parcelId: string,
    onUpdate: (parcel: ParcelItem | null) => void
  ) => () => void;
}

const AuthParcelContext = createContext<AuthParcelContextType | undefined>(undefined);

const inFlightProfileSyncs = new Map<string, Promise<UserProfile>>();

async function executeUserProfileUpsert(
  fbUser: FirebaseUser,
  overrides?: {
    name?: string;
    phone?: string;
    businessName?: string;
    businessAddress?: string;
    accountType?: AccountType;
    accountStatus?: AccountStatus;
    businessCategory?: string;
  }
): Promise<UserProfile> {
  const userRef = doc(db, 'users', fbUser.uid);
  const fallbackName =
    clampString(overrides?.name || fbUser.displayName || fbUser.email?.split('@')[0], 120) ||
    'Merchant';

  let snapExists = false;
  let existingData: UserProfile | null = null;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      snapExists = true;
      existingData = snap.data() as UserProfile;
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
    }
    throw err;
  }

  if (!snapExists || !existingData) {
    const minimalSafeProfile: UserProfile = stripUndefined<UserProfile>({
      id: fbUser.uid,
      name: fallbackName,
      email: fbUser.email ? clampString(fbUser.email, 200) : undefined,
      phone: clampString(overrides?.phone || fbUser.phoneNumber, 30),
      businessName: clampString(overrides?.businessName, 200),
      businessAddress: overrides?.businessAddress,
      city: 'Jalna',
      defaultAddress: '',
      role: 'customer',
      accountType: overrides?.accountType === 'business' ? 'business' : 'personal',
      accountStatus: 'active',
      businessCategory: overrides?.businessCategory,
      avatarUrl: fbUser.photoURL ? clampString(fbUser.photoURL, 1000) : undefined,
      createdAt: new Date().toISOString(),
    });

    try {
      await setDoc(userRef, minimalSafeProfile);
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}`);
      }
      throw err;
    }
    return resolveEffectiveUserProfile(fbUser, minimalSafeProfile);
  }

  const patch: Record<string, unknown> = {};
  if (overrides?.name && clampString(overrides.name, 120)) {
    patch.name = clampString(overrides.name, 120);
  } else if ((!existingData.name || existingData.name === 'Merchant') && fallbackName !== 'Merchant') {
    patch.name = fallbackName;
  }
  if (overrides?.phone !== undefined && clampString(overrides.phone, 30)) {
    patch.phone = clampString(overrides.phone, 30);
  }
  if (overrides?.businessName !== undefined && clampString(overrides.businessName, 200)) {
    patch.businessName = clampString(overrides.businessName, 200);
  }
  if (fbUser.email && !existingData.email) {
    patch.email = clampString(fbUser.email, 200);
  }
  if (fbUser.photoURL && existingData.avatarUrl !== fbUser.photoURL) {
    patch.avatarUrl = clampString(fbUser.photoURL, 1000);
  }

  if (Object.keys(patch).length > 0) {
    try {
      await updateDoc(userRef, patch);
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
      }
      throw err;
    }
    return resolveEffectiveUserProfile(fbUser, {
      ...existingData,
      ...(patch as Partial<UserProfile>),
    });
  }

  return resolveEffectiveUserProfile(fbUser, existingData);
}

async function upsertUserProfileInFirestore(
  fbUser: FirebaseUser,
  overrides?: {
    name?: string;
    phone?: string;
    businessName?: string;
    businessAddress?: string;
    accountType?: AccountType;
    accountStatus?: AccountStatus;
    businessCategory?: string;
  }
): Promise<UserProfile> {
  const existingInFlight = inFlightProfileSyncs.get(fbUser.uid);
  if (existingInFlight && !overrides) {
    return existingInFlight;
  }

  const task = (async () => {
    if (existingInFlight) {
      await existingInFlight.catch(() => undefined);
    }
    return executeUserProfileUpsert(fbUser, overrides);
  })().finally(() => {
    if (inFlightProfileSyncs.get(fbUser.uid) === task) {
      inFlightProfileSyncs.delete(fbUser.uid);
    }
  });

  inFlightProfileSyncs.set(fbUser.uid, task);
  return task;
}

export const AuthParcelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [parcelsLoaded, setParcelsLoaded] = useState<boolean>(false);

  const parcelsRef = useRef<ParcelItem[]>([]);
  parcelsRef.current = parcels;

  const suppressAuthSyncRef = useRef<boolean>(false);
  const googleSignInPromiseRef = useRef<Promise<UserProfile | null> | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem('jc_active_user_v2');
      localStorage.removeItem('jc_parcels_v2');
      localStorage.removeItem('jc_users_v2');
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  // Listen to Firebase Auth state changes and synchronize profile in Firestore
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (suppressAuthSyncRef.current) {
        return;
      }

      setAuthLoading(true);
      if (!fbUser) {
        setCurrentUser(null);
        setParcels([]);
        setParcelsLoaded(false);
        setAuthLoading(false);
        return;
      }

      void testConnection();
      try {
        const profile = await upsertUserProfileInFirestore(fbUser);
        setCurrentUser(profile);
      } catch (err) {
        console.error('Could not load user profile from Firestore:', err);
        const isVerifiedOwner = isVerifiedAdminFirebaseUser(fbUser);
        setCurrentUser({
          id: fbUser.uid,
          name:
            clampString(fbUser.displayName || fbUser.email?.split('@')[0], 120) || 'Merchant',
          email: fbUser.email || undefined,
          phone: fbUser.phoneNumber || '',
          businessName: '',
          city: 'Jalna',
          defaultAddress: '',
          role: isVerifiedOwner ? 'admin' : 'customer',
          avatarUrl: fbUser.photoURL || undefined,
          createdAt: new Date().toISOString(),
        });
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const fetchParcelsOnce = useCallback(async (profile: UserProfile, fbUser: FirebaseUser): Promise<ParcelItem[]> => {
    const parcelsCol = collection(db, 'parcels');
    const isStaff = profile.role === 'admin' || profile.role === 'team';

    if (isStaff) {
      const snap = await getDocs(query(parcelsCol, orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => d.data() as ParcelItem);
    }

    const queries = [query(parcelsCol, where('userId', '==', fbUser.uid))];
    if (fbUser.emailVerified && fbUser.email) {
      queries.push(query(parcelsCol, where('senderEmail', '==', fbUser.email)));
      queries.push(query(parcelsCol, where('receiverEmail', '==', fbUser.email)));
    }

    const merged = new Map<string, ParcelItem>();
    const results = await Promise.allSettled(queries.map((q) => getDocs(q)));
    for (const res of results) {
      if (res.status === 'fulfilled') {
        res.value.docs.forEach((d) => {
          const item = d.data() as ParcelItem;
          merged.set(item.id, item);
        });
      }
    }

    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, []);

  const refreshParcels = useCallback(async () => {
    if (!auth.currentUser || !currentUser) return;
    try {
      const loaded = await fetchParcelsOnce(currentUser, auth.currentUser);
      setParcels(loaded);
      setParcelsLoaded(true);
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        try {
          handleFirestoreError(err, OperationType.LIST, 'parcels');
        } catch {
          // Structured error logged
        }
      }
      setParcelsLoaded(true);
    }
  }, [currentUser, fetchParcelsOnce]);

  // Real-time Firestore subscriptions for parcels (owner + verified sender/receiver + staff)
  useEffect(() => {
    const fbUser = auth.currentUser;
    if (!currentUser || !fbUser) {
      setParcels([]);
      setParcelsLoaded(false);
      return;
    }

    let isActive = true;
    setParcelsLoaded(false);

    const parcelsCol = collection(db, 'parcels');
    const isStaff = currentUser.role === 'admin' || currentUser.role === 'team';

    if (isStaff) {
      const q = query(parcelsCol, orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          if (!isActive) return;
          setParcels(snapshot.docs.map((d) => d.data() as ParcelItem));
          setParcelsLoaded(true);
        },
        (err: any) => {
          if (err?.code === 'permission-denied') {
            try {
              handleFirestoreError(err, OperationType.LIST, 'parcels');
            } catch {
              // Structured error logged
            }
          }
          if (isActive) setParcelsLoaded(true);
        }
      );

      return () => {
        isActive = false;
        unsub();
      };
    }

    const bucketMap = new Map<string, Map<string, ParcelItem>>();
    const recompute = () => {
      if (!isActive) return;
      const combined = new Map<string, ParcelItem>();
      bucketMap.forEach((m) => {
        m.forEach((item, id) => combined.set(id, item));
      });
      const sorted = Array.from(combined.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setParcels(sorted);
      setParcelsLoaded(true);
    };

    const unsubscribers: Array<() => void> = [];
    const attachBucket = (key: string, q: ReturnType<typeof query>) => {
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const map = new Map<string, ParcelItem>();
          snapshot.docs.forEach((d) => {
            const item = d.data() as ParcelItem;
            map.set(item.id, item);
          });
          bucketMap.set(key, map);
          recompute();
        },
        (err: any) => {
          if (err?.code === 'permission-denied') {
            try {
              handleFirestoreError(err, OperationType.LIST, 'parcels');
            } catch {
              // Structured error logged
            }
          }
          if (isActive) setParcelsLoaded(true);
        }
      );
      unsubscribers.push(unsub);
    };

    attachBucket('owner', query(parcelsCol, where('userId', '==', fbUser.uid)));

    if (fbUser.emailVerified && fbUser.email) {
      attachBucket('sender', query(parcelsCol, where('senderEmail', '==', fbUser.email)));
      attachBucket('receiver', query(parcelsCol, where('receiverEmail', '==', fbUser.email)));
    }

    return () => {
      isActive = false;
      unsubscribers.forEach((u) => u());
    };
  }, [currentUser?.id, currentUser?.role]);

  const signInWithGoogle = async (): Promise<UserProfile | null> => {
    if (googleSignInPromiseRef.current) {
      return googleSignInPromiseRef.current;
    }

    const run = (async () => {
      suppressAuthSyncRef.current = true;
      try {
        const result = await signInWithPopup(auth, googleProvider);
        const profile = await upsertUserProfileInFirestore(result.user);
        setCurrentUser(profile);
        setAuthLoading(false);
        return profile;
      } finally {
        suppressAuthSyncRef.current = false;
        googleSignInPromiseRef.current = null;
      }
    })();

    googleSignInPromiseRef.current = run;
    return run;
  };

  const signInWithEmail = async (email: string, pass: string): Promise<UserProfile | null> => {
    suppressAuthSyncRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
      const profile = await upsertUserProfileInFirestore(cred.user);
      setCurrentUser(profile);
      setAuthLoading(false);
      return profile;
    } finally {
      suppressAuthSyncRef.current = false;
    }
  };

  // Demo admin sign-in bypass for local demo check-ups (no Firebase required)
  const signInAsDemoAdmin = async (): Promise<UserProfile | null> => {
    suppressAuthSyncRef.current = true;
    try {
      const demoProfile: UserProfile = {
        id: 'demo-admin-uid',
        name: 'Akash Joshi',
        email: 'joshiakash1209@gmail.com',
        phone: '+91 94040 40606',
        businessName: 'Joshi Couriers',
        city: 'Jalna',
        defaultAddress: 'Station Road, Old Jalna',
        role: 'admin',
        accountType: 'business',
        accountStatus: 'active',
        avatarUrl: undefined,
        createdAt: new Date().toISOString(),
      };
      setCurrentUser(demoProfile);
      setAuthLoading(false);
      return demoProfile;
    } finally {
      suppressAuthSyncRef.current = false;
    }
  };

  const signUpWithEmail = async (
    email: string,
    pass: string,
    name: string,
    phone = '',
    businessName = '',
    accountType: AccountType = 'personal',
    accountStatus: AccountStatus = 'active',
    businessCategory?: string,
    businessAddress?: string
  ): Promise<UserProfile | null> => {
    suppressAuthSyncRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      const cleanName = clampString(name, 120) || 'Merchant';
      await updateProfile(cred.user, { displayName: cleanName });

      const profile = await upsertUserProfileInFirestore(cred.user, {
        name: cleanName,
        phone,
        businessName,
        businessAddress,
        accountType,
        accountStatus,
        businessCategory,
      });

      setCurrentUser(profile);
      setAuthLoading(false);
      return profile;
    } finally {
      suppressAuthSyncRef.current = false;
    }
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    googleSignInPromiseRef.current = null;
    await signOut(auth);
    setCurrentUser(null);
    setParcels([]);
    setParcelsLoaded(false);
  };

  const updateUserProfile = async (data: Partial<UserProfile>) => {
    if (!currentUser || !auth.currentUser) {
      throw new Error('Authentication required to update profile.');
    }

    const { id: _ignoredId, role: _ignoredRole, createdAt: _ignoredCreated, ...mutable } = data;
    const sanitized = stripUndefined({
      name: mutable.name !== undefined ? clampString(mutable.name, 120) || 'Merchant' : undefined,
      email: mutable.email !== undefined ? clampString(mutable.email, 200) : undefined,
      phone: mutable.phone !== undefined ? clampString(mutable.phone, 30) : undefined,
      businessName:
        mutable.businessName !== undefined ? clampString(mutable.businessName, 200) : undefined,
      city: mutable.city !== undefined ? clampString(mutable.city, 100) || 'Jalna' : undefined,
      defaultAddress:
        mutable.defaultAddress !== undefined ? clampString(mutable.defaultAddress, 500) : undefined,
      avatarUrl: mutable.avatarUrl !== undefined ? clampString(mutable.avatarUrl, 1000) : undefined,
    });

    if (Object.keys(sanitized).length === 0) return;

    try {
      await updateDoc(doc(db, 'users', currentUser.id), sanitized);
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.id}`);
      }
      throw err;
    }

    setCurrentUser((prev) => (prev ? { ...prev, ...(sanitized as Partial<UserProfile>) } : prev));
  };

  const createParcelBooking = async (
    data: PickupFormData,
    calculatedFare = 75
  ): Promise<ParcelItem> => {
    const fbUser = auth.currentUser;
    if (!fbUser || !currentUser) {
      throw new Error('AUTH_REQUIRED');
    }

    const fromLoc = ROUTE_LOCATIONS.find((l) => l.id === data.fromLocationId);
    const toLoc = ROUTE_LOCATIONS.find((l) => l.id === data.toLocationId);
    if (!fromLoc || !toLoc) {
      throw new Error('Please choose valid pickup and delivery corridor stops.');
    }
    if (fromLoc.id === toLoc.id) {
      throw new Error('Pickup location and delivery destination must be different.');
    }

    const senderName = clampString(data.senderName || currentUser.name, 120);
    const senderPhone = clampString(data.senderPhone || currentUser.phone, 30);
    const pickupAddress = clampString(data.pickupAddress || currentUser.defaultAddress, 500);

    if (!senderName) {
      throw new Error('Sender name is required.');
    }
    if (!senderPhone || senderPhone.replace(/\D/g, '').length < 7) {
      throw new Error('A valid sender phone or WhatsApp number is required.');
    }
    if (!pickupAddress) {
      throw new Error('Pickup address is required.');
    }

    const parcelType = clampString(data.parcelType, 150) || 'Documents / Legal Papers';
    const weightCategory = clampString(data.weightCategory, 100) || 'Under 1 kg (Light)';
    const receiverName = clampString(data.receiverName, 120) || `Receiver in ${toLoc.name}`;
    const receiverPhone = clampString(data.receiverPhone, 30);
    const deliveryAddress = clampString(data.deliveryAddress, 500) || `${toLoc.name} Delivery Address`;
    const notes = clampString(data.notes, 1000);

    const isStaff = currentUser.role === 'admin' || currentUser.role === 'team';
    const initialStatus: ParcelStatus = isStaff ? 'ordered' : 'pending_approval';
    const safeFare = computeAuthoritativeFare(parcelType, weightCategory, calculatedFare);
    const nowIso = new Date().toISOString();
    const scheduledDeliveryDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const deliverySlot = 'Tomorrow 6:30-8:30 AM';
    const initialNote = isStaff
      ? 'Parcel order created and approved by logistics team. Scheduled for corridor dispatch.'
      : `Parcel order request registered online by ${clampString(senderName, 80)}. Awaiting admin confirmation.`;

    let trackingId = '';
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateTrackingCode();
      try {
        const existingSnap = await getDoc(doc(db, 'parcel_tracking', candidate));
        if (!existingSnap.exists()) {
          trackingId = candidate;
          break;
        }
      } catch {
        trackingId = candidate;
        break;
      }
    }
    if (!trackingId) {
      trackingId = `JC-${Date.now().toString().slice(-6)}`;
    }

    const newParcel: ParcelItem = stripUndefined<ParcelItem>({
      id: trackingId,
      userId: fbUser.uid,
      senderName,
      senderPhone,
      senderEmail: fbUser.email ? clampString(fbUser.email, 200) : undefined,
      senderBusiness: currentUser.businessName
        ? clampString(currentUser.businessName, 200)
        : undefined,
      pickupAddress,
      fromLocationId: fromLoc.id,
      fromCity: fromLoc.name,
      toLocationId: toLoc.id,
      toCity: toLoc.name,
      receiverName,
      receiverPhone,
      deliveryAddress,
      parcelType,
      weightCategory,
      notes: notes || undefined,
      fare: safeFare,
      paymentMode: 'cash_on_delivery',
      paymentStatus: 'pending',
      status: initialStatus,
      createdAt: nowIso,
      scheduledDeliveryDate,
      deliverySlot,
      history: [
        {
          status: initialStatus,
          timestamp: nowIso,
          location: fromLoc.name,
          note: initialNote,
        },
      ],
    });

    const trackingSummary = buildTrackingSummary(newParcel);

    const batch = writeBatch(db);
    batch.set(doc(db, 'parcels', trackingId), newParcel);
    batch.set(doc(db, 'parcel_tracking', trackingId), trackingSummary);

    try {
      await batch.commit();
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.WRITE, `parcels/${trackingId}`);
      }
      throw new Error('Could not save your parcel booking right now. Please try again.');
    }

    setParcels((prev) => [newParcel, ...prev.filter((p) => p.id !== newParcel.id)]);

    // Auto-populate default phone & address for returning convenience if empty
    const profilePatch: Record<string, string> = {};
    if (!currentUser.phone && senderPhone) {
      profilePatch.phone = senderPhone;
    }
    if (!currentUser.defaultAddress && pickupAddress) {
      profilePatch.defaultAddress = pickupAddress;
    }
    if (Object.keys(profilePatch).length > 0) {
      void updateDoc(doc(db, 'users', currentUser.id), profilePatch)
        .then(() => {
          setCurrentUser((prev) => (prev ? { ...prev, ...profilePatch } : prev));
        })
        .catch(() => {
          // Non-fatal convenience profile save
        });
    }

    return newParcel;
  };

  const updateParcelStatus = async (
    parcelId: string,
    newStatus: ParcelStatus,
    note?: string
  ) => {
    if (!auth.currentUser || !currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'team')) {
      throw new Error('Staff authentication required to update parcel status.');
    }

    const cleanId = normalizeTrackingId(parcelId);
    const parcelRef = doc(db, 'parcels', cleanId);
    const trackingRef = doc(db, 'parcel_tracking', cleanId);

    const existingLocal = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId);
    let targetParcel = existingLocal || null;
    if (!targetParcel) {
      const snap = await getDoc(parcelRef);
      if (snap.exists()) {
        targetParcel = snap.data() as ParcelItem;
      }
    }
    if (!targetParcel) {
      throw new Error('Parcel record not found.');
    }

    const isFinished = newStatus === 'shipped' || newStatus === 'delivered';
    const nextPaymentStatus: 'pending' | 'collected' = isFinished
      ? 'collected'
      : targetParcel.paymentStatus;
    const location =
      newStatus === 'shipped' || newStatus === 'delivered' || newStatus === 'arrived_partur'
        ? targetParcel.toCity
        : targetParcel.fromCity;
    const resolvedNote =
      clampString(note, 500) ||
      DEFAULT_STATUS_NOTES[newStatus] ||
      `Status updated to ${newStatus.replace(/_/g, ' ')}.`;

    const nextHistory: ParcelStatusHistory[] = [
      ...(targetParcel.history || []),
      {
        status: newStatus,
        timestamp: new Date().toISOString(),
        location,
        note: resolvedNote,
      },
    ].slice(-100);

    const updatedParcel: ParcelItem = {
      ...targetParcel,
      status: newStatus,
      paymentStatus: nextPaymentStatus,
      history: nextHistory,
    };

    const batch = writeBatch(db);
    batch.update(parcelRef, {
      status: updatedParcel.status,
      paymentStatus: updatedParcel.paymentStatus,
      history: updatedParcel.history,
    });
    batch.set(trackingRef, buildTrackingSummary(updatedParcel));

    try {
      await batch.commit();
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.UPDATE, `parcels/${cleanId}`);
      }
      throw new Error('Could not update parcel status. Please try again.');
    }

    setParcels((prev) => prev.map((p) => (p.id === updatedParcel.id ? updatedParcel : p)));
  };

  const approveParcelOrder = async (parcelId: string) => {
    await updateParcelStatus(
      parcelId,
      'ordered',
      'Admin approved parcel order request. Corridor dispatch confirmed.'
    );
  };

  const markParcelPicked = async (parcelId: string) => {
    await updateParcelStatus(
      parcelId,
      'picked',
      'Transporter has received the parcel in Mahindra Maxximo MH21 V 6370.'
    );
  };

  const markParcelShipped = async (parcelId: string) => {
    await updateParcelStatus(
      parcelId,
      'shipped',
      'Parcel delivered safely to receiver. Handover complete.'
    );
  };

  const updateParcelPayment = async (
    parcelId: string,
    paymentStatus: 'pending' | 'collected'
  ) => {
    if (!auth.currentUser || !currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'team')) {
      throw new Error('Staff authentication required to update payment status.');
    }

    const cleanId = normalizeTrackingId(parcelId);
    const parcelRef = doc(db, 'parcels', cleanId);
    const trackingRef = doc(db, 'parcel_tracking', cleanId);

    let targetParcel = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId) || null;
    if (!targetParcel) {
      const snap = await getDoc(parcelRef);
      if (snap.exists()) {
        targetParcel = snap.data() as ParcelItem;
      }
    }
    if (!targetParcel) {
      throw new Error('Parcel record not found.');
    }

    const updatedParcel: ParcelItem = {
      ...targetParcel,
      paymentStatus,
    };

    const batch = writeBatch(db);
    batch.update(parcelRef, { paymentStatus });
    batch.set(trackingRef, buildTrackingSummary(updatedParcel));

    try {
      await batch.commit();
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.UPDATE, `parcels/${cleanId}`);
      }
      throw new Error('Could not update payment status. Please try again.');
    }

    setParcels((prev) => prev.map((p) => (p.id === updatedParcel.id ? updatedParcel : p)));
  };

  const deleteParcel = async (parcelId: string) => {
    if (!auth.currentUser || currentUser?.role !== 'admin') {
      throw new Error('Only a verified administrator can delete parcel records.');
    }

    const cleanId = normalizeTrackingId(parcelId);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'parcels', cleanId));
    batch.delete(doc(db, 'parcel_tracking', cleanId));

    try {
      await batch.commit();
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.DELETE, `parcels/${cleanId}`);
      }
      throw new Error('Could not delete parcel record.');
    }

    setParcels((prev) => prev.filter((p) => p.id.toUpperCase() !== cleanId));
  };

  const bulkApproveOrders = async (parcelIds: string[]) => {
    for (const id of parcelIds) {
      await approveParcelOrder(id);
    }
  };

  const bulkMarkPicked = async (parcelIds: string[]) => {
    for (const id of parcelIds) {
      await markParcelPicked(id);
    }
  };

  const listAllUsers = useCallback(async (): Promise<UserProfile[]> => {
    if (!auth.currentUser || currentUser?.role !== 'admin') {
      throw new Error('Only verified administrators can view registered accounts.');
    }
    try {
      const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => d.data() as UserProfile);
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
      throw new Error('Could not load registered accounts right now.');
    }
  }, [currentUser?.role]);

  const updateUserRole = useCallback(
    async (targetUid: string, nextRole: UserRole): Promise<UserProfile> => {
      if (!auth.currentUser || currentUser?.role !== 'admin') {
        throw new Error('Only verified administrators can update user roles.');
      }
      if (targetUid === currentUser.id) {
        throw new Error('Users cannot modify their own role or permissions.');
      }

      const userRef = doc(db, 'users', targetUid);
      try {
        await updateDoc(userRef, { role: nextRole });
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          throw new Error('Target account was not found.');
        }
        return snap.data() as UserProfile;
      } catch (err: any) {
        if (err?.code === 'permission-denied') {
          handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
        }
        throw new Error(err?.message || 'Could not update account role.');
      }
    },
    [currentUser?.id, currentUser?.role]
  );

  const getParcelById = useCallback((parcelId: string): ParcelItem | undefined => {
    const cleanId = normalizeTrackingId(parcelId);
    return parcelsRef.current.find(
      (p) => p.id.toUpperCase() === cleanId || p.id.toLowerCase() === parcelId.toLowerCase().trim()
    );
  }, []);

  const fetchParcelByTrackingId = useCallback(async (parcelId: string): Promise<ParcelItem | null> => {
    const cleanId = normalizeTrackingId(parcelId);
    if (!cleanId || !/^[A-Z0-9_-]{3,40}$/.test(cleanId)) return null;

    const local = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId);
    if (local) return local;

    if (auth.currentUser) {
      try {
        const snap = await getDoc(doc(db, 'parcels', cleanId));
        if (snap.exists()) {
          return snap.data() as ParcelItem;
        }
      } catch {
        // Non-owner authenticated viewer falls through cleanly to non-PII public lookup
      }
    }

    try {
      const summarySnap = await getDoc(doc(db, 'parcel_tracking', cleanId));
      if (summarySnap.exists()) {
        return mapTrackingSummaryToParcelItem(summarySnap.data());
      }
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        try {
          handleFirestoreError(err, OperationType.GET, `parcel_tracking/${cleanId}`);
        } catch {
          // Structured error logged
        }
      }
    }

    return null;
  }, []);

  const subscribeToParcel = useCallback(
    (parcelId: string, onUpdate: (parcel: ParcelItem | null) => void): (() => void) => {
      const cleanId = normalizeTrackingId(parcelId);
      if (!cleanId || !/^[A-Z0-9_-]{3,40}$/.test(cleanId)) {
        onUpdate(null);
        return () => {};
      }

      const local = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId);
      if (local) {
        onUpdate(local);
      }

      let active = true;
      let activeUnsub: (() => void) | null = null;

      const attachPublicSummaryListener = () => {
        if (!active) return;
        activeUnsub = onSnapshot(
          doc(db, 'parcel_tracking', cleanId),
          (snap) => {
            if (!active) return;
            if (snap.exists()) {
              onUpdate(mapTrackingSummaryToParcelItem(snap.data()));
            }
          },
          () => {
            // Keep existing view if listener closes cleanly
          }
        );
      };

      if (auth.currentUser) {
        activeUnsub = onSnapshot(
          doc(db, 'parcels', cleanId),
          (snap) => {
            if (!active) return;
            if (snap.exists()) {
              onUpdate(snap.data() as ParcelItem);
            } else {
              if (activeUnsub) activeUnsub();
              attachPublicSummaryListener();
            }
          },
          () => {
            // Non-owner falls back automatically to non-PII public tracking projection
            if (activeUnsub) activeUnsub();
            attachPublicSummaryListener();
          }
        );
      } else {
        attachPublicSummaryListener();
      }

      return () => {
        active = false;
        if (activeUnsub) activeUnsub();
      };
    },
    []
  );

  const userParcels = React.useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin' || currentUser.role === 'team') return parcels;

    const cleanUserPhone = currentUser.phone ? currentUser.phone.replace(/\D/g, '').slice(-10) : '';
    const cleanUserEmail = currentUser.email ? currentUser.email.toLowerCase().trim() : '';

    return parcels.filter((p) => {
      if (p.userId === currentUser.id) return true;
      if (cleanUserEmail && p.senderEmail && p.senderEmail.toLowerCase().trim() === cleanUserEmail) {
        return true;
      }
      if (cleanUserEmail && p.receiverEmail && p.receiverEmail.toLowerCase().trim() === cleanUserEmail) {
        return true;
      }
      if (cleanUserPhone) {
        const cleanSender = p.senderPhone ? p.senderPhone.replace(/\D/g, '').slice(-10) : '';
        const cleanReceiver = p.receiverPhone ? p.receiverPhone.replace(/\D/g, '').slice(-10) : '';
        if (cleanSender && cleanSender === cleanUserPhone) return true;
        if (cleanReceiver && cleanReceiver === cleanUserPhone) return true;
      }
      return false;
    });
  }, [currentUser, parcels]);

  const getClientReports = useCallback(
    (timeframe: 'this_month' | 'past_6_months' | 'yearly' | 'all_time'): ClientReportSummary => {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();

      let filtered = userParcels;
      let label = 'All-Time Deliveries';

      if (timeframe === 'this_month') {
        const startOfMonth = new Date(currentYear, currentMonth, 1).getTime();
        filtered = userParcels.filter((p) => new Date(p.createdAt).getTime() >= startOfMonth);
        label = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
      } else if (timeframe === 'past_6_months') {
        const sixMonthsAgo = new Date(currentYear, currentMonth - 5, 1).getTime();
        filtered = userParcels.filter((p) => new Date(p.createdAt).getTime() >= sixMonthsAgo);
        label = 'Past 6 Months Corridor Activity';
      } else if (timeframe === 'yearly') {
        const startOfYear = new Date(currentYear, 0, 1).getTime();
        filtered = userParcels.filter((p) => new Date(p.createdAt).getTime() >= startOfYear);
        label = `Year ${currentYear} Annual Summary`;
      }

      const totalOrders = filtered.length;
      const totalSpend = filtered.reduce((sum, p) => sum + (p.fare || 0), 0);

      let orderedCount = 0;
      let pickedCount = 0;
      let shippedCount = 0;

      filtered.forEach((p) => {
        const phase = getCanonicalPhase(p.status);
        if (phase === 'shipped') shippedCount++;
        else if (phase === 'picked') pickedCount++;
        else orderedCount++;
      });

      const monthsCount = timeframe === 'this_month' ? 1 : timeframe === 'past_6_months' ? 6 : 12;
      const trendMap = new Map<string, ClientMonthlyStat>();

      for (let i = monthsCount - 1; i >= 0; i--) {
        const d = new Date(currentYear, currentMonth - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthLabel = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
        trendMap.set(key, {
          monthKey: key,
          monthLabel,
          orderCount: 0,
          totalSpend: 0,
          ordered: 0,
          picked: 0,
          shipped: 0,
        });
      }

      filtered.forEach((p) => {
        const d = new Date(p.createdAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const stat = trendMap.get(key);
        if (stat) {
          stat.orderCount++;
          stat.totalSpend += p.fare || 0;
          const phase = getCanonicalPhase(p.status);
          if (phase === 'shipped') stat.shipped++;
          else if (phase === 'picked') stat.picked++;
          else stat.ordered++;
        }
      });

      return {
        timeframe,
        timeframeLabel: label,
        totalOrders,
        totalSpend,
        orderedCount,
        pickedCount,
        shippedCount,
        monthlyTrend: Array.from(trendMap.values()),
        ordersInPeriod: filtered,
      };
    },
    [userParcels]
  );

  const analytics = React.useMemo<AnalyticsSummary>(() => {
    const totalParcels = parcels.length;
    const activeParcels = parcels.filter(
      (p) => p.status !== 'delivered' && p.status !== 'shipped'
    ).length;
    const deliveredParcels = parcels.filter(
      (p) => p.status === 'delivered' || p.status === 'shipped'
    ).length;

    const totalRevenue = parcels.reduce((sum, p) => sum + (p.fare || 0), 0);
    const revenueCollected = parcels
      .filter((p) => p.paymentStatus === 'collected')
      .reduce((sum, p) => sum + (p.fare || 0), 0);
    const revenuePending = totalRevenue - revenueCollected;
    const averageFare = totalParcels > 0 ? Math.round(totalRevenue / totalParcels) : 75;

    const routeMap = new Map<string, { count: number; revenue: number }>();
    parcels.forEach((p) => {
      const key = `${p.fromCity} ➔ ${p.toCity}`;
      const existing = routeMap.get(key) || { count: 0, revenue: 0 };
      routeMap.set(key, { count: existing.count + 1, revenue: existing.revenue + (p.fare || 0) });
    });
    const routeBreakdown = Array.from(routeMap.entries()).map(([route, val]) => ({
      route,
      count: val.count,
      revenue: val.revenue,
    }));

    const catMap = new Map<string, number>();
    parcels.forEach((p) => {
      let cat = 'General / Documents';
      const type = (p.parcelType || '').toLowerCase();
      if (
        type.includes('textil') ||
        type.includes('cloth') ||
        type.includes('saree') ||
        type.includes('garment')
      ) {
        cat = 'Textiles & Garments';
      } else if (type.includes('pharma') || type.includes('medic')) {
        cat = 'Pharma & Medical';
      } else if (
        type.includes('auto') ||
        type.includes('tractor') ||
        type.includes('bearing') ||
        type.includes('part')
      ) {
        cat = 'Auto Parts & Hardware';
      } else if (type.includes('legal') || type.includes('document')) {
        cat = 'Legal & Papers';
      }
      catMap.set(cat, (catMap.get(cat) || 0) + 1);
    });
    const categoryBreakdown = Array.from(catMap.entries()).map(([category, count]) => ({
      category,
      count,
      percentage: totalParcels > 0 ? Math.round((count / totalParcels) * 100) : 0,
    }));

    const statusBreakdown: Record<ParcelStatus, number> = {
      pending_approval: 0,
      ordered: 0,
      picked: 0,
      shipped: 0,
      pickup_scheduled: 0,
      picked_up: 0,
      in_transit: 0,
      arrived_partur: 0,
      out_for_delivery: 0,
      delivered: 0,
    };
    parcels.forEach((p) => {
      if (p.status in statusBreakdown) {
        statusBreakdown[p.status] = (statusBreakdown[p.status] || 0) + 1;
      }
    });

    return {
      totalParcels,
      activeParcels,
      deliveredParcels,
      totalRevenue,
      averageFare,
      revenueCollected,
      revenuePending,
      onTimeRatePercent: 100,
      routeBreakdown,
      categoryBreakdown,
      statusBreakdown,
    };
  }, [parcels]);

  const authorizedWorkspaces = React.useMemo<WorkspaceId[]>(() => {
    if (!currentUser) return [];
    return resolveAuthorizedWorkspaces(currentUser.role);
  }, [currentUser]);

  return (
    <AuthParcelContext.Provider
      value={{
        currentUser,
        authorizedWorkspaces,
        authLoading,
        parcelsLoaded,
        parcels,
        userParcels,
        analytics,
        signInWithGoogle,
        signInWithEmail,
        signInAsDemoAdmin,
        signUpWithEmail,
        sendPasswordReset,
        logout,
        updateUserProfile,
        createParcelBooking,
        updateParcelStatus,
        approveParcelOrder,
        markParcelPicked,
        markParcelShipped,
        updateParcelPayment,
        deleteParcel,
        bulkApproveOrders,
        bulkMarkPicked,
        refreshParcels,
        listAllUsers,
        updateUserRole,
        getClientReports,
        getParcelById,
        fetchParcelByTrackingId,
        subscribeToParcel,
      }}
    >
      {children}
    </AuthParcelContext.Provider>
  );
};

export const useAuthParcel = () => {
  const context = useContext(AuthParcelContext);
  if (!context) {
    throw new Error('useAuthParcel must be used within an AuthParcelProvider');
  }
  return context;
};
