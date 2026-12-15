import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Conversation, Message } from "../tutor/Chat";
import { isGrade, subjectsForGrade, ui, type Appearance, type Grade } from "../tutor/content";
import { dark as quizDark, light as quizLight, Palette } from "../tutor/design";
import type { PhysicsQuizHistory } from "../tutor/physics-quiz";
import Quiz from "../tutor/Quiz";
import { readSavedState, writeSavedState } from "../tutor/storage";
import { askTutor, recentTutorTurns, TutorError, type PendingAnswer, type TutorErrorCode, type TutorSearch } from "../tutor/tutor-service";
import { bookSubject, catalog, readLesson, type Book, type Lesson } from "./books";
import { conversationSubject, History, Thread } from "./Conversations";
import { isLessonQuestionRequest, lessonChatLanguage, lessonQuestionSpans, lessonSeed } from "./lesson-questions";
import Preferences from "./Preferences";
import { Books, Home, LessonReader, WelcomeScreen, type Progress } from "./Study";
import { Action, Copy, dark, Dock, light, say, styles, Theme, type Locale, type Tab } from "./ui";

const storage = "afghan-tutor-illustrated-v1";
type Student = {
  started: boolean; language: Locale; grade: Grade; appearance: Appearance; name: string;
  conversations: Conversation[]; progress: Progress; physicsQuizHistory: PhysicsQuizHistory;
};
const initial: Student = {
  started: false, grade: 11, language: "dari", appearance: "light", name: "", conversations: [], progress: {}, physicsQuizHistory: {},
};

function validConversation(item: Conversation) {
  return typeof item?.id === "string" && Number.isFinite(item.updatedAt) && Array.isArray(item.messages) && item.messages.length > 0 &&
    item.messages.every((message) => (message?.role === "student" || message?.role === "tutor") && typeof message.text === "string");
}

function readStudent(): Student {
  const raw = readSavedState(storage);
  const existing = raw ?? readSavedState();
  if (!existing) return initial;
  const parsed = JSON.parse(existing) as Partial<Student> | null;
  if (!parsed || typeof parsed !== "object") return initial;
  return {
    started: raw !== null && parsed.started === true,
    grade: isGrade(parsed.grade) ? parsed.grade : initial.grade,
    language: parsed.language === "pashto" || parsed.language === "english" ? parsed.language : "dari",
    appearance: parsed.appearance === "dark" || parsed.appearance === "system" ? parsed.appearance : "light",
    name: typeof parsed.name === "string" ? parsed.name.slice(0, 45) : "",
    conversations: Array.isArray(parsed.conversations) ? parsed.conversations.filter(validConversation) : [],
    progress: parsed.progress && typeof parsed.progress === "object" ? parsed.progress : {},
    physicsQuizHistory: parsed.physicsQuizHistory && typeof parsed.physicsQuizHistory === "object" ? parsed.physicsQuizHistory : {},
  };
}

const englishErrors: Record<TutorErrorCode, string> = {
  offline: "Tutor unavailable. Check the AI tutor in Settings.",
  denied: "The tutor service denied this connection.",
  busy: "The tutor is already answering a question.",
  failed: "The tutor could not prepare an answer. Try again.",
  stopFailed: "The tutor could not stop this answer. Try again.",
};

type LessonContext = { book: Book; lesson: Lesson };
type OpenThread = {
  id?: string; grade: Grade; search: TutorSearch; seed?: string; key: number;
  lesson?: LessonContext; fromLesson?: boolean;
};

function restoreLesson(lessonId?: string): LessonContext | undefined {
  if (typeof lessonId !== "string" || !lessonId) return;
  const book = catalog.find((book) => lessonId.startsWith(book.id + ":"));
  const lesson = book?.lessons.find((lesson) => lesson.id === lessonId);
  if (book && lesson) return { book, lesson };
}

