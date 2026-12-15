import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { grades, type Grade } from "../tutor/content";
import LessonContent from "./LessonContent";
import { lessonQuestionSpans } from "./lesson-questions";
import { bookSubject, catalog, readLesson, type Book, type Lesson } from "./books";
import { Action, Brand, Copy, Crop, gradeLabel, Heading, locales, Mark, Page, Panel, say, styles, SubjectMark, subjectLabel, Theme, useTheme, Words, type Locale } from "./ui";

const homeArt = require("../../UI/02 - Original Home.png");

export function LanguageChoices({ value, change }: { value: Locale; change: (locale: Locale) => void }) {
  const { color } = useTheme();
  return <View style={[styles.row, { gap: 8 }]}>
    {locales.map((item) => {
      const selected = value === item.id;
      return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.english} accessibilityState={{ selected }}
        onPress={() => change(item.id)} style={[study.choice, { backgroundColor: selected ? color.mint : color.card, borderColor: selected ? color.green : color.line }]}>
        <View style={[study.radio, { borderColor: selected ? color.green : color.line }]}>{selected && <View style={[study.dot, { backgroundColor: color.green }]} />}</View>
        <Mark icon={item.icon} size={29} />
        <Words title={item.title} english={item.english} size={17} align="center" />
      </Pressable>;
    })}
  </View>;
}

export function Grades({ value, change, compact = false }: { value: Grade; change: (grade: Grade) => void; compact?: boolean }) {
  const { color, locale } = useTheme();
  return <View style={[study.grades, compact && { flexWrap: "nowrap" }]}>
    {grades.map((grade) => {
      const selected = value === grade;
      return <Pressable key={grade} accessibilityRole="button" accessibilityLabel={"Grade " + grade} accessibilityState={{ selected }} onPress={() => change(grade)}
        style={[study.grade, compact && { flexBasis: 0, flexGrow: 1, paddingHorizontal: 2 }, { borderColor: selected ? color.solid : color.line, backgroundColor: selected ? color.solid : color.card }]}>
        <Words title={compact ? String(grade) : gradeLabel(locale, grade)} english={compact ? undefined : "Grade " + grade} size={compact ? 13 : 16}
          align="center" tint={selected ? "#fffdf6" : color.ink} secondary={selected ? "#fffdf6" : color.muted} />
      </Pressable>;
    })}
  </View>;
}

export function WelcomeScreen({ start, initialLocale, initialGrade }: { start: (locale: Locale, grade: Grade) => void; initialLocale: Locale; initialGrade: Grade }) {
  const theme = useTheme();
  const { color } = theme;
  const [language, setLanguage] = useState(initialLocale);
  const [grade, setGrade] = useState(initialGrade);
  return <Theme.Provider value={{ ...theme, locale: language }}><ScrollView style={styles.flex} contentContainerStyle={study.welcome} showsVerticalScrollIndicator={false}>
    <View style={styles.center}>
      <Crop source={homeArt} crop={[126, 107, 112, 72]} style={{ width: 62 }} />
      <Copy align="center" dir="ltr" size={29} weight="800">Poha</Copy>
      <View style={[styles.row, { gap: 8 }]}>
        <View style={[styles.rule, { backgroundColor: color.gold, width: 18 }]} />
        <Copy align="center" size={16} weight="800">پوهه</Copy>
        <View style={[styles.rule, { backgroundColor: color.gold, width: 18 }]} />
      </View>
    </View>
    <Crop source={homeArt} crop={[126, 376, 394, 254]} style={{ width: "64%", alignSelf: "center" }} />
    <Heading title={say(language, "Welcome", "خوش آمدید", "ښه راغلاست")} english="Your classroom, anywhere." />
    <View style={study.welcomeControls}>
      <View style={[styles.row, study.preference]}>
        <Words title={say(language, "Choose your language", "زبان برنامه را انتخاب کنید", "د اپ ژبه وټاکئ")} english="Choose your language" size={16} />
        <Mark icon="globe" tint={color.gold} />
      </View>
      <LanguageChoices value={language} change={setLanguage} />
      <View style={[styles.row, study.preference]}>
        <Words title={say(language, "Choose your grade", "صنف خود را انتخاب کنید", "خپل ټولګی وټاکئ")} english="Choose your grade" size={16} />
        <Mark icon="cap" tint={color.gold} />
      </View>
      <Grades value={grade} change={setGrade} />
      <Action title={say(language, "Start learning", "شروع یادگیری", "زده‌کړه پیل کړئ")} icon="arrow" onPress={() => start(language, grade)} style={{ minHeight: 52 }} />
      <View style={[styles.row, study.offline]}>
        <Mark icon="download" size={17} tint={color.gold} />
        <Copy dir="ltr" size={13} tint={color.muted} style={{ fontStyle: "italic" }}>Learn offline, at your own pace.</Copy>
      </View>
    </View>
  </ScrollView></Theme.Provider>;
}

