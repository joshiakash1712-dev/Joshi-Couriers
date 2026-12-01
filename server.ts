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
  createParcelBookingInDb,
  deleteParcelInDb,
  getParcelByTrackingId,
  getParcelsForUser,
  updateParcelPaymentInDb,
  updateParcelStatusInDb,
} from './src/db/parcels.ts';
import type { ParcelStatus, UserRole } from './src/types.ts';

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