export default function AfghanTutor() {
  const [student, setStudent] = useState(initial);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [libraryGrade, setLibraryGrade] = useState<Grade>(initial.grade);
  const [selected, setSelected] = useState<Book>();
  const [reading, setReading] = useState<LessonContext>();
  const [quiz, setQuiz] = useState(false);
  const [thread, setThread] = useState<OpenThread>();
  const [pending, setPending] = useState<(PendingAnswer & { id: string })>();
  const job = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const lessonDrafts = useRef(new Map<string, string>());
  const system = useColorScheme();
  const { language, grade, appearance, name, conversations, progress } = student;
  const night = student.started && (appearance === "dark" || (appearance === "system" && system === "dark"));
  const color = night ? dark : light;

  useEffect(() => {
    try {
      const saved = readStudent();
      setStudent(saved);
      setLibraryGrade(saved.grade);
    } catch {
      setStorageError(true);
    }
    setReady(true);
  }, []);

  useEffect(() => () => job.current?.abort(), []);

  useEffect(() => {
    if (!thread) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      Keyboard.dismiss();
      setThread(undefined);
      return true;
    });
    return () => sub.remove();
  }, [!!thread]);

  useEffect(() => {
    if (!ready || !student.started) return;
    try {
      writeSavedState(JSON.stringify(student), storage);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [ready, student]);

  function navigate(next: Tab) {
    Keyboard.dismiss();
    setThread(undefined);
    setReading(undefined);
    setQuiz(false);
    setTab(next);
  }

  function chooseGrade(value: Grade) {
    setStudent((old) => ({ ...old, grade: value }));
    setLibraryGrade(value);
    setSelected(undefined);
  }

  function chooseBook(book?: Book) {
    navigate("books");
    setLibraryGrade(grade);
    setSelected(book);
  }

  function openLesson(book: Book, lesson: Lesson) {
    setTab("books");
    setLibraryGrade(book.grade as Grade);
    setSelected(book);
    setReading({ book, lesson });
    updateReading(book, lesson, false);
  }

  function updateReading(book: Book, lesson: Lesson, finish: boolean) {
    setStudent((old) => {
      const previous = old.progress[book.id];
      const completed = previous?.completed ?? [];
      const next = finish && !completed.includes(lesson.id) ? [...completed, lesson.id] : completed;
      return { ...old, progress: { ...old.progress, [book.id]: { last: lesson.id, completed: next, updated: Date.now() } } };
    });
  }

  function openChat(id?: string, origin?: LessonContext, hasQuestions = false) {
    const saved = origin ? conversations.find((item) => item.lessonId === origin.lesson.id)
      : conversations.find((item) => item.id === id);
    if (job.current && (!saved || pending?.id !== saved.id)) return;
    const scope = origin ?? restoreLesson(saved?.lessonId);
    const book = scope?.book;
    const previous = saved?.messages.findLast((message) => message.role === "tutor" && message.grade !== undefined);
    const previousGrade = previous?.role === "tutor" && isGrade(previous.grade) ? previous.grade : null;
    const previousSubject = conversationSubject(saved);
    const chatGrade = (book?.grade as Grade | undefined) ?? saved?.search?.grade ?? previousGrade ?? grade;
    const search: TutorSearch = book ? { grade: chatGrade, subject: bookSubject(book) } : saved?.search ?? {
      grade: previousGrade,
      subject: previousSubject && (previousGrade === null || subjectsForGrade(previousGrade).includes(previousSubject)) ? previousSubject : undefined,
    };
    const replyLanguage = lessonChatLanguage(book?.language, language);
    const seed = scope ? lessonDrafts.current.get(scope.lesson.id) ??
      (!saved ? lessonSeed(scope.lesson.title, replyLanguage, hasQuestions) : undefined) : undefined;
    if (!origin) setTab("history");
    setThread({ id: saved?.id ?? id, seed, grade: chatGrade, search, lesson: scope, fromLesson: !!origin, key: ++sequence.current });
  }

  function changeSearch(search: TutorSearch) {
    if (!thread || thread.lesson || job.current) return;
    setThread({ ...thread, search });
    if (thread.id) setStudent((old) => ({
      ...old, conversations: old.conversations.map((item) => item.id === thread.id ? { ...item, search } : item),
    }));
  }

  async function send(text: string) {
    if (!thread || job.current) return;
    const id = thread.id ?? (Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
    const { grade: requestGrade, subject } = thread.search;
    const scope = thread.lesson;
    const replyLanguage = lessonChatLanguage(scope?.book.language, subject === "english" ? "english" : language);
    const previous = conversations.find((item) => item.id === id);
    const messages = previous?.messages ?? [];
    const last = messages.at(-1);
    const retry = last?.role === "student" && last.text === text;
    const turns = recentTutorTurns(retry ? messages.slice(0, -1) : messages, thread.search);
    const controller = new AbortController();
    job.current = controller;
    setThread({ ...thread, id });
    setPending({ id, stage: "load", text: "" });
    setStudent((old) => ({
      ...old,
      conversations: [{ id, updatedAt: Date.now(), search: thread.search, lessonId: scope?.lesson.id,
        messages: retry ? messages : [...messages, { role: "student", text }] },
        ...old.conversations.filter((item) => item.id !== id)],
    }));
    let reply: Message;
    let partial = "";
    try {
      const exercise = isLessonQuestionRequest(text);
      const questionSpans = scope && (exercise || turns.length)
        ? lessonQuestionSpans(scope.lesson.title, await readLesson(scope.book, scope.lesson) ?? "") : undefined;
      const lesson = scope ? {
        id: scope.lesson.id,
        questions: exercise ? questionSpans : undefined,
        availableQuestions: exercise ? undefined : questionSpans,
      } : undefined;
      const result = exercise && !scope && !turns.length ? {
        answer: say(replyLanguage, "Which questions should I answer? Paste them here, or open the lesson that contains them.",
          "کدام سؤال‌ها را پاسخ بدهم؟ آن‌ها را اینجا بنویسید یا درس مربوط را باز کنید.",
          "کومې پوښتنې ځواب کړم؟ دلته یې ولیکئ یا اړوند درس پرانیزئ."),
        sources: [], needs_clarification: true, language_warning: false, topic_query: undefined,
      } : await askTutor(text, replyLanguage, requestGrade, turns, (value) => {
          if (controller.signal.aborted) return;
          partial = value.text;
          setPending({ ...value, id });
        }, controller.signal, subject, lesson);
      reply = result ? {
        role: "tutor", text: result.answer, sources: result.sources, grade: requestGrade, subject, language: replyLanguage,
        kind: result.needs_clarification ? "clarification" : result.language_warning ? "source-only" : "answer",
        topicQuery: result.needs_clarification ? undefined : result.topic_query || text,
      } : { role: "tutor", kind: "stopped", language: replyLanguage, grade: requestGrade, subject,
        text: partial || say(replyLanguage, "Answer stopped.", ...ui.stopped) };
    } catch (error) {
      const code = error instanceof TutorError ? error.code : "failed";
      const [dari, pashto] = ui.tutorErrors[code];
      reply = { role: "tutor", kind: "error", language: replyLanguage, text: say(replyLanguage, englishErrors[code], dari, pashto) };
    }
    setStudent((old) => ({
      ...old, conversations: old.conversations.map((item) => item.id === id
        ? { ...item, updatedAt: Date.now(), messages: [...item.messages, reply] } : item),
    }));
    job.current = null;
    setPending(undefined);
  }

  function stop() {
    if (job.current?.signal.aborted === false) {
      job.current.abort();
      setPending((old) => old && { ...old, stage: "stopping" });
    }
  }

  const active = conversations.find((item) => item.id === thread?.id);
  const lessonId = thread?.lesson?.lesson.id;
  const next = reading?.book.lessons[reading.book.lessons.indexOf(reading.lesson) + 1];
  return <Theme.Provider value={{ color, locale: language, night }}>
    {Platform.OS === "ios" ? <Stack.Screen options={{ statusBarStyle: night ? "light" : "dark" }} />
        : <StatusBar style={night ? "light" : "dark"} />}
    <View style={[frame.outer, { backgroundColor: color.outer }]}>
      <SafeAreaView style={[frame.safe, { backgroundColor: color.paper, borderColor: color.line }]}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {storageError && <Copy size={12} align="center" tint={color.danger}>{say(language, "Local progress could not be saved.", ...ui.storageError)}</Copy>}
          {ready && (!student.started ? <WelcomeScreen initialLocale={language} initialGrade={grade} start={(value, selectedGrade) => {
            setStudent((old) => ({ ...old, started: true, language: value, grade: selectedGrade }));
            setLibraryGrade(selectedGrade);
          }} /> : <View style={styles.flex}>
            {(!thread || thread.fromLesson) && <View style={styles.flex} accessibilityElementsHidden={!!thread}
              importantForAccessibility={thread ? "no-hide-descendants" : "auto"} pointerEvents={thread ? "none" : "auto"}>
              {quiz ? <Palette.Provider value={night ? quizDark : quizLight}>
                <Action title={say(language, "Back to Settings", "بازگشت به تنظیمات", "امستنو ته ستنېدل")} onPress={() => setQuiz(false)} outline icon="back" />
                <Quiz key={grade} language={language === "english" ? "dari" : language} defaultGrade={grade} physicsHistory={student.physicsQuizHistory}
                  savePhysicsHistory={(key, rotation) => setStudent((old) => ({ ...old, physicsQuizHistory: { ...old.physicsQuizHistory, [key]: rotation } }))} />
              </Palette.Provider> : tab === "home" ? <Home grade={grade} name={name} progress={progress} browse={chooseBook} chat={() => openChat()} resume={openLesson} />
                : tab === "books" ? reading ? <LessonReader key={reading.lesson.id} {...reading}
                  complete={() => updateReading(reading.book, reading.lesson, true)} completed={progress[reading.book.id]?.completed.includes(reading.lesson.id) ?? false}
                  back={() => setReading(undefined)} next={next ? () => openLesson(reading.book, next) : undefined} ask={(hasQuestions) => openChat(undefined, reading, hasQuestions)} />
                  : <Books grade={libraryGrade} changeGrade={(value) => { setLibraryGrade(value); setSelected(undefined); }}
                    chosen={selected} select={setSelected} open={openLesson} close={() => setSelected(undefined)} progress={progress} />
                : tab === "history" ? <History saved={conversations} start={() => openChat()} open={openChat} busy={!!pending}
                  remove={(id) => setStudent((old) => ({ ...old, conversations: old.conversations.filter((item) => item.id !== id) }))} />
                : <Preferences {...{ grade, language, appearance, name }} conversations={conversations.length} busy={!!pending}
                  setName={(value) => setStudent((old) => ({ ...old, name: value }))} changeGrade={chooseGrade}
                  changeLanguage={(value) => setStudent((old) => ({ ...old, language: value }))}
                  changeAppearance={(value) => setStudent((old) => ({ ...old, appearance: value }))}
                  openQuiz={() => setQuiz(true)} clear={() => setStudent((old) => ({ ...old, conversations: [] }))} />}
              {!quiz && <Dock active={tab} select={navigate} />}
            </View>}
            {thread && <View accessibilityViewIsModal={!!thread.fromLesson}
              style={thread.fromLesson ? [StyleSheet.absoluteFill, { backgroundColor: color.paper }] : styles.flex}>
              <Thread key={thread.key} grade={thread.grade} search={thread.search} changeSearch={changeSearch}
                thread={active} pending={pending?.id === thread.id ? pending : undefined} activeJob={!!pending}
                lessonTitle={thread.lesson?.lesson.title} lessonLanguage={thread.lesson?.book.language} fromLesson={thread.fromLesson}
                seed={thread.seed} back={() => { Keyboard.dismiss(); setThread(undefined); }} send={send} stop={stop}
                onDraft={lessonId ? (value) => lessonDrafts.current.set(lessonId, value) : undefined} />
            </View>}
            </View>)}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  </Theme.Provider>;
}

const frame = StyleSheet.create({
  outer: { flex: 1, alignItems: "center" },
  safe: { flex: 1, width: "100%", maxWidth: 470, borderLeftWidth: Platform.OS === "web" ? 1 : 0, borderRightWidth: Platform.OS === "web" ? 1 : 0 },
});
