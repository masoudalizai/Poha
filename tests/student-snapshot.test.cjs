const assert = require("node:assert/strict");
const test = require("node:test");
const loadTutor = require("./load-tutor.cjs");

const classic = "afghan-tutor-state-v1";
const illustrated = "afghan-tutor-illustrated-v1";
const catalog = [{ id: "math", lessons: [{ id: "one" }] }];
const student = {
  started: true, grade: 9, language: "pashto", appearance: "system",
  conversations: [{ id: "a", updatedAt: 1, search: undefined, messages: [{ role: "student", text: "Why?" }] }],
  physicsQuizHistory: { 1: { previous: ["a"], remaining: ["b"] } },
};

function open(storage, key) {
  const { openStudentSnapshot, classicProfile, illustratedProfile } = loadTutor("saved-data", { "./storage": storage });
  const errors = [];
  const profile = key === classic ? classicProfile : illustratedProfile(catalog);
  const snapshot = openStudentSnapshot(profile, failed => errors.push(failed));
  return { ...snapshot, errors };
}

function webStorage(t, values = new Map()) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const local = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: local });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  return { api: loadTutor("storage"), local, values };
}

function nativeStorage() {
  const files = new Map();
  const faults = { failMove: false };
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
      if (faults.failMove && target.name.endsWith(".json")) throw Error("move failed");
      files.set(target.name, this.textSync());
      this.delete();
      this.name = target.name;
    }
  }
  const api = loadTutor("storage.native", { "expo-file-system": { File, Paths: { document: "" } } });
  return { api, files, faults };
}

test("native saves serialize, propagate failures and recover after an interrupted replacement", async () => {
  const { api, files, faults } = nativeStorage();
  const read = () => api.readSavedState("test");
  const save = value => api.writeSavedState(value, "test");
  const first = '{"n":1}', second = '{"n":2}';
  await Promise.all([save(first), save(second)]);
  assert.equal(read(), second);
  await assert.rejects(save("fail"), /write failed/);
  assert.equal(read(), second);
  faults.failMove = true;
  await assert.rejects(save(first), /move failed/);
  assert.equal(read(), second);
  faults.failMove = false;
  await save(first);
  assert.equal(read(), first);
  files.clear();
  files.set("test.pending", second);
  assert.equal(read(), second);
  await assert.rejects(save("fail"), /write failed/);
  assert.equal(read(), second);
});

for (const platform of ["web", "native"]) {
  test(platform + " imports classic only on first illustrated use and saves under a separate key", async t => {
    const { api } = platform === "web" ? webStorage(t) : nativeStorage();
    const original = JSON.stringify(student);
    await api.writeSavedState(original, classic);
    const first = open(api, illustrated);
    assert.deepEqual(first.student, { ...student, started: false, name: "", progress: {} });
    await first.save({ ...first.student, grade: 12 });
    assert.equal(api.readSavedState(illustrated), null);
    const edited = { ...first.student, started: true, name: "Ali", language: "english", grade: 10 };
    await first.save(edited);
    assert.equal(api.readSavedState(classic), original);
    assert.deepEqual(open(api, illustrated).student, edited);
    const other = open(api, classic);
    await other.save({ ...other.student, grade: 7 });
    assert.deepEqual(open(api, illustrated).student, edited);
  });

  test(platform + " protects unreadable snapshots and never imports over a corrupt illustrated profile", async t => {
    const { api } = platform === "web" ? webStorage(t) : nativeStorage();
    await api.writeSavedState(JSON.stringify(student), classic);
    await api.writeSavedState('{"started":', illustrated);
    const snapshot = open(api, illustrated);
    assert.deepEqual(snapshot.errors, [true]);
    assert.deepEqual(snapshot.student.conversations, []);
    await snapshot.save({ ...snapshot.student, started: true });
    await snapshot.save({ ...snapshot.student, started: true, name: "Changed" });
    assert.deepEqual(snapshot.errors, [true]);
    assert.deepEqual(open(api, illustrated).errors, [true]);
    assert.deepEqual(open(api, classic).student, student);
  });
}

