import { describe, it, expect } from 'vitest';
import {
  calculateDailyCollectionReport,
  computeOutstanding,
  computePaymentStatus,
} from '../../src/utils/financial';
import type { FinancialTransaction } from '../../src/types';

describe('Financial Transaction Logic', () => {
  describe('computePaymentStatus', () => {
    it('should return unpaid when nothing received', () => {
      expect(computePaymentStatus(100, 0)).toBe('unpaid');
    });

    it('should return partially_paid when partial amount received', () => {
      expect(computePaymentStatus(100, 50)).toBe('partially_paid');
    });

    it('should return paid when full amount received', () => {
      expect(computePaymentStatus(100, 100)).toBe('paid');
    });

    it('should return paid when overpaid', () => {
      expect(computePaymentStatus(100, 150)).toBe('paid');
    });
  });

  describe('computeOutstanding', () => {
    it('should compute outstanding as charge minus received', () => {
      expect(computeOutstanding(100, 30)).toBe(70);
    });

    it('should return 0 when fully paid', () => {
      expect(computeOutstanding(100, 100)).toBe(0);
    });

    it('should return 0 when nothing charged', () => {
      expect(computeOutstanding(0, 0)).toBe(0);
    });

    it('should not go negative', () => {
      expect(computeOutstanding(100, 150)).toBe(0);
    });
  });

  describe('Daily Report Calculation', () => {
    it('should count delivered parcels by delivery status and compute totals accurately', () => {
      const transactions: FinancialTransaction[] = [
        {
          id: 'JC-001',
          trackingId: 'JC-001',
          senderName: 'Ramesh',
          receiverName: 'Ganesh',
          receiverPhone: '9822011223',
          charge: 100,
          amountReceived: 0,
          outstanding: 100,
          paymentStatus: 'unpaid',
          deliveryStatus: 'delivered',
          createdAt: '2026-12-08T10:00:00+05:30',
          updatedAt: '2026-12-08T10:00:00+05:30',
        },
        {
          id: 'JC-002',
          trackingId: 'JC-002',
          senderName: 'Mahesh',
          receiverName: 'Suresh',
          receiverPhone: '9822011224',
          charge: 75,
          amountReceived: 75,
          outstanding: 0,
          paymentStatus: 'paid',
          deliveryStatus: 'in_transit',
          paymentMethod: 'upi',
          createdAt: '2026-12-08T11:00:00+05:30',
          updatedAt: '2026-12-08T11:00:00+05:30',
        },
        {
          id: 'JC-003',
          trackingId: 'JC-003',
          senderName: 'Amit',
          receiverName: 'Kiran',
          receiverPhone: '9822011225',
          charge: 95,
          amountReceived: 50,
          outstanding: 45,
          paymentStatus: 'partially_paid',
          deliveryStatus: 'delivered',
          paymentMethod: 'cash',
          createdAt: '2026-12-08T12:00:00+05:30',
          updatedAt: '2026-12-08T12:00:00+05:30',
        },
      ];

      const report = calculateDailyCollectionReport('2026-12-08', transactions);

      expect(report.parcelsDelivered).toBe(2);
      expect(report.totalExpected).toBe(270);
      expect(report.totalCollected).toBe(125);
      expect(report.totalUnpaid).toBe(145);
      expect(report.cashCollections).toBe(50);
      expect(report.upiCollections).toBe(75);
    });
  });
});