export type Reading = { last?: string; completed: string[]; updated: number };
export type Progress = Record<string, Reading>;

export function Home({ grade, name, progress, browse, chat, resume }: {
  grade: Grade; name: string; progress: Progress; browse: (book?: Book) => void; chat: () => void; resume: (book: Book, lesson: Lesson) => void;
}) {
  const { color, locale, night } = useTheme();
  const list = catalog.filter((book) => book.grade === grade);
  const featured = ["physics", "math", "biology", "chemistry"].flatMap((subject) => list.filter((book) => bookSubject(book) === subject));
  const ordered = [...featured, ...list.filter((book) => !featured.includes(book))];
  const lastBook = list.filter((book) => progress[book.id]?.last).sort((a, b) => progress[b.id].updated - progress[a.id].updated)[0];
  const recent = lastBook && progress[lastBook.id];
  const last = lastBook?.lessons.find((lesson) => lesson.id === recent?.last);
  const percentage = lastBook ? Math.round((recent?.completed.length ?? 0) / lastBook.lessons.length * 100) : 0;

  function subjectCard(book: Book) {
    const subject = bookSubject(book);
    return <Pressable accessibilityRole="button" accessibilityLabel={"Study " + subjectLabel("english", subject)}
      onPress={() => browse(book)} key={book.id} style={[study.subject, { backgroundColor: color.card, borderColor: color.line }]}>
      <Mark icon="next" size={15} tint={color.ink} />
      <Words title={subjectLabel(locale, subject)} english={subjectLabel("english", subject)} size={17} style={styles.flex} lines={1} />
      <SubjectMark subject={subject} />
    </Pressable>;
  }

  return <Page>
    <View style={[styles.row, study.homeTop]}>
      <View style={[styles.row, { gap: 5, flex: 1 }]}>
        {night ? <Mark icon="logo" size={34} /> : <Crop source={homeArt} crop={[126, 107, 112, 72]} style={{ width: 45 }} />}
        <Words title={say(locale, "Poha", "پوهه", "پوهه")} english={say(locale, "", "معلم مکتب آفلاین", "آفلاین ښوونځی")} size={16} align="left" />
      </View>
      <View style={[styles.row, { gap: 8 }]}>
        <View>
          <Words title={name ? say(locale, "Welcome, " + name, "سلام، " + name, "سلام، " + name) : say(locale, "Welcome back", "سلام، خوش آمدید", "سلام، ښه راغلاست")} size={16} lines={1} />
          <View style={[styles.row, study.gradeTag, { backgroundColor: color.sand, borderColor: color.gold }]}>
            <Mark icon="cap" size={15} tint={color.gold} />
            <Copy size={12} weight="800">{gradeLabel(locale, grade)}</Copy>
          </View>
        </View>
        <Crop source={homeArt} crop={[781, 98, 117, 117]} style={{ width: 49, borderRadius: 25 }} />
      </View>
    </View>
    <View style={study.homeHeading}>
      <Crop source={homeArt} crop={[103, 207, 319, 164]} opacity={night ? 0.19 : 1} style={{ position: "absolute", left: -12, bottom: -7, width: "44%" }} />
      <Copy size={29} weight="800" align="right" style={{ paddingLeft: 55 }}>{say(locale, "What will we learn today?", "امروز چه می‌آموزیم؟", "نن څه زده کوو؟")}</Copy>
      <View style={[styles.rule, { alignSelf: "flex-end", marginRight: 29, marginTop: 6, backgroundColor: color.gold }]} />
    </View>
    <View style={[styles.row, study.banner]}>
      <Crop source={homeArt} crop={[126, 376, 394, 254]} style={{ position: "absolute", left: 0, bottom: 0, width: "51%" }} />
      <View style={study.bannerCopy}>
        <Words title={say(locale, "Ask your tutor", "از معلم بپرسید", "له ښوونکي وپوښتئ")} english="Ask your tutor" size={21} tint="#fffdf4" secondary="#fffdf4" align="center" />
        <Action title={say(locale, "Start learning", "شروع یادگیری", "زده‌کړه پیل کړئ")} english="Start learning" icon="arrow" gold onPress={chat} />
      </View>
    </View>
    <View style={[styles.row, { justifyContent: "space-between", paddingHorizontal: 5 }]}>
      <View style={[styles.rule, { backgroundColor: color.gold }]} />
      <Words title={say(locale, "Your subjects", "مضامین شما", "ستاسو مضمونونه")} english="Your Subjects" size={22} />
    </View>
    <View style={study.grid}>{ordered.slice(0, 4).map(subjectCard)}</View>
    <Panel>
      <View style={[styles.row, { justifyContent: "flex-end", gap: 8 }]}>
        <Words title={say(locale, "Continue learning", "ادامۀ یادگیری", "زده‌کړه دوام ورکړئ")} english="Continue learning" size={19} />
        <Mark icon="play" size={25} tint={color.gold} />
      </View>
      {lastBook && last ? <Pressable accessibilityRole="button" accessibilityLabel="Resume last lesson" onPress={() => resume(lastBook, last)}
        style={[styles.row, { gap: 10 }]}>
        <SubjectMark size={54} subject={bookSubject(lastBook)} />
        <View style={[styles.flex, { gap: 6 }]}>
          <Copy size={15} weight="800" lines={1}>{last.title}</Copy>
          <View style={[styles.row, { gap: 8 }]}>
            <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: color.line, overflow: "hidden" }}>
              <View style={{ width: percentage + "%", height: "100%", backgroundColor: color.solid }} />
            </View>
            <Copy dir="ltr" size={12}>{percentage}%</Copy>
          </View>
        </View>
      </Pressable> : <Action title={say(locale, "Choose a lesson", "یک درس انتخاب کنید", "یو درس وټاکئ")} onPress={() => browse()} outline icon="book" />}
    </Panel>
    {ordered.length > 4 && <View style={study.grid}>{ordered.slice(4).map(subjectCard)}</View>}
  </Page>;
}

