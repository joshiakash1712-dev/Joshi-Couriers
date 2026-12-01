import { auth } from './firebase';
import type { ParcelItem, ParcelStatus, PickupFormData, UserProfile, UserRole } from '../types';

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
