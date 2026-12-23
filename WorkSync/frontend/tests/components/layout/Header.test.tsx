import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { Header } from '@/components/layout/Header';
import { store } from '@/store';

vi.mock('@/hooks/auth/usePermission', async (original) => ({ ...(await original<object>()), usePermission: () => ({ can: () => false, roles: [], employeeId: 9 }) }));
vi.mock('@/hooks/queries/auth/useCurrentUser', () => ({ useCurrentUser: () => ({ data: { user: { fullName: 'Ada Lovelace' } } }) }));
vi.mock('@/hooks/queries/auth/useLogout', () => ({ useLogout: () => ({ mutate: vi.fn(), isPending: false }), isCheckedInBlock: () => false }));
vi.mock('@/hooks/queries/attendance/useAttendanceClock', () => ({ useAttendanceClock: () => ({ data: undefined }) }));
vi.mock('@/components/layout/AttendanceClock', () => ({ AttendanceClock: () => null }));

const show = (crumb: string) => {
  const router = createMemoryRouter([{ path: '/', element: <Header />, handle: { crumb } }]);
  return render(<Provider store={store}><RouterProvider router={router} /></Provider>);
};

describe('Header', () => {
  it('names the open page', () => {
    show('Policies & Discipline');
    expect(document.querySelector('p[aria-current="page"]')).toHaveTextContent('Policies & Discipline');
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeInTheDocument();
  });

  it('never cuts the name on a phone: it is whole on one line, or wraps out of the one-line box and is not shown', () => {
    show('Policies & Discipline');
    const box = document.querySelector('p[aria-current="page"]')!;
    expect(box).toHaveClass('max-md:flex-wrap', 'max-md:h-5', 'max-md:overflow-hidden', 'md:truncate');
    expect(box).not.toHaveClass('truncate');
    expect(box.lastElementChild).toHaveClass('max-md:whitespace-nowrap');
  });
});
