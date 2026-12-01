import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  UserProfile,
  ParcelItem,
  ParcelStatus,
  AnalyticsSummary,
  PickupFormData,
  TrackingPhase,
  ClientMonthlyStat,
  ClientReportSummary,
  UserRole,
} from '../types';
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
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  deleteDoc,
} from '../lib/firebase';
import {
  apiSyncMe,
  apiUpdateMe,
  apiListParcels,
  apiTrackParcel,
  apiCreateParcel,
  apiUpdateParcelStatus,
  apiUpdateParcelPayment,
  apiDeleteParcel,
} from '../lib/api';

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

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as T;
}

function clampString(value: string | undefined, maxLen: number): string {
  return (value || '').trim().slice(0, maxLen);
}

interface AuthParcelContextType {
  currentUser: UserProfile | null;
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

const ADMIN_EMAILS = ['joshiakash1712@gmail.com', 'joshiakash1209@gmail.com'];

async function syncUserToFirestoreBestEffort(profile: UserProfile): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.id) return;
  try {
    const userRef = doc(db, 'users', profile.id);
    const snap = await getDoc(userRef);
    const firestorePayload = stripUndefined({
      id: profile.id,
      name: clampString(profile.name, 120) || 'Merchant',
      email: profile.email ? clampString(profile.email, 200) : undefined,
      phone: clampString(profile.phone, 30),
      businessName: clampString(profile.businessName, 200),
      city: clampString(profile.city, 100) || 'Jalna',
      defaultAddress: clampString(profile.defaultAddress, 500),
      role: profile.role as UserRole,
      avatarUrl: profile.avatarUrl ? clampString(profile.avatarUrl, 1000) : undefined,
      createdAt: profile.createdAt || new Date().toISOString(),
    });

    if (!snap.exists()) {
      await setDoc(userRef, firestorePayload);
    } else {
      const { id: _id, createdAt: _createdAt, role: _role, ...mutableFields } = firestorePayload;
      await updateDoc(userRef, mutableFields);
    }
  } catch {
    // Firestore mirror is best-effort; PostgreSQL remains authoritative
  }
}

