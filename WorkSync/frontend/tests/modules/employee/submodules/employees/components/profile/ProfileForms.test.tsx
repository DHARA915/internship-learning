import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { DocumentsTab } from '@/modules/employee/submodules/employees/components/profile/DocumentsTab';

const state = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ reaches: () => true, can: () => true }),
}));
vi.mock('@/hooks/queries/employee/useEmployeeProfile', () => ({
  useEmployeeDocuments: () => ({ data: [], isPending: false }),
  useDocumentMutations: () => ({ upload: { mutate: state.upload, isPending: false }, remove: { mutate: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());
const pdf = () => new File(['x'], 'Passport scan.pdf', { type: 'application/pdf' });

describe('Employee documents: upload', () => {
  const openUpload = async () => {
    render(<DocumentsTab employeeId={9} />);
    await userEvent.click(screen.getByRole('button', { name: /Upload/ }));
  };

  it('needs a title and a file, and sends nothing without them', async () => {
    await openUpload();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This field is required')).toBeInTheDocument();
    expect(screen.getByText('Choose a file to upload')).toBeInTheDocument();
    expect(state.upload).not.toHaveBeenCalled();
  });

  it('a chosen file names the document when the title is empty, and is sent with the title', async () => {
    await openUpload();
    await userEvent.upload(screen.getByLabelText('Document file'), pdf());
    expect(screen.getByLabelText(/Title/)).toHaveValue('Passport scan');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.upload).toHaveBeenCalledWith({ title: 'Passport scan', file: expect.any(File) }, expect.anything());
  });

  it('refuses a file type that is not allowed, under the picker', async () => {
    await openUpload();
    const input = screen.getByLabelText('Document file');
    // The input's accept filter is bypassed on purpose: the dialog checks the type itself too.
    await userEvent.upload(input, new File(['x'], 'notes.txt', { type: 'text/plain' }), { applyAccept: false });
    expect(await screen.findByText('Upload a PDF, JPG, PNG or WebP file')).toBeInTheDocument();
  });

  it('shows the server’s message under the field it names', async () => {
    state.upload.mockImplementation((_values: unknown, options: { onError: (error: Error) => void }) => options.onError(new ApiError('Could not upload', 422, { title: 'This title is taken' })));
    await openUpload();
    await userEvent.upload(screen.getByLabelText('Document file'), pdf());
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This title is taken')).toBeInTheDocument();
  });
});
