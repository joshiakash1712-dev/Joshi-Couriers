// @vitest-environment node
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApiApp } from '../../server.ts';
import {
  buildTrackingSummary,
  computeAuthoritativeFare,
  isUserOwnerOfParcel,
  maskParcelForPublic,
} from '../../src/utils/parcelLogic.ts';
import type { ParcelItem, UserProfile } from '../../src/types.ts';

const baseUser = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: 'uid-cust-1',
  email: 'merchant@example.com',
  name: 'Ramesh Traders',
  phone: '9876543210',
  businessName: '',
  city: 'Jalna',
  defaultAddress: 'Main Road, Jalna',
  role: 'customer',
  accountType: 'personal',
  accountStatus: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

describe('Security, Ownership & Server Route Integrity', () => {
  describe('isUserOwnerOfParcel', () => {
    const sampleParcel = {
      userId: 'uid-real-owner',
      senderEmail: 'sender@shop.in',
      receiverEmail: 'receiver@shop.in',
      senderPhone: '+91 98220 11223',
      receiverPhone: '9922033445',
    };

    it('matches by verified Firebase userId', () => {
      expect(
        isUserOwnerOfParcel(baseUser({ id: 'uid-real-owner' }), sampleParcel)
      ).toBe(true);
      expect(
        isUserOwnerOfParcel(baseUser({ id: 'uid-other' }), sampleParcel)
      ).toBe(false);
    });

    it('blocks unverified email claims from matching ownership', () => {
      const attacker = baseUser({ email: 'sender@shop.in', id: 'uid-attacker' });
      expect(isUserOwnerOfParcel(attacker, sampleParcel, { emailVerified: false })).toBe(
        false
      );
    });

    it('allows verified email claims while blocking synthetic firebase.local emails', () => {
      const legit = baseUser({ email: 'receiver@shop.in', id: 'uid-receiver' });
      expect(isUserOwnerOfParcel(legit, sampleParcel, { emailVerified: true })).toBe(
        true
      );

      const syntheticParcel = { ...sampleParcel, senderEmail: 'spoof@firebase.local' };
      const syntheticUser = baseUser({ email: 'spoof@firebase.local', id: 'uid-other' });
      expect(
        isUserOwnerOfParcel(syntheticUser, syntheticParcel, { emailVerified: true })
      ).toBe(false);
    });

    it('blocks user-editable profile phone from matching and requires verified token phone', () => {
      const phoneSpoofer = baseUser({
        id: 'uid-spoofer',
        phone: '9822011223',
      });
      expect(isUserOwnerOfParcel(phoneSpoofer, sampleParcel)).toBe(false);
      expect(
        isUserOwnerOfParcel(phoneSpoofer, sampleParcel, {
          verifiedPhone: '+919822011223',
        })
      ).toBe(true);
    });
  });

  describe('Public Tracking PII Masking & Authoritative Fare', () => {
    const sampleParcel: ParcelItem = {
      id: 'JC-849200',
      userId: 'uid-real-owner',
      senderName: 'Mahesh Pharma',
      senderPhone: '9822011223',
      senderEmail: 'mahesh@example.com',
      senderBusiness: 'Mahesh Medicals',
      pickupAddress: 'Shop 4, Mondha Market, Jalna',
      fromLocationId: 'jalna',
      fromCity: 'Jalna',
      toLocationId: 'partur',
      toCity: 'Partur',
      receiverName: 'Ganesh Medical',
      receiverPhone: '9422099887',
      receiverEmail: 'ganesh@example.com',
      deliveryAddress: 'Station Road, Partur',
      parcelType: 'Medicines / Medical Samples',
      weightCategory: '1 to 3 kg (Medium)',
      notes: 'Fragile vial box',
      fare: 90,
      paymentMode: 'cash_on_delivery',
      paymentStatus: 'pending',
      status: 'picked',
      scheduledDeliveryDate: '2026-12-08',
      deliverySlot: 'Tomorrow 6:30-8:30 AM',
      createdAt: '2026-12-07T04:00:00.000Z',
      history: [
        {
          status: 'picked',
          timestamp: '2026-12-07T04:00:00.000Z',
          location: 'Jalna',
          note: 'Loaded into MH21 V 6370, call 9822011223 for details',
        },
      ],
    };

    it('strips PII and vehicle registration from public tracking summary and masked parcel', () => {
      const masked = maskParcelForPublic(sampleParcel);
      expect(masked.senderPhone).toBe('');
      expect(masked.receiverPhone).toBe('');
      expect(masked.senderName).toBe('Verified Sender');
      expect(masked.pickupAddress).not.toContain('Mondha');
      expect(masked.history[0].note).not.toContain('MH21 V 6370');
      expect(masked.history[0].note).not.toContain('9822011223');

      const summary = buildTrackingSummary(sampleParcel);
      expect(summary).not.toHaveProperty('senderName');
      expect(summary).not.toHaveProperty('senderPhone');
      expect(summary).not.toHaveProperty('receiverPhone');
      expect(summary.history[0].note).not.toContain('MH21 V 6370');
    });

    it('computes authoritative fare ignoring tampered customer client fare', () => {
      expect(
        computeAuthoritativeFare(
          'Auto / Machinery Spare Parts',
          '15 to 25 kg (Bulk/Commercial)',
          70,
          false
        )
      ).toBe(130);
    });
  });

  describe('Express Server Routes', () => {
    it('serves /api/health and returns 404 on removed legacy SQL API endpoints', async () => {
      const app = createApiApp();

      const healthRes = await request(app).get('/api/health');
      expect(healthRes.status).toBe(200);
      expect(healthRes.body).toEqual({ ok: true });

      const unknownRes = await request(app).get('/api/parcels');
      expect(unknownRes.status).toBe(404);
      expect(unknownRes.body).toEqual({ error: 'API route not found.' });
    });
  });
});
