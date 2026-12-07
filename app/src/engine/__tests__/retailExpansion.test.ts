import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { catalog } from '@/data/catalog';
import expansion from '@/data/retailExpansion.json';
import {
    DRESS_CODES, EMPTY_PREFERENCES, GARMENT_DEPARTMENTS, OCCASIONS,
    type UserPreferences,
} from '@/types/domain';
import { rankedOutfitById } from '../lookup';
import { recommendOutfits } from '../recommend';
import { computeRelaxOptions } from '../relax';

const getMatches = (patch: Partial<UserPreferences>) => recommendOutfits(
    { ...EMPTY_PREFERENCES, budget: 1500, ...patch }, catalog,
    { limit: Infinity, skipDiversity: true },
).outfits;

describe('expanded shopping catalog', () => {
    it('supplies product-level links, photo provenance and local assets for every added item', () => {
        expect(expansion.products.length).toBeGreaterThanOrEqual(120);
        expect(new Set(catalog.products.map(({ retailer }) => retailer)).size).toBeGreaterThanOrEqual(25);
        const cartItems = new Set(catalog.outfits.flatMap((outfit) => outfit.itemIds));
        for (const product of expansion.products) {
            expect(cartItems.has(product.id)).toBe(true);
            expect(product.productUrl).toMatch(/^https:\/\/.+\/.+/);
            expect(product.productUrlVerifiedAt).toBe(product.priceRetrievedAt);
            expect(product.imageSource).toMatch(/^https:\/\//);
            expect(existsSync(resolve('public', '.' + product.image)), product.image).toBe(true);
            expect(product.price).toBeGreaterThan(0);
        }
    });

    it('has several distinct choices for each department and supported occasion/formality pair', () => {
        for (const department of GARMENT_DEPARTMENTS) {
            for (const occasion of OCCASIONS) {
                for (const dressCode of DRESS_CODES) {
                    // A plain casual outing is not an office function or a gala.
                    if (occasion === 'Casual Outing' && dressCode !== 'Casual' && dressCode !== 'Smart Casual') continue;
                    const choices = getMatches({ department, occasion, dressCode });
                    expect(choices.length, `${department} · ${occasion} · ${dressCode}`)
                        .toBeGreaterThanOrEqual(3);
                }
            }
        }
    });

    it('keeps filters strict, including for an exact retailer, palette and style', () => {
        const choices = getMatches({
            occasion: 'Wedding', dressCode: 'Cocktail', department: 'Womenswear',
            preferredRetailers: ['Petal & Pup'], styles: ['Bohemian'], colors: ['Colorful'], budget: 220,
        });
        expect(choices.length).toBeGreaterThan(1);
        for (const entry of choices) {
            expect(entry.knownTotal).toBeLessThanOrEqual(220);
            expect(entry.outfit.colors).toContain('Colorful');
            expect(entry.outfit.styles).toContain('Bohemian');
            expect(entry.items.some(({ retailer }) => retailer === 'Petal & Pup')).toBe(true);
            expect(entry.items.every(({ department }) => department === 'Womenswear')).toBe(true);
        }
    });

    it('offers complete low-cost looks as well as premium formal choices', () => {
        const casual = { occasion: 'Casual Outing', dressCode: 'Casual' } as const;
        expect(getMatches({ ...casual, department: 'Womenswear', budget: 50 }).length).toBeGreaterThan(2);
        expect(getMatches({ ...casual, department: 'Menswear', budget: 80 }).length).toBeGreaterThan(2);
        const tailored = getMatches({
            occasion: 'Work', dressCode: 'Business Formal', department: 'Menswear', budget: 1400,
        });
        expect(tailored.some(({ knownTotal }) => knownTotal < 250)).toBe(true);
        expect(tailored.some(({ knownTotal }) => knownTotal > 1000)).toBe(true);
    });

    it('mixes lead retailers on the first page and shows a cart only once', () => {
        const prefs = {
            ...EMPTY_PREFERENCES, occasion: 'Work', dressCode: 'Smart Casual', budget: 400,
        } as const;
        const firstPage = recommendOutfits(prefs, catalog).outfits;
        const leadShops = new Set(firstPage.map((entry) =>
            entry.items.find(({ slot }) => slot === 'top' || slot === 'dress')?.retailer,
        ));
        expect(leadShops.size).toBeGreaterThanOrEqual(3);
        const choices = getMatches(prefs);
        expect(new Set(choices.map(({ outfit }) => [...outfit.itemIds].sort().join('|'))).size).toBe(choices.length);
    });

    it('opens a generated dress outfit by its durable ID even without recommendation preferences', () => {
        const dress = getMatches({ occasion: 'Wedding', dressCode: 'Cocktail', department: 'Womenswear' })
            .find((entry) => entry.outfit.id.startsWith('mix-') && entry.items.some(({ slot }) => slot === 'dress'))!;
        expect(dress).toBeDefined();
        const restored = rankedOutfitById(dress.outfit.id, EMPTY_PREFERENCES, catalog);
        expect(restored?.outfit.itemIds).toEqual(dress.outfit.itemIds);
        expect(restored?.arReady).toBe(false);
    });

    it('can recover when both the chosen and adjacent codes are unavailable without silently loosening anything', () => {
        const prefs = {
            ...EMPTY_PREFERENCES, occasion: 'Casual Outing', dressCode: 'Black Tie',
            budget: 80, department: 'Menswear', styles: ['Streetwear'], colors: ['Colorful'],
        } satisfies UserPreferences;
        expect(recommendOutfits(prefs, catalog).outfits).toEqual([]);
        const [alternative] = computeRelaxOptions(prefs, catalog);
        expect(alternative).toBeDefined();
        expect(alternative.patch.occasion).toBeUndefined();
        expect(alternative.patch.department).toBeUndefined();
        expect(alternative.patch.budget).toBe(80);
        expect(getMatches({ ...prefs, ...alternative.patch }).length).toBe(alternative.resultCount);
    });
});
