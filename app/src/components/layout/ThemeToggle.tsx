import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/cn';
import { themePalettes, type ColorTheme } from '@/styles/tokens';

// Also read in index.html to avoid a dark flash on a saved light-mode visit.
const STORAGE_KEY = 'vibefit:color-theme';

function readTheme(): ColorTheme {
    try {
        return window.localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
        return 'dark';
    }
}

export function ThemeToggle() {
    const [theme, setTheme] = useState(readTheme);
    const isLight = theme === 'light';

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        document.querySelector('meta[name="theme-color"]')
            ?.setAttribute('content', themePalettes[theme].obsidian);
    }, [theme]);

    function toggle() {
        const next = isLight ? 'dark' : 'light';
        setTheme(next);
        try {
            window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
            // It still works for the current visit if persistence is unavailable.
        }
    }

    return (
        <button
            type="button"
            role="switch"
            aria-label="Light mode"
            aria-checked={isLight}
            title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={toggle}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-white/25 bg-panel px-1 text-obsidian-400 transition-colors hover:border-champagne/60 hover:bg-panel-hover"
        >
            <span className="relative grid h-7 w-14 grid-cols-2 place-items-center" aria-hidden="true">
                <span
                    className={cn(
                        'absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-champagne transition-transform motion-reduce:transition-none',
                        isLight && 'translate-x-7',
                    )}
                />
                <Moon className={cn('relative h-3.5 w-3.5', !isLight && 'text-on-accent')} />
                <Sun className={cn('relative h-3.5 w-3.5', isLight && 'text-on-accent')} />
            </span>
        </button>
    );
}