export function Books({ grade, changeGrade, chosen, select, open, close, progress }: {
  grade: Grade; changeGrade: (grade: Grade) => void; chosen?: Book; select: (book: Book) => void; open: (book: Book, lesson: Lesson) => void;
  close: () => void; progress: Progress;
}) {
  const { color, locale } = useTheme();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const list = catalog.filter((book) => book.grade === grade && (!query || [
    book.title, subjectLabel(locale, bookSubject(book)), subjectLabel("english", bookSubject(book)),
  ].some((name) => name.toLowerCase().includes(query))));
  return <Page>
    <Brand kind="books" />
    <Heading title={say(locale, "Textbooks", "کتاب‌های درسی", "درسي کتابونه")} english="Textbooks" />
    <Grades compact value={grade} change={(next) => { setSearch(""); changeGrade(next); }} />
    <SearchBox value={search} change={setSearch} label={say(locale, "Search textbooks", "جستجوی کتاب", "کتاب ولټوئ")} />
    {list.length === 0 && <Copy tint={color.muted} align="center">{say(locale, "No matching books", "کتابی پیدا نشد", "کتاب ونه موندل شو")}</Copy>}
    {list.map((book) => {
      const subject = bookSubject(book);
      const expanded = chosen?.id === book.id;
      return <Panel key={book.id} style={{ gap: 9 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={subjectLabel("english", subject)} accessibilityState={{ expanded }}
          onPress={() => expanded ? close() : select(book)} style={[styles.row, { gap: 10 }]}>
          <BookCover subject={subject} title={subjectLabel(locale, subject)} />
          <View style={styles.flex}>
            <Words title={subjectLabel(locale, subject)} english={subjectLabel("english", subject)} align="left" size={18} lines={2} />
            <Copy align="left" size={12} tint={color.muted}>{book.lessons.length} {say(locale, "sections", "بخش", "برخې")}</Copy>
            <Copy align="left" size={11} tint={color.green}>{say(locale, "Available offline", "قابل استفاده آفلاین", "آفلاین شته")}</Copy>
          </View>
          <Mark icon={expanded ? "down" : "next"} size={18} />
        </Pressable>
        {expanded && <LessonList book={book} reading={progress[book.id]} open={(lesson) => open(book, lesson)} />}
      </Panel>;
    })}
  </Page>;
}

function BookCover({ subject, title }: { subject: ReturnType<typeof bookSubject>; title: string }) {
  const tint = subject === "physics" ? "#205779" : subject === "chemistry" ? "#603c75" : subject === "biology" ? "#31633e" : "#146247";
  return <View style={[study.bookCover, { backgroundColor: tint }]}>
    <Copy align="center" size={10} tint="#fff8e1" weight="800" lines={2}>{title}</Copy>
    <Mark icon={subject === "physics" || subject === "math" || subject === "chemistry" || subject === "biology" ? subject : "book"} tint="#e8cc83" size={22} />
  </View>;
}

function LessonList({ book, reading, open }: { book: Book; reading?: Reading; open: (lesson: Lesson) => void }) {
  const { color, locale } = useTheme();
  const [chapter, setChapter] = useState(() => book.lessons.find((lesson) => lesson.id === reading?.last)?.chapter ?? "");
  const chapterScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const chapterOffset = useRef<number | undefined>(undefined);
  const chapters = Array.from(new Set(book.lessons.map((lesson) => lesson.chapter)));
  const active = chapters.includes(chapter) ? chapter : chapters[0];

  function showActiveChapter() {
    if (chapterOffset.current !== undefined) chapterScroll.current?.scrollTo({ x: chapterOffset.current, animated: false });
  }

  return <View style={{ gap: 5 }}>
    {chapters.length > 1 && <ScrollView ref={chapterScroll} horizontal showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 5 }} keyboardShouldPersistTaps="handled" onContentSizeChange={showActiveChapter}>
      {chapters.map((item) => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === active }} onPress={() => setChapter(item)}
        onLayout={item === active ? (event) => { chapterOffset.current = event.nativeEvent.layout.x; showActiveChapter(); } : undefined}
        style={{ borderRadius: 12, padding: 8, backgroundColor: item === active ? color.mint : color.sand }}>
        <Copy size={12} lines={1} style={{ maxWidth: 235 }}>{item || say(locale, "Introduction", "مقدمه", "سریزه")}</Copy>
      </Pressable>)}
    </ScrollView>}
    {book.lessons.filter((lesson) => lesson.chapter === active).map((lesson, index) =>
      <Pressable accessibilityRole="button" onPress={() => open(lesson)} key={lesson.id} style={[styles.row, study.lessonRow, { borderColor: color.line, backgroundColor: color.field }]}>
        <Copy align="center" dir="ltr" size={12} tint={color.green} style={{ width: 22 }}>{String(index + 1)}</Copy>
        <Copy size={14} weight="700" lines={2} style={styles.flex}>{lesson.title}</Copy>
        <Mark icon={reading?.completed.includes(lesson.id) ? "check" : "next"} size={17} />
      </Pressable>
    )}
  </View>;
}

