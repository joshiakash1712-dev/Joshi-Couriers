import { relations } from 'drizzle-orm';
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  businessName: text('business_name').notNull().default(''),
  city: text('city').notNull().default('Jalna'),
  defaultAddress: text('default_address').notNull().default(''),
  role: text('role').notNull().default('customer'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const parcels = pgTable('parcels', {
  id: serial('id').primaryKey(),
  trackingId: text('tracking_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'restrict' })
    .notNull(),
  firebaseUid: text('firebase_uid').notNull(),
  senderName: text('sender_name').notNull(),
  senderPhone: text('sender_phone').notNull(),
  senderEmail: text('sender_email'),
  senderBusiness: text('sender_business'),
  pickupAddress: text('pickup_address').notNull(),
  fromLocationId: text('from_location_id').notNull(),
  fromCity: text('from_city').notNull(),
  toLocationId: text('to_location_id').notNull(),
  toCity: text('to_city').notNull(),
  receiverName: text('receiver_name').notNull(),
  receiverPhone: text('receiver_phone').notNull().default(''),
  receiverEmail: text('receiver_email'),
  deliveryAddress: text('delivery_address').notNull(),
  parcelType: text('parcel_type').notNull(),
  weightCategory: text('weight_category').notNull(),
  notes: text('notes'),
  fare: integer('fare').notNull(),
  paymentMode: text('payment_mode').notNull().default('cash_on_delivery'),
  paymentStatus: text('payment_status').notNull().default('pending'),
  status: text('status').notNull().default('pending_approval'),
  scheduledDeliveryDate: text('scheduled_delivery_date').notNull(),
  deliverySlot: text('delivery_slot').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const parcelHistory = pgTable('parcel_history', {
  id: serial('id').primaryKey(),
  parcelId: integer('parcel_id')
    .references(() => parcels.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull(),
  location: text('location').notNull(),
  note: text('note').notNull(),
  actorUid: text('actor_uid'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  parcels: many(parcels),
}));

export const parcelsRelations = relations(parcels, ({ one, many }) => ({
  owner: one(users, {
    fields: [parcels.userId],
    references: [users.id],
  }),
  history: many(parcelHistory),
}));

export const parcelHistoryRelations = relations(parcelHistory, ({ one }) => ({
  parcel: one(parcels, {
    fields: [parcelHistory.parcelId],
    references: [parcels.id],
  }),
}));

export type DbUser = typeof users.$inferSelect;
export type NewDbUser = typeof users.$inferInsert;
export type DbParcel = typeof parcels.$inferSelect;
export type NewDbParcel = typeof parcels.$inferInsert;
export type DbParcelHistory = typeof parcelHistory.$inferSelect;
