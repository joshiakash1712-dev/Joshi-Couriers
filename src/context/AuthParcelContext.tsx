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
  doc,
  onSnapshot,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  OperationType,
  handleFirestoreError,
  FirebaseUser,
} from '../lib/firebase';
import {
  apiSyncMe,
  apiUpdateMe,
  apiRegisterProfile,
  apiListParcels,
  apiTrackParcel,
  apiCreateParcel,
  apiUpdateParcelStatus,
  apiUpdateParcelPayment,
  apiDeleteParcel,
  apiAdminListUsers,
  apiAdminUpdateUserRole,
  apiApproveParcel,
} from '../lib/api';
import {
  clampString,
  computeAuthoritativeFare,
  getCanonicalPhase,
  mapTrackingSummaryToParcelItem,
  normalizeTrackingId,
  stripUndefined,
} from '../utils/parcelLogic';

export { getCanonicalPhase, normalizeTrackingId };

const ADMIN_EMAILS = ['joshiakash1712@gmail.com', 'joshiakash1209@gmail.com'];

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
  signUpWithEmail: (
    email: string,
    pass: string,
    name: string,
    phone?: string,
    businessName?: string,
    accountType?: AccountType,
    accountStatus?: AccountStatus,
    businessCategory?: string,
    businessAddress?: string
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

function buildVerifiedFallbackProfile(
  fbUser: FirebaseUser,
  overrides?: Partial<UserProfile>
): UserProfile {
  const isVerifiedOwner = isVerifiedAdminFirebaseUser(fbUser);
  return {
    id: fbUser.uid,
    name:
      clampString(overrides?.name || fbUser.displayName || fbUser.email?.split('@')[0], 120) ||
      'Merchant',
    email: fbUser.email || undefined,
    phone: clampString(overrides?.phone ?? fbUser.phoneNumber, 30),
    businessName: clampString(overrides?.businessName, 200) || '',
    businessAddress: clampString(overrides?.businessAddress, 500) || undefined,
    businessCategory: clampString(overrides?.businessCategory, 100) || undefined,
    city: 'Jalna',
    defaultAddress: clampString(overrides?.businessAddress, 500) || '',
    role: isVerifiedOwner ? 'admin' : 'customer',
    accountType: overrides?.accountType === 'business' ? 'business' : 'personal',
    accountStatus: overrides?.accountStatus || 'active',
    avatarUrl: fbUser.photoURL || undefined,
    createdAt: new Date().toISOString(),
  };
}

async function syncUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  try {
    return await apiSyncMe();
  } catch (err: any) {
    if (err?.status === 401 || err?.status === 403 || err?.message === 'AUTH_REQUIRED') {
      throw err;
    }
    console.warn('Firestore profile sync unavailable, using verified Firebase profile:', err);
    return buildVerifiedFallbackProfile(fbUser);
  }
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

      try {
        const profile = await syncUserProfile(fbUser);
        setCurrentUser(profile);
      } catch (err) {
        console.error('Could not load user profile:', err);
        setCurrentUser(buildVerifiedFallbackProfile(fbUser));
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const fetchParcelsOnce = useCallback(async (): Promise<ParcelItem[]> => {
    return apiListParcels();
  }, []);

  const refreshParcels = useCallback(async () => {
    if (!auth.currentUser || !currentUser) return;
    try {
      const loaded = await fetchParcelsOnce();
      setParcels(loaded);
      setParcelsLoaded(true);
    } catch (err) {
      console.warn('Failed to refresh parcels:', err);
      setParcelsLoaded(true);
    }
  }, [currentUser]);

  // Load parcels on mount when user is authenticated
  useEffect(() => {
    if (currentUser && auth.currentUser) {
      refreshParcels();
    } else {
      setParcels([]);
      setParcelsLoaded(false);
    }
  }, [currentUser, refreshParcels]);

  const signInWithGoogle = async (): Promise<UserProfile | null> => {
    if (googleSignInPromiseRef.current) {
      return googleSignInPromiseRef.current;
    }

    const run = (async () => {
      suppressAuthSyncRef.current = true;
      try {
        const result = await signInWithPopup(auth, googleProvider);
        const profile = await syncUserProfile(result.user);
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
      const profile = await syncUserProfile(cred.user);
      setCurrentUser(profile);
      setAuthLoading(false);
      return profile;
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

      let profile: UserProfile;
      try {
        profile = await apiRegisterProfile({
          name: cleanName,
          phone: clampString(phone, 30),
          businessName: clampString(businessName, 200),
          accountType,
          businessCategory: clampString(businessCategory, 100) || undefined,
          businessAddress: clampString(businessAddress, 500) || undefined,
        });
      } catch (err: any) {
        if (err?.status === 401 || err?.status === 403 || err?.message === 'AUTH_REQUIRED') {
          throw err;
        }
        console.warn('Firestore registration sync unavailable, using verified Firebase profile:', err);
        profile = buildVerifiedFallbackProfile(cred.user, {
          name: cleanName,
          phone,
          businessName,
          accountType,
          accountStatus,
          businessCategory,
          businessAddress,
        });
      }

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
      businessAddress:
        mutable.businessAddress !== undefined ? clampString(mutable.businessAddress, 500) : undefined,
      businessCategory:
        mutable.businessCategory !== undefined ? clampString(mutable.businessCategory, 100) : undefined,
      city: mutable.city !== undefined ? clampString(mutable.city, 100) || 'Jalna' : undefined,
      defaultAddress:
        mutable.defaultAddress !== undefined ? clampString(mutable.defaultAddress, 500) : undefined,
      avatarUrl: mutable.avatarUrl !== undefined ? clampString(mutable.avatarUrl, 1000) : undefined,
    });

    if (Object.keys(sanitized).length === 0) return;

    try {
      const updated = await apiUpdateMe(sanitized as Partial<UserProfile>);
      setCurrentUser(updated);
      return;
    } catch (err: any) {
      console.error('Could not update profile:', err);
      throw err;
    }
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
    if (!senderPhone || senderPhone.replace(/\D/g, '').length < 10) {
      throw new Error('A valid 10-digit sender phone or WhatsApp number is required.');
    }
    if (!pickupAddress) {
      throw new Error('Pickup address is required.');
    }

    const parcelType = clampString(data.parcelType, 150) || 'Documents / Legal Papers';
    const weightCategory = clampString(data.weightCategory, 100) || 'Under 1 kg (Light)';
    const receiverName = clampString(data.receiverName, 120) || `Receiver in ${toLoc.name}`;
    const receiverPhone = clampString(data.receiverPhone, 30);
    if (receiverPhone && receiverPhone.replace(/\D/g, '').length < 10) {
      throw new Error('Please enter a valid 10-digit receiver contact number.');
    }
    const deliveryAddress = clampString(data.deliveryAddress, 500) || `${toLoc.name} Delivery Address`;
    const notes = clampString(data.notes, 1000);

    const isStaff = currentUser.role === 'admin' || currentUser.role === 'team';
    const safeFare = computeAuthoritativeFare(parcelType, weightCategory, calculatedFare, isStaff);

    const createdParcel = await apiCreateParcel({
      fromLocationId: data.fromLocationId,
      toLocationId: data.toLocationId,
      senderName,
      senderPhone,
      pickupAddress,
      receiverName,
      receiverPhone,
      deliveryAddress,
      parcelType,
      weightCategory,
      notes: notes || undefined,
      fare: safeFare,
    });

    setParcels((prev) => [createdParcel, ...prev.filter((p) => p.id !== createdParcel.id)]);

    return createdParcel;
  };

  const updateParcelStatus = async (
    parcelId: string,
    newStatus: ParcelStatus,
    note?: string
  ) => {
    if (!auth.currentUser || !currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'team')) {
      throw new Error('Staff authentication required to update parcel status.');
    }

    const updatedParcel = await apiUpdateParcelStatus(parcelId, newStatus, note);

    setParcels((prev) => prev.map((p) => (p.id === updatedParcel.id ? updatedParcel : p)));
  };

  const approveParcelOrder = async (parcelId: string) => {
    const updatedParcel = await apiApproveParcel(parcelId, {
      collectionDate: undefined,
      fare: undefined,
    });
    setParcels((prev) => prev.map((p) => (p.id === updatedParcel.id ? updatedParcel : p)));
  };

  const updateParcelPayment = async (
    parcelId: string,
    paymentStatus: 'pending' | 'collected'
  ) => {
    if (!auth.currentUser || !currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'team')) {
      throw new Error('Staff authentication required to update payment status.');
    }

    const updatedParcel = await apiUpdateParcelPayment(parcelId, paymentStatus);

    setParcels((prev) => prev.map((p) => (p.id === updatedParcel.id ? updatedParcel : p)));
  };

  const markParcelPicked = async (parcelId: string) => {
    const updatedParcel = await apiUpdateParcelStatus(
      parcelId,
      'picked',
      'Parcel picked up by courier team.'
    );
    setParcels((prev) => prev.map((p) => (p.id === updatedParcel.id ? updatedParcel : p)));
  };

  const markParcelShipped = async (parcelId: string) => {
    const updatedParcel = await apiUpdateParcelStatus(
      parcelId,
      'shipped',
      'Parcel delivered safely at receiver.'
    );
    setParcels((prev) => prev.map((p) => (p.id === updatedParcel.id ? updatedParcel : p)));
  };

  const deleteParcel = async (parcelId: string) => {
    if (!auth.currentUser || currentUser?.role !== 'admin') {
      throw new Error('Only a verified administrator can delete parcel records.');
    }

    await apiDeleteParcel(parcelId);

    setParcels((prev) => prev.filter((p) => p.id.toUpperCase() !== parcelId.toUpperCase()));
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
    return apiAdminListUsers();
  }, [currentUser?.role]);

  const updateUserRole = useCallback(
    async (targetUid: string, nextRole: UserRole): Promise<UserProfile> => {
      if (!auth.currentUser || currentUser?.role !== 'admin') {
        throw new Error('Only verified administrators can update user roles.');
      }
      if (targetUid === currentUser.id) {
        throw new Error('Users cannot modify their own role or permissions.');
      }
      return apiAdminUpdateUserRole(targetUid, nextRole);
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
    return apiTrackParcel(parcelId);
  }, []);

  const subscribeToParcel = useCallback(
    (parcelId: string, onUpdate: (parcel: ParcelItem | null) => void): (() => void) => {
      const cleanId = normalizeTrackingId(parcelId);
      if (!cleanId || !/^[A-Z0-9_-]{3,40}$/.test(cleanId)) {
        onUpdate(null);
        return () => {};
      }

      // Check local cache first
      const local = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId);
      if (local) {
        onUpdate(local);
      }

      const trackingPath = `parcel_tracking/${cleanId}`;
      const unsubscribe = onSnapshot(
        doc(db, 'parcel_tracking', cleanId),
        (snap) => {
          if (snap.exists()) {
            onUpdate(mapTrackingSummaryToParcelItem(snap.data() as Record<string, unknown>));
          } else if (!local) {
            onUpdate(null);
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, trackingPath);
        }
      );

      return () => {
        unsubscribe();
      };
    },
    []
  );

  const userParcels = React.useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin' || currentUser.role === 'team') return parcels;

    const fbUser = auth.currentUser;
    const verifiedPhone = fbUser?.phoneNumber
      ? fbUser.phoneNumber.replace(/\D/g, '').slice(-10)
      : '';
    const verifiedEmail =
      fbUser?.emailVerified && currentUser.email
        ? currentUser.email.toLowerCase().trim()
        : '';

    return parcels.filter((p) => {
      if (p.userId === currentUser.id) return true;
      if (verifiedEmail && p.senderEmail && p.senderEmail.toLowerCase().trim() === verifiedEmail) {
        return true;
      }
      if (verifiedEmail && p.receiverEmail && p.receiverEmail.toLowerCase().trim() === verifiedEmail) {
        return true;
      }
      if (verifiedPhone) {
        const cleanSender = p.senderPhone ? p.senderPhone.replace(/\D/g, '').slice(-10) : '';
        const cleanReceiver = p.receiverPhone ? p.receiverPhone.replace(/\D/g, '').slice(-10) : '';
        if (cleanSender && cleanSender === verifiedPhone) return true;
        if (cleanReceiver && cleanReceiver === verifiedPhone) return true;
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
      const key = `${p.fromCity} to ${p.toCity}`;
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
