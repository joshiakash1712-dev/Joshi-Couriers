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
  businessAddress: text('business_address'),
  city: text('city').notNull().default('Jalna'),
  defaultAddress: text('default_address').notNull().default(''),
  role: text('role').notNull().default('customer'),
  accountType: text('account_type').notNull().default('personal'),
  accountStatus: text('account_status').notNull().default('active'),
  businessCategory: text('business_category'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const businessCategories = pgTable('business_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  isActive: text('is_active').notNull().default('true'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const savedReceivers = pgTable('saved_receivers', {
  id: serial('id').primaryKey(),
  businessUid: text('business_uid').notNull(),
  receiverName: text('receiver_name').notNull(),
  receiverPhone: text('receiver_phone').notNull(),
  businessName: text('business_name'),
  address: text('address').notNull(),
  location: text('location').notNull(),
  pincode: text('pincode'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const financialTransactions = pgTable('financial_transactions', {
  id: serial('id').primaryKey(),
  trackingId: text('tracking_id').notNull().unique(),
  senderName: text('sender_name').notNull(),
  senderBusiness: text('sender_business'),
  receiverName: text('receiver_name').notNull(),
  receiverPhone: text('receiver_phone').notNull().default(''),
  charge: integer('charge').notNull(),
  amountReceived: integer('amount_received').notNull().default(0),
  outstanding: integer('outstanding').notNull(),
  paymentStatus: text('payment_status').notNull().default('unpaid'),
  deliveryStatus: text('delivery_status').notNull().default('pending'),
  paymentMethod: text('payment_method'),
  paymentTimestamp: timestamp('payment_timestamp', { withTimezone: true }),
  collectedBy: text('collected_by'),
  transactionRef: text('transaction_ref'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const financialTransactionCorrections = pgTable('financial_transaction_corrections', {
  id: serial('id').primaryKey(),
  transactionId: integer('transaction_id')
    .references(() => financialTransactions.id, { onDelete: 'cascade' })
    .notNull(),
  trackingId: text('tracking_id').notNull(),
  fieldName: text('field_name').notNull(),
  oldValue: text('old_value'),
  newValue: text('new_value'),
  correctedBy: text('corrected_by').notNull(),
  correctionReason: text('correction_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  amount: integer('amount').notNull(),
  expenseDate: timestamp('expense_date', { withTimezone: true }).notNull(),
  recordedBy: text('recorded_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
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
  collectionDate: text('collection_date'),
  collectionStatus: text('collection_status').notNull().default('pending'),
  collectedBy: text('collected_by'),
  collectedAt: timestamp('collected_at', { withTimezone: true }),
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
  savedReceivers: many(savedReceivers),
  financialTransactions: many(financialTransactions),
  expenses: many(expenses),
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

export const savedReceiversRelations = relations(savedReceivers, ({ one }) => ({
  business: one(users, {
    fields: [savedReceivers.businessUid],
    references: [users.uid],
  }),
}));

export const financialTransactionsRelations = relations(financialTransactions, ({ one, many }) => ({
  business: one(users, {
    fields: [financialTransactions.senderName],
    references: [users.name],
  }),
  corrections: many(financialTransactionCorrections),
}));

export const financialTransactionCorrectionsRelations = relations(financialTransactionCorrections, ({ one }) => ({
  transaction: one(financialTransactions, {
    fields: [financialTransactionCorrections.transactionId],
    references: [financialTransactions.id],
  }),
}));

export type DbUser = typeof users.$inferSelect;
export type NewDbUser = typeof users.$inferInsert;
export type DbParcel = typeof parcels.$inferSelect;
export type NewDbParcel = typeof parcels.$inferInsert;
export type DbParcelHistory = typeof parcelHistory.$inferSelect;
export type DbBusinessCategory = typeof businessCategories.$inferSelect;
export type NewBusinessCategory = typeof businessCategories.$inferInsert;
export type DbSavedReceiver = typeof savedReceivers.$inferSelect;
export type NewSavedReceiver = typeof savedReceivers.$inferInsert;
export type DbFinancialTransaction = typeof financialTransactions.$inferSelect;
export type NewFinancialTransaction = typeof financialTransactions.$inferInsert;
export type DbFinancialTransactionCorrection = typeof financialTransactionCorrections.$inferSelect;
export type NewFinancialTransactionCorrection = typeof financialTransactionCorrections.$inferInsert;
export type DbExpense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
