import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { InterviewFormDialog } from '@/modules/recruitment/submodules/interviews/components/InterviewFormDialog';
import type { Interview } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), candidates: vi.fn(), busy: [] as unknown[], availability: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useCandidates', () => ({
  useCandidateFilterOptions: () => ({ data: { recruitments: [{ id: 5, title: 'Backend Engineer' }, { id: 6, title: 'Designer' }], sources: [] }, isPending: false }),
  useCandidates: (params: unknown, enabled?: boolean) => { state.candidates(params, enabled); return { data: { data: [{ id: 1, name: 'Nina Patel', recruitment_title: 'Backend Engineer' }, { id: 2, name: 'Omar Khan', recruitment_title: 'Designer' }] }, isPending: false }; },
}));
vi.mock('@/hooks/queries/recruitment/useInterviews', () => ({
  useInterviewAvailability: (params: unknown, enabled: boolean) => { state.availability(params, enabled); return { data: enabled ? { busy: state.busy } : undefined }; },
  useInterviewMutations: () => ({
    create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false },
    giveFeedback: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [{ id: 7, name: 'Daniel Nguyen' }] }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const FUTURE_DATE = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const INTERVIEW: Interview = {
  id: 1, candidate_id: 1, candidate_name: 'Nina Patel', candidate_email: 'nina@example.com', recruitment_title: 'Backend Engineer',
  scheduled_at: `${FUTURE_DATE}T10:00`, ends_at: `${FUTURE_DATE}T11:00`, mode: 'video', location: 'https://meet', status: 'scheduled',
  panelist_ids: [7, 8], panelist_names: 'Daniel Nguyen, Sam Lee', panelists: [{ employee_id: 7, employee_name: 'Daniel Nguyen' }, { employee_id: 8, employee_name: 'Sam Lee' }], feedbacks: [], feedback_count: 0, my_feedback: null, created_at: '', can: { edit: true, cancel: true, feedback: false, delete: true, see_all_feedback: true },
};
const CREATE_TARGET = { mode: 'create' as const, candidate: { id: 1, name: 'Nina Patel' } };
const CREATE_ANY = { mode: 'create' as const };

beforeEach(() => { vi.clearAllMocks(); state.busy = []; });

describe('Schedule Interview', () => {
  it('shows what is missing and sends nothing', async () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a date')).toBeInTheDocument();
    expect(screen.getByText('Choose a start time')).toBeInTheDocument();
    expect(screen.getByText('Choose an end time')).toBeInTheDocument();
    expect(screen.getByText('Choose how the interview will be held')).toBeInTheDocument();
    expect(screen.getByText('Choose at least one panel member')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows the candidate as fixed and not editable', () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(screen.getByLabelText(/Candidate/)).toHaveValue('Nina Patel');
    expect(screen.getByLabelText(/Candidate/)).toBeDisabled();
  });

  it('refuses a date and time that has already passed', async () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), '2020-01-01');
    await userEvent.type(screen.getByLabelText(/^Start Time/), '09:00');
    await userEvent.type(screen.getByLabelText(/^End Time/), '10:00');
    await userEvent.click(screen.getByRole('combobox', { name: /Mode/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Video' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already passed/)).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows the server\'s message and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 409, { location: 'Choose a reachable link.' })));
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), FUTURE_DATE);
    await userEvent.type(screen.getByLabelText(/^Start Time/), '10:00');
    await userEvent.type(screen.getByLabelText(/^End Time/), '11:00');
    await userEvent.click(screen.getByRole('combobox', { name: /Mode/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Video' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Interview Panel/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Daniel Nguyen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a reachable link.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('from the Interviews page the candidate is chosen from a dropdown of active candidates, one at a time', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onSuccess: () => void }) => handlers.onSuccess());
    render(<InterviewFormDialog target={CREATE_ANY} onClose={onClose} />);
    expect(state.candidates).toHaveBeenCalledWith({ active: 'true', page: 1, per_page: 100 }, true);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a candidate')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Candidate/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Omar Khan — Designer' }));
    await userEvent.type(screen.getByLabelText(/^Date/), FUTURE_DATE);
    await userEvent.type(screen.getByLabelText(/^Start Time/), '10:00');
    await userEvent.type(screen.getByLabelText(/^End Time/), '11:00');
    await userEvent.click(screen.getByRole('combobox', { name: /Mode/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Video' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Interview Panel/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Daniel Nguyen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ candidate_id: 2, mode: 'video', panelist_ids: [7] }), expect.anything());
  });

  it('refuses an end that is not after the start', async () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), FUTURE_DATE);
    await userEvent.type(screen.getByLabelText(/^Start Time/), '10:00');
    await userEvent.type(screen.getByLabelText(/^End Time/), '09:30');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The interview must end after it starts.')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('asks who is busy once the time and panel are chosen, and warns under the panel before saving', async () => {
    state.busy = [{ kind: 'panelist', employee_id: 7, employee_name: 'Daniel Nguyen', candidate_name: 'Omar Khan', scheduled_at: `${FUTURE_DATE}T10:30`, ends_at: `${FUTURE_DATE}T11:30` }];
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), FUTURE_DATE);
    await userEvent.type(screen.getByLabelText(/^Start Time/), '10:00');
    await userEvent.type(screen.getByLabelText(/^End Time/), '11:00');
    await userEvent.click(screen.getByRole('combobox', { name: /Interview Panel/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Daniel Nguyen' }));
    expect(await screen.findByText(/Daniel Nguyen already has an interview with Omar Khan/)).toBeInTheDocument();
    expect(state.availability).toHaveBeenLastCalledWith(expect.objectContaining({ panelist_ids: '7', candidate_id: 1 }), true);
  });

  it('shows the server\'s clash message under the panel when the panel member became busy meanwhile', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { panelist_ids: 'Daniel Nguyen already has an interview with Omar Khan from 10:30 to 11:30 on 01 Mar 2027.' })));
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), FUTURE_DATE);
    await userEvent.type(screen.getByLabelText(/^Start Time/), '10:00');
    await userEvent.type(screen.getByLabelText(/^End Time/), '11:00');
    await userEvent.click(screen.getByRole('combobox', { name: /Mode/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Video' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Interview Panel/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Daniel Nguyen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Daniel Nguyen already has an interview with Omar Khan from 10:30/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('from the Interviews page a Recruitment can be chosen first, and the candidates are asked for that recruitment only', async () => {
    render(<InterviewFormDialog target={CREATE_ANY} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Recruitment/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Designer' }));
    expect(state.candidates).toHaveBeenLastCalledWith({ active: 'true', recruitment_id: '6', page: 1, per_page: 100 }, true);
    await userEvent.click(screen.getByRole('combobox', { name: /Candidate/ }));
    expect(await screen.findByRole('option', { name: 'Omar Khan' })).toBeInTheDocument();
  });

  it('has no Recruitment field when the candidate is already fixed', () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(screen.queryByRole('combobox', { name: /Recruitment/ })).not.toBeInTheDocument();
  });

  it('does not load the candidate list when the candidate is already fixed', () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(state.candidates).toHaveBeenCalledWith(expect.anything(), false);
  });
});

