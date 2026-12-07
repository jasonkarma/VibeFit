import type {
    Catalog,
    FilterDiagnostics,
    Product,
    RankedOutfit,
    RecommendResult,
    UserPreferences,
} from '@/types/domain';
import { outfitHasArSupport, outfitPricing } from '@/data/catalog';
import { compareRanked, scoreOutfit } from './score';

/**
 * Recommendation engine — hybrid of hard structural filters and weighted
 * scoring.
 *
 * Filters run in a fixed order and each stage records how many outfits
 * survived. That diagnostic ladder is what lets the empty state explain *why*
 * nothing matched and propose a concrete fix, instead of shrugging.
 */

interface Candidate {
    outfit: Catalog['outfits'][number];
    items: Product[];
    knownTotal: number;
    priceComplete: boolean;
    score: number;
    matchScore: number;
    reasons: string[];
}

export interface RecommendOptions {
    limit?: number;
    /** Skip merchandising diversity for diagnostics or cheapest-match searches. */
    skipDiversity?: boolean;
}

export const RECOMMENDATION_PAGE_SIZE = 6;
export const MAX_BROWSE_RESULTS = 36;

export function recommendOutfits(
    prefs: UserPreferences,
    catalog: Catalog,
    options: RecommendOptions = {},
): RecommendResult {
    const { limit = RECOMMENDATION_PAGE_SIZE, skipDiversity = false } = options;

    const productMap = new Map(catalog.products.map((p) => [p.id, p]));
    const emptyDiagnostics: FilterDiagnostics = {
        occasion: 0,
        dressCode: 0,
        department: 0,
        budget: 0,
        style: 0,
        color: 0,
        retailer: 0,
        total: catalog.outfits.length,
    };

    // Without the required structural preferences there is nothing to recommend.
    if (!prefs.occasion || !prefs.dressCode) {
        return { outfits: [], diagnostics: emptyDiagnostics };
    }

    // Stage 1 — occasion.
    const byOccasion = catalog.outfits.filter((o) => o.occasions.includes(prefs.occasion!));

    // Stage 2 — dress code.
    const byDressCode = byOccasion.filter((o) => o.dressCodes.includes(prefs.dressCode!));

    /*
     * Stage 2b — department (Sprint 3).
     *
     * `All` means "no filter" and is the default, so this stage is a no-op for any
     * session that never touched the selector. That is the whole reason the
     * preference defaults to `All` rather than to a concrete department.
     */
    const byDepartment =
        prefs.department === 'All'
            ? byDressCode
            : byDressCode.filter((outfit) => outfit.department === prefs.department);

    // Stage 3 — budget. Unknown prices are excluded from the total, never guessed.
    const priced = byDepartment.map((outfit) => {
        const items = outfit.itemIds
            .map((id) => productMap.get(id))
            .filter((item): item is Product => Boolean(item));
        const pricing = outfitPricing(items);
        return { outfit, items, ...pricing };
    });

    const withinBudget = priced.filter(({ knownTotal, outfit }) => {
        // No budget supplied yet: treat as unconstrained rather than failing closed.
        if (prefs.budget === null || prefs.budget <= 0) return true;
        // An outfit with unknown prices cannot be *proven* within budget. We still
        // admit it when the known portion fits, and flag it as price-incomplete, so
        // the user sees the uncertainty instead of a silently dropped option.
        void outfit;
        return knownTotal <= prefs.budget;
    });

    // Stage 4 — style overlap. An empty style selection means "no constraint".
    const byStyle =
        prefs.styles.length === 0
            ? withinBudget
            : withinBudget.filter(({ outfit }) => outfit.styles.some((s) => prefs.styles.includes(s)));

    // Stage 5 — colour. "No Color Preference" short-circuits this filter entirely.
    const wantsColor = prefs.colors.length > 0 && !prefs.colors.includes('No Color Preference');
    const concreteColors = prefs.colors.filter((c) => c !== 'No Color Preference');

    const byColor = wantsColor
        ? byStyle.filter(({ outfit }) => outfit.colors.some((c) => concreteColors.includes(c as never)))
        : byStyle;

    /*
     * Stage 6 — preferred retailers (Sprint 3).
     *
     * Runs LAST, deliberately. A retailer filter is the most opinionated constraint
     * a user can set (it narrows to a handful of shops), so running it before the
     * scoring and style/colour stages would make a zero-result set almost
     * un-diagnosable: the user would be told no outfit fits their budget when the
     * real cause is that they picked one shop.
     *
     * Ordering it last also keeps the diagnostics honest — every earlier stage
     * reports the count a user would get if they relaxed *only* the retailer filter,
     * which is exactly what the "Include all retailers" escape hatch needs.
     *
     * Match rule: an outfit qualifies when **at least one** of its pieces is sold by
     * a chosen retailer.
     *
     * The stricter reading ("every piece must come from a chosen shop") is tempting
     * but wrong in practice: almost no outfit is single-retailer, so picking one
     * shop would return nothing and the feature would look broken. "Show me Zara"
     * means "include looks that feature Zara", not "only fully-Zara outfits". The
     * preference UI states this rule in words so it is never a surprise.
     */
    const preferredRetailers = prefs.preferredRetailers ?? [];
    const byRetailer =
        preferredRetailers.length === 0
            ? byColor
            : byColor.filter(({ items }) =>
                items.some((item) => preferredRetailers.includes(item.retailer)),
            );

    const diagnostics: FilterDiagnostics = {
        occasion: byOccasion.length,
        dressCode: byDressCode.length,
        department: byDepartment.length,
        budget: withinBudget.length,
        style: byStyle.length,
        color: byColor.length,
        retailer: byRetailer.length,
        total: catalog.outfits.length,
    };

    const candidates: Candidate[] = byRetailer.map(({ outfit, items, knownTotal, priceComplete }) => {
        const scored = scoreOutfit({ outfit, knownTotal, priceComplete }, prefs);
        return { outfit, items, knownTotal, priceComplete, ...scored };
    });

    candidates.sort(compareRanked);

    // Two styling recipes can describe the same cart. Show it once for this
    // search, keeping the metadata from the better match.
    const seen = new Set<string>();
    const unique = candidates.filter(({ outfit }) => {
        const signature = [...outfit.itemIds].sort().join('|');
        if (seen.has(signature)) return false;
        seen.add(signature);
        return true;
    });
    diagnostics.retailer = unique.length;
    const selected = skipDiversity ? unique : applyDiversity(unique, limit);

    return {
        outfits: selected.slice(0, limit).map(toRankedOutfit),
        diagnostics,
    };
}

