import { describe, expect, it } from 'vitest';
import { checkItem, mergeConstraints, normalizeAllergens } from '../src/safety.js';

const veg = { isVeg: true, allergens: ['dairy'], spiceLevel: 2 };
const chicken = { isVeg: false, allergens: [], spiceLevel: 2 };
const noVegRule = { vegetarian: false, excludedAllergens: [] as string[] };

describe('checkItem', () => {
  it('allows a safe vegetarian dish', () => {
    expect(checkItem(veg, { vegetarian: true, excludedAllergens: ['peanut'] }).ok).toBe(true);
  });
  it('blocks non-veg for a vegetarian', () => {
    const r = checkItem(chicken, { vegetarian: true, excludedAllergens: [] });
    expect(r.ok).toBe(false);
  });
  it('fails closed for Jain users when Jain suitability is unknown', () => {
    const r = checkItem({ ...veg, isJain: null }, { vegetarian: true, diet: 'jain', excludedAllergens: [] });
    expect(r).toEqual({ ok: false, reasons: ['NOT_JAIN: not verified Jain-friendly'] });
  });
  it('blocks a dish containing an excluded allergen', () => {
    const r = checkItem({ ...veg, allergens: ['peanut'] }, { ...noVegRule, excludedAllergens: ['peanut'] });
    expect(r).toEqual({ ok: false, reasons: ['ALLERGEN: contains peanut'] });
  });
  it('fails closed when allergen data is missing and the user has an allergy', () => {
    expect(checkItem({ ...veg, allergens: null }, { ...noVegRule, excludedAllergens: ['peanut'] }).ok).toBe(false);
  });
  it('does not care about missing allergen data when the user has no allergy', () => {
    expect(checkItem({ ...veg, allergens: null }, noVegRule).ok).toBe(true);
  });
  it('reports every reason at once', () => {
    const r = checkItem({ isVeg: false, allergens: ['peanut'], spiceLevel: 3 }, { vegetarian: true, excludedAllergens: ['peanut'], maxSpice: 1 });
    expect(r.ok === false && r.reasons.length).toBe(3);
  });
});

describe('normalizeAllergens', () => {
  it('maps "nuts" to peanut AND tree_nut', () => {
    expect(normalizeAllergens(['nuts']).allergens.sort()).toEqual(['peanut', 'tree_nut']);
  });
  it('handles plurals and case', () => {
    expect(normalizeAllergens(['Peanuts']).allergens).toEqual(['peanut']);
  });
  it('returns words it does not know instead of dropping them', () => {
    expect(normalizeAllergens(['peanut', 'kryptonite']).unknown).toEqual(['kryptonite']);
  });
});

describe('mergeConstraints', () => {
  it('takes the stricter of both sides', () => {
    const m = mergeConstraints({ vegetarian: true, excludedAllergens: ['dairy'], maxSpice: 3 }, { excludedAllergens: ['peanut'], maxSpice: 1 });
    expect(m).toEqual({ vegetarian: true, excludedAllergens: ['dairy', 'peanut'], maxSpice: 1 });
  });
});
