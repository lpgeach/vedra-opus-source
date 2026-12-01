/**
 * Custom triggers (docs/briefs/B58-custom-triggers.md): the course's own, made from triggers on a
 * slide or written in JavaScript, each with named slots that every use fills in. A use runs the
 * custom trigger as it is, so a change here changes every use.
 */
import { createId, templateFromTriggers, templateSlotKinds } from '@vedraopus/model';
import type {
  Project,
  Slide,
  TemplateSlot,
  TemplateSlotKind,
  TemplateStep,
  TriggerTemplate,
} from '@vedraopus/model';
import { useState } from 'react';
import { CommitField } from '../components/PlayerTabs';
import type { OpenProject } from '../project-store';
import {
  describeAction,
  describeCondition,
  describeTrigger,
  namesFor,
  namesInTemplate,
} from './describe';

const KIND_NAMES: Record<TemplateSlotKind, string> = {
  object: 'Object',
  variable: 'Variable',
  slide: 'Slide',
  layer: 'Layer',
};

/** What a script step starts as: how it reaches its slots. */
const SCRIPT_START = `// player.slot('Object'): the object this use chose, as player.object() gives
// player.slotVar('Variable'): the name of the variable chosen, for player.getVar and player.setVar
`;

/** How many triggers in the course run this custom trigger. */
function usesOf(project: Project, templateId: string): number {
  let count = 0;
  for (const scene of [...project.scenes, ...project.banks]) {
    for (const slide of scene.slides) {
      for (const trigger of slide.triggers) {
        for (const action of [trigger.action, trigger.otherwise]) {
          if (action?.type === 'runTemplate' && action.template === templateId) count += 1;
        }
      }
    }
  }
  return count;
}

/** A script-only custom trigger: its slots' kinds can change, and slots come and go. */
const allScript = (template: TriggerTemplate) =>
  template.steps.every((step) => step.action.type === 'executeJavaScript' && !step.otherwise);

