import { describe, it, expect } from 'vitest';

// Local copies of pure functions from AuthParcelContext
function normalizeTrackingId(raw: string): string {
  const compact = (raw || '').trim().replace(/^#/, '').replace(/\s+/g, '').toUpperCase();
  if (!compact) return '';
  if (/^JC\d{4,12}$/.test(compact)) {
    return `JC-${compact.slice(2)}`;
  }
  if (/^\d{4,12}$/.test(compact)) {
    return `JC-${compact}`;
  }
  return compact.slice(0, 40);
}

function getCanonicalPhase(status: string): 'shipped' | 'picked' | 'ordered' {
  if (status === 'shipped' || status === 'delivered') return 'shipped';
  if (
    status === 'picked' ||
    status === 'picked_up' ||
    status === 'in_transit' ||
    status === 'arrived_partur' ||
    status === 'out_for_delivery'
  ) {
    return 'picked';
  }
  return 'ordered';
}

describe('normalizeTrackingId', () => {
  it('should normalize plain numeric ID', () => {
    expect(normalizeTrackingId('84920')).toBe('JC-84920');
  });

  it('should normalize ID with JC prefix', () => {
    expect(normalizeTrackingId('JC-84920')).toBe('JC-84920');
  });

  it('should normalize ID with # prefix', () => {
    expect(normalizeTrackingId('#JC-84920')).toBe('JC-84920');
  });

  it('should normalize ID with spaces', () => {
    expect(normalizeTrackingId('JC 84920')).toBe('JC-84920');
  });

  it('should return empty for empty input', () => {
    expect(normalizeTrackingId('')).toBe('');
  });

  it('should return raw for non-matching format', () => {
    expect(normalizeTrackingId('ABC-123')).toBe('ABC-123');
  });
});

describe('getCanonicalPhase', () => {
  it('should map shipped to shipped', () => {
    expect(getCanonicalPhase('shipped')).toBe('shipped');
  });

  it('should map delivered to shipped', () => {
    expect(getCanonicalPhase('delivered')).toBe('shipped');
  });

  it('should map in_transit to picked', () => {
    expect(getCanonicalPhase('in_transit')).toBe('picked');
  });

  it('should map out_for_delivery to picked', () => {
    expect(getCanonicalPhase('out_for_delivery')).toBe('picked');
  });

  it('should map ordered to ordered', () => {
    expect(getCanonicalPhase('ordered')).toBe('ordered');
  });

  it('should map pending_approval to ordered', () => {
    expect(getCanonicalPhase('pending_approval')).toBe('ordered');
  });
});