test("restore filters invalid subjects and progress without rewriting the original on mount", async t => {
  const { api, values } = webStorage(t);
  const raw = JSON.stringify({
    ...student, grade: -1, language: "english", appearance: "bright", name: "a".repeat(60),
    physicsQuizHistory: [],
    conversations: [null, { id: "a", updatedAt: 1, search: { grade: 11, subject: "constructor" },
      messages: [{ role: "tutor", text: "ok", grade: 11, subject: "obsolete" }] }],
    progress: { math: { last: "one", completed: ["one", "two", "one"] }, missing: {} },
  });
  values.set(illustrated, raw);
  const snapshot = open(api, illustrated);
  const restored = snapshot.student;
  assert.equal(restored.grade, 11);
  assert.equal(restored.appearance, "light");
  assert.equal(restored.name.length, 45);
  assert.equal(restored.language, "english");
  assert.deepEqual(restored.physicsQuizHistory, {});
  assert.equal(restored.conversations.length, 1);
  assert.equal(restored.conversations[0].search.subject, undefined);
  assert.equal(restored.conversations[0].messages[0].subject, undefined);
  assert.deepEqual(restored.progress, { math: { last: "one", completed: ["one"], updated: 0 } });
  await snapshot.save(restored);
  assert.equal(values.get(illustrated), raw);
  values.set(classic, raw);
  const legacy = open(api, classic).student;
  assert.equal(legacy.language, "dari");
  assert.ok(!("name" in legacy) && !("progress" in legacy));
});

test("missing web data allows onboarding while invalid values remain untouched", async t => {
  const { api, values } = webStorage(t);
  const fresh = open(api, classic);
  assert.equal(fresh.student.started, false);
  await fresh.save(fresh.student);
  assert.equal(values.size, 0);
  await fresh.save(student);
  assert.deepEqual(open(api, classic).student, student);
  for (const raw of ["", "null", "[]", "false", "12", "broken"]) {
    values.set(classic, raw);
    const snapshot = open(api, classic);
    await snapshot.save(student);
    assert.deepEqual(snapshot.errors, [true]);
    assert.equal(values.get(classic), raw);
  }
});

test("a thrown read blocks writes even when the failure is in the classic import", async t => {
  const { api, local, values } = webStorage(t);
  local.getItem = key => {
    if (key === classic) throw Error("storage unavailable");
    return null;
  };
  for (const key of [classic, illustrated]) {
    const snapshot = open(api, key);
    await snapshot.save({ ...snapshot.student, started: true });
    assert.deepEqual(snapshot.errors, [true]);
  }
  assert.equal(values.size, 0);
});

test("web write errors clear after a successful edit", async t => {
  const { api, local, values } = webStorage(t);
  const snapshot = open(api, classic);
  const set = local.setItem;
  local.setItem = () => { throw Error("quota exceeded"); };
  await snapshot.save(student);
  assert.deepEqual(snapshot.errors, [true]);
  local.setItem = set;
  await snapshot.save({ ...student, grade: 8 });
  assert.deepEqual(snapshot.errors, [true, false]);
  assert.equal(JSON.parse(values.get(classic)).grade, 8);
});

test("only the latest save can change the error and unmount silences pending results", async () => {
  const writes = [];
  const snapshot = open({
    readSavedState: () => null,
    writeSavedState() {
      const deferred = Promise.withResolvers();
      writes.push(deferred);
      return deferred.promise;
    },
  }, classic);
  const older = snapshot.save(student);
  const newer = snapshot.save({ ...student, grade: 8 });
  writes[1].resolve();
  await newer;
  writes[0].reject(Error("late failure"));
  await older;
  assert.deepEqual(snapshot.errors, [false]);
  const third = snapshot.save(student);
  const fourth = snapshot.save({ ...student, grade: 10 });
  writes[3].reject(Error("latest failed"));
  await fourth;
  writes[2].resolve();
  await third;
  assert.deepEqual(snapshot.errors, [false, true]);
  const outstanding = snapshot.save(student);
  snapshot.dispose();
  writes[4].resolve();
  await outstanding;
  await snapshot.save(student);
  assert.equal(writes.length, 5);
  assert.deepEqual(snapshot.errors, [false, true]);
});

test("native restores a backup before writing and serializes subsequent student edits", async () => {
  const { api, files } = nativeStorage();
  files.set(classic + ".json", "{");
  files.set(classic + ".backup", JSON.stringify(student));
  const snapshot = open(api, classic);
  assert.deepEqual(snapshot.student, student);
  await snapshot.save(snapshot.student);
  assert.equal(files.get(classic + ".json"), "{");
  await Promise.all([snapshot.save({ ...student, grade: 10 }), snapshot.save({ ...student, grade: 12 })]);
  assert.equal(open(api, classic).student.grade, 12);
  assert.deepEqual(snapshot.errors, [false]);
});
