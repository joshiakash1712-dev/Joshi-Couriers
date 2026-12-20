import { ParcelStatus } from '../types';

export type CanonicalBusinessStatus =
  | 'pending_approval'
  | 'ordered'
  | 'picked'
  | 'shipped';

export interface ParcelStatusMeta {
  canonical: CanonicalBusinessStatus;
  label: 'Pending' | 'Waiting' | 'Picked' | 'Delivered';
  description: string;
  badgeClass: string;
  selectClass: string;
}

export function normalizeToBusinessStatus(
  status: ParcelStatus | string
): CanonicalBusinessStatus {
  if (status === 'shipped' || status === 'delivered') {
    return 'shipped';
  }
  if (
    status === 'picked' ||
    status === 'picked_up' ||
    status === 'in_transit' ||
    status === 'arrived_partur' ||
    status === 'out_for_delivery'
  ) {
    return 'picked';
  }
  if (status === 'ordered' || status === 'pickup_scheduled') {
    return 'ordered';
  }
  return 'pending_approval';
}

export function getParcelStatusMeta(status: ParcelStatus | string): ParcelStatusMeta {
  const canonical = normalizeToBusinessStatus(status);
  switch (canonical) {
    case 'pending_approval':
      return {
        canonical,
        label: 'Pending',
        description: 'Awaiting admin approval',
        badgeClass:
          'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700',
        selectClass:
          'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800',
      };
    case 'ordered':
      return {
        canonical,
        label: 'Waiting',
        description: 'Approved by admin, waiting for pickup',
        badgeClass:
          'bg-blue-100 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-blue-300 dark:border-blue-700',
        selectClass:
          'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800',
      };
    case 'picked':
      return {
        canonical,
        label: 'Picked',
        description: 'Parcel picked up',
        badgeClass:
          'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border-indigo-300 dark:border-indigo-700',
        selectClass:
          'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800',
      };
    case 'shipped':
      return {
        canonical,
        label: 'Delivered',
        description: 'Safely delivered at receiver',
        badgeClass:
          'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700',
        selectClass:
          'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
      };
  }
}
