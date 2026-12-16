import type { Grade, Subject } from "../tutor/content";
import index from "../../assets/lessons/catalog.json";
import { decodeReaderEntities } from "./reader-entities";

export type Lesson = { id: string; title: string; chapter: string };
export type Book = { id: string; grade: number; subject: string; title: string; language: string; lessons: Lesson[] };

export const catalog: Book[] = index.map((book) => ({
  ...book,
  title: decodeReaderEntities(book.title),
  lessons: book.lessons.map((lesson) => ({
    ...lesson,
    title: decodeReaderEntities(lesson.title),
    chapter: decodeReaderEntities(lesson.chapter),
  })),
}));
const subjects: Record<string, Subject> = {
  Physics: "physics", Math: "math", Chemistry: "chemistry", Biology: "biology", Computer: "computer",
  Dari: "dari", Pashto: "pashto", English: "english", Geography: "geography", Geology: "geology",
  History: "history", "Islamic Study Hanafi": "islamicStudies", Tafseer: "tafsir",
};

export function bookSubject(book: Book) {
  return subjects[book.subject];
}

const editions = {
  7: () => import("../../assets/lessons/grade-7.json"),
  8: () => import("../../assets/lessons/grade-8.json"),
  9: () => import("../../assets/lessons/grade-9.json"),
  10: () => import("../../assets/lessons/grade-10.json"),
  11: () => import("../../assets/lessons/grade-11.json"),
  12: () => import("../../assets/lessons/grade-12.json"),
} satisfies Record<Grade, () => Promise<{ default: Record<string, string> }>>;

export async function readLesson(book: Book, lesson: Lesson) {
  const edition = await editions[book.grade as Grade]();
  return (edition.default as Record<string, string>)[lesson.id];
}