function TemplateEditor({
  open,
  slide,
  template,
}: {
  open: OpenProject;
  slide: Slide;
  template: TriggerTemplate;
}) {
  const [deleting, setDeleting] = useState(false);
  const { history, project } = open;
  const update = (changes: Partial<Pick<TriggerTemplate, 'name' | 'slots' | 'steps'>>) =>
    history.execute('template.update', { templateId: template.id, changes });
  const setSlot = (index: number, slot: TemplateSlot) =>
    update({ slots: template.slots.map((each, at) => (at === index ? slot : each)) });
  const names = namesInTemplate(template, namesFor(project, slide));
  const uses = usesOf(project, template.id);
  const scriptOnly = allScript(template);
  const describeStep = (step: TemplateStep) => {
    const what = describeAction(step.action, names);
    if (!step.conditions) return what;
    const when = step.conditions.items
      .map((condition) => describeCondition(condition, names))
      .join(step.conditions.combine === 'and' ? ' and ' : ' or ');
    return `${what} ${when}${step.otherwise ? `; otherwise ${describeAction(step.otherwise, names)}` : ''}`;
  };
  return (
    <section className="template" data-testid="template" aria-label={template.name}>
      <label className="field">
        <span>Name</span>
        <CommitField
          label="Custom trigger name"
          value={template.name}
          maxLength={100}
          required
          onCommit={(name) => update({ name })}
        />
      </label>
      <h4>Slots</h4>
      {template.slots.length === 0 && <p className="muted">No slots: it always does the same.</p>}
      <ul className="template-slots">
        {template.slots.map((slot, index) => (
          <li key={slot.id}>
            <CommitField
              label={`Slot ${index + 1} name`}
              value={slot.name}
              maxLength={60}
              required
              onCommit={(name) => setSlot(index, { ...slot, name })}
            />
            {scriptOnly ? (
              <select
                aria-label={`Slot ${index + 1} kind`}
                value={slot.kind}
                onChange={(e) =>
                  setSlot(index, { ...slot, kind: e.target.value as TemplateSlotKind })
                }
              >
                {templateSlotKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {KIND_NAMES[kind]}
                  </option>
                ))}
              </select>
            ) : (
              <span className="muted">{KIND_NAMES[slot.kind]}</span>
            )}
            {scriptOnly && (
              <button
                type="button"
                aria-label={`Remove slot ${slot.name}`}
                onClick={() => update({ slots: template.slots.filter((each) => each !== slot) })}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {scriptOnly && template.slots.length < 20 && (
        <button
          type="button"
          onClick={() =>
            update({
              slots: [
                ...template.slots,
                { id: createId('slot'), name: `Slot ${template.slots.length + 1}`, kind: 'object' },
              ],
            })
          }
        >
          Add slot
        </button>
      )}
      <h4>Steps</h4>
      <ol className="template-steps">
        {template.steps.map((step, index) =>
          step.action.type === 'executeJavaScript' ? (
            <li key={index}>
              <CommitField
                label={`Step ${index + 1} JavaScript`}
                value={step.action.code}
                maxLength={100_000}
                multiline
                onCommit={(code) =>
                  update({
                    steps: template.steps.map((each, at) =>
                      at === index
                        ? { ...each, action: { type: 'executeJavaScript', code } }
                        : each,
                    ),
                  })
                }
              />
            </li>
          ) : (
            <li key={index}>{describeStep(step)}</li>
          ),
        )}
      </ol>
      <p className="muted" data-testid="template-uses">
        {uses === 0
          ? 'Not used yet.'
          : uses === 1
            ? 'Used by 1 trigger.'
            : `Used by ${uses} triggers.`}
      </p>
      {deleting ? (
        <p className="template-delete">
          {uses > 0 ? `Its ${uses === 1 ? 'trigger goes' : `${uses} triggers go`} too. ` : ''}
          <button
            type="button"
            className="danger"
            onClick={() => history.execute('template.remove', { templateId: template.id })}
          >
            Delete for good
          </button>{' '}
          <button type="button" onClick={() => setDeleting(false)}>
            Keep it
          </button>
        </p>
      ) : (
        <button type="button" onClick={() => setDeleting(true)}>
          Delete…
        </button>
      )}
    </section>
  );
}

/** Choose triggers on this slide to make a custom trigger from. */
function FromTriggers({
  open,
  slide,
  onDone,
}: {
  open: OpenProject;
  slide: Slide;
  onDone: () => void;
}) {
  const names = namesFor(open.project, slide);
  const usable = slide.triggers.filter(
    (trigger) => trigger.action.type !== 'runTemplate' && trigger.otherwise?.type !== 'runTemplate',
  );
  const [chosen, setChosen] = useState<string[]>([]);
  const [name, setName] = useState(`Custom trigger ${open.project.triggerTemplates.length + 1}`);
  return (
    <section className="template-new" aria-label="New from triggers">
      <p className="muted">
        Its steps are what these triggers do, in this order; each object, variable, slide or layer
        they name becomes a slot. Each use has its own event.
      </p>
      {usable.length === 0 && <p className="placeholder">This slide has no triggers to use.</p>}
      <ul className="template-choose">
        {usable.map((trigger) => (
          <li key={trigger.id}>
            <label>
              <input
                type="checkbox"
                checked={chosen.includes(trigger.id)}
                onChange={(e) =>
                  setChosen(
                    e.target.checked
                      ? [...chosen, trigger.id]
                      : chosen.filter((id) => id !== trigger.id),
                  )
                }
              />
              {describeTrigger(trigger, names)}
            </label>
          </li>
        ))}
      </ul>
      <label className="field">
        <span>Name</span>
        <input
          aria-label="New custom trigger name"
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="dialog-actions">
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <button
          type="button"
          disabled={chosen.length === 0 || name.trim() === ''}
          onClick={() => {
            const triggers = usable.filter((trigger) => chosen.includes(trigger.id));
            open.history.execute('template.add', {
              template: templateFromTriggers(open.project, slide, triggers, name),
            });
            onDone();
          }}
        >
          Make Custom Trigger
        </button>
      </div>
    </section>
  );
}

export function TemplatesDialog({
  open,
  slide,
  onClose,
}: {
  open: OpenProject;
  slide: Slide;
  onClose: () => void;
}) {
  const [making, setMaking] = useState(false);
  const templates = open.project.triggerTemplates;
  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog templates-dialog"
        role="dialog"
        aria-label="Custom Triggers"
        data-testid="templates-dialog"
      >
        <h2>Custom Triggers</h2>
        <p className="muted">
          Your own triggers, with slots each use fills in. Add one from New trigger → Action, under
          Custom triggers. A change here changes every use.
        </p>
        {making ? (
          <FromTriggers open={open} slide={slide} onDone={() => setMaking(false)} />
        ) : (
          <>
            {templates.length === 0 && <p className="placeholder">No custom triggers yet.</p>}
            {templates.map((template) => (
              <TemplateEditor key={template.id} open={open} slide={slide} template={template} />
            ))}
            <div className="dialog-actions">
              <button type="button" onClick={() => setMaking(true)}>
                New from Triggers…
              </button>
              <button
                type="button"
                onClick={() =>
                  open.history.execute('template.add', {
                    template: {
                      id: createId('template'),
                      name: `JavaScript trigger ${templates.length + 1}`,
                      slots: [{ id: createId('slot'), name: 'Object', kind: 'object' }],
                      steps: [
                        {
                          action: { type: 'executeJavaScript', code: SCRIPT_START },
                          conditions: null,
                          otherwise: null,
                        },
                      ],
                    },
                  })
                }
              >
                New JavaScript Trigger
              </button>
              <button type="button" className="primary" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
