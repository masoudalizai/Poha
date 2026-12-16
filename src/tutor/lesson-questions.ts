import type { Language } from "./content";

type Locale = Language | "english";

const exerciseHeading = /^(?:(?:س[ؤو]ال(?:ات|[‌ ]?های?)?|پرسش(?:[‌ ]?های?)?|تمرین(?:[‌ ]?ها|ات|ونه)?|فعالیت(?:[‌ ]?ها|ونه)?|پوښتن[ېه])(?:[\s:：].*)?|خود[‌ ]?آزمایی|ارزیابی|حل کنید|فکر کنید|کورن[ۍی] دنده|(?:review )?questions?|exercises?|practice|activit(?:y|ies)|homework|discussion)[\s:：.؟?]*$/iu;
const itemMarker = /^\s*(?:[-*+]\s+|[\d۰-۹٠-٩]{1,3}[.)–-]\s*|[\d۰-۹٠-٩]{1,2}[ \t]+|[a-z][.)]\s+)/i;
const numberedItem = /^[\d۰-۹٠-٩]{1,3}(?:[.)–-]|[ \t]+)/;
const subpart = /^(?:[-*+]\s+)?(?:[a-h]|الف|ب|ج|د|هـ)\s*[.)–-]\s*/iu;
const questionPunctuation = /[؟?]/;
const exerciseNotation = /(?:\$[^$]+\$|\\\([^\n]+\\\)|_{3,}|\b\d+\s*[-+×÷=]\s*\d+)/;
const blank = /_{3,}|[\[(]\s{1,}[)\]]/;
const schoolTask = /(?:کنید|نما[یيئ]+د|دهید|ببرید|بیابید|بنویسید|دارید|آو?رید|سازید|ولیکئ|ووايئ|وایئ|کړئ|ووایاست)[.!؟?\s:：]*$|^(?:define|describe|explain|calculate|compare|complete|fill (?:in|out)|solve|list|name|find|write|choose|match|identify|give)\b/iu;
const pashtoTask = /^(?:زده[‌ -]?کوونکي دې|د .{1,100} نومونه واخلئ)|(?:واخلئ|ولولئ|وکاروئ|وکاروي|وواي[یي]|ووایاست)[.!؟?\s]*$/u;
const sectionDirective = /\b(?:answer|discuss) (?:the|these|following) questions?\b|(?:س[ؤو]ال|پرسش|پوښتن).*(?:جواب|پاسخ|حل|ځواب)|(?:خالیگا|خانه[‌ ]خالی|جاهای خالی).*(?:پر کنید|تکمیل)/iu;
const footer = /^[\d۰-۹٠-٩]+(?:[ \t]+[\d۰-۹٠-٩]+)*$/;
const coordinateLine = /^\s*\$[A-Za-z]['′]?\([^\n]+?\)\$[،,]\s*\$[A-Za-z]['′]?\(/;
const tableRow = /^\|.*\|$/;

export type QuestionSpan = [start: number, end: number];

function headingLabel(line: string) {
  return line.replace(/[\u064b-\u065f\u0670\u200e\u200f\u202a-\u202e]/g, "")
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").trim().replace(/^#{1,6}\s+/, "")
    .replace(/^\*\*([^*]+)\*\*/, "$1").replace(subpart, "").trim();
}

function unquote(line: string) {
  return line.trim().replace(/^>\s*/, "");
}

function formulaEnd(lines: string[], start: number) {
  let begin = start;
  if (/^\*\*(?:فورمول|فرمول|معادل|Formula|Equation)/iu.test(unquote(lines[start]))) {
    begin++;
    while (begin < lines.length && !unquote(lines[begin])) begin++;
  }
  const opener = unquote(lines[begin] ?? "");
  if (!opener.startsWith("$$")) return;
  if (opener.length > 4 && opener.endsWith("$$")) return begin;
  for (let i = begin + 1; i < lines.length; i++) {
    const line = unquote(lines[i]);
    if (line.endsWith("$$")) return i;
    if (/^#{1,6}\s/.test(line)) break;
  }
}

export function lessonQuestionSpans(title: string, body: string) {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const exerciseLesson = exerciseHeading.test(headingLabel(title));
  const hasSections = lines.some((line) => exerciseHeading.test(headingLabel(unquote(line))) ||
    (/^\s*(?:#{1,6}\s+|\*\*)/.test(line) && sectionDirective.test(headingLabel(line))));
  let inExercise = exerciseLesson;
  let current: number | undefined;
  let quotedExercise = false;
  let exerciseBeforeQuote = false;
  const questions: QuestionSpan[] = [];
  function close(end: number) {
    if (current === undefined) return;
    const next = unquote(lines[end] ?? "");
    while (end > current && (!lines[end - 1].trim() || footer.test(lines[end - 1].trim()))) end--;
    const text = lines.slice(current, end).map(unquote).join(" ").replace(itemMarker, "").trim();
    const directions = !itemMarker.test(unquote(lines[current])) && /[:：]$/.test(text) &&
      numberedItem.test(next);
    if (text && !directions && (questionPunctuation.test(text) || schoolTask.test(text) ||
      (inExercise && (exerciseNotation.test(text) || blank.test(text) ||
        schoolTask.test(unquote(lines[current]).replace(itemMarker, "")) || pashtoTask.test(text))))) {
      questions.push([current, end]);
    }
    current = undefined;
  }
  for (let i = 0; i < lines.length; i++) {
    const sourceLine = lines[i].trim();
    const quoted = sourceLine.startsWith(">");
    const line = unquote(sourceLine);
    if (quotedExercise && sourceLine && !quoted) {
      close(i);
      quotedExercise = false;
      inExercise = exerciseBeforeQuote;
    }
    if (!line) continue;
    const heading = headingLabel(line);
    const formattedHeading = /^#{1,6}\s+|^\*\*[^*]+\*\*/.test(line);
    if (!quotedExercise && quoted && formattedHeading && exerciseHeading.test(heading)) {
      close(i);
      quotedExercise = true;
      exerciseBeforeQuote = inExercise;
      inExercise = true;
    } else if (!quoted && (exerciseHeading.test(heading) || (formattedHeading && sectionDirective.test(heading)))) {
      close(i);
      inExercise = true;
    } else if (current !== undefined && (line.startsWith("$$") || (quoted && !quotedExercise))) {
      const end = formulaEnd(lines, i);
      if (end !== undefined) i = end;
      else if (!(inExercise && (numberedItem.test(line) || blank.test(line)))) close(i);
      else if (numberedItem.test(line)) {
        close(i);
        current = i;
      }
    } else if (quoted && !quotedExercise) {
      const end = inExercise ? formulaEnd(lines, i) : undefined;
      if (end !== undefined && /=[ \t]*\?/.test(lines.slice(i, end + 1).join(" "))) {
        questions.push([i, end + 1]);
        i = end;
      } else if (inExercise && (numberedItem.test(line) || blank.test(line))) {
        current = i;
      }
    } else if (/^#{1,6}\s+/.test(line) || /^\*\*[^*]+\*\*\s*$/.test(line)) {
      close(i);
      if (!exerciseLesson && /^#{1,3}\s+/.test(line)) inExercise = false;
    } else if (tableRow.test(line)) {
      let end = i + 1;
      while (end < lines.length && tableRow.test(lines[end].trim())) end++;
      const exerciseTable = inExercise && lines.slice(i, end).some((row) => /\|\s*[^|]*=\s*\?/.test(row) ||
        (/^\|\s*[\d۰-۹٠-٩]+[.)–-]/.test(row.trim()) && questionPunctuation.test(row)));
      if (current !== undefined && exerciseTable && /جدول|table|لښتیلیک/u.test(lines[current])) {
        close(end);
      } else {
        close(i);
        if (exerciseTable) questions.push([i, end]);
      }
      i = end - 1;
    } else if (/^<!--|^\[.*\]:/.test(line) || footer.test(line) || coordinateLine.test(line)) {
      close(i);
    } else if (current !== undefined && inExercise && subpart.test(line) &&
      (numberedItem.test(unquote(lines[current])) || /[:：]$/.test(unquote(lines[current])) ||
        (!questionPunctuation.test(line) && !schoolTask.test(line.replace(subpart, ""))))) {
      continue;
    } else if (itemMarker.test(line)) {
      close(i);
      if (inExercise || !hasSections) current = i;
    } else if (inExercise && !lines[i - 1]?.trim() && pashtoTask.test(line)) {
      close(i);
      current = i;
    } else if (current !== undefined && !lines[i - 1]?.trim() &&
      (/^(?:از فعالیت|نتیجه|یادداشت|In conclusion|Now discuss)(?:\s|[:：]|$)/u.test(line) ||
        /[؟?]\s*$/.test(lines.slice(current, i).join(" ").trim()) ||
        (questionPunctuation.test(line) && /[:：]\s*$/.test(lines.slice(current, i).join(" ").trim())))) {
      close(i);
      if (inExercise && questionPunctuation.test(line)) current = i;
    } else if (current === undefined && inExercise && (questionPunctuation.test(line) || schoolTask.test(line) || blank.test(line))) {
      current = i;
    }
  }
  close(lines.length);
  return questions;
}

export function isLessonQuestionRequest(text: string) {
  const request = text.toLowerCase().replace(/[‌ـ]/g, " ").replace(/[يى]/g, "ی").replace(/ك/g, "ک").trim();
  if (/[؟?][\s\S]*\p{L}|[:：][\s\S]*\p{L}|\n\s*\P{White_Space}/u.test(request)) return false;
  if (/^(?:please )?(?:answer|solve) (?:them|these|those)(?: for me)?[.!?]*$/i.test(request)) return true;
  return /(?:answer|solve|do|respond to)\b.{0,50}\b(?:questions?|exercises?|activity|problems?)\b|\b(?:questions?|exercises?|activity|problems?)\b.{0,45}\b(?:answer|solve)\b/iu.test(request)
    || (/(?:س(?:ؤ|و)ال|پرسش|تمرین|فعالیت|پوښتن|تمرين)/u.test(request) &&
      /(?:جواب|پاسخ|حل|کړ|وای|وایاست)/u.test(request));
}

export function lessonSeed(title: string, locale: Locale, exercises: boolean) {
  if (exercises) return {
    english: "Solve the questions in this lesson.",
    dari: "سؤال‌های این درس را حل کن.",
    pashto: "د دې درس پوښتنې حل کړه.",
  }[locale];
  return {
    english: "Explain this lesson: ",
    dari: "این درس را توضیح بده: ",
    pashto: "دا درس تشریح کړه: ",
  }[locale] + title;
}

export function lessonChatLanguage(bookLanguage: string | undefined, fallback: Locale): Locale {
  return bookLanguage === "en" ? "english" : bookLanguage === "ps" ? "pashto" : fallback;
}