async function syncParcelToFirestoreBestEffort(
  parcel: ParcelItem,
  action: 'create' | 'update' | 'delete'
): Promise<void> {
  if (!auth.currentUser) return;
  try {
    const parcelRef = doc(db, 'parcels', parcel.id);
    if (action === 'delete') {
      await deleteDoc(parcelRef);
      return;
    }

    const cleanParcel = stripUndefined({
      id: parcel.id,
      userId: parcel.userId,
      senderName: parcel.senderName,
      senderPhone: parcel.senderPhone,
      senderEmail: parcel.senderEmail,
      senderBusiness: parcel.senderBusiness,
      pickupAddress: parcel.pickupAddress,
      fromLocationId: parcel.fromLocationId,
      fromCity: parcel.fromCity,
      toLocationId: parcel.toLocationId,
      toCity: parcel.toCity,
      receiverName: parcel.receiverName,
      receiverPhone: parcel.receiverPhone,
      receiverEmail: parcel.receiverEmail,
      deliveryAddress: parcel.deliveryAddress,
      parcelType: parcel.parcelType,
      weightCategory: parcel.weightCategory,
      notes: parcel.notes,
      fare: parcel.fare,
      paymentMode: parcel.paymentMode,
      paymentStatus: parcel.paymentStatus,
      status: parcel.status,
      createdAt: parcel.createdAt,
      scheduledDeliveryDate: parcel.scheduledDeliveryDate,
      deliverySlot: parcel.deliverySlot,
      history: parcel.history,
    });

    if (action === 'create') {
      await setDoc(parcelRef, cleanParcel);
    } else {
      const snap = await getDoc(parcelRef);
      if (snap.exists()) {
        await updateDoc(parcelRef, {
          status: cleanParcel.status,
          paymentStatus: cleanParcel.paymentStatus,
          history: cleanParcel.history,
        });
      } else {
        await setDoc(parcelRef, cleanParcel);
      }
    }
  } catch {
    // Firestore mirror is best-effort; PostgreSQL remains authoritative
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

  useEffect(() => {
    try {
      localStorage.removeItem('jc_active_user_v2');
      localStorage.removeItem('jc_parcels_v2');
      localStorage.removeItem('jc_users_v2');
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const syncSignedInProfile = useCallback(async (retries = 1): Promise<UserProfile> => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const profile = await apiSyncMe();
        setCurrentUser(profile);
        void syncUserToFirestoreBestEffort(profile);
        return profile;
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
      }
    }
    throw lastError;
  }, []);

  // Listen to Firebase Auth state changes and synchronize with backend account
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
        await syncSignedInProfile(1);
      } catch (err) {
        console.warn('Account sync fallback used:', err);
        const isVerifiedOwner = Boolean(
          fbUser.emailVerified &&
            fbUser.email &&
            ADMIN_EMAILS.includes(fbUser.email.toLowerCase().trim())
        );

        let fallbackProfile: UserProfile = {
          id: fbUser.uid,
          name: clampString(fbUser.displayName || fbUser.email?.split('@')[0] || 'Merchant', 120) || 'Merchant',
          email: fbUser.email || undefined,
          phone: fbUser.phoneNumber || '',
          businessName: '',
          city: 'Jalna',
          defaultAddress: '',
          role: isVerifiedOwner ? 'admin' : 'customer',
          avatarUrl: fbUser.photoURL || undefined,
          createdAt: new Date().toISOString(),
        };

        try {
          const snap = await getDoc(doc(db, 'users', fbUser.uid));
          if (snap.exists()) {
            fallbackProfile = snap.data() as UserProfile;
          }
        } catch {
          // Ignore Firestore fallback error
        }

        setCurrentUser(fallbackProfile);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, [syncSignedInProfile]);

  const refreshParcels = useCallback(async () => {
    if (!auth.currentUser || !currentUser) return;
    try {
      const loaded = await apiListParcels();
      setParcels(loaded);
      setParcelsLoaded(true);
    } catch (err) {
      console.warn('Could not refresh parcels from API:', err);
      setParcelsLoaded(true);
    }
  }, [currentUser]);

  // Load authoritative parcels and keep live sync via Firestore trigger + visibility polling
  useEffect(() => {
    if (!currentUser || !auth.currentUser) {
      setParcels([]);
      setParcelsLoaded(false);
      return;
    }

    let isActive = true;
    setParcelsLoaded(false);

    const loadFromApi = async () => {
      try {
        const loaded = await apiListParcels();
        if (isActive) {
          setParcels(loaded);
          setParcelsLoaded(true);
        }
      } catch (err) {
        console.warn('API parcel fetch notice:', err);
        if (isActive) {
          setParcelsLoaded(true);
        }
      }
    };

    void loadFromApi();

    let unsubscribeSnapshot: (() => void) | null = null;
    try {
      const parcelsCol = collection(db, 'parcels');
      const q =
        currentUser.role === 'admin' || currentUser.role === 'team'
          ? query(parcelsCol, orderBy('createdAt', 'desc'))
          : query(parcelsCol, where('userId', '==', auth.currentUser.uid));

      unsubscribeSnapshot = onSnapshot(
        q,
        () => {
          void loadFromApi();
        },
        () => {
          // Ignore Firestore listener notice; API polling continues cleanly
        }
      );
    } catch {
      // Ignore Firestore attachment failures
    }

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadFromApi();
      }
    }, 15000);

    return () => {
      isActive = false;
      window.clearInterval(pollTimer);
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, [currentUser?.id, currentUser?.role]);

  const signInWithGoogle = async (): Promise<UserProfile | null> => {
    const result = await signInWithPopup(auth, googleProvider);
    await result.user.getIdToken();
    const profile = await syncSignedInProfile(1);
    return profile;
  };

  const signInWithEmail = async (email: string, pass: string): Promise<UserProfile | null> => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    await cred.user.getIdToken();
    const profile = await syncSignedInProfile(1);
    return profile;
  };

  const signUpWithEmail = async (
    email: string,
    pass: string,
    name: string,
    phone = '',
    businessName = ''
  ): Promise<UserProfile | null> => {
    suppressAuthSyncRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      const cleanName = clampString(name, 120) || 'Merchant';
      await updateProfile(cred.user, { displayName: cleanName });
      await cred.user.getIdToken(true);

      await apiSyncMe();
      const updatedProfile = await apiUpdateMe({
        name: cleanName,
        phone: clampString(phone, 30),
        businessName: clampString(businessName, 200),
      });

      setCurrentUser(updatedProfile);
      setAuthLoading(false);
      void syncUserToFirestoreBestEffort(updatedProfile);
      return updatedProfile;
    } finally {
      suppressAuthSyncRef.current = false;
    }
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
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
      name: mutable.name !== undefined ? clampString(mutable.name, 120) : undefined,
      email: mutable.email !== undefined ? clampString(mutable.email, 200) : undefined,
      phone: mutable.phone !== undefined ? clampString(mutable.phone, 30) : undefined,
      businessName:
        mutable.businessName !== undefined ? clampString(mutable.businessName, 200) : undefined,
      city: mutable.city !== undefined ? clampString(mutable.city, 100) : undefined,
      defaultAddress:
        mutable.defaultAddress !== undefined ? clampString(mutable.defaultAddress, 500) : undefined,
      avatarUrl: mutable.avatarUrl !== undefined ? clampString(mutable.avatarUrl, 1000) : undefined,
    });

    if (Object.keys(sanitized).length === 0) return;

    const updated = await apiUpdateMe(sanitized);
    setCurrentUser(updated);
    void syncUserToFirestoreBestEffort(updated);
  };

  const createParcelBooking = async (
    data: PickupFormData,
    calculatedFare = 75
  ): Promise<ParcelItem> => {
    if (!auth.currentUser || !currentUser) {
      throw new Error('AUTH_REQUIRED');
    }

    const created = await apiCreateParcel({
      ...data,
      fare: Math.max(0, Math.min(Number(calculatedFare) || 75, 50000)),
    });

    setParcels((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);

    // Auto-populate default phone & address for returning convenience if empty
    const profilePatch: Partial<UserProfile> = {};
    if (!currentUser.phone && data.senderPhone?.trim()) {
      profilePatch.phone = clampString(data.senderPhone, 30);
    }
    if (!currentUser.defaultAddress && data.pickupAddress?.trim()) {
      profilePatch.defaultAddress = clampString(data.pickupAddress, 500);
    }
    if (Object.keys(profilePatch).length > 0) {
      void apiUpdateMe(profilePatch)
        .then((updatedUser) => {
          setCurrentUser(updatedUser);
          void syncUserToFirestoreBestEffort(updatedUser);
        })
        .catch(() => {
          // Non-fatal preference save
        });
    }

    void syncParcelToFirestoreBestEffort(created, 'create');
    return created;
  };

  const updateParcelStatus = async (
    parcelId: string,
    newStatus: ParcelStatus,
    note?: string
  ) => {
    if (!auth.currentUser || !currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'team')) {
      throw new Error('Staff authentication required to update parcel status.');
    }

    const updated = await apiUpdateParcelStatus(parcelId, newStatus, note);
    setParcels((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    void syncParcelToFirestoreBestEffort(updated, 'update');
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

    const updated = await apiUpdateParcelPayment(parcelId, paymentStatus);
    setParcels((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    void syncParcelToFirestoreBestEffort(updated, 'update');
  };

  const deleteParcel = async (parcelId: string) => {
    if (!auth.currentUser || currentUser?.role !== 'admin') {
      throw new Error('Only a verified administrator can delete parcel records.');
    }

    await apiDeleteParcel(parcelId);
    setParcels((prev) => prev.filter((p) => p.id !== parcelId));
    void syncParcelToFirestoreBestEffort({ id: parcelId } as ParcelItem, 'delete');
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

  const getParcelById = useCallback((parcelId: string): ParcelItem | undefined => {
    return parcelsRef.current.find(
      (p) => p.id.toLowerCase() === parcelId.toLowerCase().trim()
    );
  }, []);

  const fetchParcelByTrackingId = useCallback(async (parcelId: string): Promise<ParcelItem | null> => {
    const cleanId = parcelId.trim().toUpperCase();
    if (!cleanId) return null;

    const local = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId);
    if (local) return local;

    try {
      const apiParcel = await apiTrackParcel(cleanId);
      if (apiParcel) return apiParcel;
    } catch (err) {
      console.warn('Tracking API lookup notice:', err);
    }

    if (auth.currentUser) {
      try {
        const snap = await getDoc(doc(db, 'parcels', cleanId));
        if (snap.exists()) {
          return snap.data() as ParcelItem;
        }
      } catch {
        // Ignore Firestore fallback error
      }
    }

    return null;
  }, []);

  const subscribeToParcel = useCallback(
    (parcelId: string, onUpdate: (parcel: ParcelItem | null) => void): (() => void) => {
      const cleanId = parcelId.trim().toUpperCase();
      if (!cleanId) {
        onUpdate(null);
        return () => {};
      }

      let active = true;

      const fetchLatest = async () => {
        try {
          const remote = await apiTrackParcel(cleanId);
          if (active && remote) {
            onUpdate(remote);
          }
        } catch {
          const localFallback = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId);
          if (active && localFallback) {
            onUpdate(localFallback);
          }
        }
      };

      const local = parcelsRef.current.find((p) => p.id.toUpperCase() === cleanId);
      if (local) {
        onUpdate(local);
      }

      const pollId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void fetchLatest();
        }
      }, 10000);

      let unsubscribeSnapshot: (() => void) | null = null;
      if (auth.currentUser) {
        try {
          unsubscribeSnapshot = onSnapshot(
            doc(db, 'parcels', cleanId),
            () => {
              void fetchLatest();
            },
            () => {
              // Ignore Firestore listener permission/offline notice
            }
          );
        } catch {
          // Ignore listener attachment errors
        }
      }

      return () => {
        active = false;
        window.clearInterval(pollId);
        if (unsubscribeSnapshot) unsubscribeSnapshot();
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

  return (
    <AuthParcelContext.Provider
      value={{
        currentUser,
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
