import { allSlides, isChoiceQuestion } from '@eloquent/model';
import type { JumpTarget, Question, Slide } from '@eloquent/model';
import type { ReactNode } from 'react';
import type { OpenProject } from '../project-store';
import { plainWords, setKind, setQuestion, setWords } from '../question-edit';
import { Answers } from './QuestionAnswers';
import { Words } from './QuestionWords';
import { NumericInput } from './NumericInput';

/**
 * Form View (docs/briefs/P7.1-question-model.md): a question slide's question,
 * its answers and its settings, edited as a form. The words are the slide's
 * own objects; everything else is the question.
 */
export function QuestionForm({ open, slide }: { open: OpenProject; slide: Slide }) {
  const question = slide.question!;
  const set = (patch: Partial<Question>, label: string) =>
    setQuestion(open, slide, { ...question, ...patch } as Question, label);
  const words = (objectId: string | null) => {
    const object = objectId
      ? slide.baseLayer.objects.find((each) => each.id === objectId)
      : undefined;
    return object && (object.type === 'text' || object.type === 'choice' || object.type === 'shape')
      ? plainWords(object.props.text)
      : '';
  };
  const choice = isChoiceQuestion(question);
  const slides = allSlides(open.history.project).map(({ slide: each }) => each);

  return (
    <section className="question-form" data-testid="question-form" aria-label="Question form">
      <Row label="Type">
        {choice && question.kind !== 'trueFalse' ? (
          <select
            aria-label="Question type"
            value={question.kind}
            onChange={(event) =>
              setKind(
                open,
                slide,
                question,
                event.target.value as 'multipleChoice' | 'multipleResponse',
              )
            }
          >
            <option value="multipleChoice">Multiple choice (one answer)</option>
            <option value="multipleResponse">Multiple response (any number of answers)</option>
          </select>
        ) : (
          <p className="question-kind" data-testid="question-kind">
            {KIND_NAMES[question.kind]}
          </p>
        )}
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
        <Answers open={open} slide={slide} question={question} words={words} />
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
          {choice && <option value="choice">By choice</option>}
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
        {'shuffle' in question && (
          <label className="question-inline">
            <input
              type="checkbox"
              checked={question.shuffle}
              onChange={(event) => set({ shuffle: event.target.checked }, 'Change shuffle')}
            />
            Shuffle answers
          </label>
        )}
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
          {choice && <option value="choice">By choice</option>}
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

const KIND_NAMES: Record<Question['kind'], string> = {
  multipleChoice: 'Multiple choice',
  multipleResponse: 'Multiple response',
  trueFalse: 'True or false',
  fillInBlank: 'Fill in the blank',
  numeric: 'Numeric',
  matchingDropdown: 'Matching (dropdowns)',
  sequenceDropdown: 'Sequence (dropdowns)',
  wordBank: 'Word bank',
  matchingDrag: 'Matching (drag and drop)',
  sequenceDrag: 'Sequence (drag and drop)',
  hotspot: 'Hotspot',
};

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
