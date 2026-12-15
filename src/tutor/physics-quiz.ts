import type { Question } from "./content";
import type { PhysicsGrade } from "./physics";
import { physicsChapters, type PhysicsQuizChapter, type PhysicsQuestion } from "./physics-quiz-bank";
import { grade12QuizChapters } from "./physics-quiz-bank-g12";

type ChapterRotation = { remaining: readonly string[]; previous: readonly string[] };
export type PhysicsQuizKey = number | `12:${number}`;
export type PhysicsQuizHistory = Partial<Record<PhysicsQuizKey, ChapterRotation>>;

export const physicsQuizChapters: Record<PhysicsGrade, Readonly<Record<number, PhysicsQuizChapter>>> = {
  11: physicsChapters,
  12: grade12QuizChapters,
};

export function physicsQuizKey(grade: PhysicsGrade, chapter: number): PhysicsQuizKey {
  return grade === 11 ? chapter : `12:${chapter}`;
}

function shuffle<T>(items: readonly T[], random: () => number) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function drawPhysicsQuiz({ groups }: PhysicsQuizChapter, saved?: ChapterRotation, random = Math.random) {
  const byId = new Map(groups.flatMap((group) => group.map((question) => [question.id, question] as const)));
  const isValid = (ids: unknown): ids is string[] => Array.isArray(ids) &&
    new Set(ids).size === ids.length && ids.every((id) => byId.has(id));
  const previous = isValid(saved?.previous) && saved.previous.length === groups.length ? saved.previous : [];
  let remaining = isValid(saved?.remaining) && saved.remaining.length < byId.size &&
    saved.remaining.length % groups.length === 0 && saved.remaining.every((id) => !previous.includes(id))
    ? saved.remaining : [];

  if (remaining.length === 0) {
    // Each attempt gets one question from each group. Keep the first batch of the next
    // cycle disjoint from the last batch when the cycle rolls over.
    const shuffledGroups = groups.map((group) => {
      const shuffled = shuffle<PhysicsQuestion>(group, random);
      const first = shuffled.find((question) => !previous.includes(question.id)) ?? shuffled[0];
      return [first, ...shuffled.filter((question) => question.id !== first.id)];
    });
    remaining = shuffledGroups[0].flatMap((_, round) =>
      shuffle(shuffledGroups.map((group) => group[round].id), random));
  }

  const ids = remaining.slice(0, groups.length);
  const questions = ids.map((id) => {
    const question = byId.get(id)!;
    const indices = shuffle([0, 1, 2, 3] as const, random);
    const options: Question["options"] = [
      question.options[indices[0]], question.options[indices[1]],
      question.options[indices[2]], question.options[indices[3]],
    ];
    return { ...question, options, correct: indices.findIndex((index) => index === question.correct) };
  });
  return { questions, rotation: { remaining: remaining.slice(groups.length), previous: ids } };
}
