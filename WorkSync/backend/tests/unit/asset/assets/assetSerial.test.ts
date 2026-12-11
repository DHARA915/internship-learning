import { describe, expect, it } from 'vitest';
import { nextSerial, serialSeries } from '../../../../src/utils/assetSerial.js';

describe('serialSeries: the serial numbers of the items created together', () => {
  it('counts a start that ends in digits up and keeps its padding', () => {
    expect(serialSeries('LAP-001', 3)).toEqual(['LAP-001', 'LAP-002', 'LAP-003']);
    expect(serialSeries('SN0099', 3)).toEqual(['SN0099', 'SN0100', 'SN0101']);
  });

  it('lets the number grow past its padding and does not pad a start that has none', () => {
    expect(serialSeries('LAP-9', 3)).toEqual(['LAP-9', 'LAP-10', 'LAP-11']);
    expect(serialSeries('LAP-998', 3)).toEqual(['LAP-998', 'LAP-999', 'LAP-1000']);
  });

  it('adds 1, 2, 3 to a start that is only text', () => {
    expect(serialSeries('LAP', 3)).toEqual(['LAP1', 'LAP2', 'LAP3']);
    expect(serialSeries('LAP-', 2)).toEqual(['LAP-1', 'LAP-2']);
    expect(serialSeries('LAP', 1)).toEqual(['LAP1']);
  });

  it('keeps a plain number plain and trims the start', () => {
    expect(serialSeries('  100 ', 2)).toEqual(['100', '101']);
    expect(serialSeries('A1B-07', 2)).toEqual(['A1B-07', 'A1B-08']);
  });
});

describe('nextSerial: a duplicate continues the series', () => {
  it('goes one past the highest number with the same prefix, with the same padding', () => {
    expect(nextSerial('LAP-001', ['LAP-001', 'LAP-002', 'LAP-010', 'MON-050'])).toBe('LAP-011');
  });

  it('starts a text-only series at 1 and continues it', () => {
    expect(nextSerial('LAP', [])).toBe('LAP1');
    expect(nextSerial('LAP', ['LAP1', 'LAP2'])).toBe('LAP3');
  });

  it('ignores capitals in the prefix and other series', () => {
    expect(nextSerial('lap-001', ['LAP-004'])).toBe('lap-005');
    expect(nextSerial('LAP-001', ['LAPTOP-009'])).toBe('LAP-002');
  });
});
