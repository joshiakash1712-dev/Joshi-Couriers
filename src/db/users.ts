import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users, type DbUser } from './schema.ts';
import type { UserProfile, UserRole, AccountType, AccountStatus } from '../types.ts';

export const ADMIN_EMAILS = ['joshiakash1712@gmail.com', 'joshiakash1209@gmail.com'];

export function isVerifiedAdminEmail(email?: string | null, emailVerified?: boolean): boolean {
  if (!email || !emailVerified) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase().trim());
}

export function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function mapDbUserToProfile(user: DbUser): UserProfile {
  const safeRole: UserRole =
    user.role === 'admin' || user.role === 'team' ? user.role : 'customer';

  return {
    id: user.uid,
    name: user.name,
    phone: user.phone || '',
    email: user.email || undefined,
    businessName: user.businessName || undefined,
    businessAddress: user.businessAddress || undefined,
    city: user.city || 'Jalna',
    defaultAddress: user.defaultAddress || '',
    role: safeRole,
    accountType: (user.accountType === 'business' ? 'business' : 'personal') as AccountType,
    accountStatus: (user.accountStatus === 'active' || user.accountStatus === 'inactive' || user.accountStatus === 'suspended' ? user.accountStatus : 'active') as AccountStatus,
    businessCategory: user.businessCategory || undefined,
    avatarUrl: user.avatarUrl || undefined,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface UpsertFirebaseUserInput {
  uid: string;
  email?: string | null;
  emailVerified?: boolean;
  name?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  accountType?: AccountType;
  accountStatus?: AccountStatus;
  businessCategory?: string;
  businessAddress?: string;
}

export async function getOrCreateUser(input: UpsertFirebaseUserInput): Promise<DbUser> {
  const cleanUid = clampText(input.uid, 128);
  if (!cleanUid) {
    throw new Error('Authenticated user UID is missing.');
  }

  const cleanEmail =
    clampText(input.email, 200) || `${cleanUid}@firebase.local`;
  const cleanName =
    clampText(input.name, 120) ||
    (cleanEmail.includes('@') ? cleanEmail.split('@')[0] : 'Merchant') ||
    'Merchant';
  const cleanPhone = clampText(input.phone, 30);
  const cleanAvatar = clampText(input.avatarUrl, 1000) || null;
  const cleanAccountType = input.accountType === 'business' ? 'business' : 'personal';
  const cleanAccountStatus = input.accountStatus === 'active' || input.accountStatus === 'inactive' || input.accountStatus === 'suspended'
    ? input.accountStatus
    : 'active';
  const cleanBusinessCategory = clampText(input.businessCategory, 100) || null;
  const cleanBusinessAddress = clampText(input.businessAddress, 500) || null;
  const shouldBeAdmin = isVerifiedAdminEmail(cleanEmail, input.emailVerified);

  try {
    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, cleanUid))
      .limit(1);

    const existing = existingRows[0];
    const resolvedRole: UserRole = shouldBeAdmin
      ? 'admin'
      : existing?.role === 'admin' || existing?.role === 'team'
        ? (existing.role as UserRole)
        : 'customer';

    const result = await db
      .insert(users)
      .values({
        uid: cleanUid,
        email: cleanEmail,
        name: cleanName,
        phone: cleanPhone,
        businessName: '',
        businessAddress: cleanBusinessAddress,
        city: 'Jalna',
        defaultAddress: '',
        role: resolvedRole,
        accountType: cleanAccountType,
        accountStatus: cleanAccountStatus,
        businessCategory: cleanBusinessCategory,
        avatarUrl: cleanAvatar,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          role: resolvedRole,
          ...(cleanAvatar ? { avatarUrl: cleanAvatar } : {}),
          ...(cleanBusinessAddress ? { businessAddress: cleanBusinessAddress } : {}),
          ...(cleanBusinessCategory ? { businessCategory: cleanBusinessCategory } : {}),
          ...(existing && (!existing.name || existing.name === 'Merchant' || existing.name === 'User') && cleanName
            ? { name: cleanName }
            : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Could not synchronize user account. Please try again.', {
      cause: error,
    });
  }
}

export async function updateUserProfileInDb(
  uid: string,
  updates: {
    name?: string;
    phone?: string;
    businessName?: string;
    businessAddress?: string;
    city?: string;
    defaultAddress?: string;
    avatarUrl?: string;
    accountType?: AccountType;
    accountStatus?: AccountStatus;
    businessCategory?: string;
  }
): Promise<DbUser> {
  const cleanUid = clampText(uid, 128);
  if (!cleanUid) {
    throw new Error('User identifier is required.');
  }

  const patch: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (updates.name !== undefined) {
    const val = clampText(updates.name, 120);
    if (val.length >= 1) patch.name = val;
  }
  if (updates.phone !== undefined) patch.phone = clampText(updates.phone, 30);
  if (updates.businessName !== undefined) patch.businessName = clampText(updates.businessName, 200);
  if (updates.businessAddress !== undefined) patch.businessAddress = clampText(updates.businessAddress, 500) || null;
  if (updates.city !== undefined) patch.city = clampText(updates.city, 100) || 'Jalna';
  if (updates.defaultAddress !== undefined) patch.defaultAddress = clampText(updates.defaultAddress, 500);
  if (updates.accountType !== undefined) patch.accountType = updates.accountType === 'business' ? 'business' : 'personal';
  if (updates.accountStatus !== undefined) patch.accountStatus = updates.accountStatus;
  if (updates.businessCategory !== undefined) patch.businessCategory = clampText(updates.businessCategory, 100) || null;
  if (updates.avatarUrl !== undefined) {
    const url = clampText(updates.avatarUrl, 1000);
    if (!url || url.startsWith('https://') || url.startsWith('http://')) {
      patch.avatarUrl = url || null;
    }
  }

  try {
    const result = await db
      .update(users)
      .set(patch)
      .where(eq(users.uid, cleanUid))
      .returning();

    if (!result[0]) {
      throw new Error('User profile not found.');
    }
    return result[0];
  } catch (error) {
    console.error('Database error in updateUserProfileInDb:', error);
    throw new Error('Could not update user profile. Please try again.', {
      cause: error,
    });
  }
}

export async function listUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const rows = await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt));

    return rows.map(mapDbUserToProfile);
  } catch (error) {
    console.error('Database error in listUsersForAdmin:', error);
    throw new Error('Could not load user directory.', { cause: error });
  }
}

export async function updateUserRoleByAdmin(
  targetUid: string,
  nextRole: UserRole
): Promise<UserProfile> {
  const cleanUid = clampText(targetUid, 128);
  if (!cleanUid) {
    throw new Error('Target user ID is required.');
  }
  if (nextRole !== 'customer' && nextRole !== 'team' && nextRole !== 'admin') {
    throw new Error('Invalid role value.');
  }

  try {
    const result = await db
      .update(users)
      .set({ role: nextRole, updatedAt: new Date() })
      .where(eq(users.uid, cleanUid))
      .returning();

    if (!result[0]) {
      throw new Error('Target user account not found.');
    }
    return mapDbUserToProfile(result[0]);
  } catch (error) {
    console.error('Database error in updateUserRoleByAdmin:', error);
    throw new Error('Could not update user role.', { cause: error });
  }
}
