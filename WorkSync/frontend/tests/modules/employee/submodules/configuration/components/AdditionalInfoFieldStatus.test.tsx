import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdditionalInfoFieldStatus } from '@/modules/employee/submodules/configuration/components/AdditionalInfoFieldStatus';
import type { AdditionalInfoField } from '@/modules/employee/submodules/configuration/types/configuration.types';

const state = vi.hoisted(() => ({ canEdit: true, update: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: () => state.canEdit }) }));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({ useConfigurationMutations: () => ({ update: { mutate: state.update, isPending: false } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const FIELD: AdditionalInfoField = { id: 4, name: 'Hobby', field_type: 'text', options: [], help_text: null, is_required: false, is_active: true, sort_order: 2 };
beforeEach(() => { vi.clearAllMocks(); state.canEdit = true; });

describe('Additional Info Fields: Status', () => {
  it('someone who may edit switches the field inactive with one click, keeping everything else as it is', async () => {
    render(<AdditionalInfoFieldStatus row={FIELD} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Make inactive Hobby' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 4, body: { name: 'Hobby', field_type: 'text', help_text: null, options: [], is_required: false, is_active: false, sort_order: 2 },
    }, expect.anything());
  });

  it('a viewer sees the badge only', () => {
    state.canEdit = false;
    render(<AdditionalInfoFieldStatus row={FIELD} />);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });
});
