import { describe, it, expect } from 'vitest';
import {
  getCanonicalPhase,
  normalizeTrackingId,
} from '../../src/utils/parcelLogic';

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
