import { render as rtlRender, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentPreview } from '@/modules/employee/submodules/requests/components/DocumentPreview';
import type { DocumentRequestItem } from '@/modules/employee';

const fetched = vi.fn();
const revoked = vi.fn();
const render = (item: Partial<DocumentRequestItem>) => rtlRender(
  <QueryClientProvider client={new QueryClient()}><DocumentPreview item={{ id: 1, file_url: null, file_name: null, mime_type: null, ...item } as DocumentRequestItem} /></QueryClientProvider>,
);

beforeEach(() => {
  vi.clearAllMocks();
  fetched.mockImplementation(() => Promise.resolve(new Response('hello from the file')));
  vi.stubGlobal('fetch', fetched);
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = revoked;
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('DocumentPreview', () => {
  it('opens a PDF from a copy in the page, and lets the copy go with the window', async () => {
    const { unmount } = render({ file_url: '/uploads/document-requests/a.pdf', file_name: 'passport.pdf', mime_type: 'application/pdf' });
    expect(screen.getByText('Loading preview…')).toBeInTheDocument();
    expect(await screen.findByTitle('passport.pdf')).toHaveAttribute('src', 'blob:preview');
    expect(fetched).toHaveBeenCalledWith('/uploads/document-requests/a.pdf', { credentials: 'include' });
    unmount();
    expect(revoked).toHaveBeenCalledWith('blob:preview');
  });

  it('shows an image and the start of a text file inline', async () => {
    const image = render({ file_url: '/uploads/a.png', file_name: 'proof.png', mime_type: 'image/png' });
    expect(await screen.findByRole('img', { name: 'proof.png' })).toHaveAttribute('src', 'blob:preview');
    image.unmount();
    render({ file_url: '/uploads/a.txt', mime_type: 'text/plain' });
    expect(await screen.findByText('hello from the file')).toBeInTheDocument();
  });

  it('says so when there is no file, when the type has no preview (nothing is loaded for it), and when the file cannot be loaded', async () => {
    const none = render({});
    expect(screen.getByText('No document uploaded yet.')).toBeInTheDocument();
    none.unmount();
    const word = render({ file_url: '/uploads/a.docx', mime_type: 'application/msword' });
    expect(screen.getByText('No preview for this file type — use Download.')).toBeInTheDocument();
    word.unmount();
    expect(fetched).not.toHaveBeenCalled();
    fetched.mockImplementation(() => Promise.resolve(new Response('', { status: 404 })));
    render({ file_url: '/uploads/gone.pdf', mime_type: 'application/pdf' });
    await waitFor(() => expect(screen.getByText('The preview could not be loaded — use Download.')).toBeInTheDocument());
    expect(fetched).toHaveBeenCalledTimes(1);
  });
});
