const assert = require("node:assert/strict");
const test = require("node:test");
const loadTutor = require("./load-tutor.cjs");

const common = loadTutor("tutor-common");
const { createTutorSession } = loadTutor("tutor-session", { "./tutor-common": common });
const { ui } = loadTutor("content");
const search = { grade: 11, subject: "math" };
const classic = { layout: "classic", language: "dari", search, text: "Why?" };
const illustrated = { ...classic, layout: "illustrated", language: "english" };
const answer = { answer: "A reply", sources: [{ label: "S1" }], topic_query: "Equations" };

function chat(ask, conversations = []) {
  const state = { conversations, pending: [], opened: [] };
  const session = createTutorSession(
    change => { state.conversations = change(state.conversations); },
    pending => state.pending.push(pending),
    ask,
  );
  state.send = request => session.send(request, state.conversations, id => state.opened.push(id));
  state.session = session;
  return state;
}

for (const request of [classic, illustrated]) {
  test(request.layout + " retries an interrupted question once and replies to the original conversation", async t => {
    const result = Promise.withResolvers();
    const ask = t.mock.fn(() => result.promise);
    const original = { id: "a", messages: [
      { role: "student", text: "Q" }, { role: "tutor", text: "A", ...search },
      { role: "student", text: request.text },
    ] };
    const other = { id: "b", messages: [] };
    const state = chat(ask, [other, original]);
    const sent = state.send({ ...request, id: "a" });
    await state.send({ ...request, id: "b" });
    assert.deepEqual(state.opened, ["a"]);
    assert.equal(ask.mock.callCount(), 1);
    assert.deepEqual(ask.mock.calls[0].arguments.slice(0, 4),
      ["Why?", request.language, 11, [{ question: "Q", answer: "A" }]]);
    assert.equal(ask.mock.calls[0].arguments[6], "math");
    const started = state.conversations[0];
    assert.equal(started.id, "a");
    assert.deepEqual(started.messages, original.messages);
    assert.deepEqual(started.search, request === classic ? undefined : search);
    state.conversations = [other, started];
    result.resolve(answer);
    await sent;
    assert.deepEqual(state.conversations[0], other);
    assert.deepEqual(state.conversations[1].messages, [...original.messages, {
      role: "tutor", kind: "answer", text: answer.answer, sources: answer.sources, topicQuery: "Equations",
      ...search, ...(request === illustrated && { language: "english" }),
    }]);
    assert.equal(state.pending.at(-1), undefined);
  });

  test(request.layout + " stops once, ignores late progress and preserves the partial reply", async () => {
    const result = Promise.withResolvers();
    let report, signal;
    const state = chat((q, lang, grade, turns, progress, abort) => {
      report = progress;
      signal = abort;
      return result.promise;
    });
    const sent = state.send(request);
    const [id] = state.opened;
    assert.ok(id);
    report({ stage: "write", text: "Draft" });
    state.session.stop();
    state.session.stop();
    assert.ok(signal.aborted);
    report({ stage: "write", text: "Late" });
    await state.send(request);
    assert.equal(state.opened.length, 1);
    result.resolve(undefined);
    await sent;
    assert.deepEqual(state.pending, [
      { id, stage: "load", text: "" }, { id, stage: "write", text: "Draft" },
      { id, stage: "stopping", text: "Draft" }, undefined,
    ]);
    assert.deepEqual(state.conversations[0].messages.at(-1), {
      role: "tutor", kind: "stopped", text: "Draft",
      ...(request === illustrated && { ...search, language: "english" }),
    });
  });
}

test("unmount suppresses a late completion even when another turn starts", async t => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const ask = t.mock.fn(text => text === "Why?" ? first.promise : second.promise);
  const state = chat(ask);
  const sent = state.send(illustrated);
  state.session.dispose();
  assert.equal(ask.mock.calls[0].arguments[5].aborted, true);
  const next = state.send({ ...illustrated, text: "What?" });
  ask.mock.calls[0].arguments[4]({ stage: "write", text: "Late" });
  first.resolve(answer);
  await sent;
  assert.equal(state.pending.length, 2);
  assert.equal(state.session.activeId, state.opened[1]);
  assert.equal(state.conversations[1].messages.length, 1);
  second.resolve(answer);
  await next;
  assert.equal(state.conversations[0].messages.length, 2);
});

test("a deleted chat stays deleted when its answer arrives", async () => {
  const state = chat(async () => answer);
  const sent = state.send(classic);
  state.conversations = [];
  await sent;
  assert.deepEqual(state.conversations, []);
  assert.equal(state.session.activeId, undefined);
});

