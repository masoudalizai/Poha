const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

// Like scripts/test-physics.cjs, run the TypeScript in Node. Replace only the
// native boundaries so these tests need neither an iPhone nor model weights.
function loadTutor(name, stubs = {}) {
  const modules = new Map();
  function load(filename) {
    if (!modules.has(filename)) {
      const module = { exports: {} };
      const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      });
      const requireFromSource = (specifier) => {
        if (Object.hasOwn(stubs, specifier)) return stubs[specifier];
        assert.ok(specifier.startsWith("."), `Unexpected dependency: ${specifier}`);
        return load(path.resolve(path.dirname(filename), specifier + ".ts"));
      };
      new Function("require", "module", "exports", outputText)(requireFromSource, module, module.exports);
      modules.set(filename, module.exports);
    }
    return modules.get(filename);
  }
  return load(path.resolve(__dirname, "../src/tutor", name + ".ts"));
}

const noop = () => {};
const lessonId = "g11-math:10";
const lesson = { id: lessonId, title: "Equations" };
const book = { id: "g11-math", lessons: [lesson, { id: "g11-math:25", title: "Functions" }] };
const model = "/models/tutor.gguf";
const paragraphs = [
  "Subtract the same number from both sides to keep the equation balanced.",
  "Divide both sides by the coefficient of the unknown to isolate it.",
  "Check your solution by substituting it into the original equation.",
];
function source(id, text = "Textbook evidence.", endLine = 40) {
  return {
    label: "original", chunk_id: id, book_id: book.id, book_title: "Grade 11 Math",
    heading: lesson.title, start_line: 10, end_line: endLine, text,
  };
}

function offline(t, { hits = [source("algebra")], status, tokenize, completion, release } = {}) {
  const search = {
    status: t.mock.fn(status ?? (async () => ({ books: 67, model }))),
    search: t.mock.fn(async () => hits),
  };
  const llama = {
    tokenize: t.mock.fn(tokenize ?? (async () => ({ tokens: [] }))),
    completion: t.mock.fn(completion ?? (async () => ({ text: "Subtract from both sides. [S1]" }))),
    // Some native implementations return void.
    stopCompletion: t.mock.fn(() => {}),
    release: t.mock.fn(release ?? (async () => {})),
  };
  const initLlama = t.mock.fn(async () => llama);
  const readLesson = t.mock.fn(async () => "Heading\r\nSolve x + 2 = 5.\r\nShow each step.\r\nSolve 2y = 6.");
  return {
    ...loadTutor("tutor-service.ios", {
      "react-native": { NativeModules: { PohaSearch: search } },
      "llama.rn": { initLlama },
      "../tutor-redesign/books": { catalog: [book], readLesson },
    }),
    search, initLlama, llama, readLesson,
  };
}

function promptAt(llama, index) {
  return llama.completion.mock.calls[index].arguments[0].messages[0].content;
}

test("iOS tutor scopes a follow-up to its lesson and answers each selected exercise", async (t) => {
  let exercise = 0;
  const api = offline(t, {
    completion: async () => ({ text: ["x = 3. [S1]", "y = 3. [S1]"][exercise++] }),
  });
  const question = "Answer these.";
  const history = [{ question: "How do equations work?", answer: "Keep both sides balanced." }];
  const progress = [];
  const result = await api.askTutor(question, "english", 11, history, (event) => progress.push(event),
    undefined, "math", { id: lessonId, questions: [[1, 3], [3, 4]], availableQuestions: [[0, 1]] });

  assert.deepEqual(api.search.search.mock.calls[0].arguments, [
    "How do equations work?\nAnswer these.", { grade: "11", subject: "Math", book: book.id, start: "10", end: "25" },
  ]);
  assert.equal(api.initLlama.mock.calls[0].arguments[0].model, model);
  assert.equal(api.llama.completion.mock.callCount(), 2);
  const first = promptAt(api.llama, 0);
  const second = promptAt(api.llama, 1);
  assert.ok(first.includes("Previous conversation:\nHow do equations work?\nKeep both sides balanced."));
  assert.ok(first.endsWith("Question: Answer these.\nSolve x + 2 = 5.\nShow each step."));
  assert.ok(second.endsWith("Question: Answer these.\nSolve 2y = 6."));
  assert.deepEqual(progress, [
    { stage: "search", text: "" }, { stage: "load", text: "" },
    { stage: "write", text: "" }, { stage: "write", text: "x = 3. [S1]" },
  ]);
  assert.equal(result.answer, "x = 3. [S1]\n\ny = 3. [S1]");
  assert.deepEqual(result.cited_labels, ["S1"]);
  assert.equal(api.llama.release.mock.callCount(), 1);
});

