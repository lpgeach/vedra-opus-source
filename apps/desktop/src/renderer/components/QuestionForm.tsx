import { allSlides } from '@eloquent/model';
import type { JumpTarget, Question, Slide } from '@eloquent/model';
import type { ReactNode } from 'react';
import type { OpenProject } from '../project-store';
import {
  addChoice,
  deleteChoice,
  moveChoice,
  plainWords,
  setCorrect,
  setKind,
  setQuestion,
  setWords,
} from '../question-edit';
import { NumericInput } from './NumericInput';

/**
 * Form View (docs/briefs/P7.1-question-model.md): a question slide's question,
 * its answers and its settings, edited as a form. The words are the slide's
 * own objects; everything else is the question.
 */
export function QuestionForm({ open, slide }: { open: OpenProject; slide: Slide }) {
  const question = slide.question!;
  const set = (patch: Partial<Question>, label: string) =>
    setQuestion(open, slide, { ...question, ...patch }, label);
  const words = (objectId: string | null) => {
    const object = objectId
      ? slide.baseLayer.objects.find((each) => each.id === objectId)
      : undefined;
    return object && (object.type === 'text' || object.type === 'choice')
      ? plainWords(object.props.text)
      : '';
  };
  const single = question.kind === 'multipleChoice';
  const byChoice = question.scoring.by === 'choice';
  const slides = allSlides(open.history.project).map(({ slide: each }) => each);
  const noCorrect = !question.choices.some((choice) => choice.correct);

  return (
    <section className="question-form" data-testid="question-form" aria-label="Question form">
      <Row label="Type">
        <select
          aria-label="Question type"
          value={question.kind}
          onChange={(event) =>
            setKind(open, slide, question, event.target.value as Question['kind'])
          }
        >
          <option value="multipleChoice">Multiple choice (one answer)</option>
          <option value="multipleResponse">Multiple response (any number of answers)</option>
        </select>
      </Row>

      <Row label="Question">
        {question.prompt ? (
          <Words
            label="Question text"
            value={words(question.prompt)}
            rows={3}
            onCommit={(text) => setWords(open, slide, question.prompt, text)}
          />
        ) : (
          <p className="muted">The question’s text box was deleted from the slide.</p>
        )}
      </Row>

      <Row label="Answers">
        <ol className="question-choices">
          {question.choices.map((choice, index) => {
            const n = index + 1;
            return (
              <li key={choice.id} data-testid="question-choice">
                <input
                  type={single ? 'radio' : 'checkbox'}
                  name={`correct-${slide.id}`}
                  aria-label={`Choice ${n} is correct`}
                  checked={choice.correct}
                  onChange={(event) =>
                    setCorrect(open, slide, question, index, event.target.checked)
                  }
                />
                <Words
                  label={`Choice ${n} text`}
                  value={words(choice.object)}
                  onCommit={(text) => setWords(open, slide, choice.object, text)}
                />
                {byChoice && (
                  <NumericInput
                    aria-label={`Choice ${n} points`}
                    className="question-points"
                    value={String(choice.points)}
                    min={-1000}
                    max={1000}
                    undoLabel="Change points"
                    onValue={(points) =>
                      points !== null &&
                      set(
                        {
                          choices: question.choices.map((each, i) =>
                            i === index ? { ...each, points } : each,
                          ),
                        },
                        'Change points',
                      )
                    }
                  />
                )}
                <button
                  type="button"
                  aria-label={`Move choice ${n} up`}
                  disabled={index === 0}
                  onClick={() => moveChoice(open, slide, question, index, index - 1)}
                >
                  ▲
                </button>
                <button
                  type="button"
                  aria-label={`Move choice ${n} down`}
                  disabled={index === question.choices.length - 1}
                  onClick={() => moveChoice(open, slide, question, index, index + 1)}
                >
                  ▼
                </button>
                <button
                  type="button"
                  aria-label={`Delete choice ${n}`}
                  onClick={() => deleteChoice(open, choice.object)}
                >
                  Delete
                </button>
                {question.feedback.by === 'choice' && (
                  <Words
                    label={`Choice ${n} feedback`}
                    value={choice.feedback}
                    placeholder="Feedback when this is chosen"
                    onCommit={(feedback) =>
                      set(
                        {
                          choices: question.choices.map((each, i) =>
                            i === index ? { ...each, feedback } : each,
                          ),
                        },
                        'Change feedback',
                      )
                    }
                  />
                )}
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          disabled={question.choices.length >= 20}
          onClick={() => addChoice(open, slide, question)}
        >
          Add choice
        </button>
        {noCorrect && (
          <p className="field-problem" role="status" data-testid="question-warning">
            No answer is marked correct yet.
          </p>
        )}
      </Row>

      <Row label="Score">
        <select
          aria-label="Score by"
          value={question.scoring.by}
          onChange={(event) =>
            set(
              {
                scoring:
                  event.target.value === 'choice'
                    ? { by: 'choice' }
                    : { by: 'question', points: 10 },
              },
              'Change scoring',
            )
          }
        >
          <option value="question">By question</option>
          <option value="choice">By choice</option>
        </select>
        {question.scoring.by === 'question' && (
          <label className="question-inline">
            <span>Points</span>
            <NumericInput
              aria-label="Points"
              value={String(question.scoring.points)}
              min={0}
              max={1000}
              undoLabel="Change points"
              onValue={(points) =>
                points !== null && set({ scoring: { by: 'question', points } }, 'Change points')
              }
            />
          </label>
        )}
      </Row>

      <Row label="Attempts">
        <select
          aria-label="Attempts allowed"
          value={question.attempts === null ? 'unlimited' : String(question.attempts)}
          onChange={(event) =>
            set(
              { attempts: event.target.value === 'unlimited' ? null : Number(event.target.value) },
              'Change attempts',
            )
          }
        >
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
          <option value="unlimited">Unlimited</option>
        </select>
        <label className="question-inline">
          <input
            type="checkbox"
            checked={question.shuffle}
            onChange={(event) => set({ shuffle: event.target.checked }, 'Change shuffle')}
          />
          Shuffle answers
        </label>
        <label className="question-inline">
          <input
            type="checkbox"
            checked={question.required}
            onChange={(event) => set({ required: event.target.checked }, 'Change required')}
          />
          Required (Next waits for an answer)
        </label>
      </Row>

      <Row label="Feedback">
        <select
          aria-label="Feedback by"
          value={question.feedback.by}
          onChange={(event) =>
            set(
              {
                feedback: {
                  ...question.feedback,
                  by: event.target.value as Question['feedback']['by'],
                },
              },
              'Change feedback',
            )
          }
        >
          <option value="question">By question</option>
          <option value="choice">By choice</option>
          <option value="none">None</option>
        </select>
        {question.feedback.by === 'question' &&
          (['correct', 'incorrect', 'tryAgain'] as const).map((which) => (
            <Words
              key={which}
              label={
                {
                  correct: 'Correct feedback',
                  incorrect: 'Incorrect feedback',
                  tryAgain: 'Try again feedback',
                }[which]
              }
              value={question.feedback[which]}
              onCommit={(text) =>
                set({ feedback: { ...question.feedback, [which]: text } }, 'Change feedback')
              }
            />
          ))}
        <p className="muted">The feedback is shown to the learner from P7.5 on; it is kept now.</p>
      </Row>

      <Row label="Then">
        {(['correct', 'incorrect'] as const).map((which) => (
          <label key={which} className="question-inline">
            <span>
              {which === 'correct' ? 'After a correct answer' : 'After an incorrect answer'}
            </span>
            <select
              aria-label={
                which === 'correct' ? 'After a correct answer' : 'After an incorrect answer'
              }
              value={targetValue(question.branch[which])}
              onChange={(event) =>
                set(
                  { branch: { ...question.branch, [which]: targetFrom(event.target.value) } },
                  'Change branching',
                )
              }
            >
              <option value="next">Go to the next slide</option>
              {slides.map((each) => (
                <option key={each.id} value={each.id}>
                  Go to “{each.title || 'Untitled'}”
                </option>
              ))}
            </select>
          </label>
        ))}
      </Row>
    </section>
  );
}

const targetValue = (target: JumpTarget | null) =>
  target === null || target.kind === 'next'
    ? 'next'
    : target.kind === 'slide'
      ? target.slide
      : 'next';
const targetFrom = (value: string): JumpTarget | null =>
  value === 'next' ? null : { kind: 'slide', slide: value };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="question-row" role="group" aria-label={label}>
      <h3 className="question-row-label">{label}</h3>
      <div className="question-row-body">{children}</div>
    </div>
  );
}

/** Words typed in and kept on leaving the field (or Enter, for one line). */
function Words({
  label,
  value,
  rows,
  placeholder,
  onCommit,
}: {
  label: string;
  value: string;
  rows?: number;
  placeholder?: string;
  onCommit: (text: string) => void;
}) {
  const common = {
    'aria-label': label,
    defaultValue: value,
    placeholder,
    onBlur: (event: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => {
      if (event.currentTarget.value !== value) onCommit(event.currentTarget.value);
    },
  };
  // Remount when the words change from elsewhere (undo, Slide View).
  const key = `${label}/${value}`;
  return rows ? (
    <textarea key={key} {...common} rows={rows} className="question-words" />
  ) : (
    <input
      key={key}
      {...common}
      className="question-words"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
}
