import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';

describe('BulkActionsMenu', () => {
  it('shows nothing when no action is allowed', () => {
    const { container } = render(<BulkActionsMenu actions={[false, null, undefined]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is one Actions button; its entries run on selection, with the dangerous one last', async () => {
    const approve = vi.fn(); const remove = vi.fn();
    render(<BulkActionsMenu actions={[{ label: 'Delete', tone: 'danger', onSelect: remove }, { label: 'Approve Selected', onSelect: approve }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    const items = screen.getAllByRole('menuitem').map((entry) => entry.textContent?.trim());
    expect(items).toEqual(['Approve Selected', 'Delete']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Approve Selected' }));
    expect(approve).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
  });

  it('an entry that is disabled (nothing selected yet) does nothing', async () => {
    const approve = vi.fn();
    render(<BulkActionsMenu actions={[{ label: 'Approve Selected', disabled: true, onSelect: approve }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menuitem', { name: 'Approve Selected' })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Approve Selected' }));
    expect(approve).not.toHaveBeenCalled();
  });
});
