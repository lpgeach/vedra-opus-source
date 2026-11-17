import { describe, expect, it } from 'vitest';
import { describeAction, describeEvent } from './describe';
import type { Names } from './describe';

const names = { object: (id: string) => (id === 'a' ? 'Narration' : id) } as unknown as Names;

describe('media trigger sentences', () => {
  it('names the sound in each media action and the completes event', () => {
    expect(describeAction({ type: 'playMedia', object: 'a' }, names)).toBe('Play media Narration');
    expect(describeAction({ type: 'pauseMedia', object: 'a' }, names)).toBe(
      'Pause media Narration',
    );
    expect(describeAction({ type: 'stopMedia', object: 'a' }, names)).toBe('Stop media Narration');
    expect(describeEvent({ type: 'mediaCompletes', object: 'a' }, names)).toBe(
      'when Narration completes',
    );
  });
});
