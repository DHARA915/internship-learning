import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../../../src/middlewares/errorHandler.js';

function respond(error: unknown) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  errorHandler(error, {} as never, res as never, vi.fn());
  return { status: res.status.mock.calls[0]?.[0], body: res.json.mock.calls[0]?.[0] };
}
const foreignKey = (parent: string, child: string, code = '23503') => Object.assign(
  new Error(`update or delete on table "${parent}" violates foreign key constraint "${child}_${parent}_id_foreign" on table "${child}"`), { code, table: child });

describe('errorHandler: deleting something that is still in use', () => {
  it('says what uses it, in plain words', () => {
    const { status, body } = respond(foreignKey('shifts', 'shift_requests'));
    expect(status).toBe(409);
    expect(body.message).toBe("This record is already in use by shift requests, so it can't be deleted. Remove or change them first.");
  });

  it('does the same for a RESTRICT rule (code 23001)', () => {
    expect(respond(foreignKey('leave_types', 'leave_balances', '23001')).body.message).toContain('employee leave balances');
  });

  it('names an unknown table from its own name rather than saying something went wrong', () => {
    expect(respond(foreignKey('widgets', 'widget_parts')).body.message).toContain('widget parts');
  });

  it('a failed insert that points at a missing value is a 422 with its own message', () => {
    const error = Object.assign(new Error('insert or update on table "x" violates foreign key constraint "y"'), { code: '23503' });
    expect(respond(error)).toEqual({ status: 422, body: { message: 'A selected value no longer exists' } });
  });

  it('a real bug still answers 500', () => {
    expect(respond(new Error('boom')).status).toBe(500);
  });
});