describe('Reschedule Interview', () => {
  it('opens filled in from the existing interview', () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: INTERVIEW }} onClose={onClose} />);
    expect(screen.getByLabelText(/^Date/)).toHaveValue(FUTURE_DATE);
    expect(screen.getByLabelText(/^Start Time/)).toHaveValue('10:00');
    expect(screen.getByLabelText(/^End Time/)).toHaveValue('11:00');
    expect(screen.getByLabelText(/Venue/)).toHaveValue('https://meet');
  });

  it('has no rating or feedback fields: HR only reschedules, the outcome is the panelist\'s', () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: INTERVIEW }} onClose={onClose} />);
    expect(screen.queryByLabelText(/Rating/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Feedback/)).not.toBeInTheDocument();
  });

  it('has no status field: a rescheduled interview stays Scheduled, and only the schedule and panel are sent', async () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: INTERVIEW }} onClose={onClose} />);
    expect(screen.queryByRole('combobox', { name: /^Status/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { scheduled_at: new Date(`${FUTURE_DATE}T10:00`).toISOString(), ends_at: new Date(`${FUTURE_DATE}T11:00`).toISOString(), mode: 'video', location: 'https://meet', panelist_ids: [7, 8] },
    }, expect.anything());
  });
});

describe('Interview times in the viewer\'s time zone', () => {
  // The server answers in UTC; a person in India (UTC+5:30) scheduled this for 09:15 to 10:15 on the 24th.
  const SAVED = { ...INTERVIEW, scheduled_at: '2030-12-24T03:45:00.000Z', ends_at: '2030-12-24T04:45:00.000Z' };
  beforeEach(() => { vi.stubEnv('TZ', 'Asia/Kolkata'); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('reopens with the time that was scheduled, not the UTC one', () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: SAVED }} onClose={onClose} />);
    expect(screen.getByLabelText(/^Date/)).toHaveValue('2030-12-24');
    expect(screen.getByLabelText(/^Start Time/)).toHaveValue('09:15');
    expect(screen.getByLabelText(/^End Time/)).toHaveValue('10:15');
  });

  it('shows the local day when it differs from the UTC one', () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: { ...SAVED, scheduled_at: '2030-12-23T19:30:00.000Z', ends_at: '2030-12-23T20:30:00.000Z' } }} onClose={onClose} />);
    expect(screen.getByLabelText(/^Date/)).toHaveValue('2030-12-24');
    expect(screen.getByLabelText(/^Start Time/)).toHaveValue('01:00');
  });

  it('saving without a change keeps the same moment', async () => {
    render(<InterviewFormDialog target={{ mode: 'edit', interview: SAVED }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: expect.objectContaining({ scheduled_at: SAVED.scheduled_at, ends_at: SAVED.ends_at }) }, expect.anything());
  });

  it('a new interview, and the check for who is busy, send the moment that was picked', async () => {
    render(<InterviewFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Date/), '2030-12-24');
    await userEvent.type(screen.getByLabelText(/^Start Time/), '09:15');
    await userEvent.type(screen.getByLabelText(/^End Time/), '10:15');
    await userEvent.click(screen.getByRole('combobox', { name: /Mode/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Video' }));
    await userEvent.click(screen.getByRole('combobox', { name: /Interview Panel/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Daniel Nguyen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const moment = { scheduled_at: '2030-12-24T03:45:00.000Z', ends_at: '2030-12-24T04:45:00.000Z' };
    expect(state.availability).toHaveBeenLastCalledWith(expect.objectContaining(moment), true);
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining(moment), expect.anything());
  });
});
