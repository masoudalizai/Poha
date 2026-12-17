import type { Grade, Language, Subject } from "./content";

export const subjectApiNames: Partial<Record<Subject, string>> = {
  computer: "Computer",
  islamicStudies: "Islamic Study Hanafi",
  tafsir: "Tafseer",
};

export type TutorSource = {
  label: string;
  chunk_id: string;
  book_id: string;
  book_title: string;
  grade?: Grade;
  language?: string;
  heading: string;
  start_line: number;
  end_line: number;
  text: string;
};

type TutorMessage = {
  role: "tutor"; text: string; sources?: TutorSource[];
  kind?: "answer" | "clarification" | "source-only" | "error" | "stopped";
  grade?: TutorSearch["grade"]; subject?: Subject; topicQuery?: string;
  summary?: string;
  language?: Language | "english";
};
export type Message = { role: "student"; text: string } | TutorMessage;
export type Conversation = { id: string; updatedAt: number; messages: Message[]; search?: TutorSearch; lessonId?: string };

export type Answer = {
  answer: string;
  sources: TutorSource[];
  cited_labels: string[];
  needs_clarification: boolean;
  language_warning: boolean | null;
  finish_reason: string;
  topic_query?: string;
};

export type PendingAnswer = { stage: "search" | "load" | "write" | "stopping"; text: string };
export type TutorSearch = { grade: Grade | null; subject?: Subject };
export type TutorTurn = { question: string; answer: string; topic?: string };

export function recentTutorTurns(messages: readonly Message[], { grade, subject }: TutorSearch): TutorTurn[] {
  const turns: TutorTurn[] = [];
  for (let i = messages.length - 1; i > 0 && turns.length < 3; i--) {
    const answer = messages[i];
    const question = messages[i - 1];
    if (answer.role !== "tutor" || question.role !== "student") continue;
    if (answer.grade !== undefined && (answer.grade !== grade || answer.subject !== subject)) break;
    if (answer.kind === "error" || answer.kind === "stopped" || answer.grade === undefined) continue;
    turns.unshift({
      question: question.text.slice(0, 500),
      answer: answer.text.length > 700 ? answer.text.slice(0, 380) + " … " + answer.text.slice(-315) : answer.text,
      ...(typeof answer.topicQuery === "string" && answer.topicQuery && answer.topicQuery !== question.text &&
        { topic: answer.topicQuery.slice(0, 500) }),
    });
  }
  return turns;
}
export type TutorLesson = { id: string; questions?: [number, number][]; availableQuestions?: [number, number][] };
export type TutorErrorCode = "offline" | "denied" | "busy" | "failed" | "stopFailed";

export class TutorError extends Error {
  constructor(readonly code: TutorErrorCode) {
    super(code);
  }
}

