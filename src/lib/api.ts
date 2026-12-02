import { auth } from './firebase';
import type {
  ParcelItem,
  ParcelStatus,
  PickupFormData,
  UserProfile,
  UserRole,
  AccountType,
  AccountStatus,
  BusinessCategory,
  NewBusinessCategoryInput,
  SavedReceiver,
  NewSavedReceiverInput,
  FinancialTransaction,
  NewFinancialTransactionInput,
  DailyCollectionReport,
  MonthlyReport,
  VendorReport,
  ReceiverReport,
} from '../types';

async function getAuthHeaders(required = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  } else if (required) {
    throw new Error('AUTH_REQUIRED');
  }

  return headers;
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  let payload: any = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const message =
      (payload && typeof payload.error === 'string' && payload.error) ||
      `Request failed (${res.status})`;
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return payload as T;
}

export async function apiSyncMe(): Promise<UserProfile> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/auth/me', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ user: UserProfile }>(res);
  return data.user;
}

export async function apiUpdateMe(
  updates: Partial<UserProfile>
): Promise<UserProfile> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/auth/me', {
    method: 'PATCH',
    headers,
    body: JSON.stringify(updates),
  });
  const data = await parseApiResponse<{ user: UserProfile }>(res);
  return data.user;
}

export async function apiListParcels(): Promise<ParcelItem[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/parcels', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ parcels: ParcelItem[] }>(res);
  return data.parcels;
}

export async function apiTrackParcel(trackingId: string): Promise<ParcelItem | null> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(false);
  const res = await fetch(`/api/parcels/track/${cleanId}`, {
    method: 'GET',
    headers,
  });
  if (res.status === 404) {
    return null;
  }
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiCreateParcel(
  payload: PickupFormData & { trackingId?: string; fare?: number; receiverEmail?: string }
): Promise<ParcelItem> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/parcels', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiUpdateParcelStatus(
  trackingId: string,
  status: ParcelStatus,
  note?: string
): Promise<ParcelItem> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/parcels/${cleanId}/status`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ status, note }),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiUpdateParcelPayment(
  trackingId: string,
  paymentStatus: 'pending' | 'collected'
): Promise<ParcelItem> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/parcels/${cleanId}/payment`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ paymentStatus }),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiDeleteParcel(trackingId: string): Promise<void> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/parcels/${cleanId}`, {
    method: 'DELETE',
    headers,
  });
  await parseApiResponse<{ deleted: boolean }>(res);
}

export async function apiAdminListUsers(): Promise<UserProfile[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/admin/users', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ users: UserProfile[] }>(res);
  return data.users;
}

export async function apiAdminUpdateUserRole(
  uid: string,
  role: UserRole
): Promise<UserProfile> {
  const cleanUid = encodeURIComponent(uid.trim());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/admin/users/${cleanUid}/role`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ role }),
  });
  const data = await parseApiResponse<{ user: UserProfile }>(res);
  return data.user;
}

/* ======================== Business Categories ======================== */
export async function apiListBusinessCategories(): Promise<BusinessCategory[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/business/categories', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ categories: BusinessCategory[] }>(res);
  return data.categories;
}

export async function apiCreateBusinessCategory(
  input: NewBusinessCategoryInput
): Promise<BusinessCategory> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/business/categories', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseApiResponse<{ category: BusinessCategory }>(res);
  return data.category;
}

export async function apiUpdateBusinessCategory(
  id: number,
  updates: Partial<NewBusinessCategoryInput>
): Promise<BusinessCategory> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/business/categories/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(updates),
  });
  const data = await parseApiResponse<{ category: BusinessCategory }>(res);
  return data.category;
}

export async function apiDeleteBusinessCategory(id: number): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/business/categories/${id}`, {
    method: 'DELETE',
    headers,
  });
  await parseApiResponse<{ deleted: boolean }>(res);
}

/* ======================== Saved Receivers ======================== */
export async function apiListSavedReceivers(): Promise<SavedReceiver[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/business/receivers', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ receivers: SavedReceiver[] }>(res);
  return data.receivers;
}

export async function apiCreateSavedReceiver(
  input: NewSavedReceiverInput
): Promise<SavedReceiver> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/business/receivers', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseApiResponse<{ receiver: SavedReceiver }>(res);
  return data.receiver;
}

export async function apiUpdateSavedReceiver(
  id: number,
  updates: Partial<NewSavedReceiverInput>
): Promise<SavedReceiver> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/business/receivers/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(updates),
  });
  const data = await parseApiResponse<{ receiver: SavedReceiver }>(res);
  return data.receiver;
}

export async function apiDeleteSavedReceiver(id: number): Promise<void> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/business/receivers/${id}`, {
    method: 'DELETE',
    headers,
  });
  await parseApiResponse<{ deleted: boolean }>(res);
}

