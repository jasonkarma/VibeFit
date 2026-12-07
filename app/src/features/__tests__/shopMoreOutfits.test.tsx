import { expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '@/App';
import { usePreferencesStore } from '@/store/preferencesStore';

it('reveals more shoppable outfits and keeps the expanded page after viewing one', async () => {
    const user = userEvent.setup();
    const store = usePreferencesStore.getState();
    store.reset();
    store.applyPatch({ occasion: 'Work', dressCode: 'Smart Casual', budget: 300 });
    store.generate();
    render(
        <MemoryRouter initialEntries={['/results']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <App />
        </MemoryRouter>,
    );

    const grid = screen.getByRole('list', { name: 'Recommended outfits' });
    expect(within(grid).getAllByRole('article')).toHaveLength(6);
    await user.click(screen.getByRole('button', { name: 'Show more outfits' }));
    const cards = within(grid).getAllByRole('article');
    expect(cards).toHaveLength(12);

    const outfit = cards[8];
    const name = outfit.getAttribute('aria-label')!;
    expect(within(outfit).getAllByRole('img').some((img) => img.getAttribute('src')?.startsWith('/catalog/'))).toBe(true);
    await user.click(within(outfit).getByRole('button', { name: (label) => label.startsWith(`View details for ${name}`) }));
    expect(await screen.findByRole('heading', { name })).toBeVisible();
    await user.click(screen.getByRole('button', { name: /back to recommendations/i }));
    const reopened = await screen.findByRole('list', { name: 'Recommended outfits' });
    expect(within(reopened).getAllByRole('article')).toHaveLength(12);
});
