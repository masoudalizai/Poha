import type { Conversation, Message } from "./Chat";
import { isGrade, subjects, type Subject } from "./content";
import type { Book } from "../tutor-redesign/books";
import type { Progress } from "../tutor-redesign/Study";

function subject(value: unknown) {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(subjects, value)
    ? value as Subject : undefined;
}

export function restoreConversations(value: unknown): Conversation[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: Conversation) => {
    if (typeof item?.id !== "string" || !Number.isFinite(item.updatedAt) ||
        !Array.isArray(item.messages) || !item.messages.length ||
        !item.messages.every(m => (m?.role === "student" || m?.role === "tutor") && typeof m.text === "string")) return [];
    const search = item.search;
    return [{
      ...item,
      search: search && (search.grade === null || isGrade(search.grade))
        ? { grade: search.grade, subject: subject(search.subject) } : undefined,
      messages: item.messages.map(m => m.role === "student" ? m : {
        ...m, subject: subject(m.subject), grade: m.grade === null || isGrade(m.grade) ? m.grade : undefined,
      }),
    }];
  });
}

export function restoreProgress(value: unknown, books: Book[]): Progress {
  const progress: Progress = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return progress;
  for (const book of books) {
    const entry = (value as Progress)[book.id];
    if (!entry || typeof entry !== "object") continue;
    const ids = new Set(book.lessons.map(lesson => lesson.id));
    progress[book.id] = {
      last: entry.last && ids.has(entry.last) ? entry.last : undefined,
      completed: Array.isArray(entry.completed) ? [...new Set(entry.completed.filter(id => ids.has(id)))] : [],
      updated: Number.isFinite(entry.updated) ? entry.updated : 0,
    };
  }
  return progress;
}

export function withQuestion(messages: Message[], text: string): Message[] {
  const last = messages.at(-1);
  return last?.role === "student" && last.text === text ? messages : [...messages, { role: "student", text }];
}
