import { Link, NavLink } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
    /** Where the wordmark links to. Results screen points back to preferences. */
    homeHref?: string;
}

/**
 * Editorial masthead: serif wordmark, mono capability note, reset affordance.
 */
export function Header({ homeHref = '/preferences' }: HeaderProps) {
    return (
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-7 sm:px-6">
            <Link
                to={homeHref}
                className="group flex items-baseline gap-2.5 rounded-md"
                aria-label="VibeFit home"
            >
                <span className="font-display text-2xl tracking-tight text-white">VibeFit</span>
                <span className="hidden font-data text-[0.625rem] uppercase tracking-[0.18em] text-obsidian-500 sm:inline">
                    AI Styling
                </span>
            </Link>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <nav aria-label="Main navigation">
                    <NavLink
                        to="/saved"
                        className="flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-panel px-3 text-xs font-medium text-obsidian-50 transition-colors hover:border-champagne/45 hover:text-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-champagne aria-[current=page]:border-champagne/45 aria-[current=page]:text-champagne"
                    >
                        <Heart className="h-4 w-4" aria-hidden="true" />
                        Saved Outfits
                    </NavLink>
                </nav>
                <ThemeToggle />
            </div>
        </header>
    );
}
