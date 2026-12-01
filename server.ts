import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  requireAuth,
  optionalAuth,
  requireStaff,
  requireAdmin,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  listUsersForAdmin,
  mapDbUserToProfile,
  updateUserProfileInDb,
  updateUserRoleByAdmin,
} from './src/db/users.ts';
import {
  listBusinessCategories,
  createBusinessCategory,
  updateBusinessCategory,
  deleteBusinessCategory,
} from './src/db/business-categories.ts';
import {
  listSavedReceivers,
  createSavedReceiver,
  updateSavedReceiver,
  deleteSavedReceiver,
  searchSavedReceivers,
} from './src/db/saved-receivers.ts';
import {
  listFinancialTransactions,
  createFinancialTransaction,
  updateFinancialTransaction,
  getDailyCollectionReport,
  getMonthlyReport,
  getVendorReport,
  getReceiverReport,
  searchFinancialTransactions,
} from './src/db/financial-transactions.ts';
import {
  createParcelBookingInDb,
  deleteParcelInDb,
  getParcelByTrackingId,
  getParcelsForUser,
  updateParcelPaymentInDb,
  updateParcelStatusInDb,
} from './src/db/parcels.ts';
import {
  getPendingApprovalParcels,
  getParcelsForPickupDate,
  getAllParcelsForAdmin,
  approveParcel,
  rejectParcel,
  markParcelCollected,
  markParcelCollectionFailed,
  scheduleParcelCollection,
  searchParcels,
} from './src/db/pickup.ts';
import type { ParcelStatus, UserRole, AccountType, AccountStatus } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res: Response) => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.json({ user: mapDbUserToProfile(req.dbUser) });
  });

  app.patch('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const updated = await updateUserProfileInDb(req.dbUser.uid, {
        name: typeof body.name === 'string' ? body.name : undefined,
        phone: typeof body.phone === 'string' ? body.phone : undefined,
        businessName: typeof body.businessName === 'string' ? body.businessName : undefined,
        city: typeof body.city === 'string' ? body.city : undefined,
        defaultAddress: typeof body.defaultAddress === 'string' ? body.defaultAddress : undefined,
        avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined,
      });

      res.json({ user: mapDbUserToProfile(updated) });
    } catch (error: any) {
      console.error('PATCH /api/auth/me failed:', error);
      res.status(400).json({ error: error?.message || 'Failed to update profile.' });
    }
  });

  app.get('/api/parcels', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    try {
      const list = await getParcelsForUser(req.dbUser);
      res.json({ parcels: list });
    } catch (error: any) {
      console.error('GET /api/parcels failed:', error);
      res.status(500).json({ error: error?.message || 'Failed to load parcels.' });
    }
  });

  app.get(
    '/api/parcels/track/:trackingId',
    optionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const trackingId = String(req.params.trackingId || '');
        const parcel = await getParcelByTrackingId(trackingId, req.dbUser || null);
        if (!parcel) {
          res.status(404).json({ error: 'Parcel not found.' });
          return;
        }
        res.json({ parcel });
      } catch (error: any) {
        console.error('GET /api/parcels/track failed:', error);
        res.status(500).json({ error: error?.message || 'Failed to track parcel.' });
      }
    }
  );

  app.post('/api/parcels', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const parcel = await createParcelBookingInDb(req.dbUser, {
        trackingId: typeof body.trackingId === 'string' ? body.trackingId : undefined,
        fromLocationId: typeof body.fromLocationId === 'string' ? body.fromLocationId : '',
        toLocationId: typeof body.toLocationId === 'string' ? body.toLocationId : '',
        senderName: typeof body.senderName === 'string' ? body.senderName : '',
        senderPhone: typeof body.senderPhone === 'string' ? body.senderPhone : '',
        pickupAddress: typeof body.pickupAddress === 'string' ? body.pickupAddress : '',
        receiverName: typeof body.receiverName === 'string' ? body.receiverName : undefined,
        receiverPhone: typeof body.receiverPhone === 'string' ? body.receiverPhone : undefined,
        receiverEmail: typeof body.receiverEmail === 'string' ? body.receiverEmail : undefined,
        deliveryAddress: typeof body.deliveryAddress === 'string' ? body.deliveryAddress : undefined,
        parcelType: typeof body.parcelType === 'string' ? body.parcelType : '',
        weightCategory: typeof body.weightCategory === 'string' ? body.weightCategory : '',
        notes: typeof body.notes === 'string' ? body.notes : '',
        fare: typeof body.fare === 'number' ? body.fare : undefined,
      });

      res.status(201).json({ parcel });
    } catch (error: any) {
      console.error('POST /api/parcels failed:', error);
      const message = error?.message || 'Could not create parcel booking.';
      const statusCode =
        message.includes('required') ||
        message.includes('valid') ||
        message.includes('different')
          ? 400
          : 500;
      res.status(statusCode).json({ error: message });
    }
  });

  app.patch(
    '/api/parcels/:trackingId/status',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      try {
        const trackingId = String(req.params.trackingId || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const status = body.status as ParcelStatus;
        const note = typeof body.note === 'string' ? body.note : undefined;

        const parcel = await updateParcelStatusInDb(req.dbUser, trackingId, status, note);
        res.json({ parcel });
      } catch (error: any) {
        const message = error?.message || 'Failed to update parcel status.';
        if (message.startsWith('FORBIDDEN:')) {
          res.status(403).json({ error: message.replace('FORBIDDEN: ', '') });
          return;
        }
        if (message.startsWith('NOT_FOUND:')) {
          res.status(404).json({ error: message.replace('NOT_FOUND: ', '') });
          return;
        }
        if (message.includes('Invalid') || message.includes('required')) {
          res.status(400).json({ error: message });
          return;
        }
        res.status(500).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/parcels/:trackingId/payment',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      try {
        const trackingId = String(req.params.trackingId || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const paymentStatus = body.paymentStatus as 'pending' | 'collected';

        const parcel = await updateParcelPaymentInDb(
          req.dbUser,
          trackingId,
          paymentStatus
        );
        res.json({ parcel });
      } catch (error: any) {
        const message = error?.message || 'Failed to update payment status.';
        if (message.startsWith('FORBIDDEN:')) {
          res.status(403).json({ error: message.replace('FORBIDDEN: ', '') });
          return;
        }
        if (message.startsWith('NOT_FOUND:')) {
          res.status(404).json({ error: message.replace('NOT_FOUND: ', '') });
          return;
        }
        if (message.includes('Invalid')) {
          res.status(400).json({ error: message });
          return;
        }
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/parcels/:trackingId',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      try {
        const trackingId = String(req.params.trackingId || '');
        const deleted = await deleteParcelInDb(req.dbUser, trackingId);
        if (!deleted) {
          res.status(404).json({ error: 'Parcel record not found.' });
          return;
        }
        res.json({ deleted: true, trackingId: trackingId.toUpperCase() });
      } catch (error: any) {
        const message = error?.message || 'Failed to delete parcel record.';
        if (message.startsWith('FORBIDDEN:')) {
          res.status(403).json({ error: message.replace('FORBIDDEN: ', '') });
          return;
        }
        res.status(500).json({ error: message });
      }
    }
  );

  app.get(
    '/api/admin/users',
    requireAuth,
    requireAdmin,
    async (_req: AuthRequest, res: Response) => {
      try {
        const allUsers = await listUsersForAdmin();
        res.json({ users: allUsers });
      } catch (error: any) {
        res.status(500).json({ error: error?.message || 'Failed to load users.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:uid/role',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const targetUid = String(req.params.uid || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const nextRole = body.role as UserRole;

        if (req.dbUser?.uid === targetUid && nextRole !== 'admin') {
          res.status(400).json({ error: 'You cannot remove your own admin access.' });
          return;
        }

        const updated = await updateUserRoleByAdmin(targetUid, nextRole);
        res.json({ user: updated });
      } catch (error: any) {
        res.status(400).json({ error: error?.message || 'Failed to update user role.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:uid/role',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const targetUid = String(req.params.uid || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const nextRole = body.role as UserRole;

        if (req.dbUser?.uid === targetUid && nextRole !== 'admin') {
          res.status(400).json({ error: 'You cannot remove your own admin access.' });
          return;
        }

        const updated = await updateUserRoleByAdmin(targetUid, nextRole);
        res.json({ user: updated });
      } catch (error: any) {
        res.status(400).json({ error: error?.message || 'Failed to update user role.' });
      }
    }
  );

  /* ======================== Business Categories ======================== */
  app.get('/api/business/categories', requireAuth, async (_req, res) => {
    try {
      const categories = await listBusinessCategories();
      res.json({ categories });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load categories.' });
    }
  });

  app.post(
    '/api/business/categories',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const body = (req.body || {}) as Record<string, unknown>;
        const category = await createBusinessCategory({
          name: typeof body.name === 'string' ? body.name : '',
          slug: typeof body.slug === 'string' ? body.slug : undefined,
          description: typeof body.description === 'string' ? body.description : undefined,
          isActive: (body.isActive !== false && body.isActive !== 'false') ? 'true' : 'false',
        });
        res.status(201).json({ category });
      } catch (error: any) {
        res.status(400).json({ error: error?.message || 'Failed to create category.' });
      }
    }
  );

  app.patch(
    '/api/business/categories/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const body = (req.body || {}) as Record<string, unknown>;
        const category = await updateBusinessCategory(id, {
          name: typeof body.name === 'string' ? body.name : undefined,
          slug: typeof body.slug === 'string' ? body.slug : undefined,
          description: typeof body.description === 'string' ? body.description : undefined,
          isActive: body.isActive !== undefined ? ((body.isActive !== false && body.isActive !== 'false') ? 'true' : 'false') : undefined,
        });
        res.json({ category });
      } catch (error: any) {
        res.status(400).json({ error: error?.message || 'Failed to update category.' });
      }
    }
  );

  app.delete(
    '/api/business/categories/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const deleted = await deleteBusinessCategory(id);
        if (!deleted) {
          res.status(404).json({ error: 'Category not found.' });
          return;
        }
        res.json({ deleted: true });
      } catch (error: any) {
        res.status(500).json({ error: error?.message || 'Failed to delete category.' });
      }
    }
  );

  /* ======================== Saved Receivers (Business Address Book) ======================== */
  app.get('/api/business/receivers', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      if (req.dbUser.accountType !== 'business') {
        res.status(403).json({ error: 'Business account required.' });
        return;
      }
      const receivers = await listSavedReceivers(req.dbUser.uid);
      res.json({ receivers });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load saved receivers.' });
    }
  });

  app.post('/api/business/receivers', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      if (req.dbUser.accountType !== 'business') {
        res.status(403).json({ error: 'Business account required.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const receiver = await createSavedReceiver(req.dbUser.uid, {
        receiverName: typeof body.receiverName === 'string' ? body.receiverName : '',
        receiverPhone: typeof body.receiverPhone === 'string' ? body.receiverPhone : '',
        businessName: typeof body.businessName === 'string' ? body.businessName : undefined,
        address: typeof body.address === 'string' ? body.address : '',
        location: typeof body.location === 'string' ? body.location : '',
        pincode: typeof body.pincode === 'string' ? body.pincode : undefined,
        notes: typeof body.notes === 'string' ? body.notes : undefined,
      });
      res.status(201).json({ receiver });
    } catch (error: any) {
      res.status(400).json({ error: error?.message || 'Failed to save receiver.' });
    }
  });

  app.patch('/api/business/receivers/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      if (req.dbUser.accountType !== 'business') {
        res.status(403).json({ error: 'Business account required.' });
        return;
      }
      const id = Number(req.params.id);
      const body = (req.body || {}) as Record<string, unknown>;
      const receiver = await updateSavedReceiver(id, req.dbUser.uid, {
        receiverName: typeof body.receiverName === 'string' ? body.receiverName : undefined,
        receiverPhone: typeof body.receiverPhone === 'string' ? body.receiverPhone : undefined,
        businessName: typeof body.businessName === 'string' ? body.businessName : undefined,
        address: typeof body.address === 'string' ? body.address : undefined,
        location: typeof body.location === 'string' ? body.location : undefined,
        pincode: typeof body.pincode === 'string' ? body.pincode : undefined,
        notes: typeof body.notes === 'string' ? body.notes : undefined,
      });
      res.json({ receiver });
    } catch (error: any) {
      res.status(400).json({ error: error?.message || 'Failed to update receiver.' });
    }
  });

  app.delete('/api/business/receivers/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      if (req.dbUser.accountType !== 'business') {
        res.status(403).json({ error: 'Business account required.' });
        return;
      }
      const id = Number(req.params.id);
      const deleted = await deleteSavedReceiver(id, req.dbUser.uid);
      if (!deleted) {
        res.status(404).json({ error: 'Receiver not found or access denied.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to delete receiver.' });
    }
  });

  app.get('/api/business/receivers/search', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      if (req.dbUser.accountType !== 'business') {
        res.status(403).json({ error: 'Business account required.' });
        return;
      }
      const query = String(req.query.q || '');
      if (!query) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const receivers = await searchSavedReceivers(req.dbUser.uid, query);
      res.json({ receivers });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Search failed.' });
    }
  });

  /* ======================== Financial Transactions ======================== */
  app.get('/api/financial/transactions', requireAuth, requireStaff, async (_req, res) => {
    try {
      const transactions = await listFinancialTransactions();
      res.json({ transactions });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load transactions.' });
    }
  });

  app.post(
    '/api/financial/transactions',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      try {
        const body = (req.body || {}) as Record<string, unknown>;
        const transaction = await createFinancialTransaction({
          trackingId: typeof body.trackingId === 'string' ? body.trackingId : '',
          senderName: typeof body.senderName === 'string' ? body.senderName : '',
          senderBusiness: typeof body.senderBusiness === 'string' ? body.senderBusiness : undefined,
          receiverName: typeof body.receiverName === 'string' ? body.receiverName : '',
          receiverPhone: typeof body.receiverPhone === 'string' ? body.receiverPhone : '',
          charge: typeof body.charge === 'number' ? body.charge : 0,
          amountReceived:
            typeof body.amountReceived === 'number' ? body.amountReceived : 0,
          paymentStatus:
            body.paymentStatus === 'paid' || body.paymentStatus === 'partially_paid' || body.paymentStatus === 'unpaid'
              ? body.paymentStatus
              : 'unpaid',
          paymentMethod: body.paymentMethod === 'cash' || body.paymentMethod === 'upi' ? body.paymentMethod : undefined,
          paymentTimestamp: typeof body.paymentTimestamp === 'string' ? new Date(body.paymentTimestamp) : undefined,
          collectedBy: typeof body.collectedBy === 'string' ? body.collectedBy : undefined,
          transactionRef: typeof body.transactionRef === 'string' ? body.transactionRef : undefined,
        });
        res.status(201).json({ transaction });
      } catch (error: any) {
        res.status(400).json({ error: error?.message || 'Failed to record transaction.' });
      }
    }
  );

  app.patch(
    '/api/financial/transactions/:id',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const body = (req.body || {}) as Record<string, unknown>;
        const transaction = await updateFinancialTransaction(id, {
          senderName: typeof body.senderName === 'string' ? body.senderName : undefined,
          senderBusiness: typeof body.senderBusiness === 'string' ? body.senderBusiness : undefined,
          receiverName: typeof body.receiverName === 'string' ? body.receiverName : undefined,
          receiverPhone: typeof body.receiverPhone === 'string' ? body.receiverPhone : undefined,
          charge: typeof body.charge === 'number' ? body.charge : undefined,
          amountReceived:
            typeof body.amountReceived === 'number' ? body.amountReceived : undefined,
          paymentStatus:
            body.paymentStatus === 'paid' || body.paymentStatus === 'partially_paid' || body.paymentStatus === 'unpaid'
              ? body.paymentStatus
              : undefined,
          paymentMethod:
            body.paymentMethod === 'cash' || body.paymentMethod === 'upi'
              ? body.paymentMethod
              : undefined,
          paymentTimestamp: typeof body.paymentTimestamp === 'string' ? new Date(body.paymentTimestamp) : undefined,
          collectedBy: typeof body.collectedBy === 'string' ? body.collectedBy : undefined,
          transactionRef: typeof body.transactionRef === 'string' ? body.transactionRef : undefined,
        });
        res.json({ transaction });
      } catch (error: any) {
        res.status(400).json({ error: error?.message || 'Failed to update transaction.' });
      }
    }
  );

  app.get('/api/financial/transactions/search', requireAuth, requireStaff, async (req, res) => {
    try {
      const query = String(req.query.q || '');
      if (!query) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const transactions = await searchFinancialTransactions(query);
      res.json({ transactions });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Search failed.' });
    }
  });

  /* ======================== Financial Reports ======================== */
  app.get('/api/financial/daily-report', requireAuth, requireStaff, async (req, res) => {
    try {
      const date = String(req.query.date || '');
      if (!date) {
        res.status(400).json({ error: 'Date is required (YYYY-MM-DD).' });
        return;
      }
      const report = await getDailyCollectionReport(date);
      res.json({ report });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to generate daily report.' });
    }
  });

  app.get('/api/financial/monthly-report', requireAuth, requireStaff, async (req, res) => {
    try {
      const month = String(req.query.month || '');
      if (!month) {
        res.status(400).json({ error: 'Month is required (YYYY-MM).' });
        return;
      }
      const report = await getMonthlyReport(month);
      res.json({ report });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to generate monthly report.' });
    }
  });

  app.get('/api/financial/vendor-report', requireAuth, requireStaff, async (_req, res) => {
    try {
      const report = await getVendorReport();
      res.json({ report });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to generate vendor report.' });
    }
  });

  app.get('/api/financial/receiver-report', requireAuth, requireStaff, async (req, res) => {
    try {
      const receiverPhone = String(req.query.phone || '');
      if (!receiverPhone) {
        res.status(400).json({ error: 'Receiver phone is required.' });
        return;
      }
      const report = await getReceiverReport(receiverPhone);
      res.json({ report });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to generate receiver report.' });
    }
  });

  /* ======================== Daily Pickup Management ======================== */
  app.get(
    '/api/pickup/pending-approval',
    requireAuth,
    requireStaff,
    async (_req, res) => {
      try {
        const parcelsList = await getPendingApprovalParcels();
        res.json({ parcels: parcelsList });
      } catch (error: any) {
        res.status(500).json({ error: error?.message || 'Failed to load pending approvals.' });
      }
    }
  );

  app.get('/api/pickup/daily', requireAuth, requireStaff, async (req, res) => {
    try {
      const date = String(req.query.date || '');
      if (!date) {
        res.status(400).json({ error: 'Date is required (YYYY-MM-DD).' });
        return;
      }
      const parcelsList = await getParcelsForPickupDate(date);
      res.json({ parcels: parcelsList, date });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load daily pickup list.' });
    }
  });

  app.get('/api/pickup/all', requireAuth, requireStaff, async (_req, res) => {
    try {
      const parcelsList = await getAllParcelsForAdmin();
      res.json({ parcels: parcelsList });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load parcels.' });
    }
  });

  app.get('/api/pickup/search', requireAuth, requireStaff, async (req, res) => {
    try {
      const query = String(req.query.q || '');
      if (!query) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const parcelsList = await searchParcels(query);
      res.json({ parcels: parcelsList });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Search failed.' });
    }
  });

  app.patch(
    '/api/pickup/:trackingId/approve',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      try {
        const trackingId = String(req.params.trackingId || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const parcel = await approveParcel(
          trackingId,
          req.dbUser?.uid || 'unknown',
          typeof body.collectionDate === 'string' ? body.collectionDate : undefined,
          typeof body.fare === 'number' ? body.fare : undefined,
          typeof body.note === 'string' ? body.note : undefined
        );
        res.json({ parcel });
      } catch (error: any) {
        const message = error?.message || 'Failed to approve parcel.';
        if (message.startsWith('NOT_FOUND:')) {
          res.status(404).json({ error: message.replace('NOT_FOUND: ', '') });
          return;
        }
        res.status(400).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/pickup/:trackingId/reject',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      try {
        const trackingId = String(req.params.trackingId || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const parcel = await rejectParcel(
          trackingId,
          req.dbUser?.uid || 'unknown',
          typeof body.reason === 'string' ? body.reason : ''
        );
        res.json({ parcel });
      } catch (error: any) {
        const message = error?.message || 'Failed to reject parcel.';
        if (message.startsWith('NOT_FOUND:')) {
          res.status(404).json({ error: message.replace('NOT_FOUND: ', '') });
          return;
        }
        res.status(400).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/pickup/:trackingId/collect',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      try {
        const trackingId = String(req.params.trackingId || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const parcel = await markParcelCollected(
          trackingId,
          typeof body.collectedBy === 'string' ? body.collectedBy : req.dbUser?.uid || 'unknown',
          typeof body.note === 'string' ? body.note : undefined
        );
        res.json({ parcel });
      } catch (error: any) {
        const message = error?.message || 'Failed to collect parcel.';
        if (message.startsWith('NOT_FOUND:')) {
          res.status(404).json({ error: message.replace('NOT_FOUND: ', '') });
          return;
        }
        res.status(400).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/pickup/:trackingId/collection-fail',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      try {
        const trackingId = String(req.params.trackingId || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const parcel = await markParcelCollectionFailed(
          trackingId,
          typeof body.collectedBy === 'string' ? body.collectedBy : req.dbUser?.uid || 'unknown',
          typeof body.reason === 'string' ? body.reason : '',
          typeof body.rescheduleDate === 'string' ? body.rescheduleDate : undefined
        );
        res.json({ parcel });
      } catch (error: any) {
        const message = error?.message || 'Failed to record collection failure.';
        if (message.startsWith('NOT_FOUND:')) {
          res.status(404).json({ error: message.replace('NOT_FOUND: ', '') });
          return;
        }
        res.status(400).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/pickup/:trackingId/schedule',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res: Response) => {
      try {
        const trackingId = String(req.params.trackingId || '');
        const body = (req.body || {}) as Record<string, unknown>;
        const parcel = await scheduleParcelCollection(
          trackingId,
          typeof body.collectionDate === 'string' ? body.collectionDate : '',
          req.dbUser?.uid || 'unknown'
        );
        res.json({ parcel });
      } catch (error: any) {
        const message = error?.message || 'Failed to schedule parcel.';
        if (message.startsWith('NOT_FOUND:')) {
          res.status(404).json({ error: message.replace('NOT_FOUND: ', '') });
          return;
        }
        res.status(400).json({ error: message });
      }
    }
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Joshi Couriers server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
