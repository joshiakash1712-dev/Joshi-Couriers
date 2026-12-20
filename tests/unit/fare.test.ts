import { describe, it, expect } from 'vitest';
import { computeAuthoritativeFare } from '../../src/utils/parcelLogic';

describe('computeAuthoritativeFare', () => {
  it('should compute fare for documents under 1 kg', () => {
    const fare = computeAuthoritativeFare('Documents / Legal Papers', 'Under 1 kg (Light)');
    expect(fare).toBe(70);
  });

  it('should compute fare for medicines 1 to 3 kg', () => {
    const fare = computeAuthoritativeFare('Medicines', '1 to 3 kg');
    expect(fare).toBe(90); // 75 + 15
  });

  it('should compute fare for clothing 5 to 10 kg', () => {
    const fare = computeAuthoritativeFare('Clothing / Garments', '5 to 10 kg');
    expect(fare).toBe(125); // 80 + 45
  });

  it('should clamp computed fare to minimum 70', () => {
    const fare = computeAuthoritativeFare('Documents / Legal Papers', 'Under 1 kg (Light)', 50);
    expect(fare).toBe(70);
  });

  it('should clamp computed fare to maximum 130', () => {
    const fare = computeAuthoritativeFare('Auto Parts & Machinery', '10+ kg');
    expect(fare).toBe(130); // 100 + 60 = 160, clamped to 130
  });

  it('should ignore customer clientFare tampering on canonical rates', () => {
    const fare = computeAuthoritativeFare('Documents / Legal Papers', 'Under 1 kg (Light)', 100);
    expect(fare).toBe(70);
  });

  it('should allow explicit staff fare override within permitted bounds', () => {
    const fare = computeAuthoritativeFare(
      'Documents / Legal Papers',
      'Under 1 kg (Light)',
      180,
      true
    );
    expect(fare).toBe(180);
  });

  it('should reject staff fare below 70', () => {
    const fare = computeAuthoritativeFare(
      'Documents / Legal Papers',
      'Under 1 kg (Light)',
      60,
      true
    );
    expect(fare).toBe(70);
  });

  it('should reject staff fare above 50000', () => {
    const fare = computeAuthoritativeFare(
      'Documents / Legal Papers',
      'Under 1 kg (Light)',
      60000,
      true
    );
    expect(fare).toBe(70);
  });
});
