import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { publicOpeningRepository } from '../../../../src/repositories/recruitment/recruitment.public.repository.js';
import { candidateRepository } from '../../../../src/repositories/recruitment/recruitment.candidate.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';

vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.public.repository.js', () => ({
  publicOpeningRepository: { list: vi.fn(), findById: vi.fn(), careersSourceId: vi.fn() },
}));
vi.mock('../../../../src/repositories/recruitment/recruitment.candidate.repository.js', () => ({
  candidateRepository: { recruitment: vi.fn(), initialStage: vi.fn(), emailTaken: vi.fn(), create: vi.fn() },
}));

const openings = vi.mocked(publicOpeningRepository);
const candidates = vi.mocked(candidateRepository);
const app = createApp();

const OPENING = {
  id: 9, title: 'Backend Engineer - Round 1', description: 'Build the API.', open_job_title: 'Backend Engineer',
  department_id: 1, department_name: 'Engineering', job_position_id: 2, job_position_name: 'Backend Developer',
  vacancies: 2, employment_type: 'full_time' as const, location: 'Bengaluru', experience_min: 1, experience_max: 4,
  salary_min: 800000, salary_max: 1400000, requirements: 'Node.js', closing_date: null, created_at: '2027-01-14T09:00:00Z',
};
const pdf = Buffer.from('%PDF-1.4\n%test\n');
const applicant = {
  name: 'Nina Patel', email: 'nina@example.com', phone: '9876543210', cover_note: '', gender: 'Female', dob: '1995-05-20',
  portfolio_url: '', address: '12 Baker Street', city: 'Bengaluru', state: 'Karnataka', country: 'India', zip: '560001',
};
const apply = (data: Record<string, unknown>, withFile = true) => {
  let req = request(app).post('/api/public/recruitment/openings/9/apply').field('data', JSON.stringify(data));
  if (withFile) req = req.attach('resume', pdf, 'resume.pdf');
  return req;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(liveEvents, 'publish').mockImplementation(() => {});
});

describe('GET /api/public/recruitment/openings', () => {
  it('streams live "something changed" pings to the careers page with no login', async () => {
    const res = await new Promise<{ status: number; type: string }>((resolve) => {
      const server = createApp().listen(0, () => {
        const { port } = server.address() as { port: number };
        import('node:http').then(({ get }) => get({ port, path: '/api/public/recruitment/live' }, (response) => {
          resolve({ status: response.statusCode ?? 0, type: String(response.headers['content-type']) });
          response.destroy(); server.close();
        }));
      });
    });
    expect(res).toEqual({ status: 200, type: 'text/event-stream' });
  });

  it('never sends a script or an event handler in a description to the public page', async () => {
    const dirty = { ...OPENING, description: '<p>Hello</p><script>alert(1)</script><img src=x onerror=alert(1)>' };
    openings.list.mockResolvedValue({ rows: [dirty], total: 1 });
    openings.findById.mockResolvedValue(dirty);
    const list = await request(createApp()).get('/api/public/recruitment/openings');
    const one = await request(createApp()).get('/api/public/recruitment/openings/9');
    for (const description of [list.body.data[0].description, one.body.description]) {
      expect(description).toContain('<p>Hello</p>');
      expect(description).not.toMatch(/script|onerror|<img/);
    }
  });

  it('lists open, published recruitments with no login', async () => {
    openings.list.mockResolvedValue({ rows: [OPENING], total: 1 });
    const res = await request(app).get('/api/public/recruitment/openings');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([OPENING]);
  });

  it('passes the employment type, location, experience and minimum salary filters through', async () => {
    openings.list.mockResolvedValue({ rows: [OPENING], total: 1 });
    await request(app).get('/api/public/recruitment/openings?employment_type=full_time&location=Bengaluru&experience=2&min_salary=900000');
    expect(openings.list).toHaveBeenCalledWith(expect.objectContaining({
      employment_type: 'full_time', location: 'Bengaluru', experience: 2, min_salary: 900000,
    }));
  });

  it('drops an unknown employment type rather than failing', async () => {
    openings.list.mockResolvedValue({ rows: [], total: 0 });
    const res = await request(app).get('/api/public/recruitment/openings?employment_type=weird');
    expect(res.status).toBe(200);
    expect(openings.list).toHaveBeenCalledWith(expect.objectContaining({ employment_type: undefined }));
  });
});

describe('GET /api/public/recruitment/openings/:id', () => {
  it('returns one opening', async () => {
    openings.findById.mockResolvedValue(OPENING);
    const res = await request(app).get('/api/public/recruitment/openings/9');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(OPENING);
  });

  it('404s when the opening is gone or no longer open', async () => {
    openings.findById.mockResolvedValue(undefined);
    const res = await request(app).get('/api/public/recruitment/openings/9');
    expect(res.status).toBe(404);
  });
});

describe('POST /api/public/recruitment/openings/:id/apply', () => {
  it('files the application as an ordinary candidate, with no login', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: true, start_date: null, open_job_closing_date: null });
    candidates.initialStage.mockResolvedValue({ id: 3 });
    candidates.emailTaken.mockResolvedValue(false);
    openings.careersSourceId.mockResolvedValue(6);
    candidates.create.mockResolvedValue(42);

    const res = await apply(applicant);

    expect(res.status).toBe(201);
    expect(candidates.create).toHaveBeenCalledWith(
      expect.objectContaining({ recruitment_id: 9, stage_id: 3, source_id: 6, name: 'Nina Patel', referred_by: null, applied_via: 'public', referral_name: null }),
      null,
    );
    expect(liveEvents.publish).toHaveBeenCalled();
  });

  it('keeps the optional referral name the applicant typed, trimmed', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: true, start_date: null, open_job_closing_date: null });
    candidates.initialStage.mockResolvedValue({ id: 3 });
    candidates.emailTaken.mockResolvedValue(false);
    openings.careersSourceId.mockResolvedValue(6);
    candidates.create.mockResolvedValue(42);
    expect((await apply({ ...applicant, referral_name: '  Priya Rao  ' })).status).toBe(201);
    expect(candidates.create).toHaveBeenLastCalledWith(expect.objectContaining({ referral_name: 'Priya Rao' }), null);
  });

  it('refuses a zip code with letters or symbols, under the zip field, and saves nothing', async () => {
    for (const zip of ['56A001', '123']) {
      const res = await apply({ ...applicant, zip });
      expect(res.status).toBe(422);
      expect(res.body.errors.zip).toBe('Enter the zip code using digits only (4 to 10 digits)');
    }
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('refuses an application once the recruitment is closed', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'closed', open_job_is_published: true, start_date: null, open_job_closing_date: null });
    const res = await apply(applicant);
    expect(res.status).toBe(404);
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('refuses a second application with the same email for the same opening', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: true, start_date: null, open_job_closing_date: null });
    candidates.initialStage.mockResolvedValue({ id: 3 });
    candidates.emailTaken.mockResolvedValue(true);
    const res = await apply(applicant);
    expect(res.status).toBe(422);
    expect(res.body.errors?.email).toBeTruthy();
    expect(candidates.create).not.toHaveBeenCalled();
  });

  it('requires the resume', async () => {
    candidates.recruitment.mockResolvedValue({ id: 9, status: 'open', open_job_is_published: true, start_date: null, open_job_closing_date: null });
    candidates.initialStage.mockResolvedValue({ id: 3 });
    candidates.emailTaken.mockResolvedValue(false);
    const res = await apply(applicant, false);
    expect(res.status).toBe(422);
    expect(candidates.create).not.toHaveBeenCalled();
  });
});
