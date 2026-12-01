export interface MappedAuthError {
  title: string;
  message: string;
  field: 'email' | 'password' | 'name' | 'phone' | 'business' | 'general';
}

export function getCurrentHostname(): string {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.hostname;
  }
  return 'current domain';
}

function tryParseFirestoreErrorMessage(rawMessage: string): {
  error?: string;
  operationType?: string;
  path?: string | null;
} | null {
  if (!rawMessage || !rawMessage.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: unknown;
      operationType?: unknown;
      path?: unknown;
    };
    if (typeof parsed?.error === 'string' && typeof parsed?.operationType === 'string') {
      return {
        error: parsed.error,
        operationType: parsed.operationType,
        path: typeof parsed.path === 'string' ? parsed.path : null,
      };
    }
  } catch {
    // Ignore non-JSON error messages
  }
  return null;
}

export function mapGoogleAuthError(err: unknown, hostname = getCurrentHostname()): MappedAuthError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message || '')
        : '';

  const firestoreDetails = tryParseFirestoreErrorMessage(rawMessage);
  if (firestoreDetails) {
    return {
      title: 'Profile Permission Denied',
      message: `Signed in, but Firestore denied ${firestoreDetails.operationType} access on ${firestoreDetails.path || 'your profile'}. Please retry or contact support.`,
      field: 'general',
    };
  }

  switch (code) {
    case 'permission-denied':
      return {
        title: 'Profile Permission Denied',
        message: 'Google authentication succeeded, but Firestore blocked profile access. Please sign out and sign in again.',
        field: 'general',
      };
    case 'auth/popup-closed-by-user':
      return {
        title: 'Sign In Cancelled',
        message: 'The Google verification window was closed before completion. Please try again.',
        field: 'general',
      };
    case 'auth/cancelled-popup-request':
      return {
        title: 'Sign In Already Open',
        message: 'A Google verification window is already open or was replaced. Please finish signing in there.',
        field: 'general',
      };
    case 'auth/popup-blocked':
      return {
        title: 'Popup Blocked',
        message: 'Your browser prevented the Google login popup. Please allow popups for this site or use email and password sign in.',
        field: 'general',
      };
    case 'auth/unauthorized-domain':
      return {
        title: 'Domain Not Authorized',
        message: `The domain "${hostname}" is not in Firebase Authentication Authorized Domains. Add it in Firebase Console or sign in using email and password.`,
        field: 'general',
      };
    case 'auth/operation-not-allowed':
      return {
        title: 'Google Sign-In Disabled',
        message: 'Google sign-in is not enabled in Firebase Authentication. Enable the Google provider in Firebase Console.',
        field: 'general',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        title: 'Use Existing Login Method',
        message: 'An account already exists with this email using email and password. Sign in with your password first.',
        field: 'email',
      };
    case 'auth/network-request-failed':
      return {
        title: 'Network Connection Issue',
        message: 'Could not reach Google authentication servers. Check your internet connection and try again.',
        field: 'general',
      };
    case 'auth/web-storage-unsupported':
      return {
        title: 'Browser Storage Blocked',
        message: 'Third-party cookies or browser storage are blocked, preventing Google sign-in. Enable storage or use email and password.',
        field: 'general',
      };
    default:
      return {
        title: 'Authentication Failed',
        message: rawMessage || 'Could not complete Google authentication. Please try again.',
        field: 'general',
      };
  }
}