test("iOS tutor trims over-budget evidence and keeps citation lines aligned", async (t) => {
  const fullText = paragraphs.join("\n");
  const hits = [source("long", fullText, 12), source("second"), source("third"), source("excluded")];
  const api = offline(t, {
    hits,
    tokenize: async (prompt) => ({ tokens: Array(prompt.includes(paragraphs[2]) ? 1451 : 1450) }),
    completion: async () => ({ content: "Use [S3] and [S1], then see [S3]. [S4]", text: "Raw model output" }),
  });
  const result = await api.askTutor("How do I solve it?", "english", 11, [], noop);

  assert.deepEqual(result.sources.map(({ label, chunk_id }) => [label, chunk_id]),
    [["S1", "long"], ["S2", "second"], ["S3", "third"]]);
  assert.equal(result.sources[0].text, paragraphs.slice(0, 2).join("\n"));
  assert.equal(result.sources[0].end_line, 11);
  assert.equal(hits[0].text, fullText);
  assert.equal(hits[0].end_line, 12);
  assert.ok(promptAt(api.llama, 0).includes(result.sources[0].text));
  assert.ok(!promptAt(api.llama, 0).includes(paragraphs[2]));
  assert.deepEqual(result.cited_labels, ["S1", "S3"]);
  assert.equal(result.answer, "Use [S3] and [S1], then see [S3]. [S4]");
});

test("iOS tutor cuts off an incomplete sentence and appends a localized limit notice", async (t) => {
  const api = offline(t, {
    completion: async () => ({ text: "هر دو طرف را ساده کنید. سپس معادله را", stopped_limit: true }),
  });
  const result = await api.askTutor("معادله را حل کنید", "dari", 11, [], noop);
  assert.equal(result.answer, "هر دو طرف را ساده کنید.\n\nپاسخ به حد مجاز رسید. برای ادامۀ پاسخ بپرسید.");
});

test("iOS tutor rejects an unknown lesson before search or model loading", async (t) => {
  const api = offline(t);
  await assert.rejects(api.askTutor("Question", "english", 11, [], noop, undefined, "math", { id: "g11-math:999" }),
    { code: "failed" });
  assert.equal(api.search.search.mock.callCount(), 0);
  assert.equal(api.initLlama.mock.callCount(), 0);
});

test("iOS tutor refuses to generate without fitting evidence and still frees the context", async (t) => {
  const api = offline(t, { tokenize: async () => ({ tokens: Array(1451) }) });
  await assert.rejects(api.askTutor("Question", "english", 11, [], noop), { code: "failed" });
  assert.equal(api.llama.completion.mock.callCount(), 0);
  assert.equal(api.llama.release.mock.callCount(), 1);
});

test("iOS tutor surfaces a missing native index as offline", async (t) => {
  const api = offline(t, { status: async () => { throw new Error("Missing index"); } });
  await assert.rejects(api.checkTutor(), { code: "offline" });
  await assert.rejects(api.askTutor("Question", "english", 11, [], noop), { code: "offline" });
  assert.equal(api.initLlama.mock.callCount(), 0);
});

test("iOS tutor ignores an already aborted request without touching native services", async (t) => {
  const api = offline(t);
  assert.equal(await api.askTutor("Question", "english", 11, [], noop, AbortSignal.abort()), undefined);
  assert.equal(api.search.status.mock.callCount(), 0);
  assert.equal(api.initLlama.mock.callCount(), 0);
});

test("iOS tutor stops generation, suppresses late tokens, and holds the busy lock through release", async (t) => {
  const started = Promise.withResolvers();
  const finish = Promise.withResolvers();
  const releasing = Promise.withResolvers();
  const released = Promise.withResolvers();
  t.after(() => { finish.resolve(); released.resolve(); });
  const abort = new AbortController();
  const progress = [];
  const api = offline(t, {
    completion: async (_options, onToken) => {
      started.resolve();
      await finish.promise;
      onToken({ content: "Late text after stop" });
      return { text: "Late answer" };
    },
    release: async () => {
      releasing.resolve();
      await released.promise;
    },
  });
  const ask = (signal) => api.askTutor("Question", "english", 11, [], (event) => progress.push(event), signal);

  const active = ask(abort.signal);
  // Also surface an unexpected early result instead of hanging on a milestone.
  const unexpectedFinish = active.then(() => assert.fail("Request finished before its context was released"));
  await Promise.race([started.promise, unexpectedFinish]);
  await assert.rejects(ask(), { code: "busy" });
  abort.abort();
  assert.equal(api.llama.stopCompletion.mock.callCount(), 1);
  finish.resolve();
  await Promise.race([releasing.promise, unexpectedFinish]);
  await assert.rejects(ask(), { code: "busy" });
  released.resolve();
  assert.equal(await active, undefined);
  assert.ok(progress.every((event) => event.text === ""));
  assert.equal(api.llama.release.mock.callCount(), 1);

  assert.equal((await ask()).answer, "Late answer");
  assert.equal(api.initLlama.mock.callCount(), 2);
});