export async function apiSearchSavedReceivers(
  q: string
): Promise<SavedReceiver[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/business/receivers/search?q=${encodeURIComponent(q)}`, {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ receivers: SavedReceiver[] }>(res);
  return data.receivers;
}

/* ======================== Financial Transactions ======================== */
export async function apiListFinancialTransactions(): Promise<FinancialTransaction[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/financial/transactions', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ transactions: FinancialTransaction[] }>(res);
  return data.transactions;
}

export async function apiCreateFinancialTransaction(
  input: NewFinancialTransactionInput
): Promise<FinancialTransaction> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/financial/transactions', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = await parseApiResponse<{ transaction: FinancialTransaction }>(res);
  return data.transaction;
}

export async function apiUpdateFinancialTransaction(
  id: number,
  updates: Partial<NewFinancialTransactionInput>,
  correctedBy?: string,
  correctionReason?: string
): Promise<FinancialTransaction> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/financial/transactions/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ ...updates, correctedBy, correctionReason }),
  });
  const data = await parseApiResponse<{ transaction: FinancialTransaction }>(res);
  return data.transaction;
}

export async function apiSearchFinancialTransactions(
  q: string
): Promise<FinancialTransaction[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/financial/transactions/search?q=${encodeURIComponent(q)}`, {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ transactions: FinancialTransaction[] }>(res);
  return data.transactions;
}

/* ======================== Financial Reports ======================== */
export async function apiGetDailyCollectionReport(
  date: string
): Promise<DailyCollectionReport> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/financial/daily-report?date=${encodeURIComponent(date)}`, {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ report: DailyCollectionReport }>(res);
  return data.report;
}

export async function apiGetMonthlyReport(
  month: string
): Promise<MonthlyReport> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/financial/monthly-report?month=${encodeURIComponent(month)}`, {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ report: MonthlyReport }>(res);
  return data.report;
}

export async function apiGetVendorReport(): Promise<VendorReport[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/financial/vendor-report', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ report: VendorReport[] }>(res);
  return data.report;
}

export async function apiGetReceiverReport(
  phone: string
): Promise<ReceiverReport> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/financial/receiver-report?phone=${encodeURIComponent(phone)}`, {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ report: ReceiverReport }>(res);
  return data.report;
}

/* ======================== Daily Pickup Management ======================== */
export async function apiGetPendingApprovalParcels(): Promise<ParcelItem[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/pickup/pending-approval', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ parcels: ParcelItem[] }>(res);
  return data.parcels;
}

export async function apiGetDailyPickupList(date: string): Promise<{ parcels: ParcelItem[]; date: string }> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/pickup/daily?date=${encodeURIComponent(date)}`, {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ parcels: ParcelItem[]; date: string }>(res);
  return data;
}

export async function apiGetAllParcels(): Promise<ParcelItem[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/pickup/all', {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ parcels: ParcelItem[] }>(res);
  return data.parcels;
}

export async function apiSearchParcels(q: string): Promise<ParcelItem[]> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/pickup/search?q=${encodeURIComponent(q)}`, {
    method: 'GET',
    headers,
  });
  const data = await parseApiResponse<{ parcels: ParcelItem[] }>(res);
  return data.parcels;
}

export async function apiApproveParcel(
  trackingId: string,
  updates: { collectionDate?: string; fare?: number; note?: string }
): Promise<ParcelItem> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/pickup/${cleanId}/approve`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(updates),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiRejectParcel(
  trackingId: string,
  reason: string
): Promise<ParcelItem> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/pickup/${cleanId}/reject`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ reason }),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiMarkParcelCollected(
  trackingId: string,
  collectedBy: string,
  note?: string
): Promise<ParcelItem> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/pickup/${cleanId}/collect`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ collectedBy, note }),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiMarkParcelCollectionFailed(
  trackingId: string,
  collectedBy: string,
  reason: string,
  rescheduleDate?: string
): Promise<ParcelItem> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/pickup/${cleanId}/collection-fail`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ collectedBy, reason, rescheduleDate }),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}

export async function apiScheduleParcelCollection(
  trackingId: string,
  collectionDate: string
): Promise<ParcelItem> {
  const cleanId = encodeURIComponent(trackingId.trim().toUpperCase());
  const headers = await getAuthHeaders(true);
  const res = await fetch(`/api/pickup/${cleanId}/schedule`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ collectionDate }),
  });
  const data = await parseApiResponse<{ parcel: ParcelItem }>(res);
  return data.parcel;
}
