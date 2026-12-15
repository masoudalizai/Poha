const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Transpile the tutor's pure TS modules for Node without loading React Native.
const loaded = new Map();
function load(filename) {
  const cached = loaded.get(filename);
  if (cached) return cached.exports;
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  loaded.set(filename, module);
  const requireFromSource = (specifier) => {
    const resolved = path.resolve(path.dirname(filename), specifier);
    return resolved.endsWith(".json") ? require(resolved) : load(`${resolved}.ts`);
  };
  new Function("require", "module", "exports", compiled)(requireFromSource, module, module.exports);
  return module.exports;
}

const fromTutor = (name) => load(path.resolve(__dirname, "../src/tutor", `${name}.ts`));
const { askTutor, recentTutorTurns } = fromTutor("tutor-service");
const { physicsQuizChapters } = fromTutor("physics-quiz");

async function verifyTutor() {
  const seen = [];
  const id = "a".repeat(32);
  const progress = [];
  const turns = recentTutorTurns([
    { role: "student", text: "Older grade" },
    { role: "tutor", text: "Skip this.", grade: 10, subject: "physics" },
    { role: "student", text: "Original question" },
    { role: "tutor", text: "Prior answer.", grade: 11, subject: "physics" },
    { role: "student", text: "Why is that?" },
    { role: "tutor", text: "Its reason.", grade: 11, subject: "physics", topicQuery: "Original question" },
    { role: "student", text: "Stopped question" },
    { role: "tutor", text: "Stopped draft", kind: "stopped", grade: 11, subject: "physics" },
  ], { grade: 11, subject: "physics" });
  assert.deepEqual(turns, [
    { question: "Original question", answer: "Prior answer." },
    { question: "Why is that?", answer: "Its reason.", topic: "Original question" },
  ]);
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/ask")) {
      const payload = JSON.parse(options.body);
      assert.deepEqual(payload.turns, turns);
      assert.equal(payload.previous_query, undefined);
      return Response.json({ id });
    }
    return Response.json({ status: "done", result: { answer: "Reply.", topic_query: "Original question" } });
  };
  assert.equal((await askTutor("Put it more simply.", "english", 11, turns, () => {}, undefined, "physics")).topic_query,
    "Original question");

  for (const grade of [11, 12]) {
    const source = { chunk_id: "source", book_id: "g" + grade + "-physics", label: "S1", text: "Textbook evidence" };
    const result = { answer: "[S1] Generated answer", sources: [source], cited_labels: ["S1"], finish_reason: "stop" };
    globalThis.fetch = async (url, options) => {
      seen.push(url);
      if (url.endsWith("/ask")) {
        assert.deepEqual(JSON.parse(options.body), {
          query: "Example", language: grade === 11 ? "dari" : "pashto", grade, previous_query: "Original question",
          max_tokens: 400,
        });
        return Response.json({ id }, { status: 202 });
      }
      assert.ok(url.endsWith("/jobs/" + id));
      return Response.json(seen.length === 2
        ? { status: "running", stage: "Writing your answer…", partial: "Draft" }
        : { status: "done", result });
    };
    assert.deepEqual(await askTutor("Example", grade === 11 ? "dari" : "pashto", grade, "Original question",
      (event) => progress.push(event)), result);
    assert.equal(Object.keys(physicsQuizChapters[grade]).length, grade === 11 ? 8 : 6);
  }
  assert.deepEqual(progress, [{ stage: "write", text: "Draft" }]);

  for (const [subject, apiName] of [["history", "History"], ["computer", "Computer"],
    ["islamicStudies", "Islamic Study Hanafi"], ["tafsir", "Tafseer"]]) {
    const result = { answer: "Answer from the selected subject.", sources: [] };
    globalThis.fetch = async (url, options) => {
      if (url.endsWith("/ask")) {
        const body = JSON.parse(options.body);
        assert.equal(body.grade, 11);
        assert.equal(body.subject, apiName);
        return Response.json({ id }, { status: 202 });
      }
      return Response.json({ status: "done", result });
    };
    assert.deepEqual(await askTutor("Question", "dari", 11, "", () => {}, undefined, subject), result);
  }

  globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
  await assert.rejects(askTutor("Question", "dari", 11, "", () => {}), { code: "offline" });
  globalThis.fetch = async () => new Response(null, { status: 409 });
  await assert.rejects(askTutor("Question", "dari", 12, "", () => {}), { code: "busy" });

  const earlyStop = new AbortController();
  const stoppedRoutes = [];
  globalThis.fetch = async (url, options) => {
    stoppedRoutes.push(url.split("/api/app/")[1]);
    if (url.endsWith("/ask")) {
      earlyStop.abort();
      assert.equal(options.signal.aborted, false);
      return Response.json({ id }, { status: 202 });
    }
    assert.equal(options.method, "POST");
    return Response.json({ status: "cancelled" });
  };
  assert.equal(await askTutor("Question", "dari", 12, "", () => assert.fail("Unexpected progress"), earlyStop.signal), undefined);
  assert.deepEqual(stoppedRoutes, ["ask", "cancel/" + id]);

  const runningStop = new AbortController();
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/ask")) return Response.json({ id }, { status: 202 });
    if (url.endsWith("/jobs/" + id)) {
      runningStop.abort();
      assert.equal(options.signal.aborted, true);
      throw new DOMException("Request aborted", "AbortError");
    }
    assert.ok(url.endsWith("/cancel/" + id));
    return new Response(null, { status: 500 });
  };
  await assert.rejects(askTutor("Question", "dari", 12, "", () => {}, runningStop.signal), { code: "stopFailed" });
  console.log("Verified grade-wide and subject-specific chat, textbook sources, and stopping answer generation.");
}

verifyTutor().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

