import { isGrade, subjects, type Appearance, type Grade, type Language, type Subject } from "./content";
import type { PhysicsQuizHistory } from "./physics-quiz";
import { readSavedState, writeSavedState } from "./storage";
import type { Conversation } from "./tutor-common";

export type Reading = { last?: string; completed: string[]; updated: number };
export type Progress = Record<string, Reading>;
type LessonCatalog = readonly { id: string; lessons: readonly { id: string }[] }[];

type ClassicStudent = {
  started: boolean;
  language: Language;
  grade: Grade;
  appearance: Appearance;
  conversations: Conversation[];
  physicsQuizHistory: PhysicsQuizHistory;
};

type IllustratedStudent = Omit<ClassicStudent, "language"> & {
  language: Language | "english";
  name: string;
  progress: Progress;
};

export type StudentProfile<T> = {
  key: string;
  importFrom?: string;
  initial: T;
  decode: (data: Partial<IllustratedStudent>) => T;
};

export const classicProfile: StudentProfile<ClassicStudent> = {
  key: "afghan-tutor-state-v1",
  initial: {
    started: false, language: "dari", grade: 11, appearance: "light", conversations: [], physicsQuizHistory: {},
  },
  decode(data) {
    const history = data.physicsQuizHistory;
    return {
      started: data.started === true,
      language: data.language === "pashto" ? "pashto" : "dari",
      grade: isGrade(data.grade) ? data.grade : classicProfile.initial.grade,
      appearance: data.appearance === "dark" || data.appearance === "system" ? data.appearance : "light",
      conversations: restoreConversations(data.conversations),
      physicsQuizHistory: history && typeof history === "object" && !Array.isArray(history) ? history : {},
    };
  },
};

export function illustratedProfile(books: LessonCatalog): StudentProfile<IllustratedStudent> {
  return {
    key: "afghan-tutor-illustrated-v1",
    importFrom: classicProfile.key,
    initial: { ...classicProfile.initial, name: "", progress: {} },
    decode(data) {
      const common = classicProfile.decode(data);
      return {
        ...common,
        language: data.language === "english" ? "english" : common.language,
        name: typeof data.name === "string" ? data.name.slice(0, 45) : "",
        progress: restoreProgress(data.progress, books),
      };
    },
  };
}

function restore<T>(profile: StudentProfile<T>): T {
  const own = readSavedState(profile.key);
  const raw = own === null && profile.importFrom ? readSavedState(profile.importFrom) : own;
  if (raw === null) return profile.initial;
  const data = JSON.parse(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid student snapshot");
  // Import the classic history, but keep illustrated onboarding and storage independent.
  return profile.decode(own === null ? { ...data, started: false } : data);
}

export function openStudentSnapshot<T extends { started: boolean }>(
  profile: StudentProfile<T>, reportError: (failed: boolean) => void,
) {
  let student = profile.initial;
  let readable = false;
  try {
    student = restore(profile);
    readable = true;
  } catch {
    // Never overwrite an unreadable snapshot, even if the student completes onboarding.
    reportError(true);
  }

  let latest = 0;
  let closed = false;
  async function save(value: T) {
    // Restoration alone must not rewrite a recovered or partially normalized snapshot.
    if (!readable || closed || !value.started || (latest === 0 && value === student)) return;
    const revision = ++latest;
    let failed = false;
    try {
      await writeSavedState(JSON.stringify(value), profile.key);
    } catch {
      failed = true;
    }
    if (!closed && revision === latest) reportError(failed);
  }

  return { student, save, dispose: () => { closed = true; } };
}

function subject(value: unknown) {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(subjects, value)
    ? value as Subject : undefined;
}

function restoreConversations(value: unknown): Conversation[] {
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

function restoreProgress(value: unknown, books: LessonCatalog): Progress {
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
