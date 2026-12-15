const path = require("node:path");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../src/tutor-redesign/lesson-questions.ts"), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const parsed = { exports: {} };
new Function("module", "exports", compiled)(parsed, parsed.exports);
const { lessonQuestionSpans, isLessonQuestionRequest, lessonChatLanguage, lessonSeed } = parsed.exports;
const books = require("../assets/lessons/catalog.json");

const examples = new Map([
  ["g7-biology:60077", /چرا داکتر‌ها همیشه توصیه/],
  ["g7-math:144076", /\| سه‌ضلعی \|/],
  ["g8-islamic-study-hanafi:68069", /عمروبن عاص و عبدالله بن ربیعه/],
  ["g9-english:77059", /Who is he\/she\?/],
  ["g10-computer:77160", /شبکه است؟/],
  ["g11-math:203825", /a\)\\log _\{4\}/],
  ["g11-math:271616", /d\)\\quad/],
  ["g11-dari:34", /حمد در وصف کی/],
  ["g11-history:23052", /یعقوب لیث صفاری/],
  ["g11-chemistry:16031", /محلول مشبوع سودیم نایتریت/],
  ["g12-pashto:24", /پښتو|حمد|خدای/],
]);
let sections = 0;
let exerciseItems = 0;
for (const grade of [7, 8, 9, 10, 11, 12]) {
  const bodies = require(`../assets/lessons/grade-${grade}.json`);
  for (const book of books.filter((entry) => entry.grade === grade)) {
    const language = lessonChatLanguage(book.language, "dari");
    assert.equal(language, book.language === "ps" ? "pashto" : book.language === "en" ? "english" : "dari");
    for (const section of book.lessons) {
      const body = bodies[section.id];
      assert.equal(typeof body, "string", section.id);
      const lines = body.replace(/\r\n?/g, "\n").split("\n");
      const spans = lessonQuestionSpans(section.title, body);
      const example = examples.get(section.id);
      if (example) {
        assert.ok(spans.some(([start, end]) => example.test(lines.slice(start, end).join("\n"))), section.id);
        examples.delete(section.id);
      }
      if (section.id === "g11-chemistry:16031") assert.equal(spans.length, 2, "graph directions are shared");
      if (section.id === "g11-math:2694") assert.equal(spans.length, 5, "coordinate data is shared");
      if (section.id === "g11-history:23052") assert.equal(spans.length, 4);
      let previousEnd = 0;
      for (const [start, end] of spans) {
        assert.ok(start >= previousEnd && start < end && end <= lines.length, section.id);
        previousEnd = end;
      }
      assert.ok(spans.length <= 150, section.id);
      sections++;
      exerciseItems += spans.length;
    }
  }
}
assert.equal(examples.size, 0);
assert.equal(lessonSeed("حمد", "pashto", true), "د دې درس پوښتنې حل کړه.");
for (const phrase of ["این درس را تشریح کن", "موضوعش را به زبان ساده بگو", "دا لوست روښانه کړه", "Walk me through this lesson."]) {
  assert.equal(isLessonQuestionRequest(phrase), false, phrase);
}
for (const phrase of ["سوالات این درس را حل کن", "د دې درس پوښتنې حل کړه.", "Answer questions 2 and 3."]) {
  assert.equal(isLessonQuestionRequest(phrase), true, phrase);
}
// An exercise inside a quotation must not turn the surrounding prose into exercises.
const quotedExercise = [
  "## Equations",
  "1. Why is this a worked example?",
  "> **Questions**",
  "> ۱. What is the unknown?",
  "> ۲. Which operation isolates it?",
  "1. Why does the book give this example?",
  "## Review questions",
  "1. Solve the equation.",
  "۱۲",
].join("\r\n");
assert.deepEqual(lessonQuestionSpans("Equations", quotedExercise), [[3, 4], [4, 5], [7, 8]]);

for (const phrase of [
  "Answer these questions: What is mass?",
  "Solve these problems:\n1. Find the force.",
  "این سوال‌ها را حل کن: کتله چیست؟",
]) {
  assert.equal(isLessonQuestionRequest(phrase), false, "Keep pasted questions with their text: " + phrase);
}
assert.equal(isLessonQuestionRequest("Please solve these for me!"), true);
console.log(`${books.length} books, ${sections} sections, and ${exerciseItems} exercise items checked across Grades 7–12.`);
