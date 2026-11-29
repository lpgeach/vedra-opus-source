import { createEmphasis } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { emphasisAt, emphasisFrame } from './animation';

/** Each emphasis's frames (docs/briefs/B38-emphasis.md). */
describe('emphasisFrame', () => {
  it('starts and ends still, for every kind', () => {
    for (const kind of ['pulse', 'wobble', 'grow', 'spin', 'flash'] as const) {
      for (const p of [0, 1]) {
        const frame = emphasisFrame(kind, p);
        expect(frame.scale).toBeCloseTo(1);
        expect(frame.brightness).toBeCloseTo(1);
        // A spin's end is a whole turn: it looks as it started.
        expect(((frame.rotate % 360) + 360) % 360 < 0.001 || 360 - frame.rotate < 0.001).toBe(true);
      }
    }
  });

  it('moves each its own way in the middle', () => {
    expect(emphasisFrame('grow', 0.5).scale).toBeCloseTo(1.2);
    expect(emphasisFrame('pulse', 0.25).scale).toBeCloseTo(1.08);
    expect(emphasisFrame('spin', 0.5).rotate).toBeCloseTo(180);
    expect(Math.abs(emphasisFrame('wobble', 0.125).rotate)).toBeGreaterThan(4);
    expect(emphasisFrame('flash', 0.5).brightness).toBeCloseTo(1.6);
  });

  it('with less motion, every kind is a brightening that does not move', () => {
    for (const kind of ['pulse', 'wobble', 'grow', 'spin'] as const) {
      const frame = emphasisFrame(kind, 0.5, true);
      expect(frame).toEqual({ scale: 1, rotate: 0, brightness: 1.6 });
    }
  });
});

describe('emphasisAt', () => {
  it('plays each repeat in turn, and is still outside its length', () => {
    const grow = { ...createEmphasis('grow'), duration: 2, repeat: 2 };
    expect(emphasisAt(grow, 1).scale).toBeCloseTo(1.2);
    expect(emphasisAt(grow, 3).scale).toBeCloseTo(1.2);
    expect(emphasisAt(grow, 4).scale).toBe(1);
    expect(emphasisAt(grow, -1).scale).toBe(1);
  });
});
