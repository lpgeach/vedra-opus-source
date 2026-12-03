import { describe, expect, it } from 'vitest';
import { describeAction, describeCondition, describeEvent, namesInTemplate } from './describe';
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

describe('animation trigger sentences', () => {
  const animated = {
    object: () => 'Ball',
    path: (_: string, id: string) => (id === 'p' ? 'Drop' : 'a missing path'),
  } as unknown as Names;

  it('names the object and its path, and which animation finished', () => {
    expect(describeAction({ type: 'moveAlongPath', object: 'b', path: 'p' }, animated)).toBe(
      'Move Ball along Drop',
    );
    expect(
      describeEvent(
        { type: 'animationCompletes', object: 'b', animation: { kind: 'path', path: 'p' } },
        animated,
      ),
    ).toBe('when Ball finishes moving along Drop');
    expect(
      describeEvent(
        { type: 'animationCompletes', object: 'b', animation: { kind: 'entrance' } },
        animated,
      ),
    ).toBe('when Ball finishes its entrance');
  });
});

describe('condition sentences', () => {
  const named = { variable: () => 'Answer' } as unknown as Names;

  it('says when a comparison ignores case (B12)', () => {
    const condition = (operator: '==i' | '!=i') =>
      describeCondition(
        { subject: 'variable', variable: 'v', operator, value: { kind: 'literal', value: 'yes' } },
        named,
      );
    expect(condition('==i')).toBe('Answer is, ignoring case, “yes”');
    expect(condition('!=i')).toBe('Answer is not, ignoring case, “yes”');
  });
});

describe('custom trigger sentences (B58)', () => {
  const template = {
    id: 't',
    name: 'Light up',
    slots: [
      { id: 'slot_t', name: 'Target', kind: 'object' as const },
      { id: 'slot_c', name: 'Counter', kind: 'variable' as const },
    ],
    steps: [
      {
        action: { type: 'changeState' as const, object: 'slot_t', state: 'selected' },
        conditions: null,
        otherwise: null,
      },
    ],
  };
  const named = {
    object: (id: string) => (id === 'box' ? 'Box A' : 'a missing object'),
    variable: (id: string) => (id === 'v' ? 'Count' : 'a missing variable'),
    state: () => 'Selected',
    template: (id: string) => (id === 't' ? template : undefined),
  } as unknown as Names;

  it('says which custom trigger a use runs, and what fills each slot', () => {
    expect(
      describeAction(
        { type: 'runTemplate', template: 't', slots: { slot_t: 'box', slot_c: 'v' } },
        named,
      ),
    ).toBe('Run \u201cLight up\u201d with Target as Box A, Counter as Count');
    expect(describeAction({ type: 'runTemplate', template: 'gone', slots: {} }, named)).toBe(
      'Run a missing custom trigger',
    );
  });

  it('names slots in braces inside the custom trigger', () => {
    expect(describeAction(template.steps[0]!.action, namesInTemplate(template, named))).toBe(
      'Change {Target} to Selected',
    );
  });
});
