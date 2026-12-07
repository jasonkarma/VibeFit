import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';
import { hexToRgb, themePalettes, themeSurfaces, type ColorTheme } from './src/styles/tokens';

type PaletteRole = keyof typeof themePalettes.dark;
const color = (role: PaletteRole) => `rgb(var(--color-${role}) / <alpha-value>)`;

function themeVariables(theme: ColorTheme) {
    return {
        colorScheme: theme,
        ...Object.fromEntries(
            Object.entries(themePalettes[theme]).map(([role, hex]) => [
                `--color-${role}`, hexToRgb(hex).join(' '),
            ]),
        ),
        ...Object.fromEntries(
            Object.entries(themeSurfaces[theme]).map(([role, value]) => [`--surface-${role}`, String(value)]),
        ),
    };
}

export default {
    content: ['./index.html', './src/**/*.{ts,tsx}'],
    theme: {
        extend: {
            colors: {
                // Legacy white/obsidian utilities represent UI foreground/canvas.
                // Product photography and camera pixels are not themed.
                white: color('foreground'),
                obsidian: {
                    DEFAULT: color('obsidian'),
                    50: color('textPrimary'),
                    400: color('textSecondary'),
                    500: color('textTertiary'),
                },
                champagne: {
                    DEFAULT: color('champagne'),
                    100: color('champagnePale'),
                    200: color('champagneSoft'),
                    300: color('champagne'),
                    400: color('champagneDeep'),
                    500: color('champagneShade'),
                },
                'on-accent': color('onAccent'),
                panel: { DEFAULT: 'var(--surface-panel)', hover: 'var(--surface-panelHover)' },
                violet: {
                    DEFAULT: color('violet'),
                    accent: color('violet'),
                },
                fit: {
                    comfortable: color('comfortable'),
                    tight: color('tight'),
                    over: color('over'),
                },
            },
            fontFamily: {
                display: ['"Instrument Serif"', '"Cormorant Garamond"', 'Georgia', 'serif'],
                sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
            },
            boxShadow: {
                glass: '0 1px 0 var(--surface-glassEdge) inset',
                'glass-lg': '0 1px 0 var(--surface-glassEdge) inset, 0 24px 60px -24px var(--surface-elevationShadow)',
                'glow-gold': '0 0 0 1px rgb(var(--color-champagne) / var(--surface-accentGlow)), 0 0 32px -8px rgb(var(--color-champagne) / var(--surface-accentGlow))',
                'glow-violet': '0 0 0 1px rgb(var(--color-violet) / var(--surface-accentGlow)), 0 0 32px -8px rgb(var(--color-violet) / var(--surface-accentGlow))',
            },
            borderRadius: {
                surface: '1rem',
                tile: '0.875rem',
            },
            transitionTimingFunction: {
                editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
        },
    },
    plugins: [
        plugin(({ addBase }) => addBase({
            ':root': themeVariables('dark'),
            ':root[data-theme="light"]': themeVariables('light'),
        })),
    ],
} satisfies Config;
