import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import SettingsLayout from '@/modules/settings/components/SettingsLayout';

vi.mock('@/hooks/auth/usePermission', async (original) => ({ ...(await original<object>()), usePermission: () => ({ can: () => true }) }));

const show = () => render(
  <MemoryRouter initialEntries={['/settings/users']}>
    <Routes>
      <Route path="/settings" element={<SettingsLayout />}>
        <Route path="users" element={<p>The logins</p>} />
        <Route path="departments" element={<p>The departments</p>} />
      </Route>
    </Routes>
  </MemoryRouter>,
);
const menu = () => screen.getByRole('complementary', { name: 'Settings menu' });
const foldButton = () => within(menu()).getByRole('button', { name: 'Settings menu' });

describe('SettingsLayout', () => {
  it('on a phone the menu is folded into one line that names the open page', () => {
    show();
    expect(foldButton()).toHaveTextContent('Settings / Users & logins');
    expect(foldButton()).toHaveAttribute('aria-expanded', 'false');
    // Only phones have the line and the fold; a tablet and a desktop always show the menu.
    expect(foldButton()).toHaveClass('md:hidden');
    expect(within(menu()).getByRole('navigation').parentElement).toHaveClass('max-md:hidden');
  });

  it('unfolds, and folds again once a page is chosen', async () => {
    show();
    await userEvent.click(foldButton());
    expect(foldButton()).toHaveAttribute('aria-expanded', 'true');
    expect(within(menu()).getByRole('navigation').parentElement).not.toHaveClass('max-md:hidden');
    await userEvent.click(within(menu()).getByRole('link', { name: 'Departments' }));
    expect(screen.getByText('The departments')).toBeInTheDocument();
    expect(foldButton()).toHaveAttribute('aria-expanded', 'false');
    expect(foldButton()).toHaveTextContent('Settings / Departments');
  });
});
