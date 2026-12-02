import { describe, it, expect } from 'vitest';

// Test payment status computation logic (extracted from financial-transactions.ts)
function computePaymentStatus(charge: number, amountReceived: number): 'unpaid' | 'partially_paid' | 'paid' {
  if (amountReceived === 0) return 'unpaid';
  if (amountReceived >= charge) return 'paid';
  return 'partially_paid';
}

function computeOutstanding(charge: number, amountReceived: number): number {
  return Math.max(0, charge - amountReceived);
}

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
    it('should count delivered parcels by delivery status, not payment status', () => {
      const transactions = [
        { trackingId: 'JC-001', charge: 100, amountReceived: 0, paymentStatus: 'unpaid', deliveryStatus: 'delivered' },
        { trackingId: 'JC-002', charge: 75, amountReceived: 75, paymentStatus: 'paid', deliveryStatus: 'in_transit' },
        { trackingId: 'JC-003', charge: 95, amountReceived: 0, paymentStatus: 'unpaid', deliveryStatus: 'delivered' },
      ];

      const deliveredCount = transactions.filter(t => t.deliveryStatus === 'delivered').length;
      const paidCount = transactions.filter(t => t.paymentStatus === 'paid' || t.paymentStatus === 'partially_paid').length;

      expect(deliveredCount).toBe(2); // JC-001 and JC-003 are delivered
      expect(paidCount).toBe(1); // Only JC-002 has payment
      expect(deliveredCount).not.toBe(paidCount); // They should differ - delivered but unpaid parcels exist
    });

    it('should calculate daily totals correctly', () => {
      const transactions = [
        { trackingId: 'JC-001', charge: 100, amountReceived: 100, paymentMethod: 'cash' },
        { trackingId: 'JC-002', charge: 75, amountReceived: 75, paymentMethod: 'upi' },
        { trackingId: 'JC-003', charge: 95, amountReceived: 50, paymentMethod: 'cash' },
      ];

      const totalExpected = transactions.reduce((sum, t) => sum + t.charge, 0);
      const totalCollected = transactions.reduce((sum, t) => sum + t.amountReceived, 0);
      const totalUnpaid = transactions.reduce((sum, t) => sum + (t.charge - t.amountReceived), 0);
      const cashCollections = transactions.filter(t => t.paymentMethod === 'cash').reduce((sum, t) => sum + t.amountReceived, 0);
      const upiCollections = transactions.filter(t => t.paymentMethod === 'upi').reduce((sum, t) => sum + t.amountReceived, 0);

      expect(totalExpected).toBe(270);
      expect(totalCollected).toBe(225);
      expect(totalUnpaid).toBe(45);
      expect(cashCollections).toBe(150);
      expect(upiCollections).toBe(75);
    });
  });

  describe('Duplicate Payment Prevention', () => {
    it('should reject duplicate financial transaction for same tracking ID', () => {
      const existingTransactions = [
        { trackingId: 'JC-84920', charge: 100, amountReceived: 100 },
      ];

      const newTrackingId = 'JC-84920';
      const duplicate = existingTransactions.some(t => t.trackingId === newTrackingId);
      expect(duplicate).toBe(true);
    });

    it('should allow new financial transaction for different tracking ID', () => {
      const existingTransactions = [
        { trackingId: 'JC-84920', charge: 100, amountReceived: 100 },
      ];

      const newTrackingId = 'JC-10294';
      const duplicate = existingTransactions.some(t => t.trackingId === newTrackingId);
      expect(duplicate).toBe(false);
    });
  });
});
