import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FaqList } from '@/modules/employee/submodules/policies-discipline/components/faq/FaqList';

const faq = {
  id: 1, category_id: 2, category_title: 'Leave', question: 'How do I apply for leave?', answer: 'Use the Leave page.',
  tags: [{ id: 3, name: 'Request', color: '#806d8d' }],
};

describe('FaqList', () => {
  it('opens the answer and shows no actions to a reader', async () => {
    render(<FaqList faqs={[faq]} empty="None" />);
    expect(screen.getByText('Request')).toBeInTheDocument();
    expect(screen.queryByText('Use the Leave page.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /How do I apply/ }));
    expect(screen.getByText('Use the Leave page.')).toBeInTheDocument();
  });

  it('offers Edit and Delete only when allowed', async () => {
    const onDelete = vi.fn();
    render(<FaqList faqs={[faq]} empty="None" showCategory onDelete={onDelete} />);
    expect(screen.getByText('Leave')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Actions for/ }));
    expect(screen.queryByRole('menuitem', { name: 'Edit' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(faq);
  });

  it('shows the empty message', () => {
    render(<FaqList faqs={[]} empty="No FAQs yet" />);
    expect(screen.getByText('No FAQs yet')).toBeInTheDocument();
  });
});
