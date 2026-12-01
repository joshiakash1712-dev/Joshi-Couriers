import { asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  businessCategories,
  type DbBusinessCategory,
  type NewBusinessCategory,
} from './schema.ts';
import { clampText } from './users.ts';

export async function listBusinessCategories(): Promise<DbBusinessCategory[]> {
  try {
    const rows = await db
      .select()
      .from(businessCategories)
      .orderBy(asc(businessCategories.name));
    return rows;
  } catch (error) {
    console.error('Database error in listBusinessCategories:', error);
    throw new Error('Could not load business categories.', { cause: error });
  }
}

export async function createBusinessCategory(
  input: NewBusinessCategory
): Promise<DbBusinessCategory> {
  const cleanName = clampText(input.name, 100);
  if (!cleanName) {
    throw new Error('Category name is required.');
  }
  const cleanSlug = clampText(input.slug || cleanName.toLowerCase().replace(/\s+/g, '-'), 100);
  const cleanDescription = clampText(input.description, 500) || null;
  const isActiveRaw = input.isActive;
  const isActive = isActiveRaw === undefined || isActiveRaw === 'true';

  try {
    const result = await db
      .insert(businessCategories)
      .values({
        name: cleanName,
        slug: cleanSlug,
        description: cleanDescription,
        isActive: isActive ? 'true' : 'false',
      })
      .returning();
    return result[0];
  } catch (error: any) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === '23505') {
      throw new Error('A category with this name already exists.');
    }
    console.error('Database error in createBusinessCategory:', error);
    throw new Error('Could not create business category.', { cause: error });
  }
}

export async function updateBusinessCategory(
  id: number,
  updates: Partial<NewBusinessCategory>
): Promise<DbBusinessCategory> {
  const patch: Partial<typeof businessCategories.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (updates.name !== undefined) patch.name = clampText(updates.name, 100);
  if (updates.slug !== undefined) patch.slug = clampText(updates.slug, 100);
  if (updates.description !== undefined) patch.description = clampText(updates.description, 500) || null;
  if (updates.isActive !== undefined) patch.isActive = updates.isActive ? 'true' : 'false';

  try {
    const result = await db
      .update(businessCategories)
      .set(patch)
      .where(eq(businessCategories.id, id))
      .returning();
    if (!result[0]) {
      throw new Error('Business category not found.');
    }
    return result[0];
  } catch (error: any) {
    if (error?.message === 'Business category not found.') throw error;
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === '23505') {
      throw new Error('A category with this slug already exists.');
    }
    console.error('Database error in updateBusinessCategory:', error);
    throw new Error('Could not update business category.', { cause: error });
  }
}

export async function deleteBusinessCategory(id: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(businessCategories)
      .where(eq(businessCategories.id, id))
      .returning({ id: businessCategories.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteBusinessCategory:', error);
    throw new Error('Could not delete business category.', { cause: error });
  }
}
