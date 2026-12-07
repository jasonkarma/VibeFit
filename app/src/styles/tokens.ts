/**
 * Editorial Obsidian & Champagne. Tailwind binds these roles to CSS variables
 * so the whole app can switch palettes without changing its components.
 */

export const palette = {
    obsidian: '#09090B',
    foreground: '#FFFFFF',
    champagne: '#E5C158',
    champagneSoft: '#EFDC97',
    champagneDeep: '#C9A63F',
    champagnePale: '#F7EBC0',
    champagneShade: '#A8882E',
    onAccent: '#09090B',
    violet: '#A855F7',
    comfortable: '#34D399',
    tight: '#FBBF24',
    over: '#FB7185',
    textPrimary: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textTertiary: '#71717A',
} as const;

export const themePalettes = {
    dark: palette,
    light: {
        obsidian: '#F6F1E8',
        foreground: '#241E1B',
        champagne: '#745018',
        champagneSoft: '#674512',
        champagneDeep: '#805A20',
        champagnePale: '#62400D',
        champagneShade: '#684713',
        onAccent: '#FFFCF4',
        violet: '#63269B',
        comfortable: '#11664A',
        tight: '#85520C',
        over: '#A82948',
        textPrimary: '#2D241F',
        textSecondary: '#574B43',
        textTertiary: '#695D55',
    },
} as const satisfies Record<string, Record<keyof typeof palette, string>>;

export type ColorTheme = keyof typeof themePalettes;

export const themeSurfaces = {
    dark: {
        panel: 'rgb(255 255 255 / 0.03)',
        panelHover: 'rgb(255 255 255 / 0.05)',
        meshGold: 'rgb(212 175 55 / 0.08)',
        meshViolet: 'rgb(139 92 246 / 0.07)',
        glassEdge: 'rgb(255 255 255 / 0.06)',
        elevationShadow: 'rgb(0 0 0 / 0.8)',
        accentGlow: 0.35,
        grainOpacity: 0.035,
    },
    light: {
        panel: '#FFFCF7',
        panelHover: '#FFFEFB',
        meshGold: 'rgb(208 164 91 / 0.15)',
        meshViolet: 'rgb(177 149 207 / 0.16)',
        glassEdge: 'rgb(255 255 255 / 0.7)',
        elevationShadow: 'rgb(79 61 41 / 0.23)',
        accentGlow: 0.19,
        grainOpacity: 0.018,
    },
} as const;

export const typeScale = {
    display: { xl: '3.5rem', lg: '3rem', md: '2.5rem' },
    heading: { md: '1.75rem', sm: '1.5rem' },
    body: '0.9375rem',
    label: '0.8125rem',
    mono: '0.8125rem',
} as const;

export const radii = {
    surface: '1rem',
    tile: '0.875rem',
    pill: '999px',
} as const;

/**
 * Budget tiers drive the non-authoritative tier bar next to the budget input.
 * These are presentational hints only — never validation.
 */
export const budgetTiers = [
    { id: 'essential', label: 'Essential', min: 1, max: 99, blurb: 'Everyday staples' },
    { id: 'curated', label: 'Curated', min: 100, max: 199, blurb: 'Considered basics' },
    { id: 'elevated', label: 'Elevated', min: 200, max: 349, blurb: 'Designer-leaning pieces' },
    { id: 'atelier', label: 'Atelier', min: 350, max: Number.POSITIVE_INFINITY, blurb: 'Statement tailoring' },
] as const;

export type BudgetTierId = (typeof budgetTiers)[number]['id'];

export function budgetTierFor(amount: number): (typeof budgetTiers)[number] | null {
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return budgetTiers.find((tier) => amount >= tier.min && amount <= tier.max) ?? null;
}

/**
 * Relative luminance / contrast ratio helpers. Used by `tokens.test.ts` to guard
 * that shipped colour combinations stay readable.
 */
export function hexToRgb(hex: string): [number, number, number] {
    const clean = hex.replace('#', '');
    const full =
        clean.length === 3
            ? clean
                .split('')
                .map((c) => c + c)
                .join('')
            : clean;
    return [
        Number.parseInt(full.slice(0, 2), 16),
        Number.parseInt(full.slice(2, 4), 16),
        Number.parseInt(full.slice(4, 6), 16),
    ];
}

function relativeLuminance(hex: string): number {
    const [r, g, b] = hexToRgb(hex).map((channel) => {
        const srgb = channel / 255;
        return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number {
    const l1 = relativeLuminance(foreground);
    const l2 = relativeLuminance(background);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
}
