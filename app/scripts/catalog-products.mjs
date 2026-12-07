import { readFile } from 'node:fs/promises';

/** Keep both link audit commands pointed at the same inventory as the app. */
export async function readCatalogProducts(onlyId) {
    const [base, expansion] = await Promise.all(
        ['catalog.json', 'retailExpansion.json'].map(async (file) =>
            JSON.parse(await readFile(new URL(`../src/data/${file}`, import.meta.url), 'utf8')),
        ),
    );
    const all = [...base.products, ...expansion.products];
    const products = onlyId ? all.filter(({ id }) => id === onlyId) : all;
    if (products.length === 0) throw new Error(`Unknown catalog product: ${onlyId}`);
    return { version: expansion.version, products };
}
