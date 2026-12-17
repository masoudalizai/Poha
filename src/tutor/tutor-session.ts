import { isLessonQuestionRequest, lessonQuestionSpans } from "./lesson-questions";
import { tr, ui, type Language } from "./content";
import {
  recentTutorTurns, TutorError, type Conversation, type Message, type PendingAnswer,
  type TutorErrorCode, type TutorLesson, type TutorSearch, type TutorTurn,
} from "./tutor-common";
import { askTutor } from "./tutor-service";

export type TurnRequest = { id?: string; text: string; search: TutorSearch } & (
  | { layout: "classic"; language: Language }
  | { layout: "illustrated"; language: Language | "english";
      lesson?: { id: string; title: string; read: () => Promise<string> } }
);
export type PendingTurn = PendingAnswer & { id: string };

type ActiveTurn = { id: string; controller: AbortController; partial: string };

const englishErrors: Record<TutorErrorCode, string> = {
  offline: "Tutor unavailable. Check the AI tutor in Settings.",
  denied: "The tutor service denied this connection.",
  busy: "The tutor is already answering a question.",
  failed: "The tutor could not prepare an answer. Try again.",
  stopFailed: "The tutor could not stop this answer. Try again.",
};

const missingQuestions = {
  english: "Which questions should I answer? Paste them here, or open the lesson that contains them.",
  dari: "کدام سؤال‌ها را پاسخ بدهم؟ آن‌ها را اینجا بنویسید یا درس مربوط را باز کنید.",
  pashto: "کومې پوښتنې ځواب کړم؟ دلته یې ولیکئ یا اړوند درس پرانیزئ.",
};

function withQuestion(messages: Message[], text: string): Message[] {
  const last = messages.at(-1);
  if (last?.role === "tutor" && last.kind === "error") {
    const question = messages.at(-2);
    if (question?.role === "student" && question.text === text) return messages.slice(0, -1);
  }
  return last?.role === "student" && last.text === text ? messages : [...messages, { role: "student", text }];
}

export function createTutorSession(
  update: (change: (conversations: Conversation[]) => Conversation[]) => void,
  onPending: (pending?: PendingTurn) => void,
  ask = askTutor,
) {
  let active: ActiveTurn | undefined;

  async function send(request: TurnRequest, conversations: Conversation[], open: (id: string) => void) {
    if (active) return;
    const { text, search } = request;
    const illustrated = request.layout === "illustrated";
    const lesson = illustrated ? request.lesson : undefined;
    const now = Date.now();
    const id = request.id ?? (illustrated
      ? now.toString(36) + "-" + Math.random().toString(36).slice(2)
      : `${now}-${Math.random().toString(36).slice(2, 9)}`);
    const previous = conversations.find(item => item.id === id);
    const messages = withQuestion(previous?.messages ?? [], text);
    const turns = recentTutorTurns(messages.slice(0, -1), search);
    const job = { id, controller: new AbortController(), partial: "" };
    active = job;
    open(id);
    onPending({ id, stage: "load", text: "" });
    const conversation = { id, updatedAt: now, messages, ...(illustrated && { search, lessonId: lesson?.id }) };
    update(current => [conversation, ...current.filter(item => item.id !== id)]);

    const reply = await getReply(request, turns, job);
    // Stop saves the partial reply. Unmount invalidates the job entirely.
    if (active !== job) return;
    const updatedAt = Date.now();
    update(current => current.map(item => item.id === id
      ? { ...item, updatedAt, messages: [...item.messages, reply] } : item));
    active = undefined;
    onPending(undefined);
  }

  async function getReply(request: TurnRequest, turns: TutorTurn[], job: ActiveTurn): Promise<Message> {
    const { text, language, search: { grade, subject } } = request;
    const illustrated = request.layout === "illustrated";
    const metadata = illustrated ? { language } : {};
    const { signal } = job.controller;

    function progress(value: PendingAnswer) {
      if (active !== job || signal.aborted) return;
      job.partial = value.text;
      onPending({ ...value, id: job.id });
    }

    try {
      let scope: TutorLesson | undefined;
      if (illustrated) {
        const { lesson } = request;
        const exercise = isLessonQuestionRequest(text);
        if (exercise && !lesson && !turns.length) {
          return { role: "tutor", kind: "clarification", language, grade, subject,
            text: missingQuestions[language], sources: [] };
        }
        if (lesson) {
          scope = { id: lesson.id };
          if (exercise || turns.length) {
            const spans = lessonQuestionSpans(lesson.title, await lesson.read() ?? "");
            if (exercise) scope.questions = spans;
            else scope.availableQuestions = spans;
          }
        }
      }
      const result = signal.aborted ? undefined : await ask(text, language, grade, turns, progress, signal, subject, scope);
      if (!result) {
        return {
          role: "tutor", kind: "stopped", ...(illustrated && { language, grade, subject }),
          text: job.partial || (language === "english" ? "Answer stopped." : tr(language, ui.stopped)),
        };
      }
      return {
        role: "tutor", ...metadata, text: result.answer, sources: result.sources, grade, subject,
        kind: result.needs_clarification ? "clarification" : result.language_warning ? "source-only" : "answer",
        topicQuery: result.needs_clarification ? undefined : result.topic_query || text,
      };
    } catch (error) {
      const code = error instanceof TutorError ? error.code : "failed";
      return { role: "tutor", ...metadata, kind: "error",
        text: language === "english" ? englishErrors[code] : tr(language, ui.tutorErrors[code]) };
    }
  }

  function stop() {
    if (!active || active.controller.signal.aborted) return;
    const { controller, id, partial } = active;
    controller.abort();
    onPending({ id, stage: "stopping", text: partial });
  }

  function dispose() {
    const job = active;
    active = undefined;
    job?.controller.abort();
  }

  return { send, stop, dispose, get activeId() { return active?.id; } };
}