test("iOS tutor releases the context after a generation exception and accepts a retry", async (t) => {
  const failure = new Error("Native completion failed");
  let attempts = 0;
  const api = offline(t, {
    completion: async () => {
      if (++attempts === 1) throw failure;
      return { text: "Recovered answer." };
    },
  });
  const ask = () => api.askTutor("Question", "english", 11, [], noop);
  await assert.rejects(ask(), (error) => error === failure);
  assert.equal(api.llama.release.mock.callCount(), 1);
  assert.equal((await ask()).answer, "Recovered answer.");
  assert.equal(api.llama.release.mock.callCount(), 2);
});

test("tutor history keeps only the newest three completed pairs in chronological order", () => {
  const { recentTutorTurns } = loadTutor("tutor-common");
  const pair = (question, answer, extra) => [
    { role: "student", text: question },
    { role: "tutor", text: answer, grade: 11, subject: "math", ...extra },
  ];
  const messages = [
    ...pair("Q1", "A1"), ...pair("Q2", "A2"), ...pair("Q3", "A3"),
    ...pair("Interrupted", "Draft", { kind: "stopped" }),
    ...pair("Failed", "Try again", { kind: "error", grade: undefined }),
    ...pair("Q4", "A4", { topicQuery: "Q4" }),
    { role: "student", text: "Unanswered" },
  ];
  assert.deepEqual(recentTutorTurns(messages, { grade: 11, subject: "math" }), [
    { question: "Q2", answer: "A2" }, { question: "Q3", answer: "A3" }, { question: "Q4", answer: "A4" },
  ]);
  assert.deepEqual(recentTutorTurns(messages, { grade: 11, subject: "physics" }), []);
});

test("tutor history bounds long text while keeping the end of an answer and omits history across a scope change", () => {
  const { recentTutorTurns } = loadTutor("tutor-common");
  const question = "q".repeat(501);
  const topic = "t".repeat(501);
  const head = "a".repeat(380);
  const tail = "b".repeat(315);
  const messages = [
    { role: "student", text: "Older math question" },
    { role: "tutor", text: "Old reply", grade: 11, subject: "math" },
    { role: "student", text: "Physics question" },
    { role: "tutor", text: "Physics reply", grade: 11, subject: "physics" },
    { role: "student", text: question },
    { role: "tutor", text: head + " middle " + tail, grade: 11, subject: "math", topicQuery: topic },
  ];
  assert.deepEqual(recentTutorTurns(messages, { grade: 11, subject: "math" }), [
    { question: "q".repeat(500), answer: head + " … " + tail, topic: "t".repeat(500) },
  ]);
});

const jobId = "c".repeat(32);
function remote(t, handle) {
  const fetch = t.mock.method(globalThis, "fetch", (url, options) => {
    const route = new URL(url).pathname.split("/api/app/").at(-1);
    return Promise.resolve(handle(route, options));
  });
  return { ...loadTutor("tutor-service"), fetch };
}

test("remote tutor forwards lesson scope, selected spans, and available spans", async (t) => {
  const result = { answer: "See [S1].", sources: [source("algebra")], cited_labels: ["S1"] };
  let submission;
  const api = remote(t, (route, options) => {
    if (route === "ask") submission = { method: options.method, payload: JSON.parse(options.body) };
    return Response.json(route === "ask" ? { id: jobId } : { status: "done", result });
  });
  const turns = [{ question: "How do equations work?", answer: "Keep them balanced." }];
  assert.deepEqual(await api.askTutor("Question", "english", 11, turns, noop, undefined, "math",
    { id: lessonId, questions: [[1, 3]], availableQuestions: [[1, 3], [3, 4]] }), result);
  assert.deepEqual(submission, { method: "POST", payload: {
    query: "Question", language: "english", grade: 11, max_tokens: 400, turns, subject: "Math",
    book: book.id, lesson_id: lessonId, lesson_questions: [[1, 3]], available_questions: [[1, 3], [3, 4]],
  } });
  const [, [pollUrl, pollOptions]] = api.fetch.mock.calls.map((call) => call.arguments);
  assert.ok(pollUrl.endsWith("/jobs/" + jobId));
  assert.equal(pollOptions.method, "GET");
});

