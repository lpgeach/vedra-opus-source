import type { Question } from '@eloquent/model';

/**
 * Marking a question's answer (docs/briefs/P7.1-question-model.md). Pure: the
 * engine works out which choices are chosen and what happens next.
 */

export interface Marked {
  correct: boolean;
  /** Points earned, never below 0. */
  score: number;
}

/**
 * Whether the choices `chosen` (choice ids) answer `question` correctly, and
 * what they score. Multiple choice: the correct choice alone. Multiple
 * response: exactly the correct ones. By question, the points if correct;
 * by choice, the chosen choices' points added up.
 */
export function markAnswer(question: Question, chosen: readonly string[]): Marked {
  const picked = new Set(chosen);
  const correctIds = question.choices.filter((choice) => choice.correct).map((choice) => choice.id);
  const correct =
    correctIds.length > 0 &&
    correctIds.every((id) => picked.has(id)) &&
    [...picked].every((id) => correctIds.includes(id)) &&
    (question.kind === 'multipleResponse' || picked.size === 1);
  const score =
    question.scoring.by === 'question'
      ? correct
        ? question.scoring.points
        : 0
      : Math.max(
          0,
          question.choices
            .filter((choice) => picked.has(choice.id))
            .reduce((sum, choice) => sum + choice.points, 0),
        );
  return { correct, score };
}

/** The most points the question can give: what a correct answer is worth. */
export function bestScore(question: Question): number {
  if (question.scoring.by === 'question') return question.scoring.points;
  const points = question.choices.filter((choice) => choice.correct).map((choice) => choice.points);
  return Math.max(
    0,
    points.reduce((sum, value) => sum + value, 0),
  );
}

/** A random order of `count` items (Fisher–Yates), from `random` (0 ≤ r < 1). */
export function shuffled(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}
