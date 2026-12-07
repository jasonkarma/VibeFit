import type { z } from 'zod';
import type { Outfit, Product, Slot } from '@/types/domain';
import type { outfitRecipeSchema } from './catalog.schema';

type OutfitRecipe = z.infer<typeof outfitRecipeSchema>;

/**
 * Build shoppable variations from approved sets of interchangeable pieces.
 * IDs depend on the recipe and exact items, not the user's filters or their
 * rank, so a generated look can be saved or opened directly after a refresh.
 */
export function expandOutfits(recipes: OutfitRecipe[], products: Product[]): Outfit[] {
    const productMap = new Map(products.map((item) => [item.id, item]));

    return recipes.flatMap(({ groups, id, name, ...metadata }) => {
        const usedSlots = new Set<Slot>();
        const itemGroups = groups.map((group) => {
            const items = group.map((itemId) => {
                const item = productMap.get(itemId);
                if (!item || item.department !== metadata.department) {
                    throw new Error(`Recipe "${id}" has an unknown or incompatible item "${itemId}".`);
                }
                return item;
            });
            const { slot } = items[0];
            if (usedSlots.has(slot) || items.some((item) => item.slot !== slot)) {
                throw new Error(`Recipe "${id}" has inconsistent alternatives for "${slot}".`);
            }
            usedSlots.add(slot);
            return items;
        });

        const combinations = itemGroups.reduce<Product[][]>(
            (previous, group) => previous.flatMap((items) => group.map((item) => [...items, item])),
            [[]],
        );

        return combinations.map((items, index) => ({
            ...metadata,
            id: `mix-${id}~${items.map((item) => item.id).join('~')}`,
            name: combinations.length === 1 ? name : `${name} · ${index + 1}`,
            itemIds: items.map((item) => item.id),
            colors: [...new Set(items.flatMap((item) => item.colors))],
            heroImage: null,
        }));
    });
}
