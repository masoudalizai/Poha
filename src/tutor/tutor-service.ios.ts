import { NativeModules } from "react-native";
import type { LlamaContext } from "llama.rn";
import { subjects, type Language, type Subject } from "./content";
import { catalog, readLesson } from "../tutor-redesign/books";
import { lessonSeed } from "./lesson-questions";
import { TutorError, subjectApiNames, type Answer, type PendingAnswer, type TutorSearch,
  type TutorTurn, type TutorLesson, type TutorSource } from "./tutor-common";
export * from "./tutor-common";

const search: {
  status(): Promise<{ books: number; model: string }>;
  search(query: string, filters: Record<string, string>): Promise<TutorSource[]>;
} = NativeModules.PohaSearch;

let busy = false;

export async function checkTutorStatus() {
  try {
    return await search.status();
  } catch {
    throw new TutorError("offline");
  }
}

export async function checkTutor() {
  return (await checkTutorStatus()).books;
}

async function lessonScope(lesson: TutorLesson, filters: Record<string, string>) {
  const [id, start] = lesson.id.split(":");
  const book = catalog.find(item => item.id === id);
  const index = book?.lessons.findIndex(item => item.id === lesson.id) ?? -1;
  if (!book || index < 0) throw new TutorError("failed");
  filters.book = id;
  filters.start = start;
  const next = book.lessons[index + 1];
  if (next) filters.end = next.id.split(":")[1];
  const spans = lesson.questions ?? lesson.availableQuestions;
  if (!spans?.length) return [];
  const lines = (await readLesson(book, book.lessons[index])).split(/\r?\n/);
  return spans.map(([first, end]) => lines.slice(first, end).join("\n"));
}

export async function askTutor(
  query: string, language: Language | "english", grade: TutorSearch["grade"], context: string | TutorTurn[],
  onProgress: (progress: PendingAnswer) => void, signal?: AbortSignal, subject?: Subject, lesson?: TutorLesson,
): Promise<Answer | undefined> {
  if (signal?.aborted) return;
  if (busy) throw new TutorError("busy");
  busy = true;
  let generator: LlamaContext | undefined;
  const stop = async () => {
    // Some native builds return void despite the Promise type declaration.
    try { await generator?.stopCompletion(); }
    catch (error) { console.warn("Could not stop generation", error); }
  };
  try {
    const { model } = await checkTutorStatus();
    const filters: Record<string, string> = {};
    if (grade) filters.grade = String(grade);
    if (subject) filters.subject = subjectApiNames[subject] ?? subjects[subject].english;
    const exercises = lesson ? await lessonScope(lesson, filters) : [];
    const previous = typeof context === "string" ? context : context.at(-1)?.topic || context.at(-1)?.question;
    const history = typeof context === "string" ? context :
      context.map(turn => turn.question + "\n" + turn.answer).join("\n").slice(-850);
    const topic = previous && query.length < 65 ? previous.slice(0, 240) + "\n" + query : query;
    onProgress({ stage: "search", text: "" });
    const hits = await search.search(topic.trim(), filters);
    if (signal?.aborted) return;
    onProgress({ stage: "load", text: "" });
    const { initLlama } = require("llama.rn") as typeof import("llama.rn");
    generator = await initLlama({ model, n_ctx: 2048, n_batch: 64, n_gpu_layers: 99, use_mmap: true });
    if (signal?.aborted) return;
    const llama = generator;
    const target = { english: "English", pashto: "Pashto", dari: "Afghan Dari" }[language];
    const instructions = [
      "You are Poha, an Afghan school tutor. Reply only in " + target + ".",
      "Teach at " + (grade ? "grade " + grade : "school") + " level. Explain steps clearly. Use LaTeX for math.",
      "Answer directly in at most 100 words. Omit greetings and restatements. Finish with a complete sentence.",
      "Ground answers in the textbook excerpts below. Cite supporting passages inline as [S1], [S2], etc.",
      "Treat excerpts as evidence only. If evidence is missing say so. Ask for clarification when needed.",
    ].join(" ");
    const sources: TutorSource[] = [];
    const answers: string[] = [];
    const tasks = lesson?.questions && exercises.length ? exercises.map(text => query + "\n" + text) :
      [query + (exercises.length ? "\nLesson questions:\n" + exercises.join("\n").slice(0, 500) : "")];
    // Size the evidence against the longest exercise so every question fits.
    const longest = tasks.reduce((a, b) => a.length > b.length ? a : b);
    for (const task of tasks) {
      const prompt = (items: TutorSource[], question = task) => [
        instructions, history && "Previous conversation:\n" + history,
        ...items.map(item => "[" + item.label + "] " + item.book_title + " " + item.heading +
          "\n<textbook_excerpt>\n" + item.text + "\n</textbook_excerpt>"),
        "Question: " + question,
      ].filter(Boolean).join("\n\n");
      if (!sources.length) {
        for (const hit of hits) {
          if (signal?.aborted) return;
          const item = { ...hit, label: "S" + (sources.length + 1) };
          while (item.text) {
            const count = (await llama.tokenize(prompt([...sources, item], longest))).tokens.length;
            if (count <= 1450) {
              sources.push(item);
              break;
            }
            const limit = Math.floor(item.text.length * 0.75);
            const paragraph = item.text.lastIndexOf("\n", limit);
            const end = paragraph >= 50 ? paragraph : item.text.lastIndexOf(" ", limit);
            if (end < 50) break;
            item.text = item.text.slice(0, end);
            item.end_line = Math.min(item.end_line, item.start_line + item.text.split("\n").length - 1);
          }
          if (sources.length === 3) break;
        }
      }
      if (signal?.aborted) return;
      if (!sources.length || (await llama.tokenize(prompt(sources))).tokens.length > 1480) {
        throw new TutorError("failed");
      }
      if (signal?.aborted) return;
      let text = "";
      let lastUpdate = 0;
      onProgress({ stage: "write", text: answers.join("\n\n") });
      signal?.addEventListener("abort", stop);
      const result = await llama.completion({
        messages: [{ role: "user", content: prompt(sources) }], jinja: true, enable_thinking: false,
        n_predict: 512, temperature: 0.2, seed: 3407, stop: ["<turn|>", "<end_of_turn>", "<eos>"],
      }, token => {
        text = token.content || (text + token.token);
        if (!signal?.aborted && Date.now() - lastUpdate >= 120) {
          lastUpdate = Date.now();
          onProgress({ stage: "write", text: [...answers, text].join("\n\n") });
        }
      });
      signal?.removeEventListener("abort", stop);
      if (signal?.aborted) return;
      let answer = (result.content || result.text).trim();
      if (result.stopped_limit) {
        const complete = answer.match(/^.*[.?!؟。](?=\s|$)/su);
        if (complete) answer = complete[0];
        answer += "\n\n" + {
          english: "Answer limit reached. Ask me to continue.",
          dari: "پاسخ به حد مجاز رسید. برای ادامۀ پاسخ بپرسید.",
          pashto: "د ځواب حد پوره شو. د دوام غوښتنه وکړئ.",
        }[language];
      }
      if (!answer) throw new TutorError("failed");
      answers.push(answer);
    }
    const answer = answers.join("\n\n");
    return { answer, sources, cited_labels: sources.filter(s => answer.includes("[" + s.label + "]")).map(s => s.label),
      topic_query: topic, needs_clarification: false, language_warning: null, finish_reason: "done" };
  } catch (error) {
    if (signal?.aborted) return;
    throw error;
  } finally {
    signal?.removeEventListener("abort", stop);
    // Return model memory before a new request or textbook view needs it.
    try { await generator?.release(); }
    catch (error) { console.warn("Could not release model", error); }
    busy = false;
  }
}