test("remote tutor rejects an invalid job ID without polling", async (t) => {
  const api = remote(t, () => Response.json({ id: "unexpected-job-id" }));
  await assert.rejects(api.askTutor("Question", "dari", 11, [], noop), { code: "failed" });
  assert.equal(api.fetch.mock.callCount(), 1);
});

test("remote tutor distinguishes cancelled jobs from failed and empty completions", async (t) => {
  let job;
  const api = remote(t, (route) => Response.json(route === "ask" ? { id: jobId } : job));
  const ask = () => api.askTutor("Question", "dari", 11, [], noop);

  job = { status: "cancelled" };
  assert.equal(await ask(), undefined);
  for (const response of [{ status: "error" }, { status: "done" }, { status: "done", result: { answer: " \n " } }]) {
    job = response;
    await assert.rejects(ask(), { code: "failed" });
  }
});

test("remote tutor validates status responses and reports denied access distinctly", async (t) => {
  let response;
  const api = remote(t, () => response);
  response = Response.json({ app: "offline-tutor-rag", books: 67 });
  assert.equal(await api.checkTutor(), 67);
  for (const status of [{ app: "other-app", books: 67 }, { app: "offline-tutor-rag", books: "67" }]) {
    response = Response.json(status);
    await assert.rejects(api.checkTutorStatus(), { code: "failed" });
  }
  response = new Response(null, { status: 403 });
  await assert.rejects(api.checkTutorStatus(), { code: "denied" });
});

test("repeated follow-ups search the original topic", async (t) => {
  const api = offline(t);
  const turns = [{ question: "Simpler?", answer: "Use a scale.", topic: "How do we measure mass?" }];
  await api.askTutor("Example?", "english", 7, turns, noop);
  assert.equal(api.search.search.mock.calls[0].arguments[0], "How do we measure mass?\nExample?");
});

test("restore drops unknown subjects and filters reading progress by book", () => {
  const { restoreConversations, restoreProgress, withQuestion } = loadTutor("saved-data");
  const [chat] = restoreConversations([{ id: "a", updatedAt: 1, search: { grade: 11, subject: "constructor" },
    messages: [{ role: "tutor", text: "ok", grade: 11, subject: "obsolete" }] }]);
  assert.equal(chat.search.subject, undefined);
  assert.equal(chat.messages[0].subject, undefined);
  const books = [{ id: "math", lessons: [{ id: "one" }] }];
  assert.deepEqual(restoreProgress({ math: { last: "one" } }, books).math,
    { last: "one", completed: [], updated: 0 });
  assert.deepEqual(restoreProgress({ math: { completed: ["one", "two", "one"] } }, books).math.completed, ["one"]);
  const interrupted = withQuestion([], "why?");
  assert.equal(withQuestion(interrupted, "why?"), interrupted);
  assert.equal(withQuestion(interrupted, "what?").length, 2);
  assert.equal(withQuestion([...interrupted, ...chat.messages], "why?").length, 3);
});

test("native saves serialize, propagate failures and recover after an interrupted replacement", async () => {
  const files = new Map();
  let failMove = false;
  class File {
    constructor(_, name) { this.name = name; }
    get exists() { return files.has(this.name); }
    textSync() { return files.get(this.name); }
    create() { files.set(this.name, ""); }
    delete() { files.delete(this.name); }
    async write(value) {
      await new Promise(resolve => setImmediate(resolve));
      if (value === "fail") throw Error("write failed");
      files.set(this.name, value);
    }
    async move(target) {
      await new Promise(resolve => setImmediate(resolve));
      files.delete(target.name);
      if (failMove && target.name.endsWith(".json")) throw Error("move failed");
      files.set(target.name, this.textSync());
      this.delete();
      this.name = target.name;
    }
  }
  const api = loadTutor("storage.native", { "expo-file-system": { File, Paths: { document: "" } } });
  const read = () => api.readSavedState("test");
  const save = value => api.writeSavedState(value, "test");
  const first = '{"n":1}', second = '{"n":2}';
  await Promise.all([save(first), save(second)]);
  assert.equal(read(), second);
  await assert.rejects(save("fail"), /write failed/);
  assert.equal(read(), second);
  failMove = true;
  await assert.rejects(save(first), /move failed/);
  assert.equal(read(), second);
  failMove = false;
  await save(first);
  assert.equal(read(), first);
  files.clear();
  files.set("test.pending", second);
  assert.equal(read(), second);
  await assert.rejects(save("fail"), /write failed/);
  assert.equal(read(), second);
});
