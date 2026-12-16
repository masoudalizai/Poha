import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { TutorSearch } from "../tutor/tutor-common";
import { isGrade, subjectsForGrade, ui, type Grade } from "../tutor/content";
import { dark as quizDark, light as quizLight, Palette } from "../tutor/design";
import Quiz from "../tutor/Quiz";
import { illustratedProfile } from "../tutor/saved-data";
import { useStudentSnapshot } from "../tutor/use-student-snapshot";
import { useTutorSession } from "../tutor/use-tutor-session";
import { bookSubject, catalog, readLesson, type Book, type Lesson } from "./books";
import { conversationSubject, History, Thread } from "./Conversations";
import { lessonChatLanguage, lessonSeed } from "../tutor/lesson-questions";
import Preferences from "./Preferences";
import { Books, Home, LessonReader, WelcomeScreen } from "./Study";
import { Action, Copy, dark, Dock, light, say, styles, Theme, type Tab } from "./ui";

const profile = illustratedProfile(catalog);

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
  const [tab, setTab] = useState<Tab>("home");
  const [libraryGrade, setLibraryGrade] = useState<Grade>(profile.initial.grade);
  const { student, setStudent, ready, storageError } = useStudentSnapshot(
    profile, state => setLibraryGrade(state.grade),
  );
  const [selected, setSelected] = useState<Book>();
  const [reading, setReading] = useState<LessonContext>();
  const [quiz, setQuiz] = useState(false);
  const [thread, setThread] = useState<OpenThread>();
  const session = useTutorSession(student.conversations, setStudent);
  const { pending, stop } = session;
  const sequence = useRef(0);
  const lessonDrafts = useRef(new Map<string, string>());
  const system = useColorScheme();
  const { language, grade, appearance, name, conversations, progress } = student;
  const night = student.started && (appearance === "dark" || (appearance === "system" && system === "dark"));
  const color = night ? dark : light;

  useEffect(() => {
    if (!thread) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      Keyboard.dismiss();
      setThread(undefined);
      return true;
    });
    return () => sub.remove();
  }, [!!thread]);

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
    if (session.activeId !== undefined && session.activeId !== saved?.id) return;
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
    if (!thread || thread.lesson || session.activeId !== undefined) return;
    setThread({ ...thread, search });
    if (thread.id) setStudent((old) => ({
      ...old, conversations: old.conversations.map((item) => item.id === thread.id ? { ...item, search } : item),
    }));
  }

  function send(text: string) {
    if (!thread) return;
    const { search, lesson: scope } = thread;
    const replyLanguage = lessonChatLanguage(scope?.book.language, search.subject === "english" ? "english" : language);
    return session.send({
      layout: "illustrated", id: thread.id, text, search, language: replyLanguage,
      lesson: scope && {
        id: scope.lesson.id, title: scope.lesson.title, read: () => readLesson(scope.book, scope.lesson),
      },
    }, id => setThread({ ...thread, id }));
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
