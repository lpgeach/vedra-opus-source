import { keyComboText, NOT_A_SHORTCUT } from '@eloquent/model';
import type { KeyCombo, Question, SceneObject, Slide } from '@eloquent/model';
import type { OpenProject } from '../project-store';
import { addFreeEntry, setFreeChoice, setFreeCorrect, setQuestion } from '../question-edit';
import { Words } from './QuestionWords';

/**
 * Form View's answers for the freeform kinds (docs/briefs/P7.4-freeform-questions.md):
 * the slide's own objects, chosen for the parts they play.
 */

type FreePick = Extract<Question, { kind: 'freePickOne' | 'freePickMany' }>;
type FreeText = Extract<Question, { kind: 'freeText' }>;
type FreeKey = Extract<Question, { kind: 'freeKey' }>;

interface Props<Q extends Question> {
  open: OpenProject;
  slide: Slide;
  question: Q;
}

/** The objects on the slide the learner can see and click, other than the prompt and Submit. */
export function onStageObjects(slide: Slide, question: Question): SceneObject[] {
  return slide.baseLayer.objects.filter(
    (object) =>
      object.type !== 'audio' &&
      object.type !== 'zoomRegion' &&
      object.id !== question.prompt &&
      object.id !== question.submit,
  );
}

/**
 * What each object is called in Form View's lists: its name, numbered where
 * several share it ("Rectangle 2"), so every row has a name of its own.
 */
export function listNames(objects: readonly SceneObject[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const object of objects) counts.set(object.name, (counts.get(object.name) ?? 0) + 1);
  const seen = new Map<string, number>();
  const names = new Map<string, string>();
  for (const object of objects) {
    const n = (seen.get(object.name) ?? 0) + 1;
    seen.set(object.name, n);
    names.set(object.id, counts.get(object.name)! > 1 ? `${object.name} ${n}` : object.name);
  }
  return names;
}

export function FreePickAnswers({ open, slide, question }: Props<FreePick>) {
  const objects = onStageObjects(slide, question);
  const names = listNames(objects);
  const single = question.kind === 'freePickOne';
  return (
    <>
      <p className="muted">
        Tick the objects on the slide the learner picks from, and the right{' '}
        {single ? 'one' : 'ones'}. A choice is shown in its Selected state when picked.
      </p>
      <ul className="question-choices">
        {objects.map((object) => {
          const index = question.choices.findIndex((choice) => choice.object === object.id);
          const choice = question.choices[index];
          const name = names.get(object.id)!;
          return (
            <li key={object.id} data-testid="question-object">
              <label className="question-inline">
                <input
                  type="checkbox"
                  aria-label={`“${name}” is a choice`}
                  checked={!!choice}
                  onChange={(event) =>
                    setFreeChoice(open, slide, question, object.id, event.target.checked)
                  }
                />
                {name}
              </label>
              <label className="question-inline">
                <input
                  type={single ? 'radio' : 'checkbox'}
                  name={`free-correct-${slide.id}`}
                  aria-label={`“${name}” is correct`}
                  disabled={!choice}
                  checked={!!choice?.correct}
                  onChange={(event) =>
                    setFreeCorrect(open, slide, question, index, event.target.checked)
                  }
                />
                Correct
              </label>
            </li>
          );
        })}
      </ul>
      {objects.length === 0 && (
        <p className="muted">Put the objects to pick from on the slide first.</p>
      )}
      {!question.choices.some((choice) => choice.correct) && (
        <p className="field-problem" role="status" data-testid="question-warning">
          No answer is marked correct yet.
        </p>
      )}
    </>
  );
}

export function FreeTextEntry({ open, slide, question }: Props<FreeText>) {
  const entries = slide.baseLayer.objects.filter((object) => object.type === 'textEntry');
  return (
    <div className="question-inline">
      <select
        aria-label="Text entry"
        value={question.entry ?? ''}
        onChange={(event) =>
          setQuestion(
            open,
            slide,
            { ...question, entry: event.target.value || null },
            'Change text entry',
          )
        }
      >
        <option value="">None</option>
        {entries.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.name}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => addFreeEntry(open, slide, question)}>
        Add a text entry
      </button>
    </div>
  );
}

export function FreeKeyAnswers({ open, slide, question }: Props<FreeKey>) {
  const set = (key: KeyCombo) => setQuestion(open, slide, { ...question, key }, 'Change key');
  const shown = keyComboText(question.key);
  return (
    <>
      <p className="muted">
        The key the learner presses. Click the field and press it; or type its name and tick the
        keys held with it.
      </p>
      <input
        aria-label="Shortcut key"
        data-testid="shortcut-key"
        readOnly
        value={shown}
        placeholder="Press a key"
        onKeyDown={(event) => {
          // Tab still moves on; a modifier alone waits for its key.
          if (event.key === 'Tab' || NOT_A_SHORTCUT.has(event.key)) return;
          event.preventDefault();
          set({
            key: event.key,
            ctrl: event.ctrlKey,
            alt: event.altKey,
            shift: event.shiftKey,
            meta: event.metaKey,
          });
        }}
      />
      <Words
        label="Key name"
        value={question.key.key}
        placeholder="s, Enter, F2…"
        onCommit={(text) => set({ ...question.key, key: text.slice(0, 40) })}
      />
      {(['ctrl', 'alt', 'shift', 'meta'] as const).map((which) => (
        <label key={which} className="question-inline">
          <input
            type="checkbox"
            checked={question.key[which]}
            onChange={(event) => set({ ...question.key, [which]: event.target.checked })}
          />
          {{ ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: 'Meta' }[which]}
        </label>
      ))}
      {shown === '' && (
        <p className="field-problem" role="status" data-testid="question-warning">
          No key is set yet.
        </p>
      )}
      <p className="muted">
        Each key the learner presses is an answer. Browsers keep a few presses for themselves (such
        as Ctrl+W and Ctrl+T), so a course cannot ask for those.
      </p>
    </>
  );
}