test("illustrated asks for missing exercises locally while classic forwards the question", async t => {
  const ask = t.mock.fn(async () => answer);
  const state = chat(ask);
  const text = "Solve these.";
  await state.send({ ...illustrated, text });
  const reply = state.conversations[0].messages.at(-1);
  assert.equal(ask.mock.callCount(), 0);
  assert.equal(reply.kind, "clarification");
  assert.match(reply.text, /Which questions/);
  assert.equal(reply.topicQuery, undefined);
  await state.send({ ...classic, text });
  assert.equal(ask.mock.callCount(), 1);
});

test("lesson questions become available context on follow-up, with no read on a first explanation", async t => {
  const ask = t.mock.fn(async () => answer);
  const read = t.mock.fn(async () => "Questions\n1. Solve x + 1 = 2.\n2. Solve y + 3 = 4.");
  const lesson = { id: "math:10", title: "Equations", read };
  const state = chat(ask);
  const request = { ...illustrated, lesson, id: "lesson" };
  await state.send(request);
  assert.equal(read.mock.callCount(), 0);
  assert.equal(state.conversations[0].lessonId, lesson.id);
  await state.send({ ...request, text: "Solve these." });
  await state.send({ ...request, text: "Why?" });
  const selected = ask.mock.calls[1].arguments[7];
  const available = ask.mock.calls[2].arguments[7];
  assert.deepEqual(selected.questions, [[1, 2], [2, 3]]);
  assert.equal(selected.availableQuestions, undefined);
  assert.deepEqual(available.availableQuestions, selected.questions);
  assert.equal(available.questions, undefined);
  assert.equal(available.id, lesson.id);
});

test("retrying a failed lesson replaces the error and keeps the question and scope", async t => {
  const ask = t.mock.fn(async () => answer);
  const lesson = { id: "g7-biology:0", title: "Cells", read: async () => "" };
  const question = { role: "student", text: "Explain this lesson: Cells" };
  const failed = { role: "tutor", kind: "error", text: "Try again." };
  const state = chat(ask, [{ id: "a", lessonId: lesson.id, messages: [question, failed] }]);
  await state.send({ ...illustrated, id: "a", search: { grade: 7, subject: "biology" }, lesson, text: question.text });
  assert.deepEqual(ask.mock.calls[0].arguments[7], { id: lesson.id });
  assert.deepEqual(state.conversations[0].messages.map(message => message.text), [question.text, answer.answer]);
});

test("stopping during a lesson read skips generation", async t => {
  const ask = t.mock.fn();
  const state = chat(ask);
  const lesson = { id: "math:10", title: "Equations", read: async () => "" };
  const sent = state.send({ ...illustrated, lesson, text: "Solve these." });
  state.session.stop();
  await sent;
  assert.equal(ask.mock.callCount(), 0);
  assert.equal(state.conversations[0].messages.at(-1).text, "Answer stopped.");
});

test("localized errors release the session for a retry and source-only replies keep their topic", async () => {
  const state = chat(async text => {
    if (text === "Why?") throw new common.TutorError("denied");
    return { ...answer, language_warning: true };
  });
  await state.send({ ...classic, language: "pashto" });
  assert.deepEqual(state.conversations[0].messages.at(-1),
    { role: "tutor", kind: "error", text: ui.tutorErrors.denied[1] });
  await state.send(illustrated);
  assert.match(state.conversations[0].messages.at(-1).text, /denied/);
  await state.send({ ...illustrated, id: state.opened[1], text: "Try again." });
  const reply = state.conversations[0].messages.at(-1);
  assert.equal(reply.kind, "source-only");
  assert.equal(reply.topicQuery, "Equations");
});

test("a different question after interruption and a repeated question after a reply are both saved", async () => {
  const state = chat(async () => answer, [{ id: "a", messages: [{ role: "student", text: "Interrupted" }] }]);
  await state.send({ ...classic, id: "a" });
  await state.send({ ...classic, id: "a" });
  assert.deepEqual(state.conversations[0].messages.map(message => message.text),
    ["Interrupted", "Why?", "A reply", "Why?", "A reply"]);
});

test("failed remote cancellation saves an error instead of a successful stop", async () => {
  const result = Promise.withResolvers();
  const state = chat(() => result.promise);
  const sent = state.send(illustrated);
  state.session.stop();
  result.reject(new common.TutorError("stopFailed"));
  await sent;
  assert.deepEqual(state.conversations[0].messages.at(-1), {
    role: "tutor", kind: "error", language: "english", text: "The tutor could not stop this answer. Try again.",
  });
  assert.equal(state.pending.at(-1), undefined);
});
