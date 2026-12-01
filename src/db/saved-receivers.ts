import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  savedReceivers,
  type DbSavedReceiver,
} from './schema.ts';
import type { NewSavedReceiverInput } from '../types.ts';
import { clampText } from './users.ts';

export async function listSavedReceivers(businessUid: string): Promise<DbSavedReceiver[]> {
  try {
    const rows = await db
      .select()
      .from(savedReceivers)
      .where(eq(savedReceivers.businessUid, businessUid))
      .orderBy(desc(savedReceivers.createdAt));
    return rows;
  } catch (error) {
    console.error('Database error in listSavedReceivers:', error);
    throw new Error('Could not load saved receivers.', { cause: error });
  }
}

export async function createSavedReceiver(
  businessUid: string,
  input: NewSavedReceiverInput
): Promise<DbSavedReceiver> {
  const cleanReceiverName = clampText(input.receiverName, 120);
  if (!cleanReceiverName) {
    throw new Error('Receiver name is required.');
  }
  const cleanReceiverPhone = clampText(input.receiverPhone, 30);
  if (!cleanReceiverPhone) {
    throw new Error('Receiver phone is required.');
  }
  const cleanBusinessName = clampText(input.businessName, 200) || null;
  const cleanAddress = clampText(input.address, 500);
  if (!cleanAddress) {
    throw new Error('Address is required.');
  }
  const cleanLocation = clampText(input.location, 100);
  if (!cleanLocation) {
    throw new Error('Location is required.');
  }
  const cleanPincode = clampText(input.pincode, 20) || null;
  const cleanNotes = clampText(input.notes, 1000) || null;

  try {
    const result = await db
      .insert(savedReceivers)
      .values({
        businessUid,
        receiverName: cleanReceiverName,
        receiverPhone: cleanReceiverPhone,
        businessName: cleanBusinessName,
        address: cleanAddress,
        location: cleanLocation,
        pincode: cleanPincode,
        notes: cleanNotes,
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in createSavedReceiver:', error);
    throw new Error('Could not save receiver contact.', { cause: error });
  }
}

export async function updateSavedReceiver(
  id: number,
  businessUid: string,
  updates: Partial<NewSavedReceiverInput>
): Promise<DbSavedReceiver> {
  const patch: Partial<typeof savedReceivers.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (updates.receiverName !== undefined) {
    const val = clampText(updates.receiverName, 120);
    if (!val) throw new Error('Receiver name is required.');
    patch.receiverName = val;
  }
  if (updates.receiverPhone !== undefined) {
    const val = clampText(updates.receiverPhone, 30);
    if (!val) throw new Error('Receiver phone is required.');
    patch.receiverPhone = val;
  }
  if (updates.businessName !== undefined) patch.businessName = clampText(updates.businessName, 200) || null;
  if (updates.address !== undefined) {
    const val = clampText(updates.address, 500);
    if (!val) throw new Error('Address is required.');
    patch.address = val;
  }
  if (updates.location !== undefined) {
    const val = clampText(updates.location, 100);
    if (!val) throw new Error('Location is required.');
    patch.location = val;
  }
  if (updates.pincode !== undefined) patch.pincode = clampText(updates.pincode, 20) || null;
  if (updates.notes !== undefined) patch.notes = clampText(updates.notes, 1000) || null;

  try {
    const result = await db
      .update(savedReceivers)
      .set(patch)
      .where(and(eq(savedReceivers.id, id), eq(savedReceivers.businessUid, businessUid)))
      .returning();
    if (!result[0]) {
      throw new Error('Saved receiver not found or access denied.');
    }
    return result[0];
  } catch (error: any) {
    if (error?.message === 'Saved receiver not found or access denied.') throw error;
    console.error('Database error in updateSavedReceiver:', error);
    throw new Error('Could not update saved receiver.', { cause: error });
  }
}

export async function deleteSavedReceiver(id: number, businessUid: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(savedReceivers)
      .where(and(eq(savedReceivers.id, id), eq(savedReceivers.businessUid, businessUid)))
      .returning({ id: savedReceivers.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteSavedReceiver:', error);
    throw new Error('Could not delete saved receiver.', { cause: error });
  }
}

export async function searchSavedReceivers(
  businessUid: string,
  query: string
): Promise<DbSavedReceiver[]> {
  try {
    const q = `%${query}%`;
    const rows = await db
      .select()
      .from(savedReceivers)
      .where(
        and(
          eq(savedReceivers.businessUid, businessUid),
          or(
            ilike(savedReceivers.receiverName, q),
            ilike(savedReceivers.receiverPhone, q),
            ilike(savedReceivers.businessName, q),
            ilike(savedReceivers.address, q)
          )
        )
      )
      .orderBy(desc(savedReceivers.createdAt));
    return rows;
  } catch (error) {
    console.error('Database error in searchSavedReceivers:', error);
    throw new Error('Could not search saved receivers.', { cause: error });
  }
}