export function LessonReader({ book, lesson, complete, completed, back, next, ask }: {
  book: Book; lesson: Lesson; complete: () => void; completed: boolean; back: () => void; next?: () => void; ask: (hasQuestions: boolean) => void;
}) {
  const { color, locale } = useTheme();
  const { fontScale } = useWindowDimensions();
  const direction = book.language === "en" ? "ltr" : "rtl";
  const alignment = direction === "ltr" ? "left" : "right";
  const [body, setBody] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    readLesson(book, lesson).then((text) => { if (current) text ? setBody(text) : setFailed(true); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [book, lesson]);
  return <View style={styles.flex}>
    <View style={[styles.row, study.readerHeader]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to books" onPress={back} style={study.square}><Mark icon="back" /></Pressable>
      <Words title={subjectLabel(locale, bookSubject(book))} english={subjectLabel("english", bookSubject(book))} size={18} align="left" style={styles.flex} />
      <SubjectMark subject={bookSubject(book)} />
    </View>
    <Page>
      <Panel>
        {lesson.chapter !== "" && <Copy size={13} tint={color.green} dir={direction} align={alignment}>{lesson.chapter}</Copy>}
        <Copy size={23} weight="800" dir={direction} align={alignment}>{lesson.title}</Copy>
        <View style={{ height: 1, backgroundColor: color.line }} />
        {body ? <LessonContent key={lesson.id} body={body} lessonId={lesson.id} subject={book.subject} language={book.language}
          palette={color} fontScale={fontScale} dom={{ matchContents: true, scrollEnabled: false, style: { backgroundColor: "transparent" } }} />
          : <Copy tint={failed ? color.danger : color.muted}>{failed ? say(locale, "This lesson could not be opened.", "این درس باز نشد.", "دا درس پرانیستل نه شو.") : say(locale, "Opening lesson…", "در حال باز کردن درس…", "درس پرانیستل کېږي…")}</Copy>}
      </Panel>
      <Action title={say(locale, "Ask your tutor about this lesson", "در مورد این درس بپرسید", "د دې درس په اړه وپوښتئ")} outline icon="chat"
        disabled={!body} onPress={() => ask(!!body && lessonQuestionSpans(lesson.title, body).length > 0)} />
      <Action title={completed ? say(locale, "Completed", "تکمیل شد", "بشپړ شو") : say(locale, "Mark complete", "علامت تکمیل", "د بشپړ په نښه کول")}
        icon="check" onPress={complete} disabled={completed || !body} />
      {next && <Action title={say(locale, "Next lesson", "درس بعدی", "بل درس")} icon="arrow" outline onPress={next} />}
    </Page>
  </View>;
}

export function SearchBox({ value, change, label }: { value: string; change: (value: string) => void; label: string }) {
  const { color, locale } = useTheme();
  return <View style={[styles.row, study.search, { backgroundColor: color.field, borderColor: color.line }]}>
    <Mark icon="search" size={21} tint={color.muted} />
    <TextInput accessibilityLabel={label} value={value} onChangeText={change} placeholder={label} placeholderTextColor={color.muted}
      style={{ flex: 1, color: color.ink, fontSize: 15, paddingVertical: 7, textAlign: locale === "english" ? "left" : "right" }} />
  </View>;
}

const study = StyleSheet.create({
  welcome: { paddingTop: 7, paddingBottom: 17, flexGrow: 1, justifyContent: "center" },
  welcomeControls: { paddingHorizontal: 15, gap: 7, marginTop: 4 },
  preference: { justifyContent: "flex-end", gap: 8, paddingRight: 3 },
  offline: { justifyContent: "center", gap: 7 },
  choice: { flex: 1, minWidth: 0, minHeight: 76, borderWidth: 1.5, borderRadius: 15,
    paddingHorizontal: 3, paddingVertical: 7, alignItems: "center", justifyContent: "center", gap: 2 },
  radio: { position: "absolute", top: 7, right: 7, width: 13, height: 13, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  grades: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  grade: { flexBasis: "30%", flexGrow: 1, borderWidth: 1, borderRadius: 16, minHeight: 39, paddingHorizontal: 4, paddingVertical: 3, justifyContent: "center" },
  homeTop: { justifyContent: "space-between", gap: 4, minHeight: 78 },
  gradeTag: { borderWidth: 1, borderRadius: 10, gap: 5, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-end" },
  homeHeading: { position: "relative", minHeight: 78, justifyContent: "center", paddingRight: 4 },
  banner: { backgroundColor: "#105e48", borderRadius: 21, minHeight: 120, overflow: "hidden", justifyContent: "flex-end" },
  bannerCopy: { width: "55%", gap: 7, padding: 9 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  subject: { flexBasis: "47%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 15, borderWidth: 1, padding: 7, minHeight: 67 },
  bookCover: { width: 52, minHeight: 62, borderRadius: 7, borderLeftWidth: 4, borderBottomWidth: 4, borderColor: "#d7b76d", alignItems: "center", justifyContent: "center", gap: 3, padding: 3 },
  lessonRow: { minHeight: 44, gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 4 },
  readerHeader: { gap: 9, paddingHorizontal: 12, paddingTop: 7, paddingBottom: 12 },
  square: { width: 43, height: 43, alignItems: "center", justifyContent: "center" },
  search: { minHeight: 43, borderWidth: 1, paddingHorizontal: 11, borderRadius: 23, gap: 7 },
});
