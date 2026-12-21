import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AssetsTab } from '@/modules/employee/submodules/employees/components/profile/AssetsTab';

const state = vi.hoisted(() => ({ employeeId: 9 as number | null }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ isSelf: (id: number) => id === state.employeeId }),
}));
// The pages are tested on their own; here only which one opens for whom.
vi.mock('@/modules/assets/submodules/request-allocation/components/MyAssetsTab', () => ({ MyAssetsTab: () => <p>My Assets</p> }));
vi.mock('@/modules/assets/submodules/asset-history/pages/AssetHistoryPage', () => ({ default: ({ employeeId }: { employeeId: number }) => <p>Asset History for {employeeId}</p> }));

describe('Assets profile tab', () => {
  it('on your own profile it opens My Assets', async () => {
    state.employeeId = 9;
    render(<AssetsTab employeeId={9} />);
    expect(await screen.findByText('My Assets')).toBeInTheDocument();
  });

  it('on someone else\'s profile (HR, the only one who ever reaches this) it opens their Asset History', async () => {
    state.employeeId = 9;
    render(<AssetsTab employeeId={3} />);
    expect(await screen.findByText('Asset History for 3')).toBeInTheDocument();
  });
});
