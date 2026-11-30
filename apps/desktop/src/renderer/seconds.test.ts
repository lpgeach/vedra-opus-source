import { describe, expect, it } from 'vitest';
import { seconds } from './seconds';

describe('seconds', () => {
  it('shows a length to a tenth at most, whole seconds without ".0"', () => {
    expect(seconds(34.643117999999994)).toBe('34.6 s');
    expect(seconds(14.099853000000001)).toBe('14.1 s');
    expect(seconds(5)).toBe('5 s');
    expect(seconds(4.98)).toBe('5 s');
    expect(seconds(0.05)).toBe('0.1 s');
  });
});
