import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { attendanceRequestDetail } from '@/modules/attendance/submodules/requests/constants/request.detail';
import type { AttendanceRequest } from '@/modules/attendance/submodules/requests/types/request.types';

const request = (id: number, patch: Partial<AttendanceRequest> = {}): AttendanceRequest => ({
  id, employee: { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null }, kind: 'overtime', attendance_date: '2026-12-08', shift: 'Regular', activity_id: null,
  check_in_date: null, check_in_time: null, check_out_date: null, check_out_time: null, overtime_minutes: 90, current_in: '09:00', current_out: '19:30', pending_reasons: [],
  worked_minutes: 630, day_overtime_minutes: 150, description: 'Release night', status: 'requested', decided_by: null, decided_at: null, decision_reason: null, created_at: '2026-12-08T10:00:00Z',
  can: { edit: false, delete: false, approve: false, reject: false }, ...patch,
});
const show = (row: AttendanceRequest, rows: AttendanceRequest[]) => {
  const handlers = { onNavigate: vi.fn(), onClose: vi.fn(), onApprove: vi.fn(), onReject: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  const { onNavigate, onClose, ...decisions } = handlers;
  render(<RecordDetailDialog onClose={onClose} nav={detailNav(rows, row, (id) => onNavigate(rows.find((candidate) => candidate.id === id)))} {...attendanceRequestDetail(row, decisions)} />);
  return handlers;
};

describe('Attendance request details (on the common RecordDetailDialog)', () => {
  it('steps to the previous and next request of the list', async () => {
    const rows = [request(1), request(2), request(3)];
    const handlers = show(rows[1]!, rows);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(handlers.onNavigate).toHaveBeenCalledWith(rows[2]);
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(handlers.onNavigate).toHaveBeenLastCalledWith(rows[0]);
  });

  it('the first request has no Previous, the last no Next', () => {
    const rows = [request(1), request(2)];
    show(rows[0]!, rows);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('shows no Approve or Reject to someone who cannot decide it (the employee), and no demo wording', () => {
    show(request(1), [request(1)]);
    expect(screen.queryByRole('button', { name: /Approve/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    expect(screen.queryByText(/demo/i)).not.toBeInTheDocument();
    expect(screen.getByText('Release night')).toBeInTheDocument();
  });

  it('an approver gets Approve Overtime and Reject, which call back with the request', async () => {
    const row = request(1, { can: { edit: false, delete: false, approve: true, reject: true } });
    const handlers = show(row, [row]);
    await userEvent.click(screen.getByRole('button', { name: 'Approve Overtime' }));
    expect(handlers.onApprove).toHaveBeenCalledWith(row);
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(handlers.onReject).toHaveBeenCalledWith(row);
  });

  it('names what a confirmation approval does', () => {
    const row = request(1, { kind: 'confirmation', overtime_minutes: 0, can: { edit: false, delete: false, approve: true, reject: true } });
    show(row, [row]);
    expect(screen.getByRole('button', { name: 'Approve & Confirm Day' })).toBeInTheDocument();
  });
});
