import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '@/App';

function renderAt(path = '/preferences') {
    return render(
        <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <App />
        </MemoryRouter>,
    );
}

afterEach(() => {
    delete document.documentElement.dataset.theme;
});

describe('app color theme', () => {
    it('starts dark and switches to light with the keyboard', async () => {
        const user = userEvent.setup();
        renderAt();

        const toggle = screen.getByRole('switch', { name: 'Light mode' });
        expect(toggle).not.toBeChecked();
        expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

        await user.tab(); // wordmark
        await user.tab(); // Saved Outfits
        await user.tab();
        expect(toggle).toHaveFocus();
        await user.keyboard('[Space]');

        expect(toggle).toBeChecked();
        expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    });

    it('keeps light mode across navigation and app remounts, and remembers switching back', async () => {
        const user = userEvent.setup();
        const session = renderAt();
        await user.click(screen.getByRole('switch', { name: 'Light mode' }));
        await user.click(screen.getByRole('link', { name: 'Saved Outfits' }));

        expect(await screen.findByText('No saved outfits yet')).toBeVisible();
        expect(screen.getByRole('switch', { name: 'Light mode' })).toBeChecked();
        session.unmount();

        const reopened = renderAt('/saved');
        const toggle = screen.getByRole('switch', { name: 'Light mode' });
        expect(toggle).toBeChecked();
        expect(document.documentElement).toHaveAttribute('data-theme', 'light');
        await user.click(toggle);
        reopened.unmount();

        renderAt('/saved');
        expect(screen.getByRole('switch', { name: 'Light mode' })).not.toBeChecked();
        expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    });

    it('can switch for the visit even if the browser blocks storage', async () => {
        const user = userEvent.setup();
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Blocked'); });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Blocked'); });
        renderAt('/saved');

        const toggle = screen.getByRole('switch', { name: 'Light mode' });
        expect(toggle).not.toBeChecked();
        await user.click(toggle);
        expect(toggle).toBeChecked();
        expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    });
});