/**
 * Give the best match the first slot, then spread the results across lead
 * garments, shops, and price bands. This only reorders eligible outfits. A
 * higher-priced look never gets to bypass the user's budget or other filters.
 */
function applyDiversity(candidates: Candidate[], limit: number): Candidate[] {
    const pool = candidates.map((candidate) => {
        const lead = candidate.items.find((item) => item.slot === 'top' || item.slot === 'dress');
        const { knownTotal, priceComplete } = candidate;
        const priceBand = !priceComplete ? -1 : knownTotal < 100 ? 0 : knownTotal < 200 ? 1 : knownTotal < 350 ? 2 : 3;
        return { candidate, key: lead?.id ?? candidate.outfit.id, retailer: lead?.retailer ?? '', priceBand };
    });
    const chosen: Candidate[] = [];
    const garmentCounts = new Map<string, number>();
    const shopCounts = new Map<string, number>();
    const bandCounts = new Map<number, number>();

    while (chosen.length < limit && pool.length > 0) {
        let bestIndex = 0;
        let bestScore = -Infinity;
        let fewestSameGarment = Infinity;
        for (let i = 0; i < pool.length; i++) {
            const { candidate, key, retailer, priceBand } = pool[i];
            const repeats = garmentCounts.get(key) ?? 0;
            const score = candidate.score
                - 9 * Math.min(shopCounts.get(retailer) ?? 0, 3)
                - 7 * Math.min(bandCounts.get(priceBand) ?? 0, 3);
            if (repeats < fewestSameGarment || (repeats === fewestSameGarment && score > bestScore)) {
                fewestSameGarment = repeats;
                bestScore = score;
                bestIndex = i;
            }
        }
        const [{ candidate, key, retailer, priceBand }] = pool.splice(bestIndex, 1);
        garmentCounts.set(key, (garmentCounts.get(key) ?? 0) + 1);
        shopCounts.set(retailer, (shopCounts.get(retailer) ?? 0) + 1);
        bandCounts.set(priceBand, (bandCounts.get(priceBand) ?? 0) + 1);
        chosen.push(candidate);
    }

    return chosen;
}

function toRankedOutfit(candidate: Candidate): RankedOutfit {
    return {
        outfit: candidate.outfit,
        items: candidate.items,
        knownTotal: candidate.knownTotal,
        priceComplete: candidate.priceComplete,
        matchScore: candidate.matchScore,
        reasons: candidate.reasons,
        arReady: outfitHasArSupport(candidate.items),
    };
}