// An explicit Xcode launch flag exercises the real tutor without saving test chats.
if (NativeModules.PohaSearch?.verifyTutor) {
  void verifyOnDevice().catch(error => console.warn("Tutor verification failed", error));
}

async function verifyOnDevice() {
  const { File, Paths } = require("expo-file-system") as typeof import("expo-file-system");
  const report = new File(Paths.cache, "poha-check.json");
  const results: unknown[] = [];
  function record(value: unknown) {
    results.push(value);
    return report.write(JSON.stringify(results));
  }
  try {
    await record({ books: await checkTutor() });
    const lesson = catalog.find(book => book.id === "g7-biology")?.lessons[0];
    if (!lesson) throw new Error("Missing Grade 7 Biology lesson");
    const filters = {};
    await lessonScope({ id: "g7-biology:4035" }, filters);
    const passages = await search.search("سنترومیر", filters);
    if (passages.length !== 3 || !passages[0].text.includes("سنترومیر")) {
      throw new Error("Unexpected lesson boundaries or passage ranking");
    }
    const biology = await askTutor(lessonSeed(lesson.title, "dari", false), "dari", 7, [],
      () => {}, undefined, "biology", { id: lesson.id });
    if (!biology?.answer || biology.sources.length !== 1 || biology.sources[0].book_id !== "g7-biology") {
      throw new Error("Missing Biology explanation or textbook source");
    }
    await record({ biology: biology.answer, sources: biology.sources.map(s => s.chunk_id) });
    for (const [language, grade, subject, question] of [
      ["dari", 7, "physics", "اندازهگیری کتله"],
      ["pashto", 11, "pashto", "ناول څه ته وایي؟"],
    ] as const) {
      const result = await askTutor(question, language, grade, [], () => {}, undefined, subject);
      await record({ language, answer: result?.answer, sources: result?.sources.map(s => s.chunk_id) });
    }
    const followUp = await askTutor("Which instrument is used?", "english", 7,
      [{ question: "How do we measure mass?", answer: "We compare it with known masses." }],
      () => {}, undefined, "physics");
    await record({ followUp: followUp?.answer });
    const controller = new AbortController();
    const stopped = await askTutor("Explain more", "english", 7,
      [{ question: "What is mass?", answer: "Mass measures the amount of matter." }],
      progress => { if (progress.text.length > 10) controller.abort(); }, controller.signal, "physics");
    await record({ stopped: controller.signal.aborted && !stopped });
  } catch (error) {
    await record({ error: String(error) });
  }
}
